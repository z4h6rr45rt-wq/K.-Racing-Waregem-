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

// ------------------------------------------------------------------ schets

export const SCHETS_DELEN = ['rood', 'geel', 'kegel', 'bal', 'doel', 'loop', 'pass', 'dribbel'] as const
export type SchetsDeel = (typeof SCHETS_DELEN)[number]
export type SchetsItem = { t: SchetsDeel; x: number; y: number; x2?: number; y2?: number }
export const isPijl = (t: SchetsDeel) => t === 'loop' || t === 'pass' || t === 'dribbel'
export const SCHETS_B = 100 // breedte in schetseenheden
export const SCHETS_H = 64

/** Leest een bewaarde schets; ongeldige delen vallen weg */
export function leesSchets(tekst: unknown): SchetsItem[] {
  let ruw: unknown
  try {
    ruw = JSON.parse(String(tekst ?? '') || '[]')
  } catch {
    return []
  }
  if (!Array.isArray(ruw)) return []
  const binnen = (v: unknown, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max
  return ruw
    .filter((i): i is SchetsItem => {
      if (!i || typeof i !== 'object') return false
      const o = i as SchetsItem
      if (!(SCHETS_DELEN as readonly string[]).includes(o.t) || !binnen(o.x, SCHETS_B) || !binnen(o.y, SCHETS_H)) return false
      return !isPijl(o.t) || (binnen(o.x2, SCHETS_B) && binnen(o.y2, SCHETS_H))
    })
    .slice(0, 300)
    .map((o) => (isPijl(o.t) ? { t: o.t, x: o.x, y: o.y, x2: o.x2, y2: o.y2 } : { t: o.t, x: o.x, y: o.y }))
}

export const schetsNaarTekst = (items: SchetsItem[]) =>
  JSON.stringify(items.map((i) => Object.fromEntries(Object.entries(i).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 10) / 10 : v]))))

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
  schets: SchetsItem[]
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

export type Blok = { oefeningId: string; titel: string; duur: number; notitie: string }
export type Trainingsplan = {
  id: string
  activiteitId: string
  thema: string
  doel: string
  blokken: Blok[]
  evaluatie: string
  door: string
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
