// Module Financieel: trainers vullen hun prestaties (trainingen en wedstrijden) in;
// op de afsluitdag van de volgende maand rekent de clubadministratie de vergoeding uit.
// Wat niet ingevuld is op de afsluitdag, wordt niet uitbetaald.
import { plusDagen } from './planning'

export const SOORTEN = { training: 'Training', wedstrijd: 'Wedstrijd', andere: 'Andere prestatie' } as const
export type PrestatieSoort = keyof typeof SOORTEN
export const leesSoort = (v: unknown): PrestatieSoort => (v === 'wedstrijd' || v === 'andere' ? v : 'training')

export type Prestatie = {
  id: string
  trainer: string // e-mail
  datum: string
  soort: PrestatieSoort
  activiteitId: string // leeg = niet uit de planning
  teamId: string
  omschrijving: string
  gemeld: string // datum van invullen
  door: string // wie het invulde (de trainer of de beheerder)
  /** 'staf' = aangeduid door het team bij de training of wedstrijd (niet bewaard als prestatie, wel meegeteld) */
  bron?: 'staf'
}
export type Tarief = { id: string; trainer: string; training: number; wedstrijd: number; andere: number; notitie: string }
export type Afsluiting = { id: string; maand: string; op: string; door: string }
export type Afrekening = {
  id: string
  maand: string
  trainer: string
  training: number
  wedstrijd: number
  andere: number
  bedrag: number // berekend, zonder correctie
  correctie: number
  reden: string
  totaal: number
}
export type Instellingen = { id: string; afsluitdag: number; herinneringDagen: number }
export const STANDAARD: Omit<Instellingen, 'id'> = { afsluitdag: 5, herinneringDagen: 7 }

export type FinRecht = { email: string; heeft: (h: 'B' | 'A' | 'W' | 'V' | 'E') => boolean }
export const zelfde = (a: string, b: string) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase()
/** Tarieven en afrekeningen beheren (clubadministratie) */
export const isBeheerder = (r: FinRecht) => r.heeft('B') && r.heeft('W')

// ------------------------------------------------------------ maanden en afsluitdag

export const maandVan = (datum: string) => datum.slice(0, 7)
const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december']
export const maandNaam = (maand: string) => `${MAANDEN[Number(maand.slice(5, 7)) - 1]} ${maand.slice(0, 4)}`
export function plusMaanden(maand: string, n: number): string {
  const [j, m] = maand.split('-').map(Number)
  const d = new Date(Date.UTC(j, m - 1 + n, 1))
  return d.toISOString().slice(0, 7)
}
export const laatsteDag = (maand: string) => plusDagen(`${plusMaanden(maand, 1)}-01`, -1)
/** Afsluitdag tussen 1 en 28, zodat ze in elke maand bestaat */
export const geldigeDag = (d: number) => (Number.isInteger(d) && d >= 1 && d <= 28 ? d : STANDAARD.afsluitdag)

/** De prestaties van een maand moeten ingevuld zijn tegen de afsluitdag van de volgende maand */
export const deadline = (maand: string, afsluitdag: number) => `${plusMaanden(maand, 1)}-${String(geldigeDag(afsluitdag)).padStart(2, '0')}`
export const herinnering = (maand: string, i: Pick<Instellingen, 'afsluitdag' | 'herinneringDagen'>) => plusDagen(deadline(maand, i.afsluitdag), -i.herinneringDagen)

/** De maand die als eerstvolgende afgesloten wordt: tot en met de afsluitdag is dat de vorige maand */
export function teAfsluiten(vandaag: string, afsluitdag: number): string {
  const nu = maandVan(vandaag)
  return Number(vandaag.slice(8, 10)) <= geldigeDag(afsluitdag) ? plusMaanden(nu, -1) : nu
}

/** Mag een trainer nog prestaties van deze maand invullen of schrappen? */
export function open(maand: string, vandaag: string, afsluitdag: number, afgesloten: boolean): boolean {
  return !afgesloten && maand <= maandVan(vandaag) && vandaag <= deadline(maand, afsluitdag)
}

