// Medewerkers een functie geven vanuit de clubadministratie: trainers en afgevaardigden per team,
// en enkele clubbrede functies. Andere rollen blijven bij de beheerder (Rol toekennen).
import type { GebruikerRol } from './repo'

/** Rolcodes die de clubadministratie aan één of meer teams mag koppelen */
export const TEAMFUNCTIES = ['hoofdtrainer', 'assistent_trainer', 'keeperstrainer', 'fysieke_trainer', 'teamafgevaardigde'] as const

export const isTeamfunctie = (code: string) => (TEAMFUNCTIES as readonly string[]).includes(code)

/** Clubbrede functies (zonder team); de verzorger (medische rol) enkel door een Super Administrator */
export const CLUBFUNCTIES = ['materiaalverantwoordelijke', 'medisch', 'tvjo', 'sportief_coordinator', 'jeugdcoordinator', 'bestuurslid'] as const

export const isClubfunctie = (code: string) => (CLUBFUNCTIES as readonly string[]).includes(code)

/** Naam van de functie zoals de club ze noemt */
export const FUNCTIENAAM: Record<string, string> = {
  teamafgevaardigde: 'Afgevaardigde',
  materiaalverantwoordelijke: 'Materiaalmeester',
  medisch: 'Verzorger',
  tvjo: 'TVJO',
  sportief_coordinator: 'Sportief coördinator',
  jeugdcoordinator: 'Jeugdcoördinator',
  bestuurslid: 'Bestuurslid',
}

/** Clubbrede toekenning (zonder team en zonder seizoen), of niets als de medewerker die rol al clubbreed heeft */
export function clubToekenning(
  p: { id: string; email: string },
  rolId: string,
  bestaande: Pick<GebruikerRol, 'persoonId' | 'rolId' | 'teamId' | 'leeftijdId'>[],
): Record<string, string>[] {
  if (bestaande.some((t) => t.persoonId === p.id && t.rolId === rolId && !t.teamId && !t.leeftijdId)) return []
  return [{ Title: p.email, PersoonId: p.id, RolId: rolId, TeamId: '', LeeftijdId: '', SeizoenId: '' }]
}

/**
 * Nieuwe roltoekenningen voor een medewerker: één per gekozen team, geldig in het actieve seizoen.
 * Een team waarvoor de medewerker die rol al heeft, wordt overgeslagen.
 */
export function teamToekenningen(
  p: { id: string; email: string },
  rolId: string,
  teamIds: string[],
  seizoenId: string,
  bestaande: Pick<GebruikerRol, 'persoonId' | 'rolId' | 'teamId'>[],
): Record<string, string>[] {
  const al = new Set(bestaande.filter((t) => t.persoonId === p.id && t.rolId === rolId).map((t) => t.teamId))
  return [...new Set(teamIds)]
    .filter((t) => t && !al.has(t))
    .map((teamId) => ({ Title: p.email, PersoonId: p.id, RolId: rolId, TeamId: teamId, LeeftijdId: '', SeizoenId: seizoenId }))
}

export type Staflid = { persoonId: string; naam: string; functie: string }

/**
 * Stafleden per team: wie via een roltoekenning aan het team gekoppeld is (actieve personen; spelers en ouders niet).
 * Volgorde: eerst de teamfuncties (hoofdtrainer, assistent, ..., afgevaardigde), dan andere rollen, telkens op naam.
 */
