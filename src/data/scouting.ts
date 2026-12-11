// Scouting en rekrutering (module 11): zuivere functies, getest in scouting.test.ts.
// Eén spelerfiche per externe speler: van gespot, bellen en testtrainingen tot aanbod, akkoord en aansluiten.
// Een scout ziet enkel zijn eigen fiches; TVJO, hoofdscout en coördinatoren (recht G) zien alles.
// Contactgegevens van mama of papa (zonder datumveld voor de toestemming); geen foto's of gezondheidsinfo.
// Vertrekkende eigen spelers volgt de club op in het onderdeel Vertrek (lijst RO_Rekrutering).

export const RUBRIEKEN = ['techniek', 'inzicht', 'fysiek', 'mentaal'] as const
export type Rubriek = (typeof RUBRIEKEN)[number]
export const RUBRIEK_NAAM: Record<Rubriek, string> = { techniek: 'Techniek', inzicht: 'Spelinzicht', fysiek: 'Fysiek', mentaal: 'Mentaal' }
export const SCHAAL = 4 // 1 = onder het niveau, 2 = op niveau, 3 = boven het niveau, 4 = uitzonderlijk
export const SCHAAL_NAAM = ['', 'onder niveau', 'op niveau', 'boven niveau', 'uitzonderlijk']

export const SPELER_STATUSSEN = ['volgen', 'interessant', 'prioriteit', 'niet weerhouden'] as const
export type SpelerStatus = (typeof SPELER_STATUSSEN)[number]
const isSpelerStatus = (v: unknown): v is SpelerStatus => (SPELER_STATUSSEN as readonly unknown[]).includes(v)

export const ADVIEZEN = ['opnieuw bekijken', 'opvolgen', 'uitnodigen voor testtraining', 'niet weerhouden'] as const
export type Advies = (typeof ADVIEZEN)[number]
const isAdvies = (v: unknown): v is Advies => (ADVIEZEN as readonly unknown[]).includes(v)

export const OPDRACHT_STATUSSEN = ['open', 'uitgevoerd', 'geannuleerd'] as const
export type OpdrachtStatus = (typeof OPDRACHT_STATUSSEN)[number]
const isOpdrachtStatus = (v: unknown): v is OpdrachtStatus => (OPDRACHT_STATUSSEN as readonly unknown[]).includes(v)

/** Voorstel, te bevestigen in de DPIA: dossiers zonder nieuw verslag na zoveel maanden worden voorgesteld om te verwijderen */
export const BEWAARTERMIJN_MAANDEN = 24

export type ExterneSpeler = {
  id: string
  naam: string
  geboortejaar: number | null // enkel het jaar, geen volledige geboortedatum
  club: string
  positie: string
  voet: '' | 'links' | 'rechts' | 'beide'
  status: SpelerStatus
  notitie: string
  door: string // e-mail van wie het dossier aanmaakte
  aangemaakt: string // JJJJ-MM-DD
  // spelerfiche
  geslacht: '' | 'jongen' | 'meisje'
  geboortedatum: string // optioneel, nodig bij de aansluiting
  woonplaats: string // gemeente
  niveau: string // huidig team of reeks, bv. U13 provinciaal
  positie2: string
  bron: string // hoe bij ons terechtgekomen: scout, trainer, zelf aangemeld, ...
  bronInfo: string // toelichting bij 'andere'
  clubContact: string // contactpersoon bij de huidige club
  nooitAangesloten: boolean // nog nooit aangesloten in clubverband
  doelTeamId: string // team waar de speler zou testen of spelen
  contactNaam: string
  contactRelatie: string
  contactTelefoon: string
  contactEmail: string
  toestemming: string // datum waarop speler/ouders toestemming gaven om contactgegevens te bewaren
  // aanmelding (zelfde opbouw als het aanmeldingsformulier van de club)
  nationaliteit: string
  adres: string // straat en nummer: enkel met toestemming
  postcode: string // enkel met toestemming
  parcours: Parcours[] // dit en vorig seizoen: club, competitie, categorie, trainer, coördinator
  wedstrijdenElite: number | null // aantal wedstrijden dit seizoen
  wedstrijdenInterprov: number | null
  selectiesNationaal: number | null // aantal selecties dit seizoen
  selectiesProvinciaal: number | null
  positie3: string
  schoolNaam: string // school en studie: enkel met toestemming
  schoolGemeente: string
  onderwijsvorm: string
  leerjaar: string
  richting: string
  lengte: number | null // cm
  gewicht: number | null // kg
  vma: number | null // km/u
  // opvolging
  fase: Fase
  stand: string // vrij tekstkader: stand van zaken
  volgendeActie: string
  volgendeDatum: string
  verantwoordelijke: string // e-mail
  tijdlijn: Gebeurtenis[]
  reden: string // waarom gestopt
  persoonId: string // na aansluiting in Spelersbeheer
  gewijzigd: string
}

