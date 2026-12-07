// Module 17: evenementen en clubactiviteiten met een draaiboek van taken.
// Staf en vrijwilligers nemen zelf een open taak op; de organisator volgt op.
import { plusDagen } from './planning'

export const SOORTEN = {
  tornooi: 'Tornooi',
  eetfestijn: 'Eetfestijn',
  kamp: 'Kamp of stage',
  feest: 'Feest of receptie',
  andere: 'Andere activiteit',
} as const
export type Soort = keyof typeof SOORTEN
export const leesSoort = (v: unknown): Soort => (typeof v === 'string' && v in SOORTEN ? (v as Soort) : 'andere')

export const STATUSSEN = ['concept', 'gepland', 'afgelopen', 'geannuleerd'] as const
export type Status = (typeof STATUSSEN)[number]
export const leesStatus = (v: unknown): Status => ((STATUSSEN as readonly unknown[]).includes(v) ? (v as Status) : 'concept')

export const FASEN = ['Voorbereiding', 'Op de dag', 'Na afloop'] as const
export type Fase = (typeof FASEN)[number]
export const leesFase = (v: unknown): Fase => ((FASEN as readonly unknown[]).includes(v) ? (v as Fase) : 'Voorbereiding')

export const TAAK_STATUSSEN = ['open', 'bezig', 'klaar'] as const
export type TaakStatus = (typeof TAAK_STATUSSEN)[number]
export const leesTaakStatus = (v: unknown): TaakStatus => ((TAAK_STATUSSEN as readonly unknown[]).includes(v) ? (v as TaakStatus) : 'open')

export type Evenement = {
  id: string
  titel: string
  soort: Soort
  datum: string // eerste dag
  einddatum: string // leeg = zelfde dag
  start: string
  einde: string
  locatie: string
  omschrijving: string
  status: Status
  organisator: string // e-mail
  activiteitId: string // gekoppelde activiteit in de kalender
  door: string
}

export type Taak = {
  id: string
  evenementId: string
  titel: string
  fase: Fase
  deadline: string
  verantwoordelijke: string // e-mail; leeg = nog op te nemen
  status: TaakStatus
  notitie: string
}

export type EvRecht = { email: string; heeft: (h: 'B' | 'A' | 'W' | 'V' | 'E') => boolean }
const zelfde = (a: string, b: string) => !!a && a.trim().toLowerCase() === b.trim().toLowerCase()

/** Organisator (of wie het aanmaakte) met recht A, of iemand met recht W */
export const magBeheren = (e: Pick<Evenement, 'organisator' | 'door'>, r: EvRecht) =>
  r.heeft('W') || (r.heeft('A') && (zelfde(e.organisator, r.email) || zelfde(e.door, r.email)))
/** Een concept ziet enkel wie het beheert */
export const magZien = (e: Pick<Evenement, 'organisator' | 'door' | 'status'>, r: EvRecht) => r.heeft('B') && (e.status !== 'concept' || magBeheren(e, r))
export const magVerwijderen = (e: Pick<Evenement, 'organisator' | 'door'>, r: EvRecht) => r.heeft('V') || (magBeheren(e, r) && zelfde(e.door, r.email))
export const isLopend = (e: Pick<Evenement, 'status'>) => e.status === 'gepland' || e.status === 'concept'

/** Status van een taak bijwerken: de verantwoordelijke of wie het evenement beheert */
export const magTaakBijwerken = (t: Pick<Taak, 'verantwoordelijke'>, e: Pick<Evenement, 'organisator' | 'door'>, r: EvRecht) => magBeheren(e, r) || zelfde(t.verantwoordelijke, r.email)
/** Een open taak zonder verantwoordelijke zelf opnemen (iedereen die de module ziet) */
export const magOpnemen = (t: Pick<Taak, 'verantwoordelijke' | 'status'>, e: Pick<Evenement, 'status'>, r: EvRecht) =>
  r.heeft('B') && !t.verantwoordelijke && t.status !== 'klaar' && isLopend(e)

export const laatsteDag = (e: Pick<Evenement, 'datum' | 'einddatum'>) => (e.einddatum && e.einddatum > e.datum ? e.einddatum : e.datum)
export const isVoorbij = (e: Pick<Evenement, 'datum' | 'einddatum' | 'status'>, vandaag: string) => e.status === 'afgelopen' || laatsteDag(e) < vandaag
export const teLaat = (t: Pick<Taak, 'status' | 'deadline'>, vandaag: string) => t.status !== 'klaar' && !!t.deadline && t.deadline < vandaag

export function voortgang(taken: Pick<Taak, 'status'>[]) {
  const klaar = taken.filter((t) => t.status === 'klaar').length
  return { klaar, totaal: taken.length, procent: taken.length ? Math.round((klaar / taken.length) * 100) : 0 }
}

/** Taken per fase, op deadline (zonder deadline achteraan) en dan op titel */
export function perFase<T extends Pick<Taak, 'fase' | 'deadline' | 'titel'>>(taken: T[]): [Fase, T[]][] {
  const op = (a: T, b: T) => (a.deadline || '9999').localeCompare(b.deadline || '9999') || a.titel.localeCompare(b.titel)
  return FASEN.map((f) => [f, taken.filter((t) => t.fase === f).sort(op)] as [Fase, T[]]).filter(([, l]) => l.length > 0)
}

/** Mijn taken die nog niet klaar zijn, bij evenementen die nog lopen; dringendste eerst */
export function mijnTaken(evenementen: Evenement[], taken: Taak[], email: string): (Taak & { evenement: Evenement })[] {
  const ev = new Map(evenementen.filter((e) => isLopend(e) && e.status !== 'concept').map((e) => [e.id, e]))
  return taken
    .filter((t) => t.status !== 'klaar' && zelfde(t.verantwoordelijke, email) && ev.has(t.evenementId))
    .map((t) => ({ ...t, evenement: ev.get(t.evenementId)! }))
    .sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999') || a.evenement.datum.localeCompare(b.evenement.datum))
}

