import { describe, expect, it } from 'vitest'
import {
  controleer,
  gespeeld,
  leesAfwezig,
  leesGebeurtenissen,
  leesOpstelling,
  leesSelectie,
  plaatsen,
  seizoensoverzicht,
  speelminuten,
  spelersOpVeld,
  standaardDuur,
  uitslag,
  type Fiche,
} from './wedstrijden'

const fiche = (v: Partial<Fiche>): Fiche => ({
  id: 'f',
  activiteitId: 'a',
  selectie: [],
  afwezig: {},
  formatie: '',
  opstelling: {},
  gebeurtenissen: [],
  scoreVoor: null,
  scoreTegen: null,
  duur: 60,
  verslag: '',
  door: '',
  ...v,
})

describe('formaat volgens leeftijd', () => {
  it('kiest de spelvorm', () => {
    expect(spelersOpVeld('U7')).toBe(3)
    expect(spelersOpVeld('U9')).toBe(5)
    expect(spelersOpVeld('U10')).toBe(8)
    expect(spelersOpVeld('U13')).toBe(8)
    expect(spelersOpVeld('U14')).toBe(11)
    expect(spelersOpVeld(null)).toBe(11)
  })
  it('standaardduur', () => {
    expect(standaardDuur('U9')).toBe(50)
    expect(standaardDuur('U12')).toBe(60)
    expect(standaardDuur('U17')).toBe(80)
    expect(standaardDuur('')).toBe(90)
  })
  it('formatie heeft precies het aantal spelers op het veld', () => {
    for (const [n, f] of [[8, '3-3-1'], [8, '2-3-2'], [11, '4-3-3'], [11, '4-2-3-1'], [5, '2-2'], [3, '1-2']] as const)
      expect(plaatsen(f, n)).toHaveLength(n)
    expect(plaatsen('4-3-3', 8)).toHaveLength(8) // onbekende formatie: standaard van het formaat
    expect(plaatsen('3-3-1', 8)[0].id).toBe('K')
    expect(new Set(plaatsen('4-2-3-1', 11).map((p) => p.id)).size).toBe(11)
  })
})

describe('speelminuten', () => {
  it('basisspelers spelen de hele wedstrijd', () => {
    const m = speelminuten(fiche({ opstelling: { K: 'a', '1': 'b' } }))
    expect(m.get('a')).toBe(60)
    expect(m.get('b')).toBe(60)
  })
  it('wissel verdeelt de minuten', () => {
    const m = speelminuten(fiche({ opstelling: { K: 'a', '1': 'b' }, gebeurtenissen: [{ minuut: 40, soort: 'wissel', persoonId: 'b', inId: 'c' }] }))
    expect(m.get('b')).toBe(40)
    expect(m.get('c')).toBe(20)
    expect(m.get('a')).toBe(60)
  })
  it('doorlopende wissels: eruit en er later terug in', () => {
    const m = speelminuten(
      fiche({
        opstelling: { '1': 'b' },
        gebeurtenissen: [
          { minuut: 45, soort: 'wissel', persoonId: 'c', inId: 'b' }, // volgorde in de lijst maakt niet uit
          { minuut: 15, soort: 'wissel', persoonId: 'b', inId: 'c' },
        ],
      }),
    )
    expect(m.get('b')).toBe(15 + 15)
    expect(m.get('c')).toBe(30)
  })
  it('rode kaart haalt de speler van het veld', () => {
    const m = speelminuten(fiche({ opstelling: { '1': 'b' }, gebeurtenissen: [{ minuut: 30, soort: 'rood', persoonId: 'b' }] }))
    expect(m.get('b')).toBe(30)
  })
  it('minuten buiten de wedstrijd worden afgekapt', () => {
    const m = speelminuten(fiche({ opstelling: { '1': 'b' }, gebeurtenissen: [{ minuut: 95, soort: 'wissel', persoonId: 'b', inId: 'c' }] }))
    expect(m.get('b')).toBe(60)
    expect(m.get('c')).toBe(0)
  })
})

describe('uitslag en controles', () => {
  it('uitslag', () => {
    expect(uitslag(fiche({ scoreVoor: 3, scoreTegen: 1 }))).toBe('gewonnen')
    expect(uitslag(fiche({ scoreVoor: 1, scoreTegen: 1 }))).toBe('gelijk')
    expect(uitslag(fiche({ scoreVoor: 0, scoreTegen: 2 }))).toBe('verloren')
    expect(uitslag(fiche({ scoreVoor: 2 }))).toBeNull()
  })
  it('waarschuwt bij fouten', () => {
    const w = controleer(
      fiche({
        selectie: ['a'],
        opstelling: { K: 'a', '1': 'a', '2': 'x' },
        scoreVoor: 0,
        gebeurtenissen: [{ minuut: 70, soort: 'doelpunt', persoonId: 'a' }],
      }),
      8,
    )
    expect(w.join(' ')).toMatch(/meer dan eens/)
    expect(w.join(' ')).toMatch(/niet in de selectie/)
    expect(w.join(' ')).toMatch(/3 van de 8/)
    expect(w.join(' ')).toMatch(/meer doelpuntenmakers/)
    expect(w.join(' ')).toMatch(/buiten de wedstrijdduur/)
    expect(controleer(fiche({ selectie: ['a'], opstelling: { K: 'a' } }), 1)).toEqual([])
  })
})

describe('seizoensoverzicht', () => {
  it('telt wedstrijden, basis, minuten, doelpunten en kaarten', () => {
    const f1 = fiche({
      selectie: ['a', 'b', 'c'],
      opstelling: { K: 'a', '1': 'b' },
      scoreVoor: 2,
      scoreTegen: 0,
      gebeurtenissen: [
        { minuut: 10, soort: 'doelpunt', persoonId: 'b', assistId: 'c' },
        { minuut: 30, soort: 'wissel', persoonId: 'b', inId: 'c' },
        { minuut: 50, soort: 'geel', persoonId: 'c' },
      ],
    })
    const f2 = fiche({ selectie: ['a'], opstelling: {}, scoreVoor: null }) // nog niet gespeeld
    const st = new Map(seizoensoverzicht([f1, f2], ['a', 'b', 'c', 'd']).map((x) => [x.persoonId, x]))
    expect(st.get('a')).toMatchObject({ wedstrijden: 1, basis: 1, minuten: 60, mogelijk: 60 })
    expect(st.get('b')).toMatchObject({ wedstrijden: 1, basis: 1, minuten: 30, doelpunten: 1 })
    expect(st.get('c')).toMatchObject({ wedstrijden: 1, basis: 0, minuten: 30, assists: 1, geel: 1 })
    expect(st.get('d')).toMatchObject({ wedstrijden: 0, minuten: 0 })
    expect(gespeeld(f2)).toBe(false)
  })
})

describe('inlezen is robuust', () => {
  it('negeert foute gegevens', () => {
    expect(leesSelectie('["a","a",3,""]')).toEqual(['a'])
    expect(leesSelectie('kapot')).toEqual([])
    expect(leesAfwezig('{"a":"ziek","b":"op reis"}')).toEqual({ a: 'ziek' })
    expect(leesOpstelling('{"K":"a","1":"b","x":"c"}')).toEqual({ K: 'a', '1': 'b' })
    expect(leesGebeurtenissen('[{"minuut":"12","soort":"doelpunt","persoonId":"a","assistId":"b"},{"soort":"hack","persoonId":"a"}]')).toEqual([
      { minuut: 12, soort: 'doelpunt', persoonId: 'a', assistId: 'b' },
    ])
  })
})
