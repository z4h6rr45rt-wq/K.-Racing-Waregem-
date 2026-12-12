import { describe, expect, it } from 'vitest'
import { geenSpelersUitleg } from './teamleden'

describe('geenSpelersUitleg', () => {
  const nu = '2026-12-12'
  it('spelers met een startdatum later', () => {
    expect(geenSpelersUitleg([{ teamId: 't', persoonId: 'a', van: '2027-01-05', tot: null }, { teamId: 't', persoonId: 'b', van: '2027-01-01', tot: null }, { teamId: 'x', persoonId: 'c', van: '2020-01-01', tot: null }], 't', nu)).toMatch(/^Er staan 2 speler\(s\) in dit team vanaf 01\/01\/2027/)
  })
  it('alleen vroegere spelers', () => {
    expect(geenSpelersUitleg([{ teamId: 't', persoonId: 'a', van: '2025-08-01', tot: '2026-06-30' }], 't', nu)).toMatch(/^De 1 speler\(s\) van dit team zitten er niet meer in/)
  })
  it('helemaal geen spelers', () => {
    expect(geenSpelersUitleg([], 't', nu)).toMatch(/^Er zitten nog geen spelers in dit team/)
  })
})