/** Open taken zonder verantwoordelijke bij geplande evenementen */
export const opTeNemen = (evenementen: Evenement[], taken: Taak[]) => {
  const ev = new Set(evenementen.filter((e) => e.status === 'gepland').map((e) => e.id))
  return taken.filter((t) => !t.verantwoordelijke && t.status !== 'klaar' && ev.has(t.evenementId))
}

// Standaarddraaiboeken: een vertrekpunt, de organisator past ze aan.
// dagen = ten opzichte van de (eerste) dag van het evenement.
type SjabloonTaak = { titel: string; fase: Fase; dagen: number }
const ALGEMEEN_NA: SjabloonTaak[] = [
  { titel: 'Afbraak en opruimen', fase: 'Na afloop', dagen: 0 },
  { titel: 'Afrekening en kassa afsluiten', fase: 'Na afloop', dagen: 3 },
  { titel: 'Evaluatie met de organisatie', fase: 'Na afloop', dagen: 14 },
]
export const SJABLONEN: Record<Soort, SjabloonTaak[]> = {
  tornooi: [
    { titel: 'Datum en terreinen vastleggen', fase: 'Voorbereiding', dagen: -90 },
    { titel: 'Ploegen uitnodigen', fase: 'Voorbereiding', dagen: -60 },
    { titel: 'Speelschema opmaken', fase: 'Voorbereiding', dagen: -14 },
    { titel: 'Scheidsrechters regelen', fase: 'Voorbereiding', dagen: -14 },
    { titel: 'Bar en catering', fase: 'Voorbereiding', dagen: -14 },
    { titel: 'EHBO-post regelen', fase: 'Voorbereiding', dagen: -14 },
    { titel: 'Prijzen en medailles', fase: 'Voorbereiding', dagen: -10 },
    { titel: 'Opbouw terreinen en bewegwijzering', fase: 'Op de dag', dagen: 0 },
    { titel: 'Onthaal van de ploegen', fase: 'Op de dag', dagen: 0 },
    { titel: 'Uitslagen bijhouden', fase: 'Op de dag', dagen: 0 },
    ...ALGEMEEN_NA,
  ],
  eetfestijn: [
    { titel: 'Zaal en datum vastleggen', fase: 'Voorbereiding', dagen: -90 },
    { titel: 'Menu en prijzen bepalen', fase: 'Voorbereiding', dagen: -45 },
    { titel: 'Kaarten en reservaties', fase: 'Voorbereiding', dagen: -30 },
    { titel: 'Aankopen en leveranciers', fase: 'Voorbereiding', dagen: -7 },
    { titel: 'Keuken- en zaalploeg samenstellen', fase: 'Voorbereiding', dagen: -14 },
    { titel: 'Zaal klaarzetten', fase: 'Op de dag', dagen: 0 },
    { titel: 'Kassa', fase: 'Op de dag', dagen: 0 },
    ...ALGEMEEN_NA,
  ],
  kamp: [
    { titel: 'Locatie en programma vastleggen', fase: 'Voorbereiding', dagen: -90 },
    { titel: 'Begeleiding samenstellen', fase: 'Voorbereiding', dagen: -45 },
    { titel: 'Uitnodiging en inschrijvingen', fase: 'Voorbereiding', dagen: -60 },
    { titel: 'Materiaal en vervoer', fase: 'Voorbereiding', dagen: -7 },
    { titel: 'EHBO en noodnummers', fase: 'Voorbereiding', dagen: -7 },
    { titel: 'Onthaal en dagplanning', fase: 'Op de dag', dagen: 0 },
    ...ALGEMEEN_NA,
  ],
  feest: [
    { titel: 'Datum en locatie vastleggen', fase: 'Voorbereiding', dagen: -60 },
    { titel: 'Uitnodigingen versturen', fase: 'Voorbereiding', dagen: -30 },
    { titel: 'Drank en hapjes', fase: 'Voorbereiding', dagen: -7 },
    { titel: 'Zaal klaarzetten', fase: 'Op de dag', dagen: 0 },
    ...ALGEMEEN_NA,
  ],
  andere: [
    { titel: 'Datum en locatie vastleggen', fase: 'Voorbereiding', dagen: -30 },
    { titel: 'Uitnodiging versturen', fase: 'Voorbereiding', dagen: -14 },
    ...ALGEMEEN_NA,
  ],
}

/** Taken uit het standaarddraaiboek, met deadlines rond de datum; nooit voor vandaag */
export function takenVanSjabloon(soort: Soort, datum: string, vandaag: string): Omit<Taak, 'id' | 'evenementId'>[] {
  return SJABLONEN[soort].map((t) => {
    const d = plusDagen(datum, t.dagen)
    return { titel: t.titel, fase: t.fase, deadline: t.dagen < 0 && d < vandaag ? vandaag : d, verantwoordelijke: '', status: 'open' as const, notitie: '' }
  })
}

/** Nagaan voor het opslaan */
export function controleer(e: Pick<Evenement, 'titel' | 'datum' | 'einddatum' | 'start' | 'einde'>): string[] {
  const f: string[] = []
  if (!e.titel.trim()) f.push('Geef het evenement een titel.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.datum)) f.push('Kies een datum.')
  if (e.einddatum && e.einddatum < e.datum) f.push('De einddatum ligt voor de begindatum.')
  if (e.start && e.einde && (!e.einddatum || e.einddatum === e.datum) && e.einde <= e.start) f.push('Het einduur ligt voor het beginuur.')
  return f
}
