// Scouting (module 11): zuivere functies, getest in scouting.test.ts.
// Externe spelers volgen, scoutingopdrachten toewijzen en scoutingverslagen schrijven.
// Een scout ziet enkel zijn eigen dossiers; coördinatoren (recht G) zien alles.
// Dataminimalisatie: enkel sportieve info, geen contactgegevens, foto's of gezondheidsinfo.
// Rekrutering (contact, gesprekken, akkoord) is module 12.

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
