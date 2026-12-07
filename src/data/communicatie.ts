// Communicatie (module 15): mededelingen voor de staf, zuivere functies, getest in communicatie.test.ts.
// Enkel voor stafleden die de app gebruiken; spelers en ouders worden hier niet bereikt.
// Er is geen server: een herinnering vertrekt via Outlook (mailto) vanuit de account van de afzender.
// Let op: het bestand met mededelingen is leesbaar voor alle staf met toegang tot de map Gegevens.
// De doelgroep is dus een filter in de app, geen afscherming: zet er geen vertrouwelijke info in.

export type Doelgroep = { iedereen: boolean; teams: string[]; rollen: string[] } // rollen = rolcodes

export type Mededeling = {
  id: string
  titel: string
  tekst: string
  doelgroep: Doelgroep
  belangrijk: boolean // lezen bevestigen
  vastgepind: boolean
  datum: string
  tot: string // leeg = geen einddatum
  versie: number // gaat omhoog bij een inhoudelijke wijziging; eerdere bevestigingen tellen dan niet meer
  door: string
}

export type Lezing = { id: string; mededelingId: string; email: string; versie: number; op: string }

/** Toekenning van een rol aan een persoon (zoals in RO_GebruikerRollen) */
export type Toekenning = { persoonId: string; rolId: string; teamId: string | null; leeftijdId: string | null; seizoenId: string | null }
export type Ik = { email: string; rolCodes: Set<string>; teamIds: Set<string> }

const lijst = (v: unknown) => (Array.isArray(v) ? [...new Set(v.map(String).filter(Boolean))] : [])

export function leesDoelgroep(v: unknown): Doelgroep {
  let ruw: unknown = null
  try {
    ruw = typeof v === 'string' && v ? JSON.parse(v) : null
  } catch {
    ruw = null
  }
  if (!ruw || typeof ruw !== 'object') return { iedereen: true, teams: [], rollen: [] }
  const r = ruw as Record<string, unknown>
  const teams = lijst(r.teams)
  const rollen = lijst(r.rollen)
  return { iedereen: r.iedereen === true || (!teams.length && !rollen.length), teams, rollen }
}

const gelijk = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/**
 * Rollen en teams van één persoon in het actieve seizoen. Een rol op leeftijd telt voor alle
 * teams van die leeftijd. Clubbrede rollen geven geen teams.
 */
export function profielVan(
  persoonId: string,
  email: string,
  toekenningen: Toekenning[],
  rolCode: Map<string, string>,
  teams: { id: string; leeftijdId: string | null; seizoenId: string }[],
  seizoenId: string | null,
): Ik {
  const mijn = toekenningen.filter((t) => t.persoonId === persoonId && (!t.seizoenId || t.seizoenId === seizoenId))
  const teamIds = new Set<string>()
  for (const t of mijn) {
    if (t.teamId) teamIds.add(t.teamId)
    else if (t.leeftijdId) teams.filter((x) => x.leeftijdId === t.leeftijdId && (!seizoenId || x.seizoenId === seizoenId)).forEach((x) => teamIds.add(x.id))
  }
  return { email, rolCodes: new Set(mijn.map((t) => rolCode.get(t.rolId)).filter((c): c is string => !!c)), teamIds }
}

/** Is de mededeling voor deze persoon bedoeld? */
export function isVoor(m: Pick<Mededeling, 'doelgroep'>, ik: Pick<Ik, 'rolCodes' | 'teamIds'>) {
  if (!ik.rolCodes.size) return false // geen staf in dit seizoen
  const d = m.doelgroep
  return d.iedereen || d.teams.some((t) => ik.teamIds.has(t)) || d.rollen.some((r) => ik.rolCodes.has(r))
}

export const actueel = (m: Pick<Mededeling, 'tot'>, vandaag: string) => !m.tot || m.tot >= vandaag

/** Heeft deze persoon de huidige versie gelezen? */
export function gelezenOp(m: Pick<Mededeling, 'id' | 'versie'>, email: string, lezingen: Lezing[]): string {
  const l = lezingen.filter((x) => x.mededelingId === m.id && x.versie >= m.versie && gelijk(x.email, email)).sort((a, b) => a.op.localeCompare(b.op))[0]
  return l?.op ?? ''
}

/** Vastgepind eerst, dan ongelezen belangrijke, dan de nieuwste */
export function sorteer<T extends Mededeling>(lijst: T[], email: string, lezingen: Lezing[]): T[] {
  const rang = (m: T) => (m.vastgepind ? 0 : m.belangrijk && !gelezenOp(m, email, lezingen) ? 1 : 2)
  return [...lijst].sort((a, b) => rang(a) - rang(b) || b.datum.localeCompare(a.datum) || b.id.localeCompare(a.id))
}

/** Actuele mededelingen voor mij die ik nog niet las (eigen mededelingen niet) */
export function ongelezen(lijst: Mededeling[], ik: Ik, lezingen: Lezing[], vandaag: string) {
  return sorteer(
    lijst.filter((m) => actueel(m, vandaag) && !gelijk(m.door, ik.email) && isVoor(m, ik) && !gelezenOp(m, ik.email, lezingen)),
    ik.email,
    lezingen,
  )
}

/** Wie las het al en wie nog niet (de afzender zelf telt niet mee) */
export function leesstand<P extends { email: string }>(m: Mededeling, ontvangers: P[], lezingen: Lezing[]) {
  const gelezen: { persoon: P; op: string }[] = []
  const open: P[] = []
  for (const p of ontvangers) {
    if (gelijk(p.email, m.door)) continue
    const op = gelezenOp(m, p.email, lezingen)
    if (op) gelezen.push({ persoon: p, op })
    else open.push(p)
  }
  return { gelezen, open, totaal: gelezen.length + open.length }
}

/** Korte omschrijving van de doelgroep */
export function doelgroepTekst(d: Doelgroep, teamNaam: (id: string) => string, rolNaam: (code: string) => string) {
  if (d.iedereen) return 'hele staf'
  return [...d.teams.map(teamNaam), ...d.rollen.map(rolNaam)].join(', ')
}

/** Inhoudelijke wijziging (titel of tekst): opnieuw laten bevestigen */
export const inhoudGewijzigd = (oud: Pick<Mededeling, 'titel' | 'tekst'>, nieuw: Pick<Mededeling, 'titel' | 'tekst'>) =>
  oud.titel.trim() !== nieuw.titel.trim() || oud.tekst.trim() !== nieuw.tekst.trim()

const MAX_MAILTO = 1900

/**
 * Herinnering via Outlook: adressen in BCC (ontvangers zien elkaars adres niet).
 * Null als de link te lang wordt voor een mailprogramma; kopieer dan de adressen.
 */
export function mailtoHerinnering(titel: string, emails: string[], link: string, wat = 'een mededeling die je nog niet gelezen hebt'): string | null {
  const adressen = [...new Set(emails.map((e) => e.trim()).filter((e) => /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(e)))]
  if (!adressen.length) return null
  const onderwerp = `Herinnering: ${titel}`
  const tekst = `Hallo,\n\nIn de app staat ${wat}: "${titel}".\n\n${link}\n\nSportieve groeten`
  const url = `mailto:?bcc=${adressen.map(encodeURIComponent).join(',')}&subject=${encodeURIComponent(onderwerp)}&body=${encodeURIComponent(tekst)}`
  return url.length > MAX_MAILTO ? null : url
}
