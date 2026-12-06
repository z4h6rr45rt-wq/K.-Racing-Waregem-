// Performance en fysieke testing (module 10): zuivere functies, getest in performance.test.ts.
// Testen met meerdere pogingen (beste of gemiddelde telt), progressie per speler,
// rang binnen de eigen leeftijdscategorie (op basis van de eigen clubgegevens, geen externe normen)
// en trainingsbelasting met sessie-RPE (RPE x minuten).

export const CATEGORIEEN = ['snelheid', 'kracht', 'uithouding', 'wendbaarheid', 'coördinatie', 'techniek'] as const
export type Categorie = (typeof CATEGORIEEN)[number]
const isCategorie = (v: unknown): v is Categorie => (CATEGORIEEN as readonly unknown[]).includes(v)

export type Test = {
  id: string
  naam: string
  categorie: Categorie
  eenheid: string // s, cm, m, niveau, aantal...
  hogerBeter: boolean
  pogingen: number // 1..5
  telt: 'beste' | 'gemiddelde'
  decimalen: number
  uitleg: string
  actief: boolean
}

/** Resultaten: persoonId -> testId -> pogingen */
export type Resultaten = Record<string, Record<string, number[]>>

export type Testmoment = {
  id: string
  titel: string
  datum: string
  teamId: string
  testIds: string[]
  resultaten: Resultaten
  notitie: string
  door: string
}

/** Sessie-RPE per speler voor één training of wedstrijd */
export type Belasting = {
  id: string
  titel: string
  teamId: string
  datum: string
  duur: number // minuten
  activiteitId: string
  waarden: Record<string, number> // persoonId -> RPE 0..10
  door: string
}

const json = (v: unknown, standaard: unknown): unknown => {
  try {
    return typeof v === 'string' && v ? JSON.parse(v) : standaard
  } catch {
    return standaard
  }
}

export function leesTestOpties(v: Record<string, unknown>): Omit<Test, 'id' | 'naam' | 'uitleg' | 'actief'> {
  const pog = Math.round(Number(v.Pogingen))
  const dec = Math.round(Number(v.Decimalen))
  return {
    categorie: isCategorie(v.Categorie) ? v.Categorie : 'snelheid',
    eenheid: String(v.Eenheid ?? '').trim(),
    hogerBeter: v.HogerBeter === true || v.HogerBeter === 'true',
    pogingen: pog >= 1 && pog <= 5 ? pog : 1,
    telt: v.Telt === 'gemiddelde' ? 'gemiddelde' : 'beste',
    decimalen: dec >= 0 && dec <= 3 ? dec : 2,
  }
}

export function leesResultaten(v: unknown): Resultaten {
  const ruw = json(v, {})
  const uit: Resultaten = {}
  if (!ruw || typeof ruw !== 'object' || Array.isArray(ruw)) return uit
  for (const [p, tests] of Object.entries(ruw as Record<string, unknown>)) {
    if (!tests || typeof tests !== 'object' || Array.isArray(tests)) continue
    for (const [t, pogingen] of Object.entries(tests as Record<string, unknown>)) {
      const lijst = (Array.isArray(pogingen) ? pogingen : [pogingen]).map(Number).filter((x) => Number.isFinite(x) && x >= 0)
      if (lijst.length) (uit[p] ??= {})[t] = lijst
    }
  }
  return uit
}

export function leesWaarden(v: unknown): Record<string, number> {
  const ruw = json(v, {})
  const uit: Record<string, number> = {}
  if (ruw && typeof ruw === 'object' && !Array.isArray(ruw))
    for (const [k, x] of Object.entries(ruw)) {
      const n = Number(x)
      if (Number.isFinite(n) && n >= 0 && n <= 10) uit[k] = Math.round(n)
    }
  return uit
}

const rond = (x: number, d: number) => Math.round(x * 10 ** d) / 10 ** d

/** Score van een reeks pogingen volgens de test (beste of gemiddelde) */
export function score(t: Pick<Test, 'hogerBeter' | 'telt' | 'decimalen'>, pogingen: number[] | undefined): number | null {
  const p = (pogingen ?? []).filter((x) => Number.isFinite(x) && x > 0)
  if (!p.length) return null
  if (t.telt === 'gemiddelde') return rond(p.reduce((a, b) => a + b, 0) / p.length, t.decimalen)
  return t.hogerBeter ? Math.max(...p) : Math.min(...p)
}

/** Is a beter dan b voor deze test? */
export const beter = (t: Pick<Test, 'hogerBeter'>, a: number, b: number) => (t.hogerBeter ? a > b : a < b)

/** Verschil met vorige score, positief = vooruitgang (ongeacht de richting van de test) */
export function vooruitgang(t: Pick<Test, 'hogerBeter'>, nu: number | null, vorige: number | null): number | null {
  if (nu === null || vorige === null) return null
  return t.hogerBeter ? nu - vorige : vorige - nu
}

