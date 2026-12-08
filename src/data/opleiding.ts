// Opleidingsplan en leerlijnen: zuivere functies (getest in opleiding.test.ts).
//
// Leerlijnen: clubbrede leerdoelen per thema, met per leeftijdscategorie een
// niveau (aanleren, inoefenen, beheersen). Jaarplan: per leeftijdscategorie en
// seizoen een reeks periodes met een thema en de leerdoelen die centraal staan.

import { plusDagen, weekStart } from './planning'
import type { PlanDoelen, PlanWeek } from './jaarplanWeken'

export const THEMAS = {
  balbezit: { naam: 'Balbezit', kort: 'B+', kleur: '#16a34a' },
  balverlies: { naam: 'Balverlies', kort: 'B-', kleur: '#c8102e' },
  omschakeling: { naam: 'Omschakeling', kort: 'OS', kleur: '#7c3aed' },
  techniek: { naam: 'Techniek', kort: 'T', kleur: '#1d4ed8' },
  fysiek: { naam: 'Fysiek en coördinatie', kort: 'F', kleur: '#f97316' },
  mentaal: { naam: 'Mentaal en sociaal', kort: 'M', kleur: '#ca8a04' },
  keeper: { naam: 'Keeper', kort: 'K', kleur: '#0f766e' },
} as const
export type Thema = keyof typeof THEMAS
export const THEMA_CODES = Object.keys(THEMAS) as Thema[]
export const isThema = (v: unknown): v is Thema => typeof v === 'string' && v in THEMAS

/**
 * Onderdelen van een training en van een jaarplanperiode. Elk thema hoort bij
 * een onderdeel: de trainer ziet per onderdeel de focus van de week.
 */
export const ONDERDELEN = {
  basics: { naam: 'Basics', uitleg: 'Technische basisvaardigheden: balcontrole, passing, dribbel, afwerking', themas: ['techniek'], kleur: '#1d4ed8' },
  teamtactics: { naam: 'Teamtactics', uitleg: 'Samenspel als team: balbezit, balverlies en omschakeling', themas: ['balbezit', 'balverlies', 'omschakeling'], kleur: '#16a34a' },
  fysiek: { naam: 'Fysiek en coördinatie', uitleg: 'Loopschool, snelheid, wendbaarheid en kracht', themas: ['fysiek'], kleur: '#f97316' },
  mentaal: { naam: 'Mentaal en sociaal', uitleg: 'Communicatie, inzet, omgaan met fouten', themas: ['mentaal'], kleur: '#ca8a04' },
  keeper: { naam: 'Keeper', uitleg: 'Keeperstraining', themas: ['keeper'], kleur: '#0f766e' },
} as const satisfies Record<string, { naam: string; uitleg: string; themas: readonly Thema[]; kleur: string }>
export type Onderdeel = keyof typeof ONDERDELEN
export const ONDERDEEL_CODES = Object.keys(ONDERDELEN) as Onderdeel[]
export const isOnderdeel = (v: unknown): v is Onderdeel => typeof v === 'string' && v in ONDERDELEN
export const onderdeelVan = (t: Thema): Onderdeel =>
  ONDERDEEL_CODES.find((o) => (ONDERDELEN[o].themas as readonly Thema[]).includes(t)) ?? 'teamtactics'

/** Niveau van een leerdoel in een leeftijdscategorie */
export const NIVEAUS = {
  a: { naam: 'Aanleren', kort: 'A', uitleg: 'Eerste kennismaking, veel herhaling in eenvoudige vormen' },
  i: { naam: 'Inoefenen', kort: 'I', uitleg: 'Toepassen onder toenemende druk' },
  b: { naam: 'Beheersen', kort: 'B', uitleg: 'Automatisme, toepassen in de wedstrijd' },
} as const
export type Niveau = keyof typeof NIVEAUS
export const NIVEAU_VOLGORDE: (Niveau | '')[] = ['', 'a', 'i', 'b']
export const isNiveau = (v: unknown): v is Niveau => typeof v === 'string' && v in NIVEAUS

export type Leerdoel = {
  id: string
  titel: string
  thema: Thema
  omschrijving: string
  /** leeftijdscode (U10) -> niveau */
  niveaus: Record<string, Niveau>
  volgorde: number
  /** Basics, Teamtactics... (bij import uit het leerplan); anders afgeleid uit het thema */
  onderdeel: Onderdeel
  /** bv. Passing, Balaanname (Basic-thema van het leerplan) */
  subthema: string
  /** bv. 1a. Opbouw */
  spelfasen: string[]
  /** teamprincipes waaraan het leerdoel bijdraagt */
  principes: string[]
  /** herkomst, bv. Voetbal Vlaanderen */
  bron: string
}