/** Eén seizoen in het sportief parcours */
export type Parcours = { seizoen: string; club: string; competitie: string; categorie: string; trainer: string; coordinator: string }
export const LEEG_PARCOURS: Omit<Parcours, 'seizoen'> = { club: '', competitie: '', categorie: '', trainer: '', coordinator: '' }

/** Parcours uit JSON; onbekende of lege lijnen vallen weg */
export function leesParcours(v: unknown): Parcours[] {
  try {
    const x: unknown = typeof v === 'string' && v ? JSON.parse(v) : v
    if (!Array.isArray(x)) return []
    const t = (w: unknown) => (typeof w === 'string' ? w : '')
    return x
      .filter((p): p is Record<string, unknown> => !!p && typeof p === 'object')
      .map((p) => ({ seizoen: t(p.seizoen), club: t(p.club), competitie: t(p.competitie), categorie: t(p.categorie), trainer: t(p.trainer), coordinator: t(p.coordinator) }))
      .filter((p) => p.seizoen && (p.club || p.competitie || p.categorie || p.trainer || p.coordinator))
  } catch {
    return []
  }
}

/** Seizoensnaam, bv. 2026-2027 voor startjaar 2026 */
export const seizoenNaam = (startjaar: number) => `${startjaar}-${startjaar + 1}`

/**
 * Het parcours zoals de fiche het toont: dit seizoen en vorig seizoen, altijd allebei.
 * Club en competitie van dit seizoen zijn de huidige club en het niveau van de fiche.
 */
export function parcoursVoorFiche(sp: Pick<ExterneSpeler, 'parcours' | 'club' | 'niveau'>, startjaar: number): Parcours[] {
  return [seizoenNaam(startjaar), seizoenNaam(startjaar - 1)].map((seizoen, i) => {
    const p = { ...LEEG_PARCOURS, ...sp.parcours.find((x) => x.seizoen === seizoen), seizoen }
    return i === 0 ? { ...p, club: sp.club, competitie: sp.niveau } : p
  })
}

/** Getal uit een invulveld; leeg of ongeldig wordt null */
export const leesGetal = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(',', '.').trim() || NaN)
  return Number.isFinite(n) && n >= 0 ? n : null
}

/** Lege velden van een nieuwe spelerfiche */
export const LEGE_FICHE: Omit<ExterneSpeler, 'id' | 'naam' | 'geboortejaar' | 'club' | 'positie' | 'voet' | 'status' | 'notitie' | 'door' | 'aangemaakt'> = {
  geslacht: '', geboortedatum: '', woonplaats: '', niveau: '', positie2: '', bron: '', bronInfo: '', clubContact: '', nooitAangesloten: false, doelTeamId: '',
  contactNaam: '', contactRelatie: '', contactTelefoon: '', contactEmail: '', toestemming: '',
  nationaliteit: '', adres: '', postcode: '', parcours: [], wedstrijdenElite: null, wedstrijdenInterprov: null, selectiesNationaal: null, selectiesProvinciaal: null,
  positie3: '', schoolNaam: '', schoolGemeente: '', onderwijsvorm: '', leerjaar: '', richting: '', lengte: null, gewicht: null, vma: null,
  fase: 'gespot', stand: '', volgendeActie: '', volgendeDatum: '', verantwoordelijke: '', tijdlijn: [], reden: '', persoonId: '', gewijzigd: '',
}

// ---------------------------------------------------------------- tijdlijn

