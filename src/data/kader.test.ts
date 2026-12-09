import { describe, expect, it } from 'vitest'
import { carrouselTekst, leesAfspraken, leesKaderImport, opbouwUitTekst, opbouwVoor, perThema } from './kader'

const perLeeftijd = [
  ['Leeftijd', 'Titel', 'Spelvorm', 'Training', 'Wedstrijd', 'Spelersopvolging', 'Accent', 'Opbouw', 'Groepen', 'Wissel na (min)'],
  ['U8-U9', 'Testtitel', '5v5', 'Testtraining', 'Testwedstrijd', 'Testopvolging', 'Testaccent', 'Carrousel', 2, 15],
  ['U14', 'Andere', '11v11', '', '', '', '', 'per onderdeel', '', ''],
  ['', '', '', '', '', '', '', '', '', ''],
  ['geen', 'x', '', '', '', '', '', 'raar', '', ''],
]
const afspraken = [
  ['Thema', 'Afspraak'],
  ['Testthema', 'Punt een'],
  ['', 'Punt twee'],
  ['Ander thema', 'Punt drie'],
]

describe('afsprakenkader', () => {
  it('leest per leeftijd en clubbrede afspraken', () => {
    const r = leesKaderImport([{ sheet: 'Per leeftijd', data: perLeeftijd }, { sheet: 'Afspraken', data: afspraken }])
    expect([...r.perCode.keys()]).toEqual(['U8', 'U9', 'U14'])
    expect(r.perCode.get('U9')).toMatchObject({ spelvorm: '5v5', opbouw: 'carrousel', groepen: 2, wissel: 15, opvolging: 'Testopvolging' })
    expect(r.perCode.get('U14')).toMatchObject({ opbouw: 'onderdelen', groepen: null })
    expect(r.waarschuwingen.some((w) => w.includes('geen leeftijd'))).toBe(true)
    expect(perThema(r.afspraken)).toEqual([{ thema: 'Testthema', punten: ['Punt een', 'Punt twee'] }, { thema: 'Ander thema', punten: ['Punt drie'] }])
    expect(r.fouten).toEqual([])
  })
  it('fout als niets herkend wordt', () => {
    expect(leesKaderImport([{ sheet: 'x', data: [['a', 'b']] }]).fouten.length).toBe(1)
  })
  it('opbouw: uit het kader, anders U6 tot U13 carrousel', () => {
    expect(opbouwUitTekst('Per onderdeel')).toBe('onderdelen')
    expect(opbouwUitTekst('')).toBe('')
    expect(opbouwVoor({ opbouw: 'onderdelen' }, 'U10')).toBe('onderdelen')
    expect(opbouwVoor({ opbouw: '' }, 'U10')).toBe('carrousel')
    expect(opbouwVoor(null, 'U15')).toBe('onderdelen')
  })
  it('carrouseltekst en afspraken uit JSON', () => {
    expect(carrouselTekst({ groepen: 2, wissel: 15 })).toBe('2 groepen, wissel na 15 min')
    expect(carrouselTekst({ groepen: null, wissel: null })).toBe('')
    expect(leesAfspraken('kapot')).toEqual([])
    expect(leesAfspraken(JSON.stringify([{ thema: 'a', punt: 'b' }, { thema: 'c' }]))).toEqual([{ thema: 'a', punt: 'b' }])
  })
})
