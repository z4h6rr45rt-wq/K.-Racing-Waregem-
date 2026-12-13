// Cluboverzicht: per team in één oogopslag de spelers en de staf. Zuivere functies, getest in cluboverzicht.test.ts.
import { stafPerTeam, type Staflid } from './medewerkers'
import type { GebruikerRol } from './repo'

type P = { id: string; voornaam: string; achternaam: string; email: string; gearchiveerd: boolean; geboortedatum: string }
type Lid = { teamId: string; persoonId: string; van: string; tot: string; rugnummer: number | null }

export type OverzichtSpeler<T extends P = P> = { persoon: T; rugnummer: number | null }
export type Sortering = 'naam' | 'rugnummer'

/** Spelers die vandaag in het team zitten (geen gearchiveerden), gesorteerd */
export function spelersVanTeam<T extends P>(teamId: string, st: Lid[], personen: Map<string, T>, nu: string, sort: Sortering = 'naam'): OverzichtSpeler<T>[] {
  const gezien = new Set<string>()
  const uit: OverzichtSpeler<T>[] = []
  for (const x of st) {
    if (x.teamId !== teamId || x.van > nu || (x.tot && x.tot < nu) || gezien.has(x.persoonId)) continue
    const p = personen.get(x.persoonId)
    if (!p || p.gearchiveerd) continue
    gezien.add(x.persoonId)
    uit.push({ persoon: p, rugnummer: x.rugnummer })
  }
  const opNaam = (a: OverzichtSpeler<T>, b: OverzichtSpeler<T>) => a.persoon.achternaam.localeCompare(b.persoon.achternaam) || a.persoon.voornaam.localeCompare(b.persoon.voornaam)
  return uit.sort(sort === 'rugnummer' ? (a, b) => (a.rugnummer ?? 999) - (b.rugnummer ?? 999) || opNaam(a, b) : opNaam)
}

/** Staf per team (trainers eerst), zoals in Seizoenen en teams */
export function stafVanTeams(toek: Pick<GebruikerRol, 'persoonId' | 'rolId' | 'teamId'>[], personen: P[], rollen: { id: string; code: string; naam: string }[]): Map<string, Staflid[]> {
  return stafPerTeam(toek, personen, rollen)
}

/** Initialen voor wie (nog) geen foto heeft; "(fictief)" telt niet mee */
export function initialen(p: { voornaam: string; achternaam: string }): string {
  const deel = (x: string) => x.replace(/\(fictief\)/gi, '').trim()
  const v = deel(p.voornaam).charAt(0)
  const a = deel(p.achternaam).split(/\s+/).filter(Boolean).pop()?.charAt(0) ?? ''
  return (v + a).toUpperCase() || '?'
}
