// Sportief jaarplan per week: de club deelt het seizoen op in blokken van
// weken; per week staat de teamtactische focus (teamfase, wedstrijdsituatie,
// teamtactics, restverdediging, basics) en, vanaf U14, de fysieke en mentale
// planning (overload). Daarnaast de ontwikkelingsdoelen per leeftijd.
// De inhoud komt uit een Excel-bestand van de club en staat niet in de code.
import { plusDagen, weekStart } from './planning'

export const WEEKGROEPEN = {
  tactisch: { naam: 'Teamtactisch', kleur: '#2563eb' },
  fysiek: { naam: 'Fysiek (overload)', kleur: '#16a34a' },
  mentaal: { naam: 'Mentaal', kleur: '#9333ea' },
  extra: { naam: 'Notitie', kleur: '#71717a' },
} as const
export type Weekgroep = keyof typeof WEEKGROEPEN

/** Velden van een week, in de volgorde van het jaarplan. `kolom` = herkende kolomnamen in Excel. */
export const WEEKVELDEN = {
  teamfase: { naam: 'Teamfunctie / teamfase', groep: 'tactisch', kolom: ['teamfunctie', 'teamfase'] },
  situatie: { naam: 'Wedstrijdsituatie', groep: 'tactisch', kolom: ['wedstrijdsituatie', 'situatie'] },
  teamtactics: { naam: 'Teamtactics', groep: 'tactisch', kolom: ['teamtactic'] },
  restverdediging: { naam: 'Restverdediging', groep: 'tactisch', kolom: ['restverdediging'] },
  basics: { naam: 'Basics', groep: 'tactisch', kolom: ['basic'] },
  cyclus: { naam: 'Cyclus', groep: 'fysiek', kolom: ['cyclus'] },
  coordinatie: { naam: 'Coördinatie', groep: 'fysiek', kolom: ['coordinatie'] },
  kracht: { naam: 'Kracht', groep: 'fysiek', kolom: ['kracht'] },
  preventie: { naam: 'Blessurepreventie', groep: 'fysiek', kolom: ['blessurepreventie', 'preventie'] },
  uithouding: { naam: 'Uithouding', groep: 'fysiek', kolom: ['uithouding'] },
  snelheid: { naam: 'Snelheid', groep: 'fysiek', kolom: ['snelheid'] },
  mentaal: { naam: 'Mentaal', groep: 'mentaal', kolom: ['mentaal'] },
  notitie: { naam: 'Notitie', groep: 'extra', kolom: ['notitie', 'opmerking'] },
} as const satisfies Record<string, { naam: string; groep: Weekgroep; kolom: readonly string[] }>
export type WeekVeld = keyof typeof WEEKVELDEN
export const WEEKVELD_CODES = Object.keys(WEEKVELDEN) as WeekVeld[]
const isWeekVeld = (v: string): v is WeekVeld => v in WEEKVELDEN

export type PlanWeek = { nr: number; blok: number; velden: Partial<Record<WeekVeld, string>> }

export const DOELVAKKEN = {
  technisch: 'Technisch',
  tactisch: 'Tactisch',
  mentaal: 'Mentaal',
  fysiek: 'Fysiek',
} as const
export type Doelvak = keyof typeof DOELVAKKEN
export const DOELVAK_CODES = Object.keys(DOELVAKKEN) as Doelvak[]

export type Begrip = { term: string; uitleg: string }
export type PlanDoelen = {
  /** bv. Ontplooiingsfase */
  fase: string
  hoofddoel: string
  accenten: string[]
  vakken: Record<Doelvak, string[]>
  trainingsopbouw: string[]
  begrippen: Begrip[]
}

export const MAX_WEKEN = 60
const MAX_TEKST = 2000
const MAX_ITEMS = 40

// ----------------------------------------------------------------- lezen

