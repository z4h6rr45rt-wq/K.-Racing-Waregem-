// Trainersevaluatie (module 26): ontwikkelingsgericht evalueren van trainers.
// Werkstroom: aangemaakt (enkel de evaluator) -> zelfevaluatie (gevraagd aan de trainer, of overgeslagen) -> observatie -> gesprek -> afspraken -> akkoord -> (opvolging bij de volgende evaluatie).
// Geen ranglijsten of vergelijkingen tussen trainers. Zuivere functies, getest in trainersevaluatie.test.ts.
// De inhoud (schaal, competenties, niveaus, spelvormen) komt van de club via Templatebeheer, niet uit de code.

import { plusDagen } from './planning'

// ------------------------------------------------------------ template

export type Niveau = { nummer: 1 | 2 | 3 | 4; naam: string; omschrijving: string }
export type Competentie = { id: string; nummer: number; titel: string; criteria: string; niveaus: [string, string, string, string]; actief: boolean }
export type Spelvorm = { id: string; naam: string; diploma: string; accentInhoud: string; accentWedstrijd: string; leeftijden: string[] }
export type Werking = { id: string; naam: string; leeftijden: string[] }
/** Open tekstblok na de competenties (bv. feedback of samenvatting); wie het invult, kiest de beheerder */
export type Invuller = 'evaluator' | 'trainer'
export const INVULLERS: Record<Invuller, string> = { evaluator: 'de evaluator', trainer: 'de trainer' }
export type Tekstblok = { id: string; nummer: number; titel: string; uitleg: string; invuller: Invuller; actief: boolean }
export const leesInvuller = (v: unknown): Invuller => (v === 'trainer' ? 'trainer' : 'evaluator')

/** Lege schaal: de club vult de namen en omschrijvingen in */
export const LEGE_SCHAAL: Niveau[] = [1, 2, 3, 4].map((n) => ({ nummer: n as Niveau['nummer'], naam: String(n), omschrijving: '' }))

export const leesLeeftijden = (v: unknown) => String(v ?? '').split(',').map((x) => x.trim()).filter(Boolean)

export function leesNiveaus(v: unknown): [string, string, string, string] {
  let ruw: unknown = []
  try {
    ruw = typeof v === 'string' && v ? JSON.parse(v) : v
  } catch {
    ruw = []
  }
  const a = Array.isArray(ruw) ? ruw : []
  return [0, 1, 2, 3].map((i) => String(a[i] ?? '')) as [string, string, string, string]
}

/** Schaal uit de templatelijst (soort schaal, Nummer 1-4); ontbrekende niveaus krijgen hun nummer als naam */
export function schaalUit(items: { nummer: number; naam: string; omschrijving: string }[]): Niveau[] {
  return LEGE_SCHAAL.map((l) => {
    const i = items.find((x) => x.nummer === l.nummer)
    return i ? { nummer: l.nummer, naam: i.naam.trim() || l.naam, omschrijving: i.omschrijving } : l
  })
}

/** Spelvorm van een ploeg: de eerste spelvorm met de leeftijd van de ploeg */
export const spelvormVoor = (spelvormen: Spelvorm[], leeftijdCode: string) => spelvormen.find((s) => s.leeftijden.includes(leeftijdCode))
export const werkingVoor = (werkingen: Werking[], leeftijdCode: string) => werkingen.find((w) => w.leeftijden.includes(leeftijdCode))

// ------------------------------------------------------------ evaluatie

export const MOMENTEN = ['tussentijds', 'eind'] as const
export type Moment = (typeof MOMENTEN)[number]
export const MOMENT_NAAM: Record<Moment, string> = { tussentijds: 'Tussentijds (januari)', eind: 'Eindgesprek (mei)' }