export const FASES = ['gespot', 'op te bellen', 'opgebeld', 'testtraining', 'beslissing', 'aanbod', 'akkoord', 'gestopt'] as const
export type Fase = (typeof FASES)[number]
export const FASE_NAAM: Record<Fase, string> = {
  gespot: 'Gespot',
  'op te bellen': 'Moet opgebeld worden',
  opgebeld: 'Opgebeld',
  testtraining: 'Testtrainingen',
  beslissing: 'Beslissing nemen',
  aanbod: 'Aanbod gedaan',
  akkoord: 'Akkoord',
  gestopt: 'Gestopt',
}
/** De gewone volgorde; 'gestopt' staat er los van */
export const LIJN = FASES.filter((f) => f !== 'gestopt')
export const leesFase = (v: unknown): Fase => ((FASES as readonly unknown[]).includes(v) ? (v as Fase) : 'gespot')
/** Aanbod en akkoord, en een fiche afsluiten: enkel TVJO, hoofdscout of coördinator */
export const FASES_MET_AKKOORD: readonly Fase[] = ['aanbod', 'akkoord']

export const GEBEURTENIS_SOORTEN = ['telefoon', 'mail', 'gesprek', 'notitie', 'fase', 'testtraining'] as const
export type GebeurtenisSoort = (typeof GEBEURTENIS_SOORTEN)[number]
export type Gebeurtenis = { id: string; datum: string; soort: GebeurtenisSoort; tekst: string; door: string }

export function leesTijdlijn(v: unknown): Gebeurtenis[] {
  const ruw = json(v, [])
  if (!Array.isArray(ruw)) return []
  return ruw
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    .map((x, i) => ({
      id: String(x.id ?? `g${i + 1}`),
      datum: String(x.datum ?? ''),
      soort: (GEBEURTENIS_SOORTEN as readonly unknown[]).includes(x.soort) ? (x.soort as GebeurtenisSoort) : 'notitie',
      tekst: String(x.tekst ?? ''),
      door: String(x.door ?? ''),
    }))
}

/** Nieuwe gebeurtenis bovenaan de tijdlijn */
export function metGebeurtenis(lijn: Gebeurtenis[], g: Omit<Gebeurtenis, 'id'>): Gebeurtenis[] {
  let n = lijn.length + 1
  while (lijn.some((x) => x.id === `g${n}`)) n++
  return [{ id: `g${n}`, ...g }, ...lijn]
}

/** Waarom deze faswissel niet mag, of null */
export function faseWissel(sp: Pick<ExterneSpeler, 'fase'>, naar: Fase, r: ScoutRecht, reden = ''): string | null {
  if (sp.fase === naar) return 'De speler staat al in die fase.'
  if ((FASES_MET_AKKOORD.includes(naar) || naar === 'gestopt' || FASES_MET_AKKOORD.includes(sp.fase)) && !isCoordinator(r))
    return 'Aanbod, akkoord en stoppen beslist de TVJO of de hoofdscout.'
  if (naar === 'gestopt' && !reden.trim()) return 'Geef een reden waarom de opvolging stopt.'
  return null
}

export const contactToegelaten = (sp: Pick<ExterneSpeler, 'toestemming'>) => /^\d{4}-\d{2}-\d{2}$/.test(sp.toestemming)
/** Gegevens die enkel met toestemming bewaard worden: contact, adres en school */
export const heeftContact = (sp: Pick<ExterneSpeler, 'contactNaam' | 'contactTelefoon' | 'contactEmail'> & Partial<Pick<ExterneSpeler, 'adres' | 'postcode' | 'schoolNaam' | 'schoolGemeente'>>) =>
  !!(sp.contactNaam || sp.contactTelefoon || sp.contactEmail || sp.adres || sp.postcode || sp.schoolNaam || sp.schoolGemeente)

/** Wat er voor deze speler moet gebeuren (voor het overzicht en het startscherm) */
export function actiesNodig(sp: ExterneSpeler, vandaag: string, extra: { feedbackTeLaat?: number; testsKlaar?: boolean } = {}): string[] {
  if (sp.fase === 'gestopt' || sp.fase === 'akkoord') return sp.fase === 'akkoord' && !sp.persoonId ? ['aansluiten'] : []
  const uit: string[] = []
  if (sp.fase === 'op te bellen') uit.push('bellen')
  if (sp.volgendeDatum && sp.volgendeDatum < vandaag) uit.push('actie te laat')
  if (extra.feedbackTeLaat) uit.push('feedback te laat')
  if (extra.testsKlaar && (sp.fase === 'testtraining' || sp.fase === 'beslissing')) uit.push('beslissen')
  return uit
}

