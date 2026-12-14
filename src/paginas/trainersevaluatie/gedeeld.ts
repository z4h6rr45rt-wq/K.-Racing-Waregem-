// Gedeeld voor de module Trainersevaluatie: gegevens laden, rechten en de voortgangsbalk.

import { type Sessie } from '../../sessie'
import { map, volledigeNaam } from '../../data/repo'
import { stafPerTeam } from '../../data/medewerkers'
import {
  rolVoor,
  schaalUit,
  type Competentie,
  type Spelvorm,
  type Tekstblok,
  type TeRecht,
  type Werking,
} from '../../data/trainersevaluatie'

import { sjablonenVoor } from '../../data/wordsjabloon'

export const MODULE = 'trainersevaluatie'
export const zonderFictief = (t: string) => t.replace(/\s*\(fictief\)/g, '')

export const teRecht = (s: Sessie): TeRecht => ({ beheerder: s.heeft(MODULE, 'G'), ikId: s.persoon.id })

export async function laad(s: Sessie) {
  const r = teRecht(s)
  const [evaluaties, tpl, evr, ps, gr, seizoenen, sjablonen] = await Promise.all([
    s.repo.lijst('trainerEvaluaties', map.trainerEvaluatie).catch(() => []),
    s.repo.lijst('trainerevalTemplate', map.trainerevalTemplate).catch(() => []),
    s.repo.lijst('trainerevalEvaluatoren', map.trainerevalEvaluator).catch(() => []),
    s.repo.lijst('personen', map.persoon),
    s.repo.lijst('gebruikerRollen', map.gebruikerRol).catch(() => []),
    s.repo.lijst('seizoenen', map.seizoen).catch(() => []),
    s.repo.lijst('sjablonen', map.sjabloon).catch(() => []),
  ])
  const personen = new Map(ps.map((p) => [p.id, p]))
  const naam = (id: string) => {
    const p = personen.get(id)
    return p ? zonderFictief(volledigeNaam(p)) : 'onbekend'
  }
  const volg = <T extends { volgorde: number; nummer: number }>(a: T, b: T) => a.volgorde - b.volgorde || a.nummer - b.nummer
  const competenties: Competentie[] = tpl
    .filter((t) => t.soort === 'competentie')
    .sort(volg)
    .map((t) => ({ id: t.id, nummer: t.nummer, titel: t.naam, criteria: t.criteria, niveaus: t.niveaus, actief: t.actief }))
  const tekstblokken: Tekstblok[] = tpl
    .filter((t) => t.soort === 'tekstblok')
    .sort(volg)
    .map((t) => ({ id: t.id, nummer: t.nummer, titel: t.naam, uitleg: t.omschrijving, invuller: t.invuller, actief: t.actief }))
  const spelvormen: Spelvorm[] = tpl
    .filter((t) => t.soort === 'spelvorm')
    .sort(volg)
    .map((t) => ({ id: t.id, naam: t.naam, diploma: t.diploma, accentInhoud: t.accentInhoud, accentWedstrijd: t.accentWedstrijd, leeftijden: t.leeftijden }))
  const werkingen: Werking[] = tpl.filter((t) => t.soort === 'werking').sort(volg).map((t) => ({ id: t.id, naam: t.naam, leeftijden: t.leeftijden }))
  const schaal = schaalUit(tpl.filter((t) => t.soort === 'schaal').map((t) => ({ nummer: t.nummer, naam: t.naam, omschrijving: t.omschrijving })))

  // Trainers: stafleden van de teams van het actieve seizoen (zonder spelers en ouders)
  const teams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && t.actief)
  const perTeam = stafPerTeam(gr, ps, s.rollen)
  const trainers = new Map<string, { naam: string; teams: { teamId: string; functie: string }[] }>()
  for (const t of teams)
    for (const x of perTeam.get(t.id) ?? []) {
      const tr = trainers.get(x.persoonId) ?? { naam: zonderFictief(x.naam), teams: [] }
      tr.teams.push({ teamId: t.id, functie: x.functie })
      trainers.set(x.persoonId, tr)
    }
  const toegewezen = evr.filter((x) => x.evaluatorId === r.ikId).flatMap((x) => x.trainerIds)

  return {
    r,
    evaluaties: evaluaties.filter((e) => rolVoor(e, r) !== null),
    template: { schaal, competenties, tekstblokken, spelvormen, werkingen, items: tpl },
    evaluatoren: evr,
    toegewezen,
    trainers,
    personen,
    naam,
    seizoenen,
    sjablonen: sjablonenVoor(sjablonen, 'trainersevaluatie'),
  }
}
export type Data = Awaited<ReturnType<typeof laad>>

export const teamNaam = (s: Sessie, id: string) => s.teams.find((t) => t.id === id)?.naam ?? ''
export const leeftijdVan = (s: Sessie, teamId: string) => s.leeftijden.find((l) => l.id === s.teams.find((t) => t.id === teamId)?.leeftijdId)?.code ?? ''