export type Periode = {
  id: string
  van: string // maandag, YYYY-MM-DD
  tot: string // zondag, YYYY-MM-DD
  titel: string
  thema: Thema | ''
  leerdoelIds: string[]
  notitie: string
  rust: boolean // vakantie of rustperiode
  /** Focus per onderdeel (vrije tekst, bv. uit het sportieve jaarplan) */
  inhoud: Partial<Record<Onderdeel, string>>
}

export type Jaarplan = {
  id: string
  seizoenId: string
  leeftijdId: string
  periodes: Periode[]
  door: string
  /** Sportief jaarplan per week (uit de Excel-import of handmatig) */
  weken: PlanWeek[]
  /** Maandag van week 1 */
  start: string
  /** Maandagen die niet meetellen (vakantie, rust) */
  rustweken: string[]
  doelen: PlanDoelen | null
}

// ----------------------------------------------------------------- lezen

const datum = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '')

export function leesLijst(v: unknown): string[] {
  let ruw: unknown = v
  if (typeof v === 'string') {
    try {
      ruw = JSON.parse(v || '[]')
    } catch {
      return []
    }
  }
  return Array.isArray(ruw) ? ruw.filter((x): x is string => typeof x === 'string').slice(0, 50) : []
}

export function leesNiveaus(tekst: unknown): Record<string, Niveau> {
  let ruw: unknown
  try {
    ruw = typeof tekst === 'string' ? JSON.parse(tekst || '{}') : tekst
  } catch {
    return {}
  }
  if (!ruw || typeof ruw !== 'object' || Array.isArray(ruw)) return {}
  const uit: Record<string, Niveau> = {}
  for (const [k, v] of Object.entries(ruw)) if (/^U\d{1,2}$/.test(k) && isNiveau(v)) uit[k] = v
  return uit
}

function leesInhoud(v: unknown): Partial<Record<Onderdeel, string>> {
  const uit: Partial<Record<Onderdeel, string>> = {}
  if (!v || typeof v !== 'object' || Array.isArray(v)) return uit
  for (const [k, w] of Object.entries(v)) if (isOnderdeel(k) && typeof w === 'string' && w.trim()) uit[k] = w.slice(0, 1000)
  return uit
}

export function leesPeriodes(tekst: unknown): Periode[] {
  let ruw: unknown
  try {
    ruw = typeof tekst === 'string' ? JSON.parse(tekst || '[]') : tekst
  } catch {
    return []
  }
  if (!Array.isArray(ruw)) return []
  return ruw
    .filter((p): p is Record<string, unknown> => !!p && typeof p === 'object')
    .map((p, i): Periode => ({
      id: typeof p.id === 'string' && p.id ? p.id.slice(0, 20) : `p${i}`,
      van: datum(p.van),
      tot: datum(p.tot),
      titel: String(p.titel ?? '').slice(0, 80),
      thema: (isThema(p.thema) ? p.thema : '') as Thema | '',
      leerdoelIds: Array.isArray(p.leerdoelIds) ? p.leerdoelIds.filter((x): x is string => typeof x === 'string').slice(0, 30) : [],
      notitie: String(p.notitie ?? '').slice(0, 500),
      rust: p.rust === true,
      inhoud: leesInhoud(p.inhoud),
    }))
    .filter((p) => p.van && p.tot && p.van <= p.tot)
    .slice(0, 60)
    .sort((a, b) => a.van.localeCompare(b.van))
}

// ------------------------------------------------------------ leerlijnen

/** Volgend niveau bij het aanklikken van een cel: leeg, A, I, B, leeg */
export function volgendNiveau(n: Niveau | '' | undefined): Niveau | '' {
  const i = NIVEAU_VOLGORDE.indexOf(n ?? '')
  return NIVEAU_VOLGORDE[(i + 1) % NIVEAU_VOLGORDE.length]
}

export function metNiveau(niveaus: Record<string, Niveau>, code: string, n: Niveau | ''): Record<string, Niveau> {
  const uit = { ...niveaus }
  if (n) uit[code] = n
  else delete uit[code]
  return uit
}

/** Leerdoelen voor een leeftijd, met hun niveau, per thema gesorteerd */
export function leerdoelenVoor(lijst: Leerdoel[], code: string): (Leerdoel & { niveau: Niveau })[] {
  return sorteerLeerdoelen(lijst)
    .filter((l) => l.niveaus[code])
    .map((l) => ({ ...l, niveau: l.niveaus[code] }))
}