export const STATUSSEN = ['aangemaakt', 'zelfevaluatie', 'observatie', 'gesprek', 'afspraken', 'akkoord', 'afgesloten'] as const
export type Status = (typeof STATUSSEN)[number]
/** De zeven stappen van de voortgangsbalk */
export const STAPPEN = ['Aangemaakt', 'Zelfevaluatie', 'Observatie', 'Gesprek', 'Afspraken', 'Akkoord', 'Opvolging'] as const
export const STATUS_NAAM: Record<Status, string> = {
  aangemaakt: 'aangemaakt', zelfevaluatie: 'zelfevaluatie', observatie: 'observatie', gesprek: 'gesprek', afspraken: 'afspraken', akkoord: 'akkoord gevraagd', afgesloten: 'afgesloten',
}
/** Actieve stap (0-6) in de voortgangsbalk; een afgesloten evaluatie wacht op opvolging bij de volgende */
export const stapVan = (s: Status) => Math.min(6, STATUSSEN.indexOf(s))

export type Score = 1 | 2 | 3 | 4 | 'nvt'
export type ScoreRij = { zelf?: Score; zelfToelichting?: string; evaluator?: Score; evaluatorToelichting?: string }
export type Observatie = { id: string; type: 'training' | 'wedstrijd'; datum: string; notitie: string }
export type Werkpunt = { id: string; werkpunt: string; actie: string; ondersteuning: string; deadline: string }
export type Opvolging = { gehaald: 'ja' | 'nee' | ''; opmerking: string }
export type Logregel = { door: string; actie: string; op: string }

export type TrainerEvaluatie = {
  id: string
  trainerId: string
  teamId: string
  evaluatorId: string
  seizoenId: string
  moment: Moment
  gespreksdatum: string
  status: Status
  spelvorm: Omit<Spelvorm, 'id' | 'leeftijden'> | null
  behaaldDiploma: string
  /** Momentopname van het template bij het aanmaken: wijzigingen aan het template gelden enkel voor nieuwe evaluaties */
  competenties: Competentie[]
  schaal: Niveau[]
  scores: Record<string, ScoreRij>
  observaties: Observatie[]
  sterktes: string
  werkpunten: Werkpunt[]
  /** Opvolging van de werkpunten van de vorige evaluatie: werkpunt-id -> gehaald en opmerking */
  opvolging: Record<string, Opvolging>
  akkoordTrainer: string
  akkoordEvaluator: string
  log: Logregel[]
  gearchiveerd: boolean
  door: string
  /** De evaluator ging verder zonder zelfevaluatie (ontbreekt = er werd een zelfevaluatie gevraagd) */
  zonderZelf?: boolean
  /** Momentopname van de tekstblokken van het template (oudere evaluaties hebben er geen) */
  tekstblokken?: Tekstblok[]
  /** Ingevulde tekst per tekstblok (id -> tekst) */
  teksten?: Record<string, string>
}

