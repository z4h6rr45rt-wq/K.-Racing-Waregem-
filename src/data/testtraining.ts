// Testtrainingen van externe spelers (scouting en rekrutering): zuivere functies, getest in testtraining.test.ts.
// Een speler of speelster mag 3 keer gratis meetrainen. Een veldspeler test telkens bij de groep,
// een keeper 2 keer bij de keeperstrainers en 1 keer bij de groep.
// Na elke testtraining geven de trainers binnen 24 uur feedback; de TVJO en de hoofdscout (recht G) lezen ze.
// Deze lijsten staan in de map Gegevens: de trainers moeten ze kunnen lezen en invullen.
// Daarom staan er enkel naam, geboortejaar, positie en club van de speler in, geen contactgegevens.

import { plusDagen } from './planning'
import { RUBRIEKEN, type Rubriek } from './scouting'

export const GRATIS_TESTS = 3
export const TEST_SOORTEN = ['groep', 'keepers'] as const
export type TestSoort = (typeof TEST_SOORTEN)[number]
export const TEST_SOORT_NAAM: Record<TestSoort, string> = { groep: 'bij de groep', keepers: 'bij de keeperstrainers' }
export const TEST_STATUSSEN = ['gepland', 'gedaan', 'afgezegd', 'niet gekomen'] as const
export type TestStatus = (typeof TEST_STATUSSEN)[number]
export const FEEDBACK_ADVIEZEN = ['aanraden', 'twijfel', 'niet aanraden'] as const
export type FeedbackAdvies = (typeof FEEDBACK_ADVIEZEN)[number]
/** Binnen hoeveel uur na de start van de testtraining de feedback er moet zijn */
export const FEEDBACK_UREN = 24

export type Testtraining = {
  id: string
  spelerId: string // fiche in RO_ScoutingSpelers
  spelerNaam: string
  geboortejaar: number | null
  positie: string
  club: string
  soort: TestSoort
  datum: string
  start: string // UU:MM
  teamId: string
  activiteitId: string // training in de planning, als gekozen
  plaats: string
  trainers: string[] // e-mails van wie feedback geeft
  status: TestStatus
  notitie: string
  door: string
}

export type Feedback = {
  id: string
  testId: string
  spelerId: string
  door: string
  op: string // JJJJ-MM-DDTUU:MM
  scores: Partial<Record<Rubriek, number>>
  advies: FeedbackAdvies
  sterktes: string
  werkpunten: string
  opmerking: string
}

export const leesTestSoort = (v: unknown): TestSoort => (v === 'keepers' ? 'keepers' : 'groep')
export const leesTestStatus = (v: unknown): TestStatus => ((TEST_STATUSSEN as readonly unknown[]).includes(v) ? (v as TestStatus) : 'gepland')
export const leesFeedbackAdvies = (v: unknown): FeedbackAdvies => ((FEEDBACK_ADVIEZEN as readonly unknown[]).includes(v) ? (v as FeedbackAdvies) : 'twijfel')
export const leesLijst = (v: unknown) => String(v ?? '').split(',').map((x) => x.trim()).filter(Boolean)

const zelfde = (a: string, b: string) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase()
export const isKeeper = (positie: string) => positie === 'doelman'

/** Het vaste plan van de gratis testtrainingen */
export const testPlan = (keeper: boolean): TestSoort[] => (keeper ? ['keepers', 'keepers', 'groep'] : ['groep', 'groep', 'groep'])
/** Een afgezegde testtraining telt niet mee; een gemiste wel (de speler kwam niet opdagen) */
export const telt = (t: Pick<Testtraining, 'status'>) => t.status !== 'afgezegd'
const opTijd = (a: Pick<Testtraining, 'datum' | 'start'>, b: Pick<Testtraining, 'datum' | 'start'>) => (a.datum + a.start).localeCompare(b.datum + b.start)

/** De testtrainingen van een speler, in volgorde */
export const testsVan = <T extends Pick<Testtraining, 'spelerId' | 'datum' | 'start'>>(spelerId: string, tests: T[]) => tests.filter((t) => t.spelerId === spelerId).sort(opTijd)

/** Welke soorten testtraining nog openstaan (bv. ['keepers', 'groep']) */
export function nogTeDoen(tests: Pick<Testtraining, 'soort' | 'status'>[], keeper: boolean): TestSoort[] {
  const rest = [...testPlan(keeper)]
  for (const t of tests.filter(telt)) {
    const i = rest.indexOf(t.soort)
    if (i >= 0) rest.splice(i, 1)
    else rest.pop() // een test van een andere soort neemt toch een gratis beurt
  }
  return rest
}

/** Waarom deze testtraining niet gepland kan worden, of null */
export function magPlannen(tests: Pick<Testtraining, 'soort' | 'status'>[], keeper: boolean, soort: TestSoort): string | null {
  const rest = nogTeDoen(tests, keeper)
  if (!rest.length) return `De ${GRATIS_TESTS} gratis testtrainingen zijn opgebruikt. Wil de speler verder meetrainen, dan moet hij of zij eerst aansluiten.`
  if (!rest.includes(soort))
    return keeper
      ? `Een keeper test 2 keer bij de keeperstrainers en 1 keer bij de groep. Nog te doen: ${rest.map((x) => TEST_SOORT_NAAM[x]).join(' en ')}.`
      : 'Een veldspeler test altijd bij de groep.'
  return null
}