export function stafPerTeam(
  toekenningen: Pick<GebruikerRol, 'persoonId' | 'rolId' | 'teamId'>[],
  personen: { id: string; voornaam: string; achternaam: string; email: string; gearchiveerd: boolean }[],
  rollen: { id: string; code: string; naam: string }[],
): Map<string, Staflid[]> {
  // Ook stafleden zonder e-mailadres (nog niet ingevuld) staan erbij
  const persoon = new Map(personen.filter((p) => !p.gearchiveerd).map((p) => [p.id, p]))
  const rol = new Map(rollen.map((r) => [r.id, r]))
  const volgorde = (code: string) => {
    const i = (TEAMFUNCTIES as readonly string[]).indexOf(code)
    return i < 0 ? TEAMFUNCTIES.length : i
  }
  const uit = new Map<string, (Staflid & { orde: number })[]>()
  for (const t of toekenningen) {
    const p = persoon.get(t.persoonId)
    const r = rol.get(t.rolId)
    if (!t.teamId || !p || !r || r.code === 'speler' || r.code === 'ouder') continue // spelersportaal: geen staf
    const lijst = uit.get(t.teamId) ?? []
    const functie = FUNCTIENAAM[r.code] ?? r.naam
    if (lijst.some((x) => x.persoonId === p.id && x.functie === functie)) continue // dezelfde functie twee keer toegekend
    lijst.push({ persoonId: p.id, naam: `${p.voornaam} ${p.achternaam}`.trim(), functie, orde: volgorde(r.code) })
    uit.set(t.teamId, lijst)
  }
  return new Map(
    [...uit].map(([team, lijst]) => [
      team,
      lijst.sort((a, b) => a.orde - b.orde || a.naam.localeCompare(b.naam)).map(({ persoonId, naam, functie }) => ({ persoonId, naam, functie })),
    ]),
  )
}

/**
 * Nieuw staflid voor een team (vanuit Spelersbeheer): bestaat er al iemand met dit e-mailadres, dan krijgt die
 * enkel de functie bij het team erbij; anders een nieuwe persoon. Gearchiveerde personen worden niet hergebruikt.
 * Het e-mailadres mag (voorlopig) leeg blijven: dan wordt een staflid met dezelfde naam hergebruikt (stafIds = personen
 * met een roltoekenning), anders een nieuwe persoon zonder e-mailadres. Aanmelden kan pas met een e-mailadres.
 */
export function staflidVoorTeam(
  invoer: { email: string; voornaam: string; achternaam: string; rolId: string; teamId: string },
  personen: { id: string; email: string; gearchiveerd: boolean; voornaam: string; achternaam: string }[],
  stafIds: Set<string> = new Set(),
): { bestaand: { id: string; email: string; voornaam: string } | null; nieuw: Record<string, unknown> | null } {
  const email = invoer.email.trim().toLowerCase()
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Geef een geldig e-mailadres (het Microsoft 365-account van het staflid), of laat het veld leeg.')
  if (!invoer.rolId) throw new Error('Kies een functie.')
  if (!invoer.teamId) throw new Error('Kies een team.')
  const voornaam = invoer.voornaam.trim()
  const achternaam = invoer.achternaam.trim()
  if (email) {
    const zelfde = personen.find((p) => p.email.trim().toLowerCase() === email)
    if (zelfde?.gearchiveerd) throw new Error('Er is een gearchiveerde persoon met dit e-mailadres. Haal die eerst uit het archief in Administration Center → Gebruikers.')
    if (zelfde) return { bestaand: { id: zelfde.id, email, voornaam: zelfde.voornaam }, nieuw: null }
  }
  if (!voornaam || !achternaam) throw new Error('Geef de voornaam en de achternaam van het nieuwe staflid.')
  if (!email) {
    const klein = (x: string) => x.trim().toLowerCase()
    const zelfde = personen.find((p) => !p.gearchiveerd && stafIds.has(p.id) && klein(p.voornaam) === klein(voornaam) && klein(p.achternaam) === klein(achternaam))
    if (zelfde) return { bestaand: { id: zelfde.id, email: zelfde.email, voornaam: zelfde.voornaam }, nieuw: null }
  }
  return { bestaand: null, nieuw: { Title: `${voornaam} ${achternaam}`, Voornaam: voornaam, Achternaam: achternaam, Email: email, Gearchiveerd: false } }
}
