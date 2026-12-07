import { describe, expect, it } from 'vitest'
import { naarTeamPlan, rugnummerFouten, type SelRij } from './spelersSelectie'

const rij = (stId: string, teamId: string, rugnummer: number | null, persoonId = stId): SelRij => ({ stId, persoonId, teamId, rugnummer, naam: `Speler ${stId}` })
const alle = [rij('a', 'T1', 4), rij('b', 'T1', 7), rij('c', 'T1', null), rij('d', 'T2', 4), rij('e', 'T2', 9, 'a')]

describe('spelers samen bewerken', () => {
  it('rugnummers nakijken binnen het team', () => {
    expect(rugnummerFouten(alle, { c: '8' })).toEqual([])
    expect(rugnummerFouten(alle, { c: '7' })).toEqual(['Rugnummer 7 staat twee keer in hetzelfde team (Speler b en Speler c).'])
    expect(rugnummerFouten(alle, { a: '7', b: '4' })).toEqual([])
    expect(rugnummerFouten(alle, { c: '100' })).toEqual(['Speler c: rugnummer 100 is ongeldig (1 tot 99).'])
    expect(rugnummerFouten(alle, { a: '', c: '4' })).toEqual([])
    expect(rugnummerFouten(alle, { c: '9' })).toEqual([])
  })

  it('naar een ander team: wie er al zit overslaan, rugnummer enkel als het vrij is', () => {
    const plan = naarTeamPlan([alle[0], alle[1], alle[2]], 'T2', alle)
    expect(plan.overgeslagen.map((r) => r.stId)).toEqual(['a'])
    expect(plan.mee.map((m) => [m.rij.stId, m.rugnummer])).toEqual([['b', 7], ['c', null]])
    expect(naarTeamPlan([alle[3]], 'T1', alle).mee[0].rugnummer).toBe(null)
  })
})