const json = <T>(v: unknown, standaard: T): T => {
  try {
    const x = typeof v === 'string' && v ? JSON.parse(v) : v
    return x === null || x === undefined ? standaard : (x as T)
  } catch {
    return standaard
  }
}
const isScore = (v: unknown): v is Score => v === 'nvt' || v === 1 || v === 2 || v === 3 || v === 4
export const leesStatus = (v: unknown): Status => ((STATUSSEN as readonly unknown[]).includes(v) ? (v as Status) : 'zelfevaluatie')
export const leesMoment = (v: unknown): Moment => (v === 'eind' ? 'eind' : 'tussentijds')
export function leesScoresTe(v: unknown): Record<string, ScoreRij> {
  const ruw = json<Record<string, Record<string, unknown>>>(v, {})
  const uit: Record<string, ScoreRij> = {}
  if (!ruw || typeof ruw !== 'object' || Array.isArray(ruw)) return uit
  for (const [k, r] of Object.entries(ruw)) {
    if (!r || typeof r !== 'object') continue
    uit[k] = {
      ...(isScore(r.zelf) ? { zelf: r.zelf } : {}),
      ...(isScore(r.evaluator) ? { evaluator: r.evaluator } : {}),
      ...(typeof r.zelfToelichting === 'string' ? { zelfToelichting: r.zelfToelichting } : {}),
      ...(typeof r.evaluatorToelichting === 'string' ? { evaluatorToelichting: r.evaluatorToelichting } : {}),
    }
  }
  return uit
}
export const leesLijstJson = <T>(v: unknown): T[] => {
  const x = json<unknown>(v, [])
  return Array.isArray(x) ? (x as T[]) : []
}
export const leesObject = <T>(v: unknown): Record<string, T> => {
  const x = json<unknown>(v, {})
  return x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, T>) : {}
}
export function leesSpelvorm(v: unknown): TrainerEvaluatie['spelvorm'] {
  const x = json<Record<string, unknown> | null>(v, null)
  return x && typeof x === 'object' && x.naam
    ? { naam: String(x.naam), diploma: String(x.diploma ?? ''), accentInhoud: String(x.accentInhoud ?? ''), accentWedstrijd: String(x.accentWedstrijd ?? '') }
    : null
}
export function leesCompetenties(v: unknown): Competentie[] {
  return leesLijstJson<Partial<Competentie>>(v)
    .filter((c) => c && c.id && c.titel)
    .map((c) => ({ id: String(c.id), nummer: Number(c.nummer) || 0, titel: String(c.titel), criteria: String(c.criteria ?? ''), niveaus: leesNiveaus(c.niveaus), actief: c.actief !== false }))
}

export function leesTekstblokken(v: unknown): Tekstblok[] {
  return leesLijstJson<Partial<Tekstblok>>(v)
    .filter((b) => b && b.id && b.titel)
    .map((b) => ({ id: String(b.id), nummer: Number(b.nummer) || 0, titel: String(b.titel), uitleg: String(b.uitleg ?? ''), invuller: leesInvuller(b.invuller), actief: b.actief !== false }))
}
export function leesTeksten(v: unknown): Record<string, string> {
  const ruw = json<Record<string, unknown>>(v, {})
  if (!ruw || typeof ruw !== 'object' || Array.isArray(ruw)) return {}
  return Object.fromEntries(Object.entries(ruw).filter(([, x]) => typeof x === 'string' && x)) as Record<string, string>
}

/** Mag deze persoon het tekstblok nu invullen? De trainer bij de zelfevaluatie en tijdens gesprek en afspraken, de evaluator tot de afspraken. */
export function tekstBewerkbaar(b: Pick<Tekstblok, 'invuller'>, status: Status, wie: { trainer: boolean; evaluator: boolean }) {
  if (b.invuller === 'trainer') return wie.trainer && (status === 'zelfevaluatie' || status === 'gesprek' || status === 'afspraken')
  return wie.evaluator && STATUSSEN.indexOf(status) <= STATUSSEN.indexOf('afspraken')
}
/** Ziet deze rol het tekstblok? Wat de trainer schrijft, ziet de evaluator vanaf de observatie; wat de evaluator schrijft, ziet de trainer vanaf het gesprek. */
export function tekstZichtbaar(b: Pick<Tekstblok, 'invuller'>, status: Status, rol: Rol | null) {
  const i = STATUSSEN.indexOf(status)
  if (b.invuller === 'trainer') return rol === 'trainer' || i >= STATUSSEN.indexOf('observatie')
  return rol !== 'trainer' || i >= STATUSSEN.indexOf('gesprek')
}

// ------------------------------------------------------------ rechten

/** beheerder = clubbreed recht G op de module (bv. TVJO); ikId = persoon van de gebruiker */
export type TeRecht = { beheerder: boolean; ikId: string }
export type Rol = 'beheerder' | 'evaluator' | 'trainer'

/** De rol van de gebruiker voor deze evaluatie, of null (geen toegang) */
export function rolVoor(e: Pick<TrainerEvaluatie, 'trainerId' | 'evaluatorId'> & { status?: Status }, r: TeRecht): Rol | null {
  // ook een beheerder ziet zijn eigen evaluatie als trainer, maar pas als de zelfevaluatie gevraagd is
  if (e.trainerId === r.ikId) return zichtbaarVoorTrainer(e.status ?? 'zelfevaluatie') ? 'trainer' : null
  if (e.evaluatorId === r.ikId) return 'evaluator'
  return r.beheerder ? 'beheerder' : null
}

