// Wedstrijdmanagement (module 07): zuivere functies, getest in wedstrijd.test.ts.
// Een wedstrijdfiche hangt aan een activiteit van soort wedstrijd of tornooi.

export const SPELVORMEN = {
  '2v2': { naam: '2 tegen 2', spelers: 2 },
  '3v3': { naam: '3 tegen 3', spelers: 3 },
  '5v5': { naam: '5 tegen 5', spelers: 5 },
  '8v8': { naam: '8 tegen 8', spelers: 8 },
  '11v11': { naam: '11 tegen 11', spelers: 11 },
} as const
export type Spelvorm = keyof typeof SPELVORMEN

/** Formaties als gegevens: keeper + linies van achter naar voor */
export const FORMATIES: Record<Spelvorm, string[]> = {
  '2v2': ['1-1'],
  '3v3': ['1-2', '2-1'],
  '5v5': ['1-2-1-1', '1-1-2-1', '1-2-2'],
  '8v8': ['1-3-3-1', '1-2-3-2', '1-3-2-2', '1-2-4-1'],
  '11v11': ['1-4-3-3', '1-4-4-2', '1-4-2-3-1', '1-3-4-3', '1-3-5-2'],
}

/** Standaard spelvorm per leeftijd (aanpasbaar per wedstrijd) */
export function spelvormVoor(leeftijdCode: string): Spelvorm {
  const n = Number(leeftijdCode.replace(/\D/g, '')) || 99
  if (n <= 7) return '3v3'
  if (n <= 9) return '5v5'
  if (n <= 13) return '8v8'
  return '11v11'
}

/** Standaard speelduur in minuten per leeftijd (aanpasbaar per wedstrijd) */
export function speelduurVoor(leeftijdCode: string): number {
  const n = Number(leeftijdCode.replace(/\D/g, '')) || 99
  if (n <= 9) return 50
  if (n <= 11) return 60
  if (n <= 13) return 70
  if (n <= 15) return 80
  return 90
}

export type Positie = { code: string; naam: string; x: number; y: number }

const LINIENAAM = (i: number, n: number) => (n === 1 ? 'Veldspeler' : i === 0 ? 'Verdediger' : i === n - 1 ? 'Aanvaller' : 'Middenvelder')
const LINIEKORT = (i: number, n: number) => (n === 1 ? 'S' : i === 0 ? 'V' : i === n - 1 ? 'A' : 'M')

/** Posities van een formatie op een veld van 100 x 100 (eigen doel onderaan) */
export function posities(formatie: string): Positie[] {
  const delen = formatie.split('-').map(Number).filter((x) => x > 0)
  if (!delen.length) return []
  const [, ...linies] = delen
  const uit: Positie[] = [{ code: 'K', naam: 'Keeper', x: 50, y: 92 }]
  linies.forEach((aantal, i) => {
    const y = linies.length === 1 ? 50 : 74 - (i * 56) / (linies.length - 1)
    for (let k = 0; k < aantal; k++) {
      const kort = LINIEKORT(i, linies.length) + (linies.filter((_, j) => j < i && LINIEKORT(j, linies.length) === LINIEKORT(i, linies.length)).reduce((t, x) => t + x, 0) + k + 1)
      uit.push({ code: kort, naam: `${LINIENAAM(i, linies.length)} ${k + 1}`, x: Math.round(((k + 1) * 100) / (aantal + 1)), y: Math.round(y) })
    }
  })
  return uit
}

export const GEBEURTENISSEN = ['doelpunt', 'tegendoelpunt', 'wissel', 'geel', 'rood'] as const
export type GebeurtenisSoort = (typeof GEBEURTENISSEN)[number]
export type Gebeurtenis = {
  id: string
  minuut: number
  soort: GebeurtenisSoort
  persoonId: string // doelpunt: maker; wissel: speler die eruit gaat; kaart: speler
  ander: string // doelpunt: assist; wissel: speler die erin komt
}

export type Wedstrijd = {
  id: string
  activiteitId: string
  spelvorm: Spelvorm
  formatie: string
  speelduur: number
  selectie: string[]
  opstelling: Record<string, string> // positiecode -> persoonId
  kapitein: string
  gebeurtenissen: Gebeurtenis[]
  minuten: Record<string, number> // handmatige correcties van de speelminuten
  verslag: string
  status: 'voorbereiding' | 'gespeeld'
  door: string
}

export const isSpelvorm = (v: unknown): v is Spelvorm => typeof v === 'string' && v in SPELVORMEN

export function leesGebeurtenissen(v: unknown): Gebeurtenis[] {
  let ruw: unknown = []
  try {
    ruw = typeof v === 'string' && v ? JSON.parse(v) : []
  } catch {
    ruw = []
  }
  if (!Array.isArray(ruw)) return []
  return ruw
    .filter((g): g is Record<string, unknown> => !!g && typeof g === 'object' && (GEBEURTENISSEN as readonly unknown[]).includes((g as Record<string, unknown>).soort))
    .map((g, i) => ({
      id: String(g.id ?? `g${i}`),
      minuut: Math.max(0, Math.round(Number(g.minuut) || 0)),
      soort: g.soort as GebeurtenisSoort,
      persoonId: String(g.persoonId ?? ''),
      ander: String(g.ander ?? ''),
    }))
}