export type Opdracht = {
  id: string
  titel: string // bv. "SV Voorbeeld U13 - FC Fictief U13"
  datum: string
  plaats: string
  leeftijd: string // bv. U13
  scout: string // e-mail
  spelerIds: string[] // optioneel: spelers om specifiek te bekijken
  uitleg: string
  status: OpdrachtStatus
  door: string
}

export type Verslag = {
  id: string
  spelerId: string
  opdrachtId: string
  datum: string
  context: string // wedstrijd of tornooi
  scores: Partial<Record<Rubriek, number>>
  sterktes: string
  werkpunten: string
  advies: Advies
  door: string
}

const json = (v: unknown, standaard: unknown): unknown => {
  try {
    return typeof v === 'string' && v ? JSON.parse(v) : standaard
  } catch {
    return standaard
  }
}

export const leesSpelerStatus = (v: unknown): SpelerStatus => (isSpelerStatus(v) ? v : 'volgen')
export const leesAdvies = (v: unknown): Advies => (isAdvies(v) ? v : 'opnieuw bekijken')
export const leesOpdrachtStatus = (v: unknown): OpdrachtStatus => (isOpdrachtStatus(v) ? v : 'open')
export const leesVoet = (v: unknown): ExterneSpeler['voet'] => (v === 'links' || v === 'rechts' || v === 'beide' ? v : '')
export function leesGeboortejaar(v: unknown): number | null {
  const n = Math.round(Number(v))
  return Number.isFinite(n) && n >= 1990 && n <= 2100 ? n : null
}

export function leesScores(v: unknown): Verslag['scores'] {
  const ruw = json(v, {})
  const uit: Verslag['scores'] = {}
  if (!ruw || typeof ruw !== 'object' || Array.isArray(ruw)) return uit
  for (const r of RUBRIEKEN) {
    const n = Math.round(Number((ruw as Record<string, unknown>)[r]))
    if (n >= 1 && n <= SCHAAL) uit[r] = n
  }
  return uit
}

// ---------------------------------------------------------------- rechten

export type ScoutRecht = { heeft: (h: 'B' | 'A' | 'W' | 'V' | 'G') => boolean; email: string }

/** Coördinator: ziet alle dossiers, wijst opdrachten toe, wijzigt de status van een speler */
export const isCoordinator = (r: ScoutRecht) => r.heeft('G')

const zelfde = (a: string, b: string) => !!a && a.toLowerCase() === b.toLowerCase()

/**
 * Mag deze gebruiker het dossier van deze externe speler zien?
 * Coördinator: alles. Scout: wat hij zelf aanmaakte, waarover hij een verslag schreef
 * of waarvoor hij een opdracht kreeg.
 */
export function magSpelerZien(sp: ExterneSpeler, r: ScoutRecht, verslagen: Verslag[], opdrachten: Opdracht[]): boolean {
  if (!r.heeft('B')) return false
  if (isCoordinator(r)) return true
  return (
    zelfde(sp.door, r.email) ||
    verslagen.some((v) => v.spelerId === sp.id && zelfde(v.door, r.email)) ||
    opdrachten.some((o) => o.status !== 'geannuleerd' && o.spelerIds.includes(sp.id) && zelfde(o.scout, r.email))
  )
}

/** Verslagen die deze gebruiker mag lezen: coördinator alles, scout enkel de eigen */
export const magVerslagZien = (v: Verslag, r: ScoutRecht) => r.heeft('B') && (isCoordinator(r) || zelfde(v.door, r.email))
/** Eigen verslag wijzigen (W), of als coördinator */
export const magVerslagWijzigen = (v: Verslag, r: ScoutRecht) => r.heeft('W') && (isCoordinator(r) || zelfde(v.door, r.email))
export const magOpdrachtZien = (o: Opdracht, r: ScoutRecht) => r.heeft('B') && (isCoordinator(r) || zelfde(o.scout, r.email))
/** Spelersgegevens wijzigen: coördinator, of de scout die het dossier aanmaakte (de status blijft voor de coördinator) */
export const magSpelerWijzigen = (sp: ExterneSpeler, r: ScoutRecht) => r.heeft('W') && (isCoordinator(r) || zelfde(sp.door, r.email))

// ---------------------------------------------------------------- samenvatting