/** De trainer ziet de evaluatie pas als de evaluator de zelfevaluatie gevraagd heeft (of verder ging) */
export const zichtbaarVoorTrainer = (status: Status) => status !== 'aangemaakt'

/** De evaluator kan een gevraagde zelfevaluatie terugnemen zolang de trainer nog niets invulde */
export const zelfTerugneembaar = (e: Pick<TrainerEvaluatie, 'status' | 'scores'>) =>
  e.status === 'zelfevaluatie' && !Object.values(e.scores).some((r) => r.zelf !== undefined || !!r.zelfToelichting)

/** De trainer ziet de score van de evaluator pas vanaf de status Gesprek */
export const evaluatorScoresZichtbaar = (status: Status, rol: Rol | null) => rol !== 'trainer' || STATUSSEN.indexOf(status) >= STATUSSEN.indexOf('gesprek')

/** Mag een evaluator voor deze trainer een evaluatie aanmaken? Beheerder altijd, evaluator enkel voor toegewezen trainers. */
export function magAanmaken(trainerId: string, r: TeRecht & { toegewezen: string[] }) {
  return trainerId !== r.ikId && (r.beheerder || r.toegewezen.includes(trainerId))
}

// ------------------------------------------------------------ regels

const ingevuld = (e: Pick<TrainerEvaluatie, 'competenties' | 'scores'>, kant: 'zelf' | 'evaluator') =>
  e.competenties.filter((c) => c.actief).every((c) => e.scores[c.id]?.[kant] !== undefined)

/** Ontbrekende scores per kant (titels van de competenties) */
export const ontbrekend = (e: Pick<TrainerEvaluatie, 'competenties' | 'scores'>, kant: 'zelf' | 'evaluator') =>
  e.competenties.filter((c) => c.actief && e.scores[c.id]?.[kant] === undefined).map((c) => `${c.nummer}. ${c.titel}`)

/** Verschil tussen zelfscore en score evaluator (null bij n.v.t. of ontbrekend) */
export function verschil(r: ScoreRij | undefined): number | null {
  if (!r || typeof r.zelf !== 'number' || typeof r.evaluator !== 'number') return null
  return r.evaluator - r.zelf
}
export const SIGNAAL = 2
/** Gesprekweergave: competenties met een verschil van twee niveaus of meer eerst (gemarkeerd), daarna in volgorde */
export function gespreksvolgorde(e: Pick<TrainerEvaluatie, 'competenties' | 'scores'>) {
  return e.competenties
    .filter((c) => c.actief)
    .map((c) => ({ c, r: e.scores[c.id] ?? {}, verschil: verschil(e.scores[c.id]), signaal: Math.abs(verschil(e.scores[c.id]) ?? 0) >= SIGNAAL }))
    .sort((a, b) => Number(b.signaal) - Number(a.signaal) || a.c.nummer - b.c.nummer)
}

/** Waarschuwing voor de evaluator als er te weinig observaties zijn (minstens twee trainingen en één wedstrijd) */
export function observatieWaarschuwing(obs: Observatie[]): string | null {
  const tr = obs.filter((o) => o.type === 'training').length
  const wd = obs.filter((o) => o.type === 'wedstrijd').length
  const mist = [tr < 2 ? `${2 - tr} training${2 - tr > 1 ? 'en' : ''}` : '', wd < 1 ? 'een wedstrijd' : ''].filter(Boolean)
  return mist.length ? `Nog niet genoeg observaties: registreer nog ${mist.join(' en ')}.` : null
}

export const MAX_WERKPUNTEN = 3

