// Formulieren en enquêtes (module 16): zuivere functies, getest in formulieren.test.ts.
// Enkel voor stafleden die de app gebruiken. Twee soorten:
//  - enquête: eenmalig, voor een doelgroep, met een einddatum; iedereen vult één keer in (aanpasbaar zolang open)
//  - formulier: doorlopend (bv. incidentmelding, materiaalaanvraag); elke inzending wordt behandeld
// Niet anoniem: zonder server kan de app geen echte anonimiteit garanderen (gebruik daarvoor Microsoft Forms).
// Antwoorden staan in de map Gegevens en zijn leesbaar voor alle staf met toegang: geen gezondheidsgegevens.

import { isVoor, leesDoelgroep, type Doelgroep, type Ik } from './communicatie'

export const VRAAGSOORTEN = [
  ['kort', 'Kort antwoord'],
  ['lang', 'Lang antwoord'],
  ['keuze', 'Eén keuze'],
  ['meerkeuze', 'Meerdere keuzes'],
  ['schaal', 'Schaal 1 tot 5'],
  ['janee', 'Ja of nee'],
  ['getal', 'Getal'],
  ['datum', 'Datum'],
] as const
export type Vraagsoort = (typeof VRAAGSOORTEN)[number][0]
const isSoort = (v: unknown): v is Vraagsoort => VRAAGSOORTEN.some(([k]) => k === v)

export type Vraag = { id: string; soort: Vraagsoort; vraag: string; uitleg: string; opties: string[]; verplicht: boolean }
export type Soort = 'enquete' | 'formulier'
export type Status = 'concept' | 'open' | 'gesloten'
export type Formulier = {
  id: string
  titel: string
  uitleg: string
  soort: Soort
  vragen: Vraag[]
  doelgroep: Doelgroep
  status: Status
  tot: string // einddatum (enquête); leeg = geen
  door: string
}

export type Antwoord = string | string[]
export const INZENDING_STATUSSEN = ['nieuw', 'in behandeling', 'afgehandeld'] as const
export type InzendingStatus = (typeof INZENDING_STATUSSEN)[number]
export type Inzending = {
  id: string
  formulierId: string
  email: string
  ingediend: string // ISO-tijd
  antwoorden: Record<string, Antwoord>
  status: InzendingStatus
  notitie: string // van wie het formulier behandelt
}

/** Bewaartermijn (voorstel, te bevestigen in de DPIA): inzendingen van gesloten formulieren */
export const BEWAARTERMIJN_MAANDEN = 24

const tekst = (v: unknown) => (v === null || v === undefined ? '' : String(v))
const json = (v: unknown): unknown => {
  try {
    return typeof v === 'string' && v ? JSON.parse(v) : null
  } catch {
    return null
  }
}

export function leesVragen(v: unknown): Vraag[] {
  const ruw = json(v)
  if (!Array.isArray(ruw)) return []
  const gezien = new Set<string>()
  return ruw
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !!tekst((x as Record<string, unknown>).vraag).trim())
    .map((x, i) => {
      let id = tekst(x.id) || `v${i + 1}`
      while (gezien.has(id)) id += '_'
      gezien.add(id)
      const soort = isSoort(x.soort) ? x.soort : 'kort'
      const opties = Array.isArray(x.opties) ? [...new Set(x.opties.map((o) => tekst(o).trim()).filter(Boolean))] : []
      return { id, soort, vraag: tekst(x.vraag).trim(), uitleg: tekst(x.uitleg), opties: heeftOpties(soort) ? opties : [], verplicht: x.verplicht === true }
    })
}

export const heeftOpties = (s: Vraagsoort) => s === 'keuze' || s === 'meerkeuze'

export function leesAntwoorden(v: unknown): Record<string, Antwoord> {
  const ruw = json(v)
  if (!ruw || typeof ruw !== 'object' || Array.isArray(ruw)) return {}
  const uit: Record<string, Antwoord> = {}
  for (const [k, w] of Object.entries(ruw as Record<string, unknown>)) uit[k] = Array.isArray(w) ? w.map(tekst) : tekst(w)
  return uit
}

