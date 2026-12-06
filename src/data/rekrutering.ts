// Rekrutering en transfers (module 12): zuivere functies, getest in rekrutering.test.ts.
// Een dossier per speler doorloopt de stappen van een pijplijn die de club zelf instelt:
// inkomend (nieuwe spelers aantrekken) of uitgaand (eigen spelers die vertrekken).
// Stappen met 'akkoord' vragen eerst de goedkeuring van een coördinator (recht G).

export const RICHTINGEN = ['inkomend', 'uitgaand'] as const
export type Richting = (typeof RICHTINGEN)[number]
export const isRichting = (v: unknown): v is Richting => (RICHTINGEN as readonly unknown[]).includes(v)

export const STAP_SOORTEN = ['open', 'gewonnen', 'verloren'] as const
export type StapSoort = (typeof STAP_SOORTEN)[number]

export type Stap = { id: string; naam: string; volgorde: number; richting: Richting; soort: StapSoort; akkoord: boolean }

export const AKKOORD_STATUSSEN = ['', 'gevraagd', 'goedgekeurd', 'geweigerd'] as const
export type AkkoordStatus = (typeof AKKOORD_STATUSSEN)[number]

export const ACTIE_SOORTEN = ['telefoon', 'mail', 'gesprek', 'testtraining', 'notitie'] as const
export type ActieSoort = (typeof ACTIE_SOORTEN)[number]
export type Actie = { id: string; datum: string; soort: ActieSoort; tekst: string; door: string }

export type Dossier = {
  id: string
  naam: string
  richting: Richting
  scoutSpelerId: string // uit scouting (inkomend)
  persoonId: string // eigen speler (uitgaand) of na aansluiting (inkomend)
  geboortejaar: number | null
  club: string // huidige club (inkomend) of club waar hij naartoe gaat (uitgaand)
  positie: string
  doelseizoen: string // bv. 2027-2028
  leeftijd: string // doelcategorie, bv. U13
  stapId: string
  verantwoordelijke: string // e-mail
  contactNaam: string
  contactTelefoon: string
  contactEmail: string
  toestemming: string // datum waarop ouders toestemming gaven om contactgegevens te bewaren, of leeg
  akkoord: AkkoordStatus
  akkoordDoor: string
  acties: Actie[]
  volgendeActie: string
  volgendeDatum: string
  reden: string // waarom afgehaakt of vertrokken
  gewijzigd: string // datum van de laatste stapwissel
  door: string
}

/** Voorstel: afgesloten dossiers worden na zoveel maanden voorgesteld om te verwijderen (te bevestigen in de DPIA) */
export const BEWAARTERMIJN_MAANDEN = 12

const tekst = (v: unknown) => (v === null || v === undefined ? '' : String(v))
const datum = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(tekst(v)) ? tekst(v) : '')

export const leesAkkoord = (v: unknown): AkkoordStatus => ((AKKOORD_STATUSSEN as readonly unknown[]).includes(v) ? (v as AkkoordStatus) : '')
export const leesSoort = (v: unknown): StapSoort => ((STAP_SOORTEN as readonly unknown[]).includes(v) ? (v as StapSoort) : 'open')

export function leesActies(v: unknown): Actie[] {
  let ruw: unknown = []
  try {
    ruw = typeof v === 'string' && v ? JSON.parse(v) : []
  } catch {
    ruw = []
  }
  if (!Array.isArray(ruw)) return []
  return ruw
    .filter((a): a is Record<string, unknown> => !!a && typeof a === 'object' && !!tekst((a as Record<string, unknown>).tekst).trim())
    .map((a, i) => ({
      id: tekst(a.id) || `a${i + 1}`,
      datum: datum(a.datum),
      soort: (ACTIE_SOORTEN as readonly unknown[]).includes(a.soort) ? (a.soort as ActieSoort) : 'notitie',
      tekst: tekst(a.tekst).trim(),
      door: tekst(a.door),
    }))
    .sort((a, b) => b.datum.localeCompare(a.datum))
}