/** Herinnering op het startscherm: vanaf de herinneringsdatum tot en met de afsluitdag */
export function inHerinnering(vandaag: string, i: Pick<Instellingen, 'afsluitdag' | 'herinneringDagen'>) {
  const maand = teAfsluiten(vandaag, i.afsluitdag)
  return vandaag >= herinnering(maand, i) && vandaag <= deadline(maand, i.afsluitdag) ? maand : null
}

// ------------------------------------------------------------ tellen en rekenen

export type Telling = Record<PrestatieSoort, number>
export function tel(prestaties: Pick<Prestatie, 'soort'>[]): Telling {
  const t: Telling = { training: 0, wedstrijd: 0, andere: 0 }
  for (const p of prestaties) t[p.soort]++
  return t
}
export const bedrag = (t: Telling, tarief: Pick<Tarief, 'training' | 'wedstrijd' | 'andere'> | undefined) =>
  tarief ? afronden(t.training * tarief.training + t.wedstrijd * tarief.wedstrijd + t.andere * tarief.andere) : 0
export const afronden = (n: number) => Math.round(n * 100) / 100
export const euro = (n: number) => n.toLocaleString('nl-BE', { style: 'currency', currency: 'EUR' })

/** Bedrag in euro uit een invoerveld (komma of punt), 0 tot 10000 */
export function leesBedrag(v: string): number | null {
  const t = v.trim().replace(/\s|€/g, '').replace(',', '.')
  if (!t) return 0
  if (!/^-?\d+(\.\d{1,2})?$/.test(t)) return null
  const n = Number(t)
  return Math.abs(n) <= 10000 ? n : null
}

/** Afrekening per trainer voor een maand: enkel prestaties uit die maand */
export function afrekening(maand: string, trainers: string[], prestaties: Prestatie[], tarieven: Tarief[]) {
  const lijst = [...new Set([...trainers.map((t) => t.toLowerCase()), ...prestaties.filter((p) => maandVan(p.datum) === maand).map((p) => p.trainer.toLowerCase())])]
  return lijst.map((trainer) => {
    const t = tel(prestaties.filter((p) => maandVan(p.datum) === maand && zelfde(p.trainer, trainer)))
    const tarief = tarieven.find((x) => zelfde(x.trainer, trainer))
    return { trainer, telling: t, tarief, bedrag: bedrag(t, tarief) }
  })
}

/** Activiteiten uit de planning waarvoor de trainer nog geen prestatie ingaf */
export function nietIngevuld<A extends { id: string; datum: string; teamIds: string[]; soort: string; status: string }>(
  trainer: string,
  teamIds: string[],
  maand: string,
  vandaag: string,
  activiteiten: A[],
  prestaties: Prestatie[],
): A[] {
  const gedaan = new Set(prestaties.filter((p) => zelfde(p.trainer, trainer) && p.activiteitId).map((p) => p.activiteitId))
  return activiteitenVoor(teamIds, maand, vandaag, activiteiten).filter((a) => !gedaan.has(a.id))
}

/** Trainingen en wedstrijden van de eigen teams in een maand, tot vandaag */
export function activiteitenVoor<A extends { datum: string; teamIds: string[]; soort: string; status: string }>(teamIds: string[], maand: string, vandaag: string, activiteiten: A[]): A[] {
  return activiteiten
    .filter((a) => maandVan(a.datum) === maand && a.datum <= vandaag && a.status !== 'afgelast' && ['training', 'wedstrijd', 'tornooi'].includes(a.soort) && a.teamIds.some((t) => teamIds.includes(t)))
    .sort((a, b) => a.datum.localeCompare(b.datum))
}
export const soortVan = (activiteitSoort: string): PrestatieSoort => (activiteitSoort === 'training' ? 'training' : activiteitSoort === 'wedstrijd' || activiteitSoort === 'tornooi' ? 'wedstrijd' : 'andere')

// ------------------------------------------------------------ agenda-herinnering

