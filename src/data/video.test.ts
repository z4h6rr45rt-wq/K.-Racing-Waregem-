import { describe, expect, it } from 'vitest'
import { geldigeLink, isVeo, leesMomenten, leesTijd, momentenUitFiche, momentenVanSpeler, perTag, tijdTekst, tijdVoorMinuut, type Opname } from './video'

const opname = (v: Partial<Opname>): Opname => ({ id: 'o1', titel: '', activiteitId: '', teamId: '', datum: '2026-11-28', url: '', aftrap: 120, tweedeHelft: 2400, momenten: [], door: '', ...v })

describe('video', () => {
  it('tijden lezen en tonen', () => {
    expect(leesTijd('12:34')).toBe(754)
    expect(leesTijd('1:02:03')).toBe(3723)
    expect(leesTijd('90')).toBe(90)
    expect(leesTijd('12:75')).toBeNull()
    expect(leesTijd('abc')).toBeNull()
    expect(tijdTekst(754)).toBe('12:34')
    expect(tijdTekst(3723)).toBe('1:02:03')
    expect(tijdTekst(null)).toBe('')
  })

  it('herkent VEO-links en weigert alles behalve https', () => {
    expect(isVeo('https://app.veo.co/matches/abc')).toBe(true)
    expect(isVeo('https://veo.co.evil.test/x')).toBe(false)
    expect(isVeo('kapot')).toBe(false)
    expect(geldigeLink('https://app.veo.co/x')).toBe(true)
    expect(geldigeLink('javascript:alert(1)')).toBe(false)
    expect(geldigeLink('http://app.veo.co/x')).toBe(false)
  })

  it('wedstrijdminuut naar tijd in de opname', () => {
    // aftrap op 2:00, minuut 1 -> 2:10
    expect(tijdVoorMinuut(1, opname({}), 60)).toBe(130)
    expect(tijdVoorMinuut(10, opname({}), 60)).toBe(120 + 9 * 60 + 10)
    // tweede helft van 2 x 30: minuut 35 = 5de minuut na de start van de tweede helft
    expect(tijdVoorMinuut(35, opname({}), 60)).toBe(2400 + 4 * 60 + 10)
    expect(tijdVoorMinuut(5, opname({ aftrap: null }), 60)).toBeNull()
  })

  it('momenten uit de wedstrijdfiche, zonder wissels en zonder dubbels', () => {
    const f = { duur: 60, gebeurtenissen: [
      { minuut: 12, soort: 'doelpunt' as const, persoonId: 'p1', assistId: 'p2' },
      { minuut: 20, soort: 'wissel' as const, persoonId: 'p3', inId: 'p4' },
      { minuut: 40, soort: 'geel' as const, persoonId: 'p5' },
    ] }
    const m = momentenUitFiche(f, opname({}), 'x')
    expect(m.map((x) => [x.tag, x.spelers, x.bron])).toEqual([['doelpunt', ['p1', 'p2'], 'fiche:0'], ['kaart', ['p5'], 'fiche:2']])
    expect(momentenUitFiche(f, opname({ momenten: m }), 'x')).toHaveLength(0)
  })

  it('leest momenten veilig en telt per tag', () => {
    const m = leesMomenten('[{"tijd":90,"tag":"kans","spelers":["a"]},{"tijd":30,"tag":"onbekend","clip":"javascript:x"},{"tag":"kans"}]')
    expect(m.map((x) => [x.tijd, x.tag, x.clip])).toEqual([[30, 'werkpunt', ''], [90, 'kans', '']])
    expect(perTag([{ tag: 'kans' }, { tag: 'pressing' }, { tag: 'kans' }])).toEqual([['kans', 2], ['pressing', 1]])
  })

  it('momenten van één speler over de opnames', () => {
    const a = opname({ id: 'a', datum: '2026-11-01', momenten: leesMomenten('[{"tijd":10,"tag":"kans","spelers":["p1"]}]') })
    const b = opname({ id: 'b', datum: '2026-11-20', momenten: leesMomenten('[{"tijd":5,"tag":"opbouw","spelers":["p1","p2"]},{"tijd":9,"tag":"kans","spelers":["p2"]}]') })
    expect(momentenVanSpeler([a, b], 'p1').map((x) => x.opname.id)).toEqual(['b', 'a'])
  })
})