/** Kan de evaluatie naar de volgende status? Geeft de reden waarom niet, of null */
export function naarVolgende(e: TrainerEvaluatie): string | null {
  switch (e.status) {
    case 'aangemaakt':
      return 'Vraag eerst de zelfevaluatie aan de trainer, of ga verder zonder zelfevaluatie.'
    case 'zelfevaluatie':
      return ingevuld(e, 'zelf') ? null : `Vul eerst een zelfscore (of n.v.t.) in voor: ${ontbrekend(e, 'zelf').join(', ')}.`
    case 'observatie':
      if (!e.zonderZelf && !ingevuld(e, 'zelf')) return `De zelfevaluatie is niet volledig: ${ontbrekend(e, 'zelf').join(', ')}.`
      return ingevuld(e, 'evaluator') ? null : `Vul eerst een score evaluator (of n.v.t.) in voor: ${ontbrekend(e, 'evaluator').join(', ')}.`
    case 'gesprek':
      return null
    case 'afspraken':
      if (e.werkpunten.length > MAX_WERKPUNTEN) return `Maximaal ${MAX_WERKPUNTEN} werkpunten.`
      return e.werkpunten.some((w) => !w.werkpunt.trim()) ? 'Elk werkpunt heeft een omschrijving nodig.' : null
    default:
      return 'Deze evaluatie is al verder.'
  }
}
export const VOLGENDE: Partial<Record<Status, Status>> = { aangemaakt: 'observatie', zelfevaluatie: 'observatie', observatie: 'gesprek', gesprek: 'afspraken', afspraken: 'akkoord' }

/** Na beide akkoorden is de evaluatie afgesloten (alleen-lezen) */
export const isVergrendeld = (e: Pick<TrainerEvaluatie, 'status'>) => e.status === 'akkoord' || e.status === 'afgesloten'

/** Deadline van de zelfevaluatie: één week voor het gesprek */
export const deadlineZelf = (gespreksdatum: string) => (gespreksdatum ? plusDagen(gespreksdatum, -7) : '')
/** Herinnering aan de trainer: vanaf twee dagen voor de deadline */
export const herinneringZelf = (e: Pick<TrainerEvaluatie, 'status' | 'gespreksdatum'>, vandaag: string) =>
  e.status === 'zelfevaluatie' && !!e.gespreksdatum && vandaag >= plusDagen(deadlineZelf(e.gespreksdatum), -2)

/** De vorige afgesloten evaluatie van dezelfde trainer (voor de opvolging van de werkpunten) */
export function vorige(alle: TrainerEvaluatie[], e: Pick<TrainerEvaluatie, 'id' | 'trainerId' | 'gespreksdatum'>): TrainerEvaluatie | undefined {
  return alle
    .filter((x) => x.id !== e.id && x.trainerId === e.trainerId && x.status === 'afgesloten' && (!e.gespreksdatum || x.gespreksdatum <= e.gespreksdatum))
    .sort((a, b) => b.gespreksdatum.localeCompare(a.gespreksdatum) || b.id.localeCompare(a.id))[0]
}

/** Evolutie per competentie voor het trainersdossier (afgesloten evaluaties, oudste eerst; competenties op nummer en titel) */
export function evolutie(evaluaties: TrainerEvaluatie[]) {
  const reeks = evaluaties.filter((e) => e.status === 'afgesloten').sort((a, b) => a.gespreksdatum.localeCompare(b.gespreksdatum))
  const sleutel = (c: Competentie) => `${c.nummer}|${c.titel.trim().toLowerCase()}`
  const comps = new Map<string, Competentie>()
  for (const e of reeks) for (const c of e.competenties) if (!comps.has(sleutel(c))) comps.set(sleutel(c), c)
  return {
    evaluaties: reeks,
    rijen: [...comps.values()]
      .sort((a, b) => a.nummer - b.nummer)
      .map((c) => ({
        titel: `${c.nummer}. ${c.titel}`,
        scores: reeks.map((e) => {
          const eigen = e.competenties.find((x) => sleutel(x) === sleutel(c))
          return eigen ? (e.scores[eigen.id] ?? {}) : {}
        }),
      })),
  }
}
