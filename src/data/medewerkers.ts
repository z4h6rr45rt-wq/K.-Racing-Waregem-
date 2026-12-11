// Medewerkers koppelen aan teams vanuit de clubadministratie: trainers en afgevaardigden.
// De clubadministratie kent enkel deze teamfuncties toe; andere rollen blijven bij de beheerder.
import type { GebruikerRol } from './repo'

/** Rolcodes die de clubadministratie aan één of meer teams mag koppelen */
export const TEAMFUNCTIES = ['hoofdtrainer', 'assistent_trainer', 'keeperstrainer', 'fysieke_trainer', 'teamafgevaardigde'] as const

export const isTeamfunctie = (code: string) => (TEAMFUNCTIES as readonly string[]).includes(code)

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
