// Wedstrijdmanagement: zuivere functies (getest in wedstrijden.test.ts).
// Eén wedstrijdfiche per wedstrijd uit de planning: selectie, opstelling,
// gebeurtenissen (doelpunten, kaarten, wissels), uitslag en verslag.

// ------------------------------------------------------------------ typen

/** Waarom een speler van het team niet in de selectie zit */
export const AFWEZIG = ['geblesseerd', 'ziek', 'afwezig', 'geschorst', 'niet geselecteerd'] as const
export type Afwezig = (typeof AFWEZIG)[number]

export const SOORTEN_GEBEURTENIS = ['doelpunt', 'wissel', 'geel', 'rood'] as const
export type SoortGebeurtenis = (typeof SOORTEN_GEBEURTENIS)[number]

/** persoonId = de speler (bij een wissel: de speler die eruit gaat); inId = wie erin komt; assistId bij een doelpunt */
export type Gebeurtenis = { minuut: number; soort: SoortGebeurtenis; persoonId: string; inId?: string; assistId?: string }

export type Fiche = {
  id: string
  activiteitId: string
  /** geselecteerde spelers (persoonId) */
  selectie: string[]
  /** spelers van het team die niet meegaan, met reden */
  afwezig: Record<string, Afwezig>
  formatie: string
  /** plaats in de opstelling (bv. "K", "1"...) -> persoonId */
  opstelling: Record<string, string>
  gebeurtenissen: Gebeurtenis[]
  scoreVoor: number | null
  scoreTegen: number | null
  duur: number
  verslag: string
  door: string
}

// ------------------------------------------------------- formaat en opstelling

/** Spelvorm volgens leeftijd (Belgisch jeugdvoetbal): 2v2/3v3 tot U7, 5v5 U8-U9, 8v8 U10-U13, 11v11 vanaf U14 */
export function spelersOpVeld(leeftijdCode: string | null | undefined): 3 | 5 | 8 | 11 {
  const n = Number(String(leeftijdCode ?? '').replace(/\D/g, ''))
  if (!n) return 11
  if (n <= 7) return 3
  if (n <= 9) return 5
  if (n <= 13) return 8
  return 11
}

/** Standaard wedstrijdduur in minuten (aanpasbaar per wedstrijd) */
export function standaardDuur(leeftijdCode: string | null | undefined): number {
  const n = Number(String(leeftijdCode ?? '').replace(/\D/g, ''))
  if (!n) return 90
  if (n <= 9) return 50
  if (n <= 13) return 60
  if (n <= 15) return 70
  if (n <= 17) return 80
  return 90
}

/** Een plaats op het veld: x van links naar rechts, y van eigen doel (100) naar het doel van de tegenstander (0), in % */
export type Plaats = { id: string; label: string; x: number; y: number }

const lijn = (n: number, y: number, start: number, labels: string[]): Plaats[] =>
  Array.from({ length: n }, (_, i) => ({ id: String(start + i), label: labels[i] ?? '', x: Math.round(((i + 1) / (n + 1)) * 100), y }))

/** Bouwt de plaatsen van een formatie als "4-3-3": keeper + lijnen van achter naar voor */
function bouw(formatie: string, keeper: boolean): Plaats[] {
  const lijnen = formatie.split('-').map(Number)
  const plaatsen: Plaats[] = keeper ? [{ id: 'K', label: 'K', x: 50, y: 90 }] : []
  const labels = (n: number, i: number) => {
    if (i === 0) return n === 1 ? ['V'] : n === 2 ? ['LV', 'RV'] : n === 3 ? ['LV', 'CV', 'RV'] : n === 4 ? ['LB', 'CV', 'CV', 'RB'] : ['LB', 'CV', 'CV', 'CV', 'RB']
    if (i === lijnen.length - 1) return n === 1 ? ['SP'] : n === 2 ? ['SP', 'SP'] : ['LF', 'SP', 'RF']
    return n === 1 ? ['M'] : n === 2 ? ['M', 'M'] : n === 3 ? ['LM', 'CM', 'RM'] : n === 4 ? ['LM', 'CM', 'CM', 'RM'] : ['LM', 'CM', 'CM', 'CM', 'RM']
  }
  let nr = 1
  lijnen.forEach((n, i) => {
    const y = Math.round(keeper ? 72 - (i * 58) / Math.max(1, lijnen.length - 1) : 80 - (i * 62) / Math.max(1, lijnen.length - 1))
    plaatsen.push(...lijn(n, lijnen.length === 1 ? 45 : y, nr, labels(n, i)))
    nr += n
  })
  return plaatsen
}

