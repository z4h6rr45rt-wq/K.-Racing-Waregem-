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