export function leesRecord<T>(v: unknown, ok: (x: unknown) => x is T): Record<string, T> {
  let ruw: unknown = {}
  try {
    ruw = typeof v === 'string' && v ? JSON.parse(v) : {}
  } catch {
    ruw = {}
  }
  const uit: Record<string, T> = {}
  if (ruw && typeof ruw === 'object' && !Array.isArray(ruw)) for (const [k, x] of Object.entries(ruw)) if (ok(x)) uit[k] = x
  return uit
}

export const sorteerGebeurtenissen = (g: Gebeurtenis[]) => [...g].sort((a, b) => a.minuut - b.minuut)

/** Score uit de gebeurtenissen: [voor, tegen] */
export function score(g: Gebeurtenis[]): [number, number] {
  return [g.filter((x) => x.soort === 'doelpunt').length, g.filter((x) => x.soort === 'tegendoelpunt').length]
}

/** Uitslag vanuit het standpunt van de club */
export function uitslag(g: Gebeurtenis[]): 'winst' | 'gelijk' | 'verlies' {
  const [v, t] = score(g)
  return v > t ? 'winst' : v < t ? 'verlies' : 'gelijk'
}

/**
 * Speelminuten berekend uit de opstelling, de wissels en rode kaarten.
 * Basisspelers spelen vanaf minuut 0; een wissel stopt de ene en start de andere.
 * Handmatige correcties (w.minuten) gaan voor.
 */
export function speelminuten(w: Pick<Wedstrijd, 'opstelling' | 'gebeurtenissen' | 'speelduur' | 'minuten' | 'selectie'>): Record<string, number> {
  const duur = Math.max(0, w.speelduur)
  const opVeld = new Map<string, number>() // persoonId -> sinds minuut
  for (const p of Object.values(w.opstelling)) if (p) opVeld.set(p, 0)
  const totaal: Record<string, number> = {}
  const stop = (p: string, m: number) => {
    const van = opVeld.get(p)
    if (van === undefined) return
    totaal[p] = (totaal[p] ?? 0) + Math.max(0, Math.min(m, duur) - van)
    opVeld.delete(p)
  }
  for (const g of sorteerGebeurtenissen(w.gebeurtenissen)) {
    const m = Math.min(g.minuut, duur)
    if (g.soort === 'wissel') {
      if (g.persoonId) stop(g.persoonId, m)
      if (g.ander && !opVeld.has(g.ander)) opVeld.set(g.ander, m)
    } else if (g.soort === 'rood' && g.persoonId) stop(g.persoonId, m)
  }
  for (const p of [...opVeld.keys()]) stop(p, duur)
  const uit: Record<string, number> = {}
  for (const p of w.selectie) uit[p] = w.minuten[p] ?? totaal[p] ?? 0
  return uit
}

/** Wie staat er nu op het veld (na alle gebeurtenissen tot en met minuut m) */
export function opHetVeld(w: Pick<Wedstrijd, 'opstelling' | 'gebeurtenissen'>, m = Infinity): Set<string> {
  const veld = new Set(Object.values(w.opstelling).filter(Boolean))
  for (const g of sorteerGebeurtenissen(w.gebeurtenissen)) {
    if (g.minuut > m) break
    if (g.soort === 'wissel') {
      if (g.persoonId) veld.delete(g.persoonId)
      if (g.ander) veld.add(g.ander)
    } else if (g.soort === 'rood' && g.persoonId) veld.delete(g.persoonId)
  }
  return veld
}

export type Speeltijd = {
  persoonId: string
  selecties: number
  basis: number
  minuten: number
  mogelijk: number
  doelpunten: number
  assists: number
  geel: number
  rood: number
}

/**
 * Speeltijd per speler over meerdere gespeelde wedstrijden.
 * "mogelijk" telt de speelduur van alle wedstrijden waarvoor de speler in de kern zat.
 */
export function speeltijdOverzicht(wedstrijden: Wedstrijd[], kern: string[]): Speeltijd[] {
  const rij = new Map<string, Speeltijd>(
    kern.map((p) => [p, { persoonId: p, selecties: 0, basis: 0, minuten: 0, mogelijk: 0, doelpunten: 0, assists: 0, geel: 0, rood: 0 }]),
  )
  for (const w of wedstrijden.filter((x) => x.status === 'gespeeld')) {
    const min = speelminuten(w)
    const basis = new Set(Object.values(w.opstelling))
    for (const r of rij.values()) {
      r.mogelijk += w.speelduur
      if (w.selectie.includes(r.persoonId)) r.selecties++
      if (basis.has(r.persoonId)) r.basis++
      r.minuten += min[r.persoonId] ?? 0
    }
    for (const g of w.gebeurtenissen) {
      const r = rij.get(g.persoonId)
      if (g.soort === 'doelpunt') {
        if (r) r.doelpunten++
        const a = rij.get(g.ander)
        if (a) a.assists++
      }
      if (g.soort === 'geel' && r) r.geel++
      if (g.soort === 'rood' && r) r.rood++
    }
  }
  return [...rij.values()]
}

export const procent = (deel: number, geheel: number) => (geheel > 0 ? Math.round((deel * 100) / geheel) : 0)