export const leesSoort = (v: unknown): Soort => (v === 'formulier' ? 'formulier' : 'enquete')
export const leesStatus = (v: unknown): Status => (v === 'open' || v === 'gesloten' ? v : 'concept')
export const leesInzendingStatus = (v: unknown): InzendingStatus => (INZENDING_STATUSSEN as readonly unknown[]).includes(v) ? (v as InzendingStatus) : 'nieuw'
export { leesDoelgroep }

/** Volgende vrije vraag-id */
export function nieuweVraagId(vragen: Pick<Vraag, 'id'>[]) {
  let n = vragen.length + 1
  while (vragen.some((v) => v.id === `v${n}`)) n++
  return `v${n}`
}

const leeg = (a: Antwoord | undefined) => (Array.isArray(a) ? a.length === 0 : !a || !a.trim())

/** Antwoorden nakijken; geeft per vraag een foutmelding (leeg = in orde) */
export function controleer(vragen: Vraag[], antwoorden: Record<string, Antwoord>): Record<string, string> {
  const fouten: Record<string, string> = {}
  for (const v of vragen) {
    const a = antwoorden[v.id]
    if (leeg(a)) {
      if (v.verplicht) fouten[v.id] = 'Verplicht.'
      continue
    }
    const t = Array.isArray(a) ? '' : a!.trim()
    if (v.soort === 'getal' && !/^-?\d+([.,]\d+)?$/.test(t)) fouten[v.id] = 'Geef een getal.'
    else if (v.soort === 'schaal' && !/^[1-5]$/.test(t)) fouten[v.id] = 'Kies 1 tot 5.'
    else if (v.soort === 'janee' && t !== 'ja' && t !== 'nee') fouten[v.id] = 'Kies ja of nee.'
    else if (v.soort === 'datum' && !/^\d{4}-\d{2}-\d{2}$/.test(t)) fouten[v.id] = 'Geef een datum.'
    else if (v.soort === 'keuze' && !v.opties.includes(t)) fouten[v.id] = 'Kies een van de opties.'
    else if (v.soort === 'meerkeuze' && (!Array.isArray(a) || a.some((x) => !v.opties.includes(x)))) fouten[v.id] = 'Kies uit de opties.'
  }
  return fouten
}

/** Enkel antwoorden op bestaande vragen, opgeschoond */
export function schoon(vragen: Vraag[], antwoorden: Record<string, Antwoord>): Record<string, Antwoord> {
  const uit: Record<string, Antwoord> = {}
  for (const v of vragen) {
    const a = antwoorden[v.id]
    if (leeg(a)) continue
    uit[v.id] = Array.isArray(a) ? v.opties.filter((o) => a.includes(o)) : v.soort === 'getal' ? a!.trim().replace(',', '.') : a!.trim()
  }
  return uit
}

/** Een formulier kan ingevuld worden: open en (bij een enquête) de einddatum niet voorbij */
export const kanInvullen = (f: Pick<Formulier, 'status' | 'tot'>, vandaag: string) => f.status === 'open' && (!f.tot || f.tot >= vandaag)

const gelijk = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
export const vanMij = (i: Pick<Inzending, 'email'>, email: string) => gelijk(i.email, email)

/** Open enquêtes voor mij die ik nog niet invulde, vroegste einddatum eerst */
export function teBeantwoorden(formulieren: Formulier[], ik: Ik, inzendingen: Inzending[], vandaag: string) {
  return formulieren
    .filter((f) => f.soort === 'enquete' && kanInvullen(f, vandaag) && !gelijk(f.door, ik.email) && isVoor(f, ik))
    .filter((f) => !inzendingen.some((i) => i.formulierId === f.id && vanMij(i, ik.email)))
    .sort((a, b) => (a.tot || '9999').localeCompare(b.tot || '9999') || a.titel.localeCompare(b.titel))
}