/**
 * Rang binnen een groep als percentiel (0-100, 100 = beste).
 * Gelijke scores krijgen hetzelfde percentiel. Null bij minder dan 3 scores.
 */
export function percentiel(t: Pick<Test, 'hogerBeter'>, waarde: number, groep: number[]): number | null {
  if (groep.length < 3) return null
  const slechter = groep.filter((x) => beter(t, waarde, x)).length
  const gelijk = groep.filter((x) => x === waarde).length
  return Math.round(((slechter + (gelijk - 1) / 2) / (groep.length - 1)) * 100)
}

/** Laatste score per speler voor een test, over alle testmomenten (voor de vergelijking binnen de leeftijd) */
export function laatsteScores(t: Test, momenten: Testmoment[], spelers: Set<string>): Map<string, number> {
  const uit = new Map<string, number>()
  for (const m of [...momenten].sort((a, b) => a.datum.localeCompare(b.datum)))
    for (const [p, r] of Object.entries(m.resultaten)) {
      if (!spelers.has(p)) continue
      const sc = score(t, r[t.id])
      if (sc !== null) uit.set(p, sc)
    }
  return uit
}

/** Verloop van een speler voor een test: [{datum, titel, score}] oud -> nieuw */
export function verloop(t: Test, momenten: Testmoment[], persoonId: string) {
  return momenten
    .filter((m) => m.testIds.includes(t.id))
    .sort((a, b) => a.datum.localeCompare(b.datum))
    .map((m) => ({ momentId: m.id, datum: m.datum, titel: m.titel, score: score(t, m.resultaten[persoonId]?.[t.id]) }))
    .filter((x) => x.score !== null) as { momentId: string; datum: string; titel: string; score: number }[]
}

// ----------------------------------------------------------- belasting

const dag = 864e5
const ms = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)))
/** Maandag van de week van d */
export function maandag(d: string): string {
  const t = ms(d)
  const wd = (new Date(t).getUTCDay() + 6) % 7
  return new Date(t - wd * dag).toISOString().slice(0, 10)
}

/** Sessiebelasting (RPE x minuten) per speler per week (sleutel = maandag) */
export function weekbelasting(lijst: Belasting[]): Map<string, Map<string, number>> {
  const uit = new Map<string, Map<string, number>>()
  for (const b of lijst)
    for (const [p, rpe] of Object.entries(b.waarden)) {
      const w = maandag(b.datum)
      const per = uit.get(p) ?? new Map<string, number>()
      per.set(w, (per.get(w) ?? 0) + rpe * b.duur)
      uit.set(p, per)
    }
  return uit
}

/**
 * Verhouding van de belasting van een week tegenover het gemiddelde van de 4 weken ervoor.
 * Null als er in die 4 weken niets geregistreerd is. Een sprong boven 1,5 is een signaal om op te letten.
 */
export function verhouding(per: Map<string, number> | undefined, week: string): number | null {
  if (!per) return null
  const vorige = [1, 2, 3, 4].map((i) => per.get(new Date(ms(week) - i * 7 * dag).toISOString().slice(0, 10)) ?? 0)
  const gem = vorige.reduce((a, b) => a + b, 0) / 4
  if (gem === 0) return null
  return Math.round(((per.get(week) ?? 0) / gem) * 100) / 100
}

export const SPRONG = 1.5

/** Testcatalogus om mee te starten (algemene tests, aanpasbaar door de club) */
export function standaardTests(): Omit<Test, 'id'>[] {
  const t = (naam: string, categorie: Categorie, eenheid: string, hogerBeter: boolean, pogingen: number, decimalen: number, uitleg: string): Omit<Test, 'id'> => ({
    naam, categorie, eenheid, hogerBeter, pogingen, telt: 'beste', decimalen, uitleg, actief: true,
  })
  return [
    t('Sprint 10 m', 'snelheid', 's', false, 2, 2, 'Staande start, tijd met fotocel of stopwatch.'),
    t('Sprint 30 m', 'snelheid', 's', false, 2, 2, 'Staande start.'),
    t('Verspringen uit stand', 'kracht', 'cm', true, 3, 0, 'Afzet met twee voeten, meten tot de hiel die het dichtst bij de lijn landt.'),
    t('Verticale sprong', 'kracht', 'cm', true, 3, 0, 'Sprong met armzwaai, hoogste reikhoogte min stahoogte.'),
    t('Slalom met bal', 'techniek', 's', false, 2, 2, 'Dribbel rond 6 kegels op 2 m en terug.'),
    t('Wendbaarheid (pendelloop 5-10-5)', 'wendbaarheid', 's', false, 2, 2, ''),
    { ...t('Intermitterende looptest', 'uithouding', 'm', true, 1, 0, 'Afgelegde afstand tot de speler het ritme niet meer haalt.'), telt: 'beste' },
  ]
}
