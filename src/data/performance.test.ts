import { describe, expect, it } from 'vitest'
import { leesResultaten, leesTestOpties, leesWaarden, laatsteScores, maandag, percentiel, score, verhouding, verloop, vooruitgang, weekbelasting, type Belasting, type Test, type Testmoment } from './performance'

const sprint: Test = { id: 's', naam: 'Sprint', categorie: 'snelheid', eenheid: 's', hogerBeter: false, pogingen: 2, telt: 'beste', decimalen: 2, uitleg: '', actief: true }
const sprong: Test = { ...sprint, id: 'j', hogerBeter: true, telt: 'gemiddelde', decimalen: 1 }
const moment = (id: string, datum: string, r: Record<string, Record<string, number[]>>): Testmoment => ({ id, titel: id, datum, teamId: 't', testIds: ['s', 'j'], resultaten: r, notitie: '', door: '' })

describe('testen', () => {
  it('leest instellingen en resultaten veilig', () => {
    expect(leesTestOpties({ Pogingen: 9, Telt: 'x', HogerBeter: 'true', Decimalen: 1 })).toMatchObject({ pogingen: 1, telt: 'beste', hogerBeter: true, decimalen: 1 })
    expect(leesResultaten(JSON.stringify({ p: { s: [2.1, 'x', -1, 2.0], j: 150 }, q: 'kapot' }))).toEqual({ p: { s: [2.1, 2.0], j: [150] } })
    expect(leesWaarden(JSON.stringify({ a: 7, b: 12, c: 'x' }))).toEqual({ a: 7 })
  })
  it('telt de beste of gemiddelde poging volgens de richting', () => {
    expect(score(sprint, [2.12, 2.05])).toBe(2.05)
    expect(score({ ...sprint, hogerBeter: true }, [150, 162, 158])).toBe(162)
    expect(score(sprong, [30, 31, 33])).toBe(31.3)
    expect(score(sprint, [])).toBeNull()
    expect(vooruitgang(sprint, 2.0, 2.1)).toBeCloseTo(0.1)
    expect(vooruitgang(sprong, 30, 32)).toBe(-2)
  })
  it('berekent percentiel binnen de groep', () => {
    expect(percentiel(sprint, 2.0, [2.0, 2.1, 2.2, 2.3, 2.4])).toBe(100)
    expect(percentiel(sprint, 2.4, [2.0, 2.1, 2.2, 2.3, 2.4])).toBe(0)
    expect(percentiel(sprint, 2.2, [2.0, 2.1, 2.2, 2.3, 2.4])).toBe(50)
    expect(percentiel(sprint, 2.2, [2.2, 2.3])).toBeNull()
  })
  it('geeft verloop en laatste scores', () => {
    const m = [moment('nov', '2026-11-10', { p: { s: [2.0] }, q: { s: [2.3] } }), moment('sep', '2026-09-10', { p: { s: [2.2, 2.15] } })]
    expect(verloop(sprint, m, 'p').map((x) => [x.titel, x.score])).toEqual([['sep', 2.15], ['nov', 2.0]])
    expect([...laatsteScores(sprint, m, new Set(['p', 'q']))]).toEqual([['p', 2.0], ['q', 2.3]])
  })
})

describe('belasting', () => {
  const b = (datum: string, duur: number, waarden: Record<string, number>): Belasting => ({ id: datum, titel: '', teamId: 't', datum, duur, activiteitId: '', waarden, door: '' })
  it('rekent weekbelasting en verhouding met de 4 weken ervoor', () => {
    expect(maandag('2026-12-06')).toBe('2026-11-30')
    const lijst = [
      b('2026-11-03', 60, { p: 5 }), b('2026-11-10', 60, { p: 5 }), b('2026-11-17', 60, { p: 5 }), b('2026-11-24', 60, { p: 5 }),
      b('2026-12-01', 90, { p: 7 }), b('2026-12-03', 90, { p: 6 }),
    ]
    const per = weekbelasting(lijst).get('p')!
    expect(per.get('2026-11-30')).toBe(90 * 7 + 90 * 6)
    expect(verhouding(per, '2026-11-30')).toBe(3.9)
    expect(verhouding(per, '2026-11-02')).toBeNull()
  })
})