export const FORMATIES: Record<3 | 5 | 8 | 11, string[]> = {
  3: ['1-2', '2-1'],
  5: ['2-2', '1-2-1'],
  8: ['3-3-1', '2-3-2', '3-2-2'],
  11: ['4-3-3', '4-4-2', '3-5-2', '4-2-3-1'],
}

export function plaatsen(formatie: string, opVeld: 3 | 5 | 8 | 11): Plaats[] {
  const geldig = FORMATIES[opVeld].includes(formatie) ? formatie : FORMATIES[opVeld][0]
  return bouw(geldig, opVeld !== 3)
}

// ------------------------------------------------------------ speelminuten

/**
 * Speelminuten per speler voor één wedstrijd. Basisspelers staan op het veld vanaf minuut 0.
 * Een wissel haalt persoonId eraf en zet inId erop (doorlopende wissels kunnen herhaald worden).
 * Een rode kaart haalt de speler definitief van het veld.
 */
export function speelminuten(f: Pick<Fiche, 'opstelling' | 'gebeurtenissen' | 'duur'>): Map<string, number> {
  const duur = Math.max(0, f.duur)
  const opVeld = new Map<string, number>() // persoonId -> minuut erin
  const min = new Map<string, number>()
  const plus = (p: string, m: number) => min.set(p, (min.get(p) ?? 0) + m)
  for (const p of Object.values(f.opstelling)) if (p) opVeld.set(p, 0)
  const klem = (m: number) => Math.max(0, Math.min(duur, Math.round(m)))
  const lijst = f.gebeurtenissen
    .filter((g) => g.soort === 'wissel' || g.soort === 'rood')
    .map((g, i) => ({ g, i }))
    .sort((a, b) => a.g.minuut - b.g.minuut || a.i - b.i)
  for (const { g } of lijst) {
    const m = klem(g.minuut)
    if (opVeld.has(g.persoonId)) {
      plus(g.persoonId, m - opVeld.get(g.persoonId)!)
      opVeld.delete(g.persoonId)
    }
    if (g.soort === 'wissel' && g.inId && !opVeld.has(g.inId)) opVeld.set(g.inId, m)
  }
  for (const [p, van] of opVeld) plus(p, duur - van)
  for (const p of Object.values(f.opstelling)) if (p && !min.has(p)) min.set(p, 0)
  return min
}

/** Score volgens de gebeurtenissen (enkel onze doelpunten) */
export const doelpunten = (f: Pick<Fiche, 'gebeurtenissen'>) => f.gebeurtenissen.filter((g) => g.soort === 'doelpunt').length

export type Uitslag = 'gewonnen' | 'gelijk' | 'verloren'
export function uitslag(f: Pick<Fiche, 'scoreVoor' | 'scoreTegen'>): Uitslag | null {
  if (f.scoreVoor === null || f.scoreTegen === null) return null
  return f.scoreVoor > f.scoreTegen ? 'gewonnen' : f.scoreVoor < f.scoreTegen ? 'verloren' : 'gelijk'
}

/** Controles vóór het bewaren; geeft waarschuwingen (geen harde fouten) */
export function controleer(f: Fiche, opVeld: number): string[] {
  const w: string[] = []
  const basis = Object.values(f.opstelling).filter(Boolean)
  if (new Set(basis).size !== basis.length) w.push('Een speler staat meer dan eens in de opstelling.')
  if (basis.some((p) => !f.selectie.includes(p))) w.push('Er staat een speler in de opstelling die niet in de selectie zit.')
  if (basis.length > 0 && basis.length < opVeld) w.push(`De opstelling telt ${basis.length} van de ${opVeld} spelers.`)
  if (f.scoreVoor !== null && doelpunten(f) > f.scoreVoor) w.push('Er zijn meer doelpuntenmakers ingevuld dan doelpunten in de uitslag.')
  if (f.gebeurtenissen.some((g) => g.minuut < 0 || g.minuut > f.duur)) w.push(`Een minuut ligt buiten de wedstrijdduur (0–${f.duur}).`)
  return w
}