/** Respons van een enquête: wie vulde in en wie nog niet (de maker telt niet mee) */
export function respons<P extends { email: string; profiel: Ik }>(f: Formulier, staf: P[], inzendingen: Inzending[]) {
  const doel = staf.filter((p) => !gelijk(p.email, f.door) && isVoor(f, p.profiel))
  const van = inzendingen.filter((i) => i.formulierId === f.id)
  const ingevuld = doel.filter((p) => van.some((i) => vanMij(i, p.email)))
  const open = doel.filter((p) => !van.some((i) => vanMij(i, p.email)))
  return { ingevuld, open, totaal: doel.length }
}

export type Samenvatting =
  | { soort: 'telling'; aantal: number; per: [string, number][] }
  | { soort: 'schaal'; aantal: number; gemiddelde: number | null; per: [string, number][] }
  | { soort: 'getal'; aantal: number; gemiddelde: number | null; min: number | null; max: number | null }
  | { soort: 'tekst'; aantal: number; antwoorden: string[] }

const r1 = (n: number) => Math.round(n * 10) / 10

/** Resultaten per vraag */
export function samenvatting(v: Vraag, inzendingen: Pick<Inzending, 'antwoorden'>[]): Samenvatting {
  const antw = inzendingen.map((i) => i.antwoorden[v.id]).filter((a) => !leeg(a))
  if (v.soort === 'keuze' || v.soort === 'meerkeuze' || v.soort === 'janee') {
    const opties = v.soort === 'janee' ? ['ja', 'nee'] : v.opties
    const per = opties.map((o): [string, number] => [o, antw.filter((a) => (Array.isArray(a) ? a.includes(o) : a === o)).length])
    return { soort: 'telling', aantal: antw.length, per }
  }
  if (v.soort === 'schaal') {
    const n = antw.map(Number).filter((x) => x >= 1 && x <= 5)
    return { soort: 'schaal', aantal: n.length, gemiddelde: n.length ? r1(n.reduce((a, b) => a + b, 0) / n.length) : null, per: ['1', '2', '3', '4', '5'].map((k): [string, number] => [k, n.filter((x) => String(x) === k).length]) }
  }
  if (v.soort === 'getal') {
    const n = antw.map((a) => Number(String(a).replace(',', '.'))).filter(Number.isFinite)
    return { soort: 'getal', aantal: n.length, gemiddelde: n.length ? r1(n.reduce((a, b) => a + b, 0) / n.length) : null, min: n.length ? Math.min(...n) : null, max: n.length ? Math.max(...n) : null }
  }
  return { soort: 'tekst', aantal: antw.length, antwoorden: antw.map((a) => (Array.isArray(a) ? a.join(', ') : a)) }
}