export function sorteerLeerdoelen<T extends Leerdoel>(lijst: T[]): T[] {
  return [...lijst].sort(
    (a, b) =>
      THEMA_CODES.indexOf(a.thema) - THEMA_CODES.indexOf(b.thema) ||
      ONDERDEEL_CODES.indexOf(a.onderdeel) - ONDERDEEL_CODES.indexOf(b.onderdeel) ||
      a.volgorde - b.volgorde ||
      a.titel.localeCompare(b.titel),
  )
}

/** Leerdoelen die in een leeftijd voor het eerst aan bod komen of een niveau stijgen */
export function nieuwIn(l: Leerdoel, code: string, codes: string[]): boolean {
  const i = codes.indexOf(code)
  const nu = l.niveaus[code]
  if (!nu || i < 0) return false
  const vorige = i > 0 ? l.niveaus[codes[i - 1]] : undefined
  return NIVEAU_VOLGORDE.indexOf(nu) > NIVEAU_VOLGORDE.indexOf(vorige ?? '')
}

// -------------------------------------------------------------- jaarplan

/** Maandagen van het seizoen */
export function seizoensWeken(start: string, einde: string): string[] {
  const uit: string[] = []
  if (!start || !einde || start > einde) return uit
  for (let m = weekStart(start); m <= einde && uit.length < 60; m = plusDagen(m, 7)) uit.push(m)
  return uit
}

export const totZondag = (maandag: string) => plusDagen(maandag, 6)

/** Periode waarin een datum valt */
export function periodeOp(plan: Jaarplan | null | undefined, d: string): Periode | null {
  return plan?.periodes.find((p) => p.van <= d && d <= p.tot) ?? null
}

/** Paren periodes die elkaar overlappen */
export function overlappingen(periodes: Periode[]): [Periode, Periode][] {
  const s = [...periodes].sort((a, b) => a.van.localeCompare(b.van))
  const uit: [Periode, Periode][] = []
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length && s[j].van <= s[i].tot; j++) uit.push([s[i], s[j]])
  return uit
}

/** Weken van het seizoen zonder periode (rustperiodes tellen als ingevuld) */
export function openWeken(periodes: Periode[], weken: string[]): string[] {
  return weken.filter((m) => !periodes.some((p) => p.van <= totZondag(m) && m <= p.tot))
}

/** Periodes van een ander plan overnemen; leerdoelen die niet bij deze leeftijd horen vallen weg */
export function kopieerPeriodes(periodes: Periode[], toegelaten: Set<string>, nieuweId: () => string): Periode[] {
  return periodes.map((p) => ({ ...p, id: nieuweId(), leerdoelIds: p.leerdoelIds.filter((id) => toegelaten.has(id)) }))
}

export const periodesNaarTekst = (p: Periode[]) => JSON.stringify(p)

/** Focus van een periode per onderdeel: tekst en leerdoelen, enkel onderdelen met inhoud */
export function focusPerOnderdeel(p: Periode | null, leerdoelen: Leerdoel[]): { onderdeel: Onderdeel; tekst: string; leerdoelen: Leerdoel[] }[] {
  if (!p || p.rust) return []
  const doelen = sorteerLeerdoelen(leerdoelen.filter((l) => p.leerdoelIds.includes(l.id)))
  return ONDERDEEL_CODES.map((o) => ({
    onderdeel: o,
    tekst: p.inhoud[o] ?? '',
    leerdoelen: doelen.filter((l) => l.onderdeel === o),
  })).filter((f) => f.tekst || f.leerdoelen.length)
}

// ------------------------------------------------- import leerplan (Excel)

/** Een leerdoel zoals het uit het leerplan komt */
export type LeerplanDoel = Omit<Leerdoel, 'id' | 'omschrijving'>

const schoon = (v: unknown) =>
  String(v ?? '')
    .replace(/[\u00a0]/g, ' ')
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
const sleutel = (l: { onderdeel: string; thema: string; titel: string }) => `${l.onderdeel}|${l.thema}|${l.titel.toLowerCase()}`

const HOOFDMOMENT: Record<string, Thema> = { balbezit: 'balbezit', balverlies: 'balverlies', omschakeling: 'omschakeling' }

/**
 * Leest het leerplan (tabblad met één rij per leerlijn, leeftijd en teamprincipe):
 * kolommen Leerlijn, BA/TT, Basic - Thema, Categorie, LeerlijnFase, Teamprincipe, Spelfase, Hoofdmoment.
 * Nieuw = aanleren, Reeds gekend = inoefenen.
 */
