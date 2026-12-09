// Trainingsmanagement: zuivere functies (getest in training.test.ts).

export const CATEGORIEEN = [
  'opwarming',
  'techniek',
  'passing',
  'positiespel',
  'afwerking',
  'verdedigen',
  'spelvorm',
  'conditie',
  'keeper',
  'cooling-down',
] as const
export type Categorie = (typeof CATEGORIEEN)[number]

import type { Schets } from './schets'

// --------------------------------------------------------------- oefening

export type Oefening = {
  id: string
  titel: string
  categorie: Categorie
  leeftijden: string[] // codes, bv. U10; leeg = alle
  duur: number // minuten
  spelers: string // bv. "8-12"
  materiaal: string
  doel: string
  beschrijving: string
  coaching: string
  schets: Schets
  status: 'concept' | 'goedgekeurd'
  door: string
}

/** Goedgekeurde oefeningen ziet iedereen; een concept enkel de maker en wie mag goedkeuren */
export function oefeningZichtbaar(o: Oefening, email: string, magGoedkeuren: boolean) {
  return o.status === 'goedgekeurd' || magGoedkeuren || o.door.toLowerCase() === email.toLowerCase()
}

export function filterOefeningen(lijst: Oefening[], f: { zoek?: string; categorie?: string; leeftijd?: string }) {
  const z = (f.zoek ?? '').trim().toLowerCase()
  return lijst.filter(
    (o) =>
      (!f.categorie || o.categorie === f.categorie) &&
      (!f.leeftijd || o.leeftijden.length === 0 || o.leeftijden.includes(f.leeftijd)) &&
      (!z || `${o.titel} ${o.doel} ${o.beschrijving}`.toLowerCase().includes(z)),
  )
}

// ----------------------------------------------------------- trainingsplan

/** Fasen van een training in carrousel (de trainer duidt per blok zelf de fase aan) */
export const FASEN = {
  opwarming: { naam: 'Opwarming', kleur: '#0891b2' },
  tussenvorm: { naam: 'Tussenvorm', kleur: '#7c3aed' },
  afwerkvorm: { naam: 'Afwerkvorm', kleur: '#db2777' },
} as const
export type Fase = keyof typeof FASEN
export const FASE_CODES = Object.keys(FASEN) as Fase[]
export const isFase = (v: unknown): v is Fase => typeof v === 'string' && v in FASEN

/** Opbouw van de trainingsfiche: per onderdeel (Basics, Teamtactics...) of in carrousel (opwarming, tussenvorm, afwerkvorm) */
export type Opbouw = 'onderdelen' | 'carrousel'
/** Standaard carrousel van U6 tot en met U13; de trainer kan per training wisselen */
export function standaardOpbouw(leeftijdCode: string): Opbouw {
  const m = /U(\d+)/i.exec(leeftijdCode)
  return m && Number(m[1]) >= 6 && Number(m[1]) <= 13 ? 'carrousel' : 'onderdelen'
}
export const leesOpbouw = (v: unknown): Opbouw | '' => (v === 'carrousel' || v === 'onderdelen' ? v : '')

/** onderdeel: basics, teamtactics... (zie ONDERDELEN in opleiding.ts); leeg = geen. fase: enkel bij carrousel */
export type Blok = { oefeningId: string; titel: string; duur: number; notitie: string; onderdeel?: string; fase?: Fase }
export type Trainingsplan = {
  id: string
  activiteitId: string
  thema: string
  doel: string
  blokken: Blok[]
  evaluatie: string
  door: string
  /** leerdoelen die de trainer voor deze training koos */
  leerdoelIds: string[]
  /** leeg = nog niet gekozen (standaard volgens de leeftijd) */
  opbouw: Opbouw | ''
}

export function leesBlokken(tekst: unknown): Blok[] {
  try {
    const r = JSON.parse(String(tekst ?? '') || '[]')
    if (!Array.isArray(r)) return []
    return r
      .filter((b) => b && typeof b === 'object')
      .map((b) => ({
        oefeningId: String(b.oefeningId ?? ''),
        titel: String(b.titel ?? ''),
        duur: Math.max(0, Math.min(240, Math.round(Number(b.duur) || 0))),
        notitie: String(b.notitie ?? ''),
        ...(typeof b.onderdeel === 'string' && /^[a-z]{2,20}$/.test(b.onderdeel) ? { onderdeel: b.onderdeel } : {}),
        ...(isFase(b.fase) ? { fase: b.fase } : {}),
      }))
  } catch {
    return []
  }
}

export const totaleDuur = (blokken: Blok[]) => blokken.reduce((s, b) => s + b.duur, 0)

/** Minuten tussen twee uren UU:MM */
export function minutenTussen(start: string, einde: string) {
  const m = (u: string) => Number(u.slice(0, 2)) * 60 + Number(u.slice(3, 5))
  return Math.max(0, m(einde) - m(start))
}

export function verplaats<T>(lijst: T[], van: number, naar: number): T[] {
  if (naar < 0 || naar >= lijst.length || van === naar) return lijst
  const n = [...lijst]
  const [x] = n.splice(van, 1)
  n.splice(naar, 0, x)
  return n
}

// -------------------------------------------------------------- aanwezigheid

export const AANWEZIGHEID = ['aanwezig', 'afwezig', 'verontschuldigd', 'geblesseerd'] as const
export type Aanwezigheid = (typeof AANWEZIGHEID)[number]

/** Tellingen en percentage aanwezig (geblesseerd telt niet mee in het percentage) */
export function telAanwezig(statussen: (Aanwezigheid | '')[]) {
  const tel = Object.fromEntries(AANWEZIGHEID.map((a) => [a, 0])) as Record<Aanwezigheid, number>
  let open = 0
  for (const s of statussen) s ? tel[s]++ : open++
  const noemer = tel.aanwezig + tel.afwezig + tel.verontschuldigd
  return { ...tel, open, percentage: noemer ? Math.round((tel.aanwezig / noemer) * 100) : null }
}

/** Blok toevoegen: met een fase komt het na de laatste blok van dezelfde of een eerdere fase */
export function voegBlokToe(blokken: Blok[], nieuw: Blok): Blok[] {
  if (!nieuw.fase) return [...blokken, nieuw]
  const rang = FASE_CODES.indexOf(nieuw.fase)
  let na = -1
  blokken.forEach((b, i) => {
    if (!b.fase || FASE_CODES.indexOf(b.fase) <= rang) na = i
  })
  // geen blok uit een latere fase ervoor: gewoon achteraan als er niets later komt
  const n = [...blokken]
  n.splice(na + 1, 0, nieuw)
  return n
}
