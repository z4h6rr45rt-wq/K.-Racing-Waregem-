// Tornooien: eigen tornooien (de club organiseert, opgemaakt in Tournify via PSD) en externe tornooien
// waaraan onze teams deelnemen. Zuivere functies, getest in tornooien.test.ts.

import { plusDagen } from './planning'

export const TORNOOI_SOORTEN = ['eigen', 'extern'] as const
export type TornooiSoort = (typeof TORNOOI_SOORTEN)[number]
export const EDITIE_STATUSSEN = ['gepland', 'bevestigd', 'afgelopen', 'geannuleerd'] as const
export type EditieStatus = (typeof EDITIE_STATUSSEN)[number]

export type Tornooi = {
  id: string
  naam: string
  soort: TornooiSoort
  organisator: string // bij een extern tornooi: de club die organiseert
  locatie: string
  leeftijden: string // vrije tekst, bv. "U8 - U13"
  link: string // Tournify, PSD of site van het tornooi
  notitie: string
  door: string
}

export type Editie = {
  id: string
  tornooiId: string
  naam: string
  van: string // JJJJ-MM-DD
  tot: string // JJJJ-MM-DD (= van bij één dag)
  status: EditieStatus
  teamIds: string[]
  inschrijvenTot: string
  kost: string
  link: string // publieke link (inschrijving, tornooisite, Tournify-pagina voor deelnemers)
  beheerLink: string // beheerlink (bv. Tournify via PSD): enkel zichtbaar voor wie mag wijzigen
  notitie: string
  evaluatie: string
  planning: Record<string, string> // "teamId|datum" -> id van de activiteit in de planning
  door: string
}

export const leesSoort = (v: unknown): TornooiSoort => (v === 'extern' ? 'extern' : 'eigen')
export const leesStatus = (v: unknown): EditieStatus => ((EDITIE_STATUSSEN as readonly unknown[]).includes(v) ? (v as EditieStatus) : 'gepland')
export const leesTeams = (v: unknown): string[] => String(v ?? '').split(',').map((x) => x.trim()).filter(Boolean)
export function leesPlanning(v: unknown): Record<string, string> {
  try {
    const o = JSON.parse(String(v || '{}'))
    return o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).filter(([k, w]) => k && typeof w === 'string')) as Record<string, string> : {}
  } catch {
    return {}
  }
}

export const isLink = (l: string) => !l.trim() || /^https?:\/\/\S+$/i.test(l.trim())
const isDatum = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d)

/** Controle van een editie voor het bewaren; geeft de foutmelding of null */
export function editieFout(e: Pick<Editie, 'naam' | 'van' | 'tot' | 'inschrijvenTot' | 'link' | 'beheerLink'>): string | null {
  if (!e.naam.trim()) return 'Geef de naam van de editie.'
  if (!isDatum(e.van)) return 'Geef de (eerste) dag van het tornooi.'
  if (e.tot && !isDatum(e.tot)) return 'De laatste dag is geen geldige datum.'
  if (e.tot && e.tot < e.van) return 'De laatste dag ligt voor de eerste dag.'
  if (e.tot && plusDagen(e.van, 30) < e.tot) return 'Een editie duurt hoogstens 31 dagen.'
  if (e.inschrijvenTot && !isDatum(e.inschrijvenTot)) return 'De inschrijvingsdatum is geen geldige datum.'
  if (!isLink(e.link) || !isLink(e.beheerLink)) return 'Een link moet beginnen met https:// (of http://).'
  return null
}

export const laatsteDag = (e: Pick<Editie, 'van' | 'tot'>) => (e.tot && e.tot > e.van ? e.tot : e.van)

/** Dagen van de editie (max. 31) */
export function dagen(e: Pick<Editie, 'van' | 'tot'>): string[] {
  const uit: string[] = []
  for (let d = e.van; d <= laatsteDag(e) && uit.length < 31; d = plusDagen(d, 1)) uit.push(d)
  return uit
}

/** Komend of lopend, niet geannuleerd, op datum */
export function aankomend(edities: Editie[], nu: string): Editie[] {
  return edities.filter((e) => e.status !== 'geannuleerd' && laatsteDag(e) >= nu).sort((a, b) => a.van.localeCompare(b.van) || a.naam.localeCompare(b.naam))
}

/** De eerstvolgende editie van een tornooi (komend of lopend), of undefined */
export const volgendeEditie = (tornooiId: string, edities: Editie[], nu: string) => aankomend(edities.filter((e) => e.tornooiId === tornooiId), nu)[0]

/** Status op een gegeven dag: een geplande of bevestigde editie die voorbij is, telt als afgelopen */
export const statusOp = (e: Editie, nu: string): EditieStatus => (e.status !== 'geannuleerd' && laatsteDag(e) < nu ? 'afgelopen' : e.status)

/** Activiteit in de planning voor één team op één dag van het tornooi */
export function planningVelden(
  e: Pick<Editie, 'naam' | 'link'>,
  t: Pick<Tornooi, 'locatie' | 'organisator' | 'soort'>,
  p: { teamId: string; datum: string; start: string; einde: string; door: string },
) {
  const notitie = [t.soort === 'extern' && t.organisator ? `Organisator: ${t.organisator}` : '', e.link ? `Tornooi: ${e.link}` : ''].filter(Boolean).join('\n')
  return {
    Title: e.naam.trim(), Soort: 'tornooi', Datum: p.datum, Start: p.start, Einde: p.einde, TeamIds: p.teamId, Locatie: t.locatie.trim(),
    Tegenstander: '', ThuisUit: '', Status: 'gepland', Notitie: notitie, ReeksId: '', Door: p.door,
  }
}

export const planSleutel = (teamId: string, datum: string) => `${teamId}|${datum}`

/** Team-dagen van de editie die nog niet (meer) in de planning staan */
export function nogTePlannen(e: Pick<Editie, 'van' | 'tot' | 'teamIds' | 'planning'>, bestaandeActiviteiten: Set<string>) {
  const uit: { teamId: string; datum: string }[] = []
  for (const teamId of e.teamIds)
    for (const datum of dagen(e)) {
      const id = e.planning[planSleutel(teamId, datum)]
      if (!id || !bestaandeActiviteiten.has(id)) uit.push({ teamId, datum })
    }
  return uit
}
