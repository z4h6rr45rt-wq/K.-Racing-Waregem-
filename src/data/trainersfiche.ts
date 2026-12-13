// Trainersfiche: persoonlijke gegevens, diploma's en bijscholing, en de historiek binnen de club van een staflid.
// Zuivere functies, getest in trainersfiche.test.ts. Diploma's en bijscholing staan in de lijsten van de vroegere
// module Trainersontwikkeling (RO_TrainerDiplomas, RO_TrainerBijscholingen, per e-mailadres van de trainer).

import type { GebruikerRol, Rol, Seizoen, Team } from './repo'

export type FicheToegang = { zien: boolean; gegevens: boolean; diplomas: boolean; rollen: boolean }

/**
 * - beheer: clubadministratie of Administration Center (zien, ook de rollen); schrijven: ook aanpassen
 * - opvolging: beheerder van de trainersevaluatie (bv. de TVJO): zien en diploma's aanvullen
 * - eigen: de trainer zelf: de eigen fiche zien, de eigen gegevens en diploma's aanvullen
 */
export function ficheToegang(r: { beheer: boolean; schrijven: boolean; opvolging: boolean; eigen: boolean }): FicheToegang {
  return {
    zien: r.beheer || r.opvolging || r.eigen,
    gegevens: r.schrijven || r.eigen,
    diplomas: r.schrijven || r.opvolging || r.eigen,
    rollen: r.beheer,
  }
}

export type HistoriekRij = { seizoen: string; start: string; wat: string; waar: string }

/** Functies van een persoon per seizoen: teamfuncties via het seizoen van het team, clubbrede functies met of zonder seizoen */
export function historiek(
  persoonId: string,
  toekenningen: Pick<GebruikerRol, 'persoonId' | 'rolId' | 'teamId' | 'seizoenId'>[],
  teams: Pick<Team, 'id' | 'naam' | 'seizoenId'>[],
  seizoenen: Pick<Seizoen, 'id' | 'naam' | 'start'>[],
  rollen: Pick<Rol, 'id' | 'naam' | 'isSuper'>[],
): HistoriekRij[] {
  const sz = new Map(seizoenen.map((x) => [x.id, x]))
  const rijen = new Map<string, HistoriekRij>()
  for (const t of toekenningen) {
    if (t.persoonId !== persoonId) continue
    const rol = rollen.find((r) => r.id === t.rolId)
    if (!rol || rol.isSuper) continue
    const team = t.teamId ? teams.find((x) => x.id === t.teamId) : undefined
    const seizoen = sz.get(team?.seizoenId ?? t.seizoenId ?? '')
    const rij = { seizoen: seizoen?.naam ?? '', start: seizoen?.start ?? '', wat: rol.naam, waar: team ? team.naam : t.teamId ? 'onbekend team' : 'clubbreed' }
    rijen.set(`${rij.seizoen}|${rij.wat}|${rij.waar}`, rij)
  }
  // Recentste seizoen eerst; functies zonder seizoen (doorlopend) bovenaan
  return [...rijen.values()].sort((a, b) => Number(!!a.seizoen) - Number(!!b.seizoen) || b.start.localeCompare(a.start) || a.waar.localeCompare(b.waar) || a.wat.localeCompare(b.wat))
}

/** Aantal jaren bij de club (volledige jaren), of null */
export function jarenBijClub(sinds: string, vandaag: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(sinds) || sinds > vandaag) return null
  const j = Number(vandaag.slice(0, 4)) - Number(sinds.slice(0, 4))
  return vandaag.slice(5) < sinds.slice(5) ? j - 1 : j
}