/** Gemiddelde per rubriek over de verslagen (afgerond op 1 decimaal), en het totaal */
export function profiel(verslagen: Pick<Verslag, 'scores'>[]) {
  const per: Partial<Record<Rubriek, number>> = {}
  for (const r of RUBRIEKEN) {
    const w = verslagen.map((v) => v.scores[r]).filter((x): x is number => typeof x === 'number')
    if (w.length) per[r] = Math.round((w.reduce((a, b) => a + b, 0) / w.length) * 10) / 10
  }
  const alle = Object.values(per)
  const totaal = alle.length ? Math.round((alle.reduce((a, b) => a + b, 0) / alle.length) * 10) / 10 : null
  return { per, totaal }
}

/** Samenvatting van een speler: aantal verslagen, aantal verschillende scouts, laatste advies en datum */
export function samenvatting(spelerId: string, verslagen: Verslag[]) {
  const eigen = verslagen.filter((v) => v.spelerId === spelerId).sort((a, b) => a.datum.localeCompare(b.datum))
  const laatste = eigen.at(-1)
  return {
    aantal: eigen.length,
    scouts: new Set(eigen.map((v) => v.door.toLowerCase())).size,
    laatsteAdvies: laatste?.advies ?? null,
    laatsteDatum: laatste?.datum ?? '',
    ...profiel(eigen),
  }
}

const maandenTerug = (d: string, m: number) => {
  const [j, mm, dd] = d.split('-').map(Number)
  const t = new Date(Date.UTC(j, mm - 1 - m, 1))
  const laatsteDag = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate()
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(dd, laatsteDag)).padStart(2, '0')}`
}

/**
 * Dossiers die over de bewaartermijn zijn: geen verslag (en niet aangemaakt) in de laatste
 * BEWAARTERMIJN_MAANDEN maanden, of 'niet weerhouden' zonder verslag in de laatste 6 maanden.
 */
export function overBewaartermijn(sp: ExterneSpeler, verslagen: Verslag[], vandaag: string, maanden = BEWAARTERMIJN_MAANDEN): boolean {
  const laatste = verslagen.filter((v) => v.spelerId === sp.id).reduce((m, v) => (v.datum > m ? v.datum : m), sp.aangemaakt)
  const grens = sp.status === 'niet weerhouden' ? maandenTerug(vandaag, 6) : maandenTerug(vandaag, maanden)
  return !!laatste && laatste < grens
}

/** Leeftijdscategorie (Uxx) in een seizoen dat start in startjaar: U = startjaar + 1 - geboortejaar */
export const categorie = (geboortejaar: number | null, startjaar: number) => (geboortejaar ? `U${startjaar + 1 - geboortejaar}` : '')

/** Mogelijk dubbel dossier: zelfde naam (zonder hoofdletters en spaties) en zelfde geboortejaar */
export function mogelijkDubbel(nieuw: Pick<ExterneSpeler, 'naam' | 'geboortejaar'>, bestaand: ExterneSpeler[]) {
  const k = (n: string) => n.toLowerCase().replace(/\s+/g, ' ').trim()
  return bestaand.filter((b) => k(b.naam) === k(nieuw.naam) && (!nieuw.geboortejaar || !b.geboortejaar || b.geboortejaar === nieuw.geboortejaar))
}

export const POSITIES = ['doelman', 'centrale verdediger', 'flankverdediger', 'verdedigende middenvelder', 'centrale middenvelder', 'aanvallende middenvelder', 'flankaanvaller', 'spits'] as const

/**
 * Shortlist (schaduwploeg) voor een leeftijdscategorie: spelers met status prioriteit of interessant,
 * per positie, prioriteit eerst en dan het hoogste profiel.
 */
export function shortlist(spelers: ExterneSpeler[], verslagen: Verslag[], leeftijd: string, startjaar: number) {
  const kandidaten = spelers
    .filter((sp) => (sp.status === 'prioriteit' || sp.status === 'interessant') && (!leeftijd || categorie(sp.geboortejaar, startjaar) === leeftijd))
    .map((sp) => ({ speler: sp, ...samenvatting(sp.id, verslagen) }))
    .sort((a, b) => Number(b.speler.status === 'prioriteit') - Number(a.speler.status === 'prioriteit') || (b.totaal ?? 0) - (a.totaal ?? 0))
  const posities = [...POSITIES, 'andere'] as string[]
  return posities
    .map((p) => ({ positie: p, spelers: kandidaten.filter((k) => (p === 'andere' ? !(POSITIES as readonly string[]).includes(k.speler.positie) : k.speler.positie === p)) }))
    .filter((g) => g.spelers.length)
}