/** Volgnummer van de testtraining (1, 2 of 3) onder de testtrainingen die meetellen; 0 als ze niet meetelt */
export function nummer(t: Testtraining, alle: Testtraining[]): number {
  if (!telt(t)) return 0
  return testsVan(t.spelerId, alle).filter(telt).findIndex((x) => x.id === t.id) + 1
}

/** Uiterste moment voor de feedback: 24 uur na de start (zonder uur: 24 uur na 21:00) */
export const feedbackTegen = (t: Pick<Testtraining, 'datum' | 'start'>) => `${plusDagen(t.datum, 1)}T${t.start || '21:00'}`
export const begonnen = (t: Pick<Testtraining, 'datum' | 'start'>, nu: string) => nu >= `${t.datum}T${t.start || '00:00'}`

export type FeedbackStand = 'niet nodig' | 'nog niet' | 'open' | 'te laat' | 'gegeven'

/** Stand van de feedback van één trainer voor één testtraining */
export function feedbackStand(t: Testtraining, trainer: string, feedback: Pick<Feedback, 'testId' | 'door'>[], nu: string): FeedbackStand {
  if (t.status === 'afgezegd' || t.status === 'niet gekomen') return 'niet nodig'
  if (feedback.some((f) => f.testId === t.id && zelfde(f.door, trainer))) return 'gegeven'
  if (!begonnen(t, nu)) return 'nog niet'
  return nu <= feedbackTegen(t) ? 'open' : 'te laat'
}

/** Stand voor de hele testtraining: de slechtste van alle trainers */
export function standTest(t: Testtraining, feedback: Pick<Feedback, 'testId' | 'door'>[], nu: string): FeedbackStand {
  const per = t.trainers.map((x) => feedbackStand(t, x, feedback, nu))
  for (const s of ['te laat', 'open', 'nog niet', 'gegeven'] as const) if (per.includes(s)) return s
  if (t.status === 'afgezegd' || t.status === 'niet gekomen') return 'niet nodig'
  return feedback.some((f) => f.testId === t.id) ? 'gegeven' : begonnen(t, nu) ? 'open' : 'nog niet'
}

/** Testtrainingen waarvoor deze trainer nog feedback moet geven (open of te laat) */
export function mijnOpenFeedback(tests: Testtraining[], email: string, feedback: Feedback[], nu: string) {
  return tests
    .filter((t) => t.trainers.some((x) => zelfde(x, email)))
    .map((t) => ({ test: t, stand: feedbackStand(t, email, feedback, nu) }))
    .filter((x) => x.stand === 'open' || x.stand === 'te laat')
    .sort((a, b) => opTijd(a.test, b.test))
}

/** Komende testtrainingen voor deze trainer: waar hij feedback geeft of bij een eigen team */
export function mijnKomende(tests: Testtraining[], email: string, teamIds: string[], vandaag: string, dagen = 7) {
  const tot = plusDagen(vandaag, dagen)
  return tests
    .filter((t) => t.status === 'gepland' && t.datum >= vandaag && t.datum <= tot && (t.trainers.some((x) => zelfde(x, email)) || teamIds.includes(t.teamId)))
    .sort(opTijd)
}

/** Feedback lezen: TVJO, hoofdscout en coördinator (recht G) alles, een trainer zijn eigen feedback */
export const magFeedbackZien = (f: Pick<Feedback, 'door'>, r: { email: string; coordinator: boolean }) => r.coordinator || zelfde(f.door, r.email)

export type StafLid = { email: string; rolCodes: Set<string>; teamIds: Set<string> }
/** Voorstel van trainers die feedback geven: de trainers van het team, of de keeperstrainers */
export function standaardTrainers(soort: TestSoort, teamId: string, staf: StafLid[]): string[] {
  if (soort === 'keepers') {
    const keepers = staf.filter((x) => x.rolCodes.has('keeperstrainer'))
    const vanTeam = keepers.filter((x) => x.teamIds.has(teamId))
    return (vanTeam.length ? vanTeam : keepers).map((x) => x.email)
  }
  return staf.filter((x) => (x.rolCodes.has('hoofdtrainer') || x.rolCodes.has('assistent_trainer')) && x.teamIds.has(teamId)).map((x) => x.email)
}

/** Gemiddelde scores en adviezen over alle feedback van een speler */
export function feedbackSamen(feedback: Pick<Feedback, 'scores' | 'advies'>[]) {
  const per: Partial<Record<Rubriek, number>> = {}
  for (const r of RUBRIEKEN) {
    const w = feedback.map((f) => f.scores[r]).filter((x): x is number => typeof x === 'number')
    if (w.length) per[r] = Math.round((w.reduce((a, b) => a + b, 0) / w.length) * 10) / 10
  }
  const adviezen = Object.fromEntries(FEEDBACK_ADVIEZEN.map((a) => [a, feedback.filter((f) => f.advies === a).length])) as Record<FeedbackAdvies, number>
  return { per, adviezen, aantal: feedback.length }
}

/** Nu als lokale tijd JJJJ-MM-DDTUU:MM */
export function nuLokaal(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}