// --------------------------------------------------------------- seizoen

export type Statistiek = {
  persoonId: string
  wedstrijden: number // in de selectie
  basis: number
  minuten: number
  mogelijk: number // minuten van de wedstrijden waarvoor de speler geselecteerd was
  doelpunten: number
  assists: number
  geel: number
  rood: number
}

/** Optelling per speler over de gespeelde wedstrijden (met ingevulde opstelling of uitslag) */
export function seizoensoverzicht(fiches: Fiche[], spelers: string[]): Statistiek[] {
  const st = new Map<string, Statistiek>()
  const van = (p: string) => {
    if (!st.has(p)) st.set(p, { persoonId: p, wedstrijden: 0, basis: 0, minuten: 0, mogelijk: 0, doelpunten: 0, assists: 0, geel: 0, rood: 0 })
    return st.get(p)!
  }
  for (const p of spelers) van(p)
  for (const f of fiches.filter(gespeeld)) {
    const min = speelminuten(f)
    const basis = new Set(Object.values(f.opstelling).filter(Boolean))
    for (const p of f.selectie) {
      const x = van(p)
      x.wedstrijden++
      x.mogelijk += f.duur
      x.minuten += min.get(p) ?? 0
      if (basis.has(p)) x.basis++
    }
    for (const g of f.gebeurtenissen) {
      if (g.soort === 'doelpunt') {
        van(g.persoonId).doelpunten++
        if (g.assistId) van(g.assistId).assists++
      }
      if (g.soort === 'geel') van(g.persoonId).geel++
      if (g.soort === 'rood') van(g.persoonId).rood++
    }
  }
  return [...st.values()]
}

/** Een wedstrijd telt als gespeeld zodra er een uitslag of opstelling is */
export const gespeeld = (f: Pick<Fiche, 'scoreVoor' | 'opstelling'>) =>
  f.scoreVoor !== null || Object.values(f.opstelling).some(Boolean)

// ------------------------------------------------------------- inlezen

const getal = (v: unknown, max: number) => {
  const n = Math.round(Number(v))
  return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0
}
const json = (t: unknown, leeg: unknown) => {
  try {
    return JSON.parse(String(t ?? '') || 'null') ?? leeg
  } catch {
    return leeg
  }
}
const id = (v: unknown) => (typeof v === 'string' && v.length > 0 && v.length < 80 ? v : '')

export function leesSelectie(t: unknown): string[] {
  const r = json(t, [])
  return Array.isArray(r) ? [...new Set(r.map(id).filter(Boolean))] : []
}

export function leesAfwezig(t: unknown): Record<string, Afwezig> {
  const r = json(t, {})
  const uit: Record<string, Afwezig> = {}
  if (r && typeof r === 'object' && !Array.isArray(r))
    for (const [k, v] of Object.entries(r)) if (id(k) && (AFWEZIG as readonly unknown[]).includes(v)) uit[k] = v as Afwezig
  return uit
}

export function leesOpstelling(t: unknown): Record<string, string> {
  const r = json(t, {})
  const uit: Record<string, string> = {}
  if (r && typeof r === 'object' && !Array.isArray(r))
    for (const [k, v] of Object.entries(r)) if (/^(K|\d{1,2})$/.test(k) && id(v)) uit[k] = v as string
  return uit
}

export function leesGebeurtenissen(t: unknown): Gebeurtenis[] {
  const r = json(t, [])
  if (!Array.isArray(r)) return []
  return r
    .filter((g) => g && typeof g === 'object' && (SOORTEN_GEBEURTENIS as readonly unknown[]).includes(g.soort) && id(g.persoonId))
    .map((g) => ({
      minuut: getal(g.minuut, 200),
      soort: g.soort as SoortGebeurtenis,
      persoonId: g.persoonId as string,
      ...(id(g.inId) ? { inId: g.inId as string } : {}),
      ...(id(g.assistId) ? { assistId: g.assistId as string } : {}),
    }))
}

export const leesScore = (v: unknown) => (v === null || v === undefined || v === '' ? null : getal(v, 99))
export const leesDuur = (v: unknown, standaard: number) => (v === null || v === undefined || v === '' ? standaard : getal(v, 200) || standaard)