const tekstVan = (v: unknown, max = MAX_TEKST) =>
  String(v ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ ]/g, ' ')
    .replace(/[​-‍﻿]/g, '')
    .split('\n')
    .map((l) => l.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
    .slice(0, max)

const lijstVan = (v: unknown): string[] =>
  (Array.isArray(v) ? v.map((x) => tekstVan(x, 300)) : tekstVan(v).split('\n').map((x) => x.replace(/^[-•·]\s*/, '').slice(0, 300)))
    .filter(Boolean)
    .slice(0, MAX_ITEMS)

function json(v: unknown, leeg: unknown): unknown {
  if (typeof v !== 'string') return v ?? leeg
  try {
    return JSON.parse(v || JSON.stringify(leeg))
  } catch {
    return leeg
  }
}

const geheel = (v: unknown, min: number, max: number) => {
  const n = typeof v === 'number' ? v : Number(String(v ?? '').trim())
  return Number.isInteger(n) && n >= min && n <= max ? n : null
}

function leesVelden(v: unknown): Partial<Record<WeekVeld, string>> {
  const uit: Partial<Record<WeekVeld, string>> = {}
  if (!v || typeof v !== 'object' || Array.isArray(v)) return uit
  for (const [k, w] of Object.entries(v)) {
    if (!isWeekVeld(k)) continue
    const t = tekstVan(w)
    if (t) uit[k] = t
  }
  return uit
}

/** Weken uit de opslag; één per weeknummer, gesorteerd */
export function leesWeken(v: unknown): PlanWeek[] {
  const ruw = json(v, [])
  if (!Array.isArray(ruw)) return []
  const per = new Map<number, PlanWeek>()
  for (const w of ruw) {
    if (!w || typeof w !== 'object') continue
    const o = w as Record<string, unknown>
    const nr = geheel(o.nr, 1, MAX_WEKEN)
    if (nr === null || per.has(nr)) continue
    per.set(nr, { nr, blok: geheel(o.blok, 0, 20) ?? 0, velden: leesVelden(o.velden) })
  }
  return [...per.values()].sort((a, b) => a.nr - b.nr)
}

const LEGE_VAKKEN = (): Record<Doelvak, string[]> => ({ technisch: [], tactisch: [], mentaal: [], fysiek: [] })

export function leesDoelen(v: unknown): PlanDoelen | null {
  const o = json(v, null)
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null
  const r = o as Record<string, unknown>
  const vakken = LEGE_VAKKEN()
  const rv = r.vakken && typeof r.vakken === 'object' ? (r.vakken as Record<string, unknown>) : {}
  for (const k of DOELVAK_CODES) vakken[k] = lijstVan(rv[k])
  const begrippen = (Array.isArray(r.begrippen) ? r.begrippen : [])
    .filter((b): b is Record<string, unknown> => !!b && typeof b === 'object')
    .map((b) => ({ term: tekstVan(b.term, 40), uitleg: tekstVan(b.uitleg, 300) }))
    .filter((b) => b.term && b.uitleg)
    .slice(0, MAX_ITEMS)
  const d: PlanDoelen = {
    fase: tekstVan(r.fase, 80),
    hoofddoel: tekstVan(r.hoofddoel, 300),
    accenten: lijstVan(r.accenten),
    vakken,
    trainingsopbouw: lijstVan(r.trainingsopbouw),
    begrippen,
  }
  return heeftDoelen(d) ? d : null
}

export const heeftDoelen = (d: PlanDoelen | null) =>
  !!d && !!(d.fase || d.hoofddoel || d.accenten.length || DOELVAK_CODES.some((k) => d.vakken[k].length) || d.trainingsopbouw.length || d.begrippen.length)

/** Maandagen die niet als jaarplanweek tellen (vakantie, rust) */
export function leesRustweken(v: unknown): string[] {
  const ruw = json(v, [])
  if (!Array.isArray(ruw)) return []
  return [...new Set(ruw.filter((x): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)).map(weekStart))].sort().slice(0, 30)
}

/** Kleur per teamfase (herkend aan het woord); andere fases grijs */
export function faseKleur(fase = ''): string {
  const f = fase.toLowerCase()
  if (f.includes('pressing') || f.includes('druk')) return '#ea580c'
  if (f.includes('b-') || f.includes('b+') || f.includes('omschakel')) return '#ca8a04'
  if (f.includes('verdedig')) return '#dc2626'
  if (f.includes('aanval')) return '#16a34a'
  if (f.includes('opbouw')) return '#2563eb'
  if (f.includes('stilstaand')) return '#7c3aed'
  return '#71717a'
}