const icsDatum = (d: string) => d.replaceAll('-', '')
const icsTekst = (t: string) => t.replace(/[\;,]/g, (x) => `\\${x}`).replace(/\n/g, '\\n')
/**
 * Terugkerende afspraak op de afsluitdag van elke maand, met een herinnering zoveel dagen vooraf.
 * De gsm- of Outlook-agenda geeft zelf de melding.
 */
export function agendaHerinnering(i: Pick<Instellingen, 'afsluitdag' | 'herinneringDagen'>, vandaag: string, link: string, uid: string): string {
  const dag = geldigeDag(i.afsluitdag)
  const eerste = deadline(teAfsluiten(vandaag, dag), dag)
  const omschrijving = `Vul je prestaties (trainingen en wedstrijden) van de vorige maand in vóór de afsluiting. Enkel wat ingevuld is, wordt uitbetaald.\n${link}`
  const alarm = (trigger: string) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsTekst('Prestaties invullen voor de vergoeding')}`, `TRIGGER:${trigger}`, 'END:VALARM']
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RAC ONE//Vergoedingen//NL',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${icsDatum(vandaag)}T000000Z`,
    `DTSTART;VALUE=DATE:${icsDatum(eerste)}`,
    `DTEND;VALUE=DATE:${icsDatum(plusDagen(eerste, 1))}`,
    `RRULE:FREQ=MONTHLY;BYMONTHDAY=${dag}`,
    `SUMMARY:${icsTekst('Afsluiting prestaties trainers')}`,
    `DESCRIPTION:${icsTekst(omschrijving)}`,
    `URL:${link}`,
    'TRANSP:TRANSPARENT',
    // herinnering een week vooraf (om 9 uur) en op de dag zelf (om 9 uur)
    ...alarm(`-P${Math.max(0, i.herinneringDagen - 1)}DT15H`),
    ...alarm('PT9H'),
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
}

/** CSV voor de betaling (puntkomma, Excel in het Nederlands) */
export function naarCsv(maand: string, rijen: { naam: string; email: string; training: number; wedstrijd: number; andere: number; bedrag: number; correctie: number; reden: string; totaal: number }[]) {
  const veld = (v: string | number) => {
    const t = typeof v === 'number' ? v.toFixed(2).replace('.', ',') : v
    return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
  }
  const aantal = (n: number) => String(n)
  return [
    'Maand;Naam;E-mail;Trainingen;Wedstrijden;Andere;Berekend;Correctie;Reden;Totaal',
    ...rijen.map((r) => [maand, veld(r.naam), veld(r.email), aantal(r.training), aantal(r.wedstrijd), aantal(r.andere), veld(r.bedrag), veld(r.correctie), veld(r.reden), veld(r.totaal)].join(';')),
  ].join('\n')
}

// ------------------------------------------------------------ stafaanwezigheid

/**
 * Wie de vergoeding krijgt: het e-mailadres, of 'persoon:<id>' voor een staflid zonder e-mailadres.
 * Krijgt die persoon later een e-mailadres, dan telt alles samen (zie eigenaar).
 */
export const sleutelVan = (p: { id: string; email: string }) => (p.email ? p.email.trim().toLowerCase() : `persoon:${p.id}`)
export const isPersoonSleutel = (k: string) => k.startsWith('persoon:')
/** Een sleutel 'persoon:<id>' van iemand die intussen een e-mailadres heeft, wordt dat e-mailadres */
export function eigenaar(sleutel: string, personen: Map<string, { id: string; email: string }>): string {
  if (!isPersoonSleutel(sleutel)) return sleutel.trim().toLowerCase()
  const id = sleutel.slice(8)
  const p = personen.get(id) ?? [...personen.values()].find((x) => x.id.toLowerCase() === id.toLowerCase())
  return p ? sleutelVan(p) : sleutel
}

export const STAF_STATUS = { leider: 'leidde', aanwezig: 'aanwezig' } as const
export type StafStatus = keyof typeof STAF_STATUS
/** Stafaanwezigheid bij een activiteit: persoonId -> leider of aanwezig */
export function leesStaf(v: unknown): Record<string, StafStatus> {
  let ruw: unknown = v
  if (typeof v === 'string') {
    try {
      ruw = JSON.parse(v || '{}')
    } catch {
      ruw = {}
    }
  }
  if (!ruw || typeof ruw !== 'object' || Array.isArray(ruw)) return {}
  return Object.fromEntries(Object.entries(ruw as Record<string, unknown>).filter(([, x]) => x === 'leider' || x === 'aanwezig')) as Record<string, StafStatus>
}

