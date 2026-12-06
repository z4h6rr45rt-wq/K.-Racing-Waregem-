import { describe, expect, it } from 'vitest'
import { achterstallig, leesDoelen, leesOpvolging, nieuwId, stand, voorstellenUitEvaluatie } from './iop'
import { leesCriteria, leesSchaal } from './evaluaties'

describe('IOP', () => {
  it('leest doelen en opvolging veilig', () => {
    const d = leesDoelen(JSON.stringify([{ id: 'a', titel: 'Passing', rubriek: 'raar', status: 'raar', deadline: '15/01/2027' }, { titel: ' ' }, 'x']))
    expect(d).toEqual([{ id: 'a', titel: 'Passing', rubriek: 'techniek', toelichting: '', acties: '', deadline: '', status: 'open', bron: '' }])
    const o = leesOpvolging(JSON.stringify([{ datum: '2026-11-01', tekst: 'eerste' }, { datum: '2026-12-01', tekst: 'tweede' }, { tekst: '' }]))
    expect(o.map((x) => x.tekst)).toEqual(['tweede', 'eerste'])
    expect(leesDoelen('{kapot')).toEqual([])
  })
  it('berekent stand en achterstallige doelen', () => {
    const doelen = leesDoelen(JSON.stringify([
      { titel: 'A', status: 'bereikt', deadline: '2026-10-01' },
      { titel: 'B', status: 'loopt', deadline: '2026-11-01' },
      { titel: 'C', status: 'open', deadline: '2027-01-01' },
      { titel: 'D', status: 'niet bereikt' },
    ]))
    expect(achterstallig(doelen[1], '2026-12-06')).toBe(true)
    expect(achterstallig(doelen[0], '2026-12-06')).toBe(false)
    expect(stand({ doelen, opvolging: leesOpvolging(JSON.stringify([{ datum: '2026-11-20', tekst: 'x' }])) }, '2026-12-06')).toEqual({
      totaal: 4, bereikt: 1, lopend: 2, achterstallig: 1, procent: 25, laatsteOpvolging: '2026-11-20',
    })
  })
  it('stelt doelen voor uit de laagste scores van een evaluatie', () => {
    const f = { schaal: leesSchaal(''), criteria: leesCriteria(JSON.stringify([
      { id: 'a', titel: 'Passing', rubriek: 'techniek' },
      { id: 'b', titel: 'Kopspel', rubriek: 'techniek' },
      { id: 'c', titel: 'Inzet', rubriek: 'mentaal' },
      { id: 'd', titel: 'Snelheid', rubriek: 'fysiek' },
    ])) }
    const v = voorstellenUitEvaluatie({ periode: 'Winter', scores: { a: 2, b: 1, c: 4, d: 2 } }, f, [{ titel: 'snelheid' }])
    expect(v.map((x) => x.titel)).toEqual(['Kopspel', 'Passing'])
    expect(v[0].bron).toBe('Winter: Kopspel (1/4)')
    expect(voorstellenUitEvaluatie({ periode: 'Winter', scores: { a: 2, b: 1 } }, f, [{ titel: 'Beter koppen', bron: 'Herfst: Kopspel (1/4)' }]).map((x) => x.titel)).toEqual(['Passing'])
  })
  it('geeft een vrije id', () => {
    expect(nieuwId('d', [{ id: 'd1' }, { id: 'd2' }])).toBe('d3')
    expect(nieuwId('d', [{ id: 'd2' }])).toBe('d3')
  })
})