// ------------------------------------------------------------- kalender

/** Maandag van elke jaarplanweek (week 1 = index 0); rustweken worden overgeslagen */
export function weekMaandagen(start: string, aantal: number, rust: string[] = []): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || aantal < 1) return []
  const vrij = new Set(rust)
  const uit: string[] = []
  let m = weekStart(start)
  for (let i = 0; uit.length < Math.min(aantal, MAX_WEKEN) && i < MAX_WEKEN + 30; i++, m = plusDagen(m, 7)) if (!vrij.has(m)) uit.push(m)
  return uit
}

type MetWeken = { start: string; rustweken: string[]; weken: PlanWeek[] }

/** Jaarplanweek waarin een datum valt (null in een rustweek of buiten het plan) */
export function weekOp(plan: MetWeken | null | undefined, d: string): PlanWeek | null {
  if (!plan?.start || !plan.weken.length || !d) return null
  const laatste = plan.weken[plan.weken.length - 1].nr
  const i = weekMaandagen(plan.start, laatste, plan.rustweken).indexOf(weekStart(d))
  return i < 0 ? null : (plan.weken.find((w) => w.nr === i + 1) ?? null)
}

/** Weken per blok, in volgorde; weken zonder blok komen samen in blok 0 */
export function perBlok(weken: PlanWeek[]): { blok: number; weken: PlanWeek[] }[] {
  const uit: { blok: number; weken: PlanWeek[] }[] = []
  for (const w of weken) {
    const laatste = uit[uit.length - 1]
    if (laatste && laatste.blok === w.blok) laatste.weken.push(w)
    else uit.push({ blok: w.blok, weken: [w] })
  }
  return uit
}

/** Velden van een week per groep, enkel groepen met inhoud */
export function weekPerGroep(w: PlanWeek): { groep: Weekgroep; velden: { veld: WeekVeld; tekst: string }[] }[] {
  return (Object.keys(WEEKGROEPEN) as Weekgroep[])
    .map((groep) => ({
      groep,
      velden: WEEKVELD_CODES.filter((k) => WEEKVELDEN[k].groep === groep && w.velden[k]).map((veld) => ({ veld, tekst: w.velden[veld]! })),
    }))
    .filter((g) => g.velden.length)
}

/** Afkortingen uit de begrippenlijst die in een tekst voorkomen */
export function begrippenIn(tekst: string, begrippen: Begrip[]): Begrip[] {
  return begrippen.filter((b) => new RegExp(`(^|[^A-Za-z])${b.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^A-Za-z])`).test(tekst))
}

// --------------------------------------------------------- import (Excel)

/** eigenDoelen: het bestand heeft doelen voor deze leeftijd (anders enkel afkortingen) */
export type JaarplanImport = { code: string; weken: PlanWeek[]; doelen: PlanDoelen | null; eigenDoelen: boolean }

/** Afkortingen toevoegen aan bestaande doelen: zelfde afkorting wordt bijgewerkt, de rest blijft */
export function voegBegrippenToe(doelen: PlanDoelen | null | undefined, nieuw: Begrip[]): PlanDoelen {
  const basis: PlanDoelen = doelen ?? { fase: '', hoofddoel: '', accenten: [], vakken: LEGE_VAKKEN(), trainingsopbouw: [], begrippen: [] }
  const sleutel = (b: Begrip) => b.term.toLowerCase()
  const nieuweTermen = new Set(nieuw.map(sleutel))
  return { ...basis, begrippen: [...basis.begrippen.filter((b) => !nieuweTermen.has(sleutel(b))), ...nieuw] }
}

export const kopNaam = (v: unknown) =>
  String(v ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '')