/** CSV voor Excel (scheidingsteken ;), beveiligd tegen formules in cellen */
export function naarCsv(f: Pick<Formulier, 'vragen' | 'soort'>, inzendingen: Inzending[], naam: (email: string) => string) {
  const cel = (v: string) => {
    const t = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v
    return /[;"\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
  }
  const kop = ['Ingediend', 'Door', ...(f.soort === 'formulier' ? ['Status'] : []), ...f.vragen.map((v) => v.vraag)]
  const rijen = [...inzendingen]
    .sort((a, b) => a.ingediend.localeCompare(b.ingediend))
    .map((i) => [i.ingediend.slice(0, 16).replace('T', ' '), naam(i.email), ...(f.soort === 'formulier' ? [i.status] : []), ...f.vragen.map((v) => {
      const a = i.antwoorden[v.id]
      return Array.isArray(a) ? a.join(', ') : (a ?? '')
    })])
  return [kop, ...rijen].map((r) => r.map(cel).join(';')).join('\r\n')
}

/** Inzendingen van gesloten formulieren ouder dan de bewaartermijn */
export function overBewaartermijn(f: Pick<Formulier, 'status'>, inzendingen: Inzending[], vandaag: string) {
  if (f.status !== 'gesloten') return []
  const d = new Date(vandaag + 'T00:00:00Z')
  d.setUTCMonth(d.getUTCMonth() - BEWAARTERMIJN_MAANDEN)
  const grens = d.toISOString().slice(0, 10)
  return inzendingen.filter((i) => i.ingediend.slice(0, 10) < grens)
}

// ------------------------------------------------------------ sjablonen

type Sjabloon = { titel: string; uitleg: string; soort: Soort; vragen: Omit<Vraag, 'id'>[] }
const q = (soort: Vraagsoort, vraag: string, extra: Partial<Omit<Vraag, 'id' | 'soort' | 'vraag'>> = {}): Omit<Vraag, 'id'> => ({ soort, vraag, uitleg: '', opties: [], verplicht: false, ...extra })

/** Startpunten; de club past ze aan. Geen gezondheidsvragen. */
export const SJABLONEN: Sjabloon[] = [
  {
    titel: 'Bevraging trainers (seizoenshelft)', soort: 'enquete',
    uitleg: 'Korte bevraging over de werking en de ondersteuning van de trainers.',
    vragen: [
      q('schaal', 'Hoe tevreden ben je over de ondersteuning door de coördinatoren?', { verplicht: true }),
      q('schaal', 'Hoe tevreden ben je over het materiaal en de terreinen?', { verplicht: true }),
      q('meerkeuze', 'Over welke thema’s wil je een bijscholing?', { opties: ['opbouw', 'verdedigen', 'keeperstraining', 'omgaan met ouders', 'mentale begeleiding'] }),
      q('lang', 'Wat kan beter?'),
    ],
  },
  {
    titel: 'Beschikbaarheid staf', soort: 'enquete',
    uitleg: 'Wie kan helpen op deze activiteit?',
    vragen: [
      q('janee', 'Ben je beschikbaar?', { verplicht: true }),
      q('keuze', 'Welk moment?', { opties: ['voormiddag', 'namiddag', 'hele dag'] }),
      q('kort', 'Opmerking'),
    ],
  },
  {
    titel: 'Incidentmelding', soort: 'formulier',
    uitleg: 'Meld een incident op of rond het terrein (gedrag, schade, veiligheid). Geen medische gegevens: die horen bij het medisch team.',
    vragen: [
      q('datum', 'Datum', { verplicht: true }),
      q('keuze', 'Soort', { verplicht: true, opties: ['gedrag', 'schade', 'veiligheid', 'andere'] }),
      q('kort', 'Plaats'),
      q('lang', 'Wat is er gebeurd?', { verplicht: true }),
    ],
  },
  {
    titel: 'Materiaalaanvraag', soort: 'formulier',
    uitleg: 'Vraag materiaal aan voor je team.',
    vragen: [
      q('kort', 'Team', { verplicht: true }),
      q('meerkeuze', 'Wat heb je nodig?', { verplicht: true, opties: ['ballen', 'hesjes', 'kegels', 'minidoeltjes', 'ladders', 'andere'] }),
      q('getal', 'Aantal'),
      q('lang', 'Toelichting'),
    ],
  },
]

export function vanSjabloon(s: Sjabloon): Pick<Formulier, 'titel' | 'uitleg' | 'soort' | 'vragen'> {
  return { titel: s.titel, uitleg: s.uitleg, soort: s.soort, vragen: s.vragen.map((v, i) => ({ ...v, id: `v${i + 1}`, opties: [...v.opties] })) }
}

/** Kan het formulier opengezet worden? Geeft de problemen terug (leeg = in orde) */
export function controleerOpzet(f: Pick<Formulier, 'titel' | 'soort' | 'vragen' | 'doelgroep' | 'tot'>, vandaag: string): string[] {
  const fouten: string[] = []
  if (!f.titel.trim()) fouten.push('Geef een titel.')
  if (!f.vragen.length) fouten.push('Voeg minstens één vraag toe.')
  f.vragen.forEach((v, i) => {
    if (!v.vraag.trim()) fouten.push(`Vraag ${i + 1} heeft geen tekst.`)
    if (heeftOpties(v.soort) && v.opties.length < 2) fouten.push(`Vraag ${i + 1} heeft minstens twee opties nodig.`)
  })
  if (!f.doelgroep.iedereen && !f.doelgroep.teams.length && !f.doelgroep.rollen.length) fouten.push('Kies voor wie het is.')
  if (f.soort === 'enquete' && f.tot && f.tot < vandaag) fouten.push('De einddatum ligt in het verleden.')
  return fouten
}