/** Prestaties die volgen uit de stafaanwezigheid bij trainingen en wedstrijden (niet bewaard, enkel berekend) */
export function stafPrestaties<A extends { id: string; datum: string; soort: string; teamIds: string[]; titel: string; status: string }>(
  aanwezigheden: { activiteitId: string; staf?: Record<string, StafStatus> }[],
  activiteiten: A[],
  personen: Map<string, { id: string; email: string }>,
): Prestatie[] {
  const act = new Map(activiteiten.map((a) => [a.id, a]))
  const uit: Prestatie[] = []
  for (const aw of aanwezigheden) {
    const a = act.get(aw.activiteitId)
    if (!a || a.status === 'afgelast') continue
    for (const [persoonId, st] of Object.entries(aw.staf ?? {})) {
      const p = personen.get(persoonId)
      if (!p) continue
      uit.push({
        id: `staf:${a.id}:${persoonId}`, trainer: sleutelVan(p), datum: a.datum, soort: soortVan(a.soort), activiteitId: a.id, teamId: a.teamIds[0] ?? '',
        omschrijving: st === 'leider' ? `${a.titel} (leidde)` : a.titel, gemeld: '', door: '', bron: 'staf',
      })
    }
  }
  return uit
}

/**
 * Alle prestaties die meetellen: wat de trainers zelf meldden, plus wat het team aanduidde.
 * Per trainer en activiteit telt één prestatie; de eigen melding gaat voor.
 */
export function samenvoegen(eigen: Prestatie[], staf: Prestatie[], personen: Map<string, { id: string; email: string }>): Prestatie[] {
  const genormaliseerd = eigen.map((p) => ({ ...p, trainer: eigenaar(p.trainer, personen) }))
  const gedaan = new Set(genormaliseerd.filter((p) => p.activiteitId).map((p) => `${p.trainer}|${p.activiteitId}`))
  return [...genormaliseerd, ...staf.filter((p) => !gedaan.has(`${p.trainer}|${p.activiteitId}`))]
}

/** Mag de stafaanwezigheid van een activiteit nog veranderen? Niet meer na de afsluiting van die maand voor de vergoedingen. */
export const stafOpen = (datum: string, vandaag: string, afsluitdag: number, afgesloten: boolean, vergoedingen: boolean) =>
  !vergoedingen || open(maandVan(datum), vandaag, afsluitdag, afgesloten)

export type Controle = { zelf: number; team: number; enkelTeam: Prestatie[]; enkelZelf: Prestatie[] }
/**
 * Controle per trainer in een maand: wat de trainer zelf meldde tegenover wat het team aanduidde.
 * enkelTeam = het team duidde de trainer aan, maar de trainer meldde niets voor die activiteit;
 * enkelZelf = de trainer meldde een activiteit waarvoor het team wel staf aanduidde, maar deze trainer niet.
 */
export function controle(maand: string, trainer: string, eigen: Prestatie[], staf: Prestatie[], metStaf: Set<string>): Controle {
  const vanMij = (p: Prestatie) => maandVan(p.datum) === maand && zelfde(p.trainer, trainer)
  const mijnEigen = eigen.filter(vanMij)
  const mijnStaf = staf.filter(vanMij)
  const eigenAct = new Set(mijnEigen.map((p) => p.activiteitId).filter(Boolean))
  const stafAct = new Set(mijnStaf.map((p) => p.activiteitId))
  return {
    zelf: mijnEigen.length,
    team: mijnStaf.length,
    enkelTeam: mijnStaf.filter((p) => !eigenAct.has(p.activiteitId)),
    enkelZelf: mijnEigen.filter((p) => p.activiteitId && metStaf.has(p.activiteitId) && !stafAct.has(p.activiteitId)),
  }
}