/** Leeftijdscodes in een cel: "U10-U11", "U10 & U11", "U14", "U10-U13" (bereik) */
export function leeftijdCodes(v: unknown): string[] {
  const t = String(v ?? '').toUpperCase()
  const bereik = t.match(/^\s*U(\d{1,2})\s*[-–]\s*U(\d{1,2})\s*$/)
  if (bereik) {
    const [a, b] = [Number(bereik[1]), Number(bereik[2])]
    if (a <= b && b - a < 10) return Array.from({ length: b - a + 1 }, (_, i) => `U${a + i}`)
  }
  return [...new Set(t.match(/U\d{1,2}/g) ?? [])]
}

export function kolommen<K extends string>(kop: unknown[], namen: Record<K, readonly string[]>): Partial<Record<K, number>> {
  const n = kop.map(kopNaam)
  const uit: Partial<Record<K, number>> = {}
  for (const [k, prefixen] of Object.entries(namen) as [K, readonly string[]][]) {
    const i = n.findIndex((x) => prefixen.some((p) => x.startsWith(p)))
    if (i >= 0) uit[k] = i
  }
  return uit
}

export const vindKop = (rijen: unknown[][], verplicht: string[]) =>
  rijen.slice(0, 10).findIndex((r) => {
    const n = r.map(kopNaam)
    return verplicht.every((v) => n.some((x) => x.startsWith(v)))
  })

type Blad = { sheet: string; data: unknown[][] }

/**
 * Leest het sportief jaarplan uit Excel. Tabbladen (naam vrij, herkend aan de kolommen):
 * - Weken: Leeftijd, Week, Blok, Teamfase, Wedstrijdsituatie, Teamtactics, Restverdediging, Basics,
 *   Cyclus, Coördinatie, Kracht, Blessurepreventie, Uithouding, Snelheid, Mentaal, Notitie
 * - Doelen: Leeftijd, Fase, Hoofddoel, Accenten, Technisch, Tactisch, Mentaal, Fysiek, Trainingsopbouw
 *   (lijsten: één punt per regel in de cel)
 * - Begrippen: Afkorting, Betekenis (geldt voor alle leeftijden)
 */