export function leesLeerplan(rijen: unknown[][], bron = 'Voetbal Vlaanderen'): { doelen: LeerplanDoel[]; fouten: string[] } {
  const kop = rijen.findIndex((r) => r.some((c) => /^leerlijn/i.test(schoon(c))) && r.some((c) => /^ba\s*\/\s*tt$/i.test(schoon(c))))
  if (kop < 0) return { doelen: [], fouten: ['Geen kolommen Leerlijn en BA/TT gevonden. Kies het tabblad met de leerlijnen (TLeerlijn).'] }
  const namen = rijen[kop].map((c) => schoon(c).toLowerCase())
  const kol = (f: (n: string) => boolean) => namen.findIndex(f)
  const k = {
    titel: kol((n) => n.startsWith('leerlijn:') || n === 'leerlijn' || n.startsWith('leerlijn ')),
    soort: kol((n) => /^ba\s*\/\s*tt$/.test(n)),
    sub: kol((n) => n.startsWith('basic')),
    cat: kol((n) => n === 'categorie'),
    fase: kol((n) => n === 'leerlijnfase'),
    principe: kol((n) => n === 'teamprincipe'),
    spelfase: kol((n) => n === 'spelfase'),
    moment: kol((n) => n === 'hoofdmoment'),
  }
  const fouten: string[] = []
  for (const [naam, i] of Object.entries(k)) if (i < 0 && naam !== 'sub' && naam !== 'principe') fouten.push(`Kolom ${naam} ontbreekt.`)
  if (fouten.length) return { doelen: [], fouten }

  const per = new Map<string, LeerplanDoel & { subs: Map<string, number> }>()
  rijen.slice(kop + 1).forEach((r, i) => {
    const titel = schoon(r[k.titel]).slice(0, 300)
    if (!titel) return
    const soort = schoon(r[k.soort]).toLowerCase()
    const onderdeel: Onderdeel = soort.startsWith('team') ? 'teamtactics' : 'basics'
    const thema = HOOFDMOMENT[schoon(r[k.moment]).toLowerCase()]
    const code = schoon(r[k.cat]).toUpperCase()
    if (!thema || !/^U\d{1,2}$/.test(code)) {
      if (fouten.length < 10) fouten.push(`Rij ${kop + i + 2}: hoofdmoment of categorie onbekend.`)
      return
    }
    const key = sleutel({ onderdeel, thema, titel })
    let d = per.get(key)
    if (!d) {
      d = { titel, thema, onderdeel, subthema: '', spelfasen: [], principes: [], niveaus: {}, volgorde: per.size, bron, subs: new Map() }
      per.set(key, d)
    }
    const niveau: Niveau = /nieuw/i.test(schoon(r[k.fase])) ? 'a' : 'i'
    if (d.niveaus[code] !== 'a') d.niveaus[code] = niveau
    const sp = schoon(r[k.spelfase])
    if (sp && !d.spelfasen.includes(sp)) d.spelfasen.push(sp)
    const pr = k.principe >= 0 ? schoon(r[k.principe]) : ''
    if (pr && !d.principes.includes(pr)) d.principes.push(pr)
    const sub = k.sub >= 0 ? schoon(r[k.sub]).replace(/^B[-+]\s+(?!naar\b)/i, '') : ''
    if (sub) d.subs.set(sub, (d.subs.get(sub) ?? 0) + 1)
  })
  const doelen = [...per.values()].map(({ subs, ...d }) => ({
    ...d,
    subthema: [...subs.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '',
    spelfasen: d.spelfasen.sort(),
    principes: d.principes.sort(),
  }))
  return { doelen, fouten }
}

/** Velden om een leerdoel uit het leerplan te bewaren */
export const leerplanVelden = (d: LeerplanDoel) => ({
  Title: d.titel,
  Thema: d.thema,
  Onderdeel: d.onderdeel,
  Subthema: d.subthema,
  Spelfasen: JSON.stringify(d.spelfasen),
  Principes: JSON.stringify(d.principes),
  Niveaus: JSON.stringify(d.niveaus),
  Bron: d.bron,
})

/** Welke leerdoelen nieuw zijn en welke bestaande bijgewerkt worden (zelfde onderdeel, thema en tekst) */
export function leerplanSamenvoegen(bestaand: Leerdoel[], doelen: LeerplanDoel[]) {
  const index = new Map(bestaand.map((l) => [sleutel(l), l]))
  const start = Math.max(0, ...bestaand.map((l) => l.volgorde)) + 1
  const nieuw: Record<string, unknown>[] = []
  const wijzigingen: { id: string; velden: Record<string, unknown> }[] = []
  for (const d of doelen) {
    const l = index.get(sleutel(d))
    if (l) wijzigingen.push({ id: l.id, velden: leerplanVelden(d) })
    else nieuw.push({ ...leerplanVelden(d), Volgorde: start + d.volgorde })
  }
  return { nieuw, wijzigingen }
}
