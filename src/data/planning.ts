// Planning en kalender: zuivere functies (getest in planning.test.ts).
// Datums zijn tekst JJJJ-MM-DD, uren tekst UU:MM (lokale tijd van de club).

export const SOORTEN = ['training', 'wedstrijd', 'tornooi', 'activiteit', 'vergadering'] as const
export type Soort = (typeof SOORTEN)[number]

export type Activiteit = {
  id: string
  titel: string
  soort: Soort
  datum: string
  start: string
  einde: string
  teamIds: string[] // leeg = clubbreed
  locatie: string
  tegenstander: string
  thuisUit: '' | 'thuis' | 'uit'
  status: 'gepland' | 'afgelast'
  notitie: string
  reeksId: string
  door: string // e-mail van wie aanmaakte
  externId?: string // wedstrijdnummer/UID uit een geïmporteerde speelkalender
}

const dag = 864e5
const naarMs = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)))
const naarDatum = (ms: number) => new Date(ms).toISOString().slice(0, 10)

export function plusDagen(d: string, n: number): string {
  return naarDatum(naarMs(d) + n * dag)
}

/** Maandag van de week waarin d valt */
export function weekStart(d: string): string {
  const wd = (new Date(naarMs(d)).getUTCDay() + 6) % 7 // ma=0
  return plusDagen(d, -wd)
}

export function dagenVanWeek(maandag: string): string[] {
  return Array.from({ length: 7 }, (_, i) => plusDagen(maandag, i))
}

/** ISO-weeknummer */
export function weeknummer(d: string): number {
  const ms = naarMs(d)
  const donderdag = ms + (3 - ((new Date(ms).getUTCDay() + 6) % 7)) * dag
  const jaarStart = Date.UTC(new Date(donderdag).getUTCFullYear(), 0, 1)
  return 1 + Math.floor((donderdag - jaarStart) / (7 * dag))
}

const DAGNAMEN = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag']
export const dagNaam = (d: string) => DAGNAMEN[new Date(naarMs(d)).getUTCDay()]

/** Datums van een wekelijkse reeks, van start tot en met tot (max. 52) */
export function wekelijks(start: string, tot: string): string[] {
  const uit: string[] = []
  for (let d = start; d <= tot && uit.length < 52; d = plusDagen(d, 7)) uit.push(d)
  return uit
}

export function overlapt(a: Pick<Activiteit, 'datum' | 'start' | 'einde'>, b: Pick<Activiteit, 'datum' | 'start' | 'einde'>) {
  return a.datum === b.datum && a.start < b.einde && b.start < a.einde
}

/** Activiteiten die tegelijk op hetzelfde terrein, of met hetzelfde team, gepland staan */
export function conflicten(nieuw: Omit<Activiteit, 'id'> & { id?: string }, bestaand: Activiteit[]) {
  return bestaand.filter(
    (b) =>
      b.id !== nieuw.id &&
      b.status !== 'afgelast' &&
      overlapt(nieuw, b) &&
      ((nieuw.locatie && b.locatie.toLowerCase() === nieuw.locatie.toLowerCase()) ||
        b.teamIds.some((t) => nieuw.teamIds.includes(t))),
  )
}

/** Standaardtitel als er geen ingevuld is */
export function standaardTitel(a: Pick<Activiteit, 'soort' | 'teamIds' | 'tegenstander' | 'thuisUit'>, teamNaam: (id: string) => string) {
  const teams = a.teamIds.map(teamNaam).join(', ')
  const soort = a.soort.charAt(0).toUpperCase() + a.soort.slice(1)
  if (a.soort === 'wedstrijd' && a.tegenstander) {
    const t = teams || 'K. Racing Waregem'
    return a.thuisUit === 'uit' ? `${a.tegenstander} - ${t}` : `${t} - ${a.tegenstander}`
  }
  return teams ? `${soort} ${teams}` : soort
}

/** Mag de gebruiker deze activiteit zien? Clubbrede activiteiten ziet iedereen met planningsrecht. */
export function zichtbaar(a: Activiteit, magTeam: (teamId: string) => boolean) {
  return a.teamIds.length === 0 || a.teamIds.some(magTeam)
}

// --------------------------------------------------------------- iCalendar

const icsTekst = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
const icsTijd = (d: string, u: string) => `${d.replace(/-/g, '')}T${u.replace(':', '')}00`

/** Agenda-bestand (.ics) voor Outlook, Google en gsm. Tijden zijn lokaal (Belgische tijd). */
export function naarIcs(activiteiten: Activiteit[], nu = new Date()): string {
  const stempel = nu.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
  const regels = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//K. Racing Waregem//Planning//NL', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:K. Racing Waregem']
  for (const a of activiteiten) {
    regels.push(
      'BEGIN:VEVENT',
      `UID:${a.id}@k-racing-waregem`,
      `DTSTAMP:${stempel}`,
      `DTSTART:${icsTijd(a.datum, a.start)}`,
      `DTEND:${icsTijd(a.datum, a.einde)}`,
      `SUMMARY:${icsTekst((a.status === 'afgelast' ? 'AFGELAST: ' : '') + a.titel)}`,
    )
    if (a.locatie) regels.push(`LOCATION:${icsTekst(a.locatie)}`)
    if (a.notitie) regels.push(`DESCRIPTION:${icsTekst(a.notitie)}`)
    if (a.status === 'afgelast') regels.push('STATUS:CANCELLED')
    regels.push('END:VEVENT')
  }
  regels.push('END:VCALENDAR')
  return regels.join('\r\n') + '\r\n'
}
