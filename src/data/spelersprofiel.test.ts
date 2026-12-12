import { describe, expect, it } from 'vitest'
import { codesBehouden, leesSpelersprofiel } from './spelersprofiel'
import { verschilSpelerCoach } from './evaluaties'

// Fictief profiel met dezelfde opbouw als de Excel van de club (geen echte inhoud)
const rijen = [
  ['PERSONAL DEVELOPMENT'],
  ['KERNKWALITEITEN : TESTPOSITIE   '],
  ['Naam speler  : Iemand Fictief      Periode : 01/01/2026'],
  ['VOETBALINTELLIGENTIE'],
  ['Testfase A', 'Speler', 'Coach'],
  ['Ik doe testding 1'],
  ['Ik doe  testding 2', null, null],
  ['FUNCTIONELE TECHNIEK'],
  ['Testfase B', 'Speler', 'Coach'],
  ['Ik doe testding 3'],
  ['ATLETISME', 'Speler', 'Coach'],
  ['Ik doe testding 4'],
  [null],
  ['VOETBALPERSOONLIJKHEID', 'Speler', 'Coach'],
  ['Ik doe testding 5'],
]

describe('spelersprofiel', () => {
  it('leest blokken, fases en uitspraken; slaat naam en periode over', () => {
    const p = leesSpelersprofiel(rijen, 'Blad1')
    expect(p.naam).toBe('Spelersprofiel testpositie')
    expect(p.doelgroep).toBe('veldspelers')
    expect(p.fouten).toEqual([])
    expect(p.criteria.map((c) => [c.id, c.rubriek, c.titel, c.uitleg])).toEqual([
      ['p1', 'inzicht', 'Ik doe testding 1', 'Voetbalintelligentie · Testfase A'],
      ['p2', 'inzicht', 'Ik doe testding 2', 'Voetbalintelligentie · Testfase A'],
      ['p3', 'techniek', 'Ik doe testding 3', 'Functionele techniek · Testfase B'],
      ['p4', 'fysiek', 'Ik doe testding 4', 'Atletisme'],
      ['p5', 'mentaal', 'Ik doe testding 5', 'Voetbalpersoonlijkheid'],
    ])
    expect(JSON.stringify(p)).not.toContain('Fictief')
  })
  it('doelman: techniek wordt keeper, doelgroep keepers', () => {
    const p = leesSpelersprofiel([['KERNKWALITEITEN : DOELMAN'], ...rijen.slice(3)], 'Doelman')
    expect(p.doelgroep).toBe('keepers')
    expect(p.criteria.find((c) => c.titel === 'Ik doe testding 3')?.rubriek).toBe('keeper')
  })
  it('meldt een fout als er geen uitspraken zijn', () => {
    expect(leesSpelersprofiel([['iets anders']], 'X').fouten.length).toBe(1)
  })
  it('houdt de codes van criteria met dezelfde titel bij opnieuw importeren', () => {
    const oud = leesSpelersprofiel(rijen).criteria
    const nieuw = [{ ...oud[1], id: 'p1' }, { id: 'p2', rubriek: 'techniek' as const, titel: 'Nieuw ding', uitleg: '' }, { ...oud[0], id: 'p3' }]
    expect(codesBehouden(nieuw, oud).map((c) => c.id)).toEqual(['p2', 'p6', 'p1'])
  })
  it('verschil tussen speler en coach', () => {
    expect(verschilSpelerCoach({ a: 2, b: 3, c: 4 }, { a: 4, b: 3, c: 1, d: 5 })).toEqual({ a: 2, c: -3 })
    expect(verschilSpelerCoach({ a: 2 }, undefined)).toEqual({})
  })
})