/** Startvoorstel voor de pijplijn; de club past namen, volgorde en akkoord aan */
export function standaardStappen(): Omit<Stap, 'id'>[] {
  const s = (naam: string, volgorde: number, richting: Richting, soort: StapSoort = 'open', akkoord = false) => ({ naam, volgorde, richting, soort, akkoord })
  return [
    s('Kandidaat', 1, 'inkomend'),
    s('Contact gelegd', 2, 'inkomend'),
    s('Testtraining', 3, 'inkomend'),
    s('Gesprek', 4, 'inkomend'),
    s('Aanbod', 5, 'inkomend', 'open', true),
    s('Akkoord', 6, 'inkomend', 'gewonnen', true),
    s('Afgehaakt', 7, 'inkomend', 'verloren'),
    s('Melding vertrek', 1, 'uitgaand'),
    s('Gesprek', 2, 'uitgaand'),
    s('Vrijgave', 3, 'uitgaand', 'open', true),
    s('Vertrokken', 4, 'uitgaand', 'gewonnen'),
    s('Blijft', 5, 'uitgaand', 'verloren'),
  ]
}

export const stappenVoor = (richting: Richting, stappen: Stap[]) => stappen.filter((s) => s.richting === richting).sort((a, b) => a.volgorde - b.volgorde)

/**
 * Mag het dossier naar deze stap? Null = ja, anders de reden.
 * Een stap met akkoord vraagt eerst de goedkeuring van een coördinator.
 */
export function naarStap(d: Pick<Dossier, 'akkoord' | 'richting'>, stap: Stap): string | null {
  if (stap.richting !== d.richting) return 'Deze stap hoort bij een andere richting.'
  if (stap.akkoord && d.akkoord !== 'goedgekeurd') return `Voor "${stap.naam}" is eerst een akkoord van de coördinator nodig.`
  return null
}

/** Volgende actie ligt in het verleden en het dossier is nog open */
export const achterstallig = (d: Pick<Dossier, 'volgendeDatum'>, stap: Pick<Stap, 'soort'> | undefined, vandaag: string) =>
  (!stap || stap.soort === 'open') && !!d.volgendeDatum && d.volgendeDatum < vandaag

/** Aantal per stap en de slaagkans: gewonnen / (gewonnen + verloren) */
export function trechter(dossiers: Pick<Dossier, 'stapId' | 'richting'>[], stappen: Stap[], richting: Richting) {
  const lijst = stappenVoor(richting, stappen)
  const per = lijst.map((s) => ({ stap: s, aantal: dossiers.filter((d) => d.richting === richting && d.stapId === s.id).length }))
  const som = (soort: StapSoort) => per.filter((p) => p.stap.soort === soort).reduce((a, p) => a + p.aantal, 0)
  const gewonnen = som('gewonnen')
  const verloren = som('verloren')
  return { per, open: som('open'), gewonnen, verloren, slaagkans: gewonnen + verloren ? Math.round((gewonnen * 100) / (gewonnen + verloren)) : null }
}

const maandenTerug = (d: string, m: number) => {
  const [j, mm] = d.split('-').map(Number)
  const t = new Date(Date.UTC(j, mm - 1 - m, 1))
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}${d.slice(7)}`
}

/** Afgesloten (gewonnen of verloren) en sinds de bewaartermijn niet meer gewijzigd */
export function overBewaartermijn(d: Pick<Dossier, 'gewijzigd'>, stap: Pick<Stap, 'soort'> | undefined, vandaag: string, maanden = BEWAARTERMIJN_MAANDEN) {
  return !!stap && stap.soort !== 'open' && !!d.gewijzigd && d.gewijzigd < maandenTerug(vandaag, maanden)
}

/** "Lowie Bracke (fictief)" -> voornaam Lowie, achternaam "Bracke (fictief)" */
export function splitsNaam(naam: string) {
  const delen = naam.trim().split(/\s+/)
  return { voornaam: delen[0] ?? '', achternaam: delen.slice(1).join(' ') }
}

/** Seizoen na het huidige: "2026-2027" -> "2027-2028" */
export function volgendSeizoen(startjaar: number) {
  return `${startjaar + 1}-${startjaar + 2}`
}

/** Contactgegevens mogen enkel bewaard worden met toestemming */
export const contactToegelaten = (d: Pick<Dossier, 'toestemming'>) => !!d.toestemming
