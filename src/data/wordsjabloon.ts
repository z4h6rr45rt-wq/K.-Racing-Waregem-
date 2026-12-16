// Word-sjablonen: de club laadt een eigen Word-bestand (.docx) op met velden zoals {trainer} of {c1_zelf}.
// De app vult die velden in met de gegevens van een evaluatie en geeft een nieuw Word-bestand terug,
// in exact de opmaak van het sjabloon. Het sjabloon zelf staat in de gegevens van de club, niet in de code.
//
// Velden:
// - {naam}             wordt vervangen door de waarde (onbekende velden blijven staan, zodat je ze opmerkt)
// - {#lijst} ... {/lijst} in één tabelrij: die rij wordt herhaald voor elk element van de lijst
// Een veld mag in Word over meerdere stukjes opmaak verdeeld zijn: de alinea wordt dan samengevoegd
// en krijgt de opmaak van het eerste stukje.

import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate'

export type Rij = Record<string, string>
export type Waarden = Record<string, string | Rij[]>

/** Bovengrens voor een sjabloon (bytes): het wordt in de gegevens van de club bewaard */
export const SJABLOON_MAX_BYTES = 1_500_000

const VELD = /\{([#/]?)([A-Za-z][A-Za-z0-9_]*)\}/g
const PARAGRAAF = /<w:p\b[^>]*>(?:(?!<w:p\b)[\s\S])*?<\/w:p>/g
const RIJ = /<w:tr\b[^>]*>(?:(?!<w:tr\b)[\s\S])*?<\/w:tr>/g
const TEKST = /<w:t(\s[^>]*)?>([^<]*)<\/w:t>/g

const ontsnap = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const ontcijfer = (s: string) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&')

const tekstVan = (xml: string) => [...xml.matchAll(TEKST)].map((m) => ontcijfer(m[2])).join('')

/** Waarde van een veld, of undefined als het veld niet bestaat */
function waardeVan(scope: Waarden, naam: string): string | undefined {
  const v = scope[naam.toLowerCase()]
  return typeof v === 'string' ? v : undefined
}

/** Velden in één alinea invullen. Enkel de stukjes tekst waarover een veld loopt, worden aangepast:
 *  tabs, afbeeldingen en opmaak van de rest van de alinea blijven op hun plaats. */
function vulParagraaf(p: string, scope: Waarden): string {
  const delen = [...p.matchAll(TEKST)]
  if (!delen.length) return p
  const teksten = delen.map((m) => ontcijfer(m[2]))
  const geheel = teksten.join('')
  const treffers = [...geheel.matchAll(VELD)]
  if (!treffers.length) return p
  const begin: number[] = []
  teksten.reduce((pos, t, i) => ((begin[i] = pos), pos + t.length), 0)
  const stukVan = (pos: number) => {
    let i = 0
    while (i + 1 < teksten.length && begin[i + 1] <= pos) i++
    return i
  }
  const nieuw = [...teksten]
  let gewijzigd = false
  for (const m of treffers.reverse()) {
    const [heel, teken, naam] = m
    const w = teken ? '' : waardeVan(scope, naam)
    if (w === undefined) continue
    const start = m.index ?? 0
    const eind = start + heel.length
    const a = stukVan(start)
    const b = stukVan(eind - 1)
    const kop = nieuw[a].slice(0, start - begin[a])
    const staart = nieuw[b].slice(eind - begin[b])
    for (let k = a + 1; k <= b; k++) nieuw[k] = ''
    if (a === b) nieuw[a] = kop + w + staart
    else {
      nieuw[a] = kop + w
      nieuw[b] = staart
    }
    gewijzigd = true
  }
  if (!gewijzigd) return p
  let i = 0
  return p.replace(TEKST, () => {
    const t = ontsnap(nieuw[i++]).replace(/\r?\n/g, '</w:t><w:br/><w:t xml:space="preserve">')
    return `<w:t xml:space="preserve">${t}</w:t>`
  })
}

const vulAlinea = (xml: string, scope: Waarden) => xml.replace(PARAGRAAF, (p) => vulParagraaf(p, scope))

/** Tabelrijen met {#lijst} herhalen, daarna alle velden invullen */
export function vulXml(xml: string, waarden: Waarden): string {
  const scope: Waarden = Object.fromEntries(Object.entries(waarden).map(([k, v]) => [k.toLowerCase(), v]))
  const metLussen = xml.replace(RIJ, (rij) => {
    const m = /\{#([A-Za-z][A-Za-z0-9_]*)\}/.exec(tekstVan(rij))
    if (!m) return rij
    const lijst = scope[m[1].toLowerCase()]
    // Lege lijst: één lege rij (de velden in de rij worden blank)
    const leeg: Rij = Object.fromEntries([...tekstVan(rij).matchAll(VELD)].filter((v) => !v[1]).map((v) => [v[2], '']))
    const items: Rij[] = Array.isArray(lijst) && lijst.length ? lijst : [leeg]
    return items
      .map((item) => {
        const eigen: Waarden = { ...scope }
        for (const [k, v] of Object.entries(item)) eigen[k.toLowerCase()] = v
        return vulAlinea(rij, eigen)
      })
      .join('')
  })
  return vulAlinea(metLussen, scope)
}

const isInhoud = (pad: string) => /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/.test(pad)

function openen(bytes: Uint8Array) {
  let bestanden: Record<string, Uint8Array>
  try {
    bestanden = unzipSync(bytes)
  } catch {
    throw new Error('Dit is geen Word-bestand (.docx).')
  }
  if (!bestanden['word/document.xml']) throw new Error('Dit is geen Word-bestand (.docx).')
  return bestanden
}

/** Sjabloon invullen: geeft een nieuw .docx-bestand terug */
export function vulSjabloon(bytes: Uint8Array, waarden: Waarden): Uint8Array {
  const bestanden = openen(bytes)
  const uit: Record<string, Uint8Array> = {}
  for (const [pad, inhoud] of Object.entries(bestanden)) uit[pad] = isInhoud(pad) ? strToU8(vulXml(strFromU8(inhoud), waarden)) : inhoud
  return zipSync(uit)
}

/** Alle velden (en lijsten als #naam) die in het sjabloon staan */
export function veldenIn(bytes: Uint8Array): string[] {
  const bestanden = openen(bytes)
  const gevonden = new Set<string>()
  for (const [pad, inhoud] of Object.entries(bestanden)) {
    if (!isInhoud(pad)) continue
    for (const p of strFromU8(inhoud).match(PARAGRAAF) ?? []) {
      for (const m of tekstVan(p).matchAll(VELD)) if (m[1] !== '/') gevonden.add((m[1] + m[2]).toLowerCase())
    }
  }
  return [...gevonden].sort()
}

/** Velden in het sjabloon die de app niet kent (voor een waarschuwing bij het opladen) */
export function onbekendeVelden(gevonden: string[], gekend: string[]): string[] {
  const k = new Set(gekend.map((x) => x.toLowerCase()))
  return gevonden.filter((v) => !k.has(v))
}

// ------------------------------------------------------------ bewaren als data-URL

const DOCX_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

export function naarDataUrl(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return `data:${DOCX_TYPE};base64,${btoa(bin)}`
}

export function uitDataUrl(url: string): Uint8Array {
  const b64 = url.slice(url.indexOf(',') + 1)
  const bin = atob(b64)
  const uit = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) uit[i] = bin.charCodeAt(i)
  return uit
}

export const docxBlob = (bytes: Uint8Array) => new Blob([bytes as BlobPart], { type: DOCX_TYPE })

/** Bestandsnaam zonder tekens die Windows niet toelaat */
export const veiligeNaam = (s: string) => s.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'evaluatie'

// ------------------------------------------------------------ sjablonen in de app

export const DOELEN = ['trainersevaluatie', 'spelersevaluatie', 'pop'] as const
export type Doel = (typeof DOELEN)[number]
export const DOEL_NAAM: Record<Doel, string> = { trainersevaluatie: 'Trainersevaluatie', spelersevaluatie: 'Spelersevaluatie', pop: 'POP/PAP' }
export const leesDoel = (v: unknown): Doel => (v === 'spelersevaluatie' || v === 'pop' ? v : 'trainersevaluatie')

export type Sjabloon = {
  id: string
  naam: string
  doel: Doel
  /** Enkel voor spelersevaluaties: het formulier waarvoor dit sjabloon geldt (leeg = alle formulieren) */
  formulierId: string
  bestandsnaam: string
  bestand: string // data-URL
  actief: boolean
  door: string
}

/** Sjablonen die gelden voor een doel (en eventueel formulier); specifieke eerst */
export function sjablonenVoor(alle: Sjabloon[], doel: Doel, formulierId = ''): Sjabloon[] {
  return alle
    .filter((s) => s.actief && s.doel === doel && (!s.formulierId || s.formulierId === formulierId))
    .sort((a, b) => Number(!!b.formulierId) - Number(!!a.formulierId) || a.naam.localeCompare(b.naam))
}

export type VeldUitleg = { veld: string; uitleg: string }

// ------------------------------------------------------------ inhoud overnemen uit een Word-document

export type Tabel = string[][]
export type Blok = { soort: 'alinea'; tekst: string } | { soort: 'tabel'; rijen: Tabel }

const alineaTekst = (xml: string) =>
  (xml.match(PARAGRAAF) ?? []).map((p) => tekstVan(p.replace(/<w:tab\/>/g, '<w:t> </w:t>')).trim()).filter(Boolean).join('\n')

/** De hoofdtekst van een document als reeks alinea's en tabellen (in volgorde) */
export function blokken(documentXml: string): Blok[] {
  const body = documentXml.slice(documentXml.indexOf('<w:body'))
  const uit: Blok[] = []
  const deel = /<w:tbl>[\s\S]*?<\/w:tbl>|<w:p\b[^>]*\/>|<w:p\b[^>]*>[\s\S]*?<\/w:p>/g
  for (const m of body.matchAll(deel)) {
    const x = m[0]
    if (x.startsWith('<w:tbl>')) {
      const rijen = (x.match(/<w:tr\b[\s\S]*?<\/w:tr>/g) ?? []).map((r) => (r.match(/<w:tc>[\s\S]*?<\/w:tc>|<w:tc\b[^>]*>[\s\S]*?<\/w:tc>/g) ?? []).map(alineaTekst))
      uit.push({ soort: 'tabel', rijen })
    } else {
      const t = alineaTekst(x)
      if (t) uit.push({ soort: 'alinea', tekst: t })
    }
  }
  return uit
}

export type TemplateInhoud = {
  schaal: { nummer: number; naam: string; omschrijving: string }[]
  competenties: { nummer: number; titel: string; criteria: string; niveaus: [string, string, string, string] }[]
  spelvormen: { naam: string; diploma: string; accentInhoud: string; accentWedstrijd: string; leeftijden: string[] }[]
}

const kop = (t: Tabel) => (t[0] ?? []).map((c) => c.trim().toLowerCase())

/** Leeftijdscodes uit een spelvormnaam, bv. "11v11 U14-U15" -> U14, U15 */
export function leeftijdenUit(naam: string): string[] {
  const uit: string[] = []
  for (const m of naam.matchAll(/U(\d{1,2})(?:\s*[-–]\s*U?(\d{1,2}))?/gi)) {
    const van = Number(m[1])
    const tot = m[2] ? Number(m[2]) : van
    for (let n = van; n <= tot && n - van < 12; n++) uit.push(`U${n}`)
  }
  return uit
}

/**
 * Herkent in een evaluatiedocument van de club:
 * - de schaal: een tabel met kolommen Score | Niveau | Omschrijving
 * - de competenties: een alinea "1. Titel", een alinea "Criteria: …" en een tabel Score | Wat je ziet (4 rijen)
 * - de spelvormen: een tabel met kolommen Spelvorm | Diploma | (voetbalinhoud) | (wedstrijd)
 */
export function templateUitDocument(bytes: Uint8Array): TemplateInhoud {
  const doc = strFromU8(openen(bytes)['word/document.xml'])
  const inhoud: TemplateInhoud = { schaal: [], competenties: [], spelvormen: [] }
  let huidig: { nummer: number; titel: string; criteria: string } | null = null
  for (const b of blokken(doc)) {
    if (b.soort === 'alinea') {
      const t = b.tekst.replace(/\s+/g, ' ').trim()
      const titel = /^(\d{1,2})\.\s+(.{2,80})$/.exec(t)
      if (titel) huidig = { nummer: Number(titel[1]), titel: titel[2].trim(), criteria: '' }
      else if (huidig && /^criteria\s*:/i.test(t)) huidig.criteria = t.replace(/^criteria\s*:\s*/i, '')
      continue
    }
    const k = kop(b.rijen)
    const data = b.rijen.slice(1)
    if (k[0] === 'score' && k[1]?.startsWith('niveau')) {
      for (const r of data) {
        const n = Number(r[0])
        if (n >= 1 && n <= 4) inhoud.schaal.push({ nummer: n, naam: r[1] ?? '', omschrijving: r[2] ?? '' })
      }
    } else if (k[0] === 'score' && k.length === 2 && huidig) {
      const niveaus: [string, string, string, string] = ['', '', '', '']
      for (const r of data) {
        const n = Number(r[0])
        if (n >= 1 && n <= 4) niveaus[n - 1] = r[1] ?? ''
      }
      inhoud.competenties.push({ ...huidig, niveaus })
      huidig = null
    } else if (k[0] === 'spelvorm' && k.length >= 4) {
      for (const r of data) {
        if (!r[0]?.trim()) continue
        inhoud.spelvormen.push({ naam: r[0].trim(), diploma: r[1] ?? '', accentInhoud: r[2] ?? '', accentWedstrijd: r[3] ?? '', leeftijden: leeftijdenUit(r[0]) })
      }
    }
  }
  return inhoud
}
