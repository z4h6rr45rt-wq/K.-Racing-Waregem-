import { describe, expect, it } from 'vitest'
import { leesGebeurtenissen, opHetVeld, posities, score, speelduurVoor, speelminuten, speeltijdOverzicht, spelvormVoor, uitslag, type Wedstrijd } from './wedstrijd'

const w = (v: Partial<Wedstrijd>): Wedstrijd => ({
  id: 'w', activiteitId: 'a', spelvorm: '8v8', formatie: '1-3-3-1', speelduur: 60, selectie: [], opstelling: {}, kapitein: '',
  gebeurtenissen: [], minuten: {}, verslag: '', status: 'gespeeld', door: '', ...v,
})

describe('formaties', () => {
  it('maakt keeper en linies met unieke codes', () => {
    const p = posities('1-4-2-3-1')
    expect(p).toHaveLength(11)
    expect(p[0].code).toBe('K')
    expect(new Set(p.map((x) => x.code)).size).toBe(11)
    expect(p.map((x) => x.code)).toEqual(['K', 'V1', 'V2', 'V3', 'V4', 'M1', 'M2', 'M3', 'M4', 'M5', 'A1'])
    // verdediging lager op het veld dan de aanval
    expect(p[1].y).toBeGreaterThan(p[10].y)
  })
  it('kiest spelvorm en speelduur volgens leeftijd', () => {
    expect(spelvormVoor('U8')).toBe('5v5')
    expect(spelvormVoor('U12')).toBe('8v8')
    expect(spelvormVoor('U15')).toBe('11v11')
    expect(speelduurVoor('U17')).toBe(90)
  })
})

describe('wedstrijdverloop', () => {
  const basis = { opstelling: { K: 'k', V1: 'a', V2: 'b' }, selectie: ['k', 'a', 'b', 'c'] }
  it('berekent speelminuten met wissels en rode kaart', () => {
    const m = speelminuten(w({
      ...basis,
      gebeurtenissen: [
        { id: '1', minuut: 30, soort: 'wissel', persoonId: 'a', ander: 'c' },
        { id: '2', minuut: 50, soort: 'rood', persoonId: 'b', ander: '' },
      ],
    }))
    expect(m).toEqual({ k: 60, a: 30, b: 50, c: 30 })
  })
  it('handmatige correctie gaat voor', () => {
    expect(speelminuten(w({ ...basis, minuten: { k: 45 } })).k).toBe(45)
  })
  it('telt score, uitslag en wie op het veld staat', () => {
    const g = leesGebeurtenissen(JSON.stringify([
      { minuut: 10, soort: 'doelpunt', persoonId: 'a', ander: 'b' },
      { minuut: 20, soort: 'tegendoelpunt' },
      { minuut: 40, soort: 'doelpunt', persoonId: 'c' },
      { minuut: 41, soort: 'onbekend' },
    ]))
    expect(g).toHaveLength(3)
    expect(score(g)).toEqual([2, 1])
    expect(uitslag(g)).toBe('winst')
    expect([...opHetVeld({ opstelling: basis.opstelling, gebeurtenissen: [{ id: 'x', minuut: 5, soort: 'wissel', persoonId: 'a', ander: 'c' }] })].sort()).toEqual(['b', 'c', 'k'])
  })
  it('maakt een speeltijdoverzicht over het seizoen', () => {
    const lijst = [
      w({ ...basis, gebeurtenissen: [{ id: '1', minuut: 10, soort: 'doelpunt', persoonId: 'a', ander: 'b' }] }),
      w({ ...basis, status: 'voorbereiding' }),
      w({ opstelling: { K: 'k', V1: 'c' }, selectie: ['k', 'c'] }),
    ]
    const o = Object.fromEntries(speeltijdOverzicht(lijst, ['k', 'a', 'b', 'c', 'd']).map((r) => [r.persoonId, r]))
    expect(o.k).toMatchObject({ selecties: 2, basis: 2, minuten: 120, mogelijk: 120 })
    expect(o.a).toMatchObject({ minuten: 60, doelpunten: 1 })
    expect(o.b.assists).toBe(1)
    expect(o.d).toMatchObject({ selecties: 0, minuten: 0, mogelijk: 120 })
  })
})