export function leesJaarplanImport(bladen: Blad[]): { plannen: JaarplanImport[]; begrippen: Begrip[]; fouten: string[]; waarschuwingen: string[] } {
  const fouten: string[] = []
  const waarschuwingen: string[] = []
  const per = new Map<string, { weken: Map<number, PlanWeek>; doelen: PlanDoelen | null }>()
  const plan = (code: string) => {
    let p = per.get(code)
    if (!p) per.set(code, (p = { weken: new Map(), doelen: null }))
    return p
  }
  const begrippen: Begrip[] = []
  const veldKolommen = {} as Record<WeekVeld, readonly string[]>
  for (const k of WEEKVELD_CODES) veldKolommen[k] = WEEKVELDEN[k].kolom

  for (const b of bladen) {
    const rijen = b.data ?? []
    // Weken
    let kop = vindKop(rijen, ['leeftijd', 'week'])
    if (kop >= 0 && !rijen[kop].map(kopNaam).some((x) => x === 'hoofddoel')) {
      const k = kolommen(rijen[kop], { leeftijd: ['leeftijd'], week: ['week'], blok: ['blok'], ...veldKolommen })
      rijen.slice(kop + 1).forEach((r, i) => {
        const rij = kop + i + 2
        if (!r.some((c) => String(c ?? '').trim())) return
        const codes = leeftijdCodes(r[k.leeftijd!])
        const nr = geheel(r[k.week!], 1, MAX_WEKEN)
        if (!codes.length || nr === null) {
          if (fouten.length < 15) fouten.push(`${b.sheet}, rij ${rij}: leeftijd of weeknummer (1-${MAX_WEKEN}) ontbreekt.`)
          return
        }
        const velden: Partial<Record<WeekVeld, string>> = {}
        for (const v of WEEKVELD_CODES) {
          const t = k[v] === undefined ? '' : tekstVan(r[k[v]!])
          if (t) velden[v] = t
        }
        const blok = k.blok === undefined ? 0 : (geheel(r[k.blok], 0, 20) ?? 0)
        for (const code of codes) {
          const p = plan(code)
          if (p.weken.has(nr) && waarschuwingen.length < 15) waarschuwingen.push(`${code} week ${nr} staat meer dan eens in het bestand; de laatste rij telt.`)
          p.weken.set(nr, { nr, blok, velden })
        }
      })
      continue
    }
    // Doelen
    kop = vindKop(rijen, ['leeftijd', 'hoofddoel'])
    if (kop >= 0) {
      const k = kolommen(rijen[kop], {
        leeftijd: ['leeftijd'],
        fase: ['fase'],
        hoofddoel: ['hoofddoel'],
        accenten: ['accent'],
        technisch: ['technisch', 'techniek'],
        tactisch: ['tactisch', 'tactiek'],
        mentaal: ['mentaal'],
        fysiek: ['fysiek'],
        trainingsopbouw: ['trainingsopbouw', 'opbouwtraining'],
      })
      rijen.slice(kop + 1).forEach((r, i) => {
        if (!r.some((c) => String(c ?? '').trim())) return
        const codes = leeftijdCodes(r[k.leeftijd!])
        if (!codes.length) {
          if (fouten.length < 15) fouten.push(`${b.sheet}, rij ${kop + i + 2}: leeftijd ontbreekt.`)
          return
        }
        const cel = (x: number | undefined) => (x === undefined ? '' : r[x])
        const vakken = LEGE_VAKKEN()
        for (const v of DOELVAK_CODES) vakken[v] = lijstVan(cel(k[v]))
        const d: PlanDoelen = {
          fase: tekstVan(cel(k.fase), 80),
          hoofddoel: tekstVan(cel(k.hoofddoel), 300),
          accenten: lijstVan(cel(k.accenten)),
          vakken,
          trainingsopbouw: lijstVan(cel(k.trainingsopbouw)),
          begrippen: [],
        }
        for (const code of codes) plan(code).doelen = d
      })
      continue
    }
    // Begrippen
    kop = vindKop(rijen, ['afkorting', 'betekenis'])
    if (kop >= 0) {
      const k = kolommen(rijen[kop], { term: ['afkorting'], uitleg: ['betekenis'] })
      for (const r of rijen.slice(kop + 1)) {
        const term = tekstVan(r[k.term!], 40)
        const uitleg = tekstVan(r[k.uitleg!], 300)
        if (term && uitleg && begrippen.length < MAX_ITEMS) begrippen.push({ term, uitleg })
      }
    }
  }

  if (!per.size && !begrippen.length) fouten.unshift('Geen tabblad met de kolommen Leeftijd en Week (of Leeftijd en Hoofddoel, of Afkorting en Betekenis) gevonden.')
  const plannen = [...per.entries()]
    .map(([code, p]) => {
      let doelen = p.doelen
      if (begrippen.length) doelen = { ...(doelen ?? { fase: '', hoofddoel: '', accenten: [], vakken: LEGE_VAKKEN(), trainingsopbouw: [] }), begrippen }
      return { code, weken: [...p.weken.values()].sort((a, b) => a.nr - b.nr), doelen, eigenDoelen: !!p.doelen }
    })
    .sort((a, b) => Number(a.code.slice(1)) - Number(b.code.slice(1)))
  for (const p of plannen) {
    const nrs = p.weken.map((w) => w.nr)
    const gaten = nrs.length ? Array.from({ length: nrs[nrs.length - 1] }, (_, i) => i + 1).filter((n) => !nrs.includes(n)) : []
    if (gaten.length && waarschuwingen.length < 15) waarschuwingen.push(`${p.code}: geen rij voor week ${gaten.join(', ')}.`)
    const leeg = p.weken.filter((w) => !Object.keys(w.velden).length).map((w) => w.nr)
    if (leeg.length && waarschuwingen.length < 15) waarschuwingen.push(`${p.code}: week ${leeg.join(', ')} heeft geen inhoud.`)
  }
  return { plannen, begrippen, fouten, waarschuwingen }
}

export const wekenNaarTekst = (w: PlanWeek[]) => JSON.stringify(w)
export const doelenNaarTekst = (d: PlanDoelen | null) => (d ? JSON.stringify(d) : '')
