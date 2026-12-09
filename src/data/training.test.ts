import { leegSchets } from './schets'
import { describe, expect, it } from 'vitest'
import { filterOefeningen, leesBlokken, minutenTussen, oefeningZichtbaar, telAanwezig, totaleDuur, verplaats, type Oefening } from './training'

const oef = (v: Partial<Oefening>): Oefening => ({
  id: '1', titel: 'Rondo 4v1', categorie: 'positiespel', leeftijden: ['U10', 'U12'], duur: 15, spelers: '5', materiaal: '', doel: 'balbezit',
  beschrijving: '', coaching: '', schets: leegSchets(), status: 'goedgekeurd', door: 'a@x.be', ...v,
})

describe('oefeningen', () => {
  it('concept enkel voor maker en goedkeurders', () => {
    const c = oef({ status: 'concept', door: 'Trainer@x.be' })
    expect(oefeningZichtbaar(c, 'trainer@x.be', false)).toBe(true)
    expect(oefeningZichtbaar(c, 'ander@x.be', false)).toBe(false)
    expect(oefeningZichtbaar(c, 'ander@x.be', true)).toBe(true)
    expect(oefeningZichtbaar(oef({}), 'ander@x.be', false)).toBe(true)
  })
  it('filtert op zoekterm, categorie en leeftijd', () => {
    const lijst = [oef({ id: '1' }), oef({ id: '2', titel: 'Afwerken op doel', categorie: 'afwerking', leeftijden: [] }), oef({ id: '3', leeftijden: ['U16'] })]
    expect(filterOefeningen(lijst, { zoek: 'rondo' }).map((o) => o.id)).toEqual(['1', '3'])
    expect(filterOefeningen(lijst, { categorie: 'afwerking' }).map((o) => o.id)).toEqual(['2'])
    expect(filterOefeningen(lijst, { leeftijd: 'U12' }).map((o) => o.id)).toEqual(['1', '2'])
  })
})

describe('trainingsplan', () => {
  it('blokken lezen en duur optellen', () => {
    const b = leesBlokken('[{"titel":"Opwarming","duur":"15"},{"titel":"Spel","duur":30.4,"oefeningId":"7"},{"duur":-5}]')
    expect(b.map((x) => x.duur)).toEqual([15, 30, 0])
    expect(totaleDuur(b)).toBe(45)
    expect(leesBlokken('kapot')).toEqual([])
  })
  it('minuten tussen uren en verplaatsen', () => {
    expect(minutenTussen('18:00', '19:30')).toBe(90)
    expect(minutenTussen('19:30', '18:00')).toBe(0)
    expect(verplaats(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b'])
    expect(verplaats(['a', 'b'], 0, -1)).toEqual(['a', 'b'])
  })
  it('aanwezigheid tellen', () => {
    expect(telAanwezig(['aanwezig', 'aanwezig', 'afwezig', 'verontschuldigd', 'geblesseerd', ''])).toEqual({
      aanwezig: 2, afwezig: 1, verontschuldigd: 1, geblesseerd: 1, open: 1, percentage: 50,
    })
    expect(telAanwezig([]).percentage).toBeNull()
  })
})

import { deelKleur, delenVan, leesBlokken as lb, leesDelen, sorteerOpDelen, standaardDelen, standaardOpbouw, voegBlokToe } from './training'
describe('vrije onderdelen van een training', () => {
  const b = (titel: string, deel?: string) => ({ oefeningId: '', titel, duur: 10, notitie: '', ...(deel ? { deel } : {}) })
  it('standaard carrousel van U6 tot U13, met opwarming, tussenvorm en afwerkvorm', () => {
    expect(standaardOpbouw('U6')).toBe('carrousel')
    expect(standaardOpbouw('U13')).toBe('carrousel')
    expect(standaardOpbouw('U14')).toBe('onderdelen')
    expect(standaardDelen('carrousel')).toEqual(['Opwarming', 'Tussenvorm', 'Afwerkvorm'])
    expect(standaardDelen('onderdelen')).toEqual([])
  })
  it('nieuw blok komt achteraan bij zijn onderdeel', () => {
    const delen = ['Opwarming', 'Shooting', 'Wedstrijdvorm']
    const r = voegBlokToe([b('o', 'Opwarming'), b('w', 'Wedstrijdvorm')], b('s', 'Shooting'), delen)
    expect(r.map((x) => x.titel)).toEqual(['o', 's', 'w'])
    expect(voegBlokToe([b('w', 'Wedstrijdvorm')], b('x'), delen).map((x) => x.titel)).toEqual(['w', 'x'])
  })
  it('onderdelen verschuiven: blokken volgen', () => {
    expect(sorteerOpDelen([b('a', 'A'), b('b', 'B'), b('z')], ['B', 'A']).map((x) => x.titel)).toEqual(['b', 'a', 'z'])
  })
  it('getoonde onderdelen: gekozen of standaard, plus wat nog in een blok staat', () => {
    expect(delenVan(null, [b('x', 'Shooting')], ['Opwarming'])).toEqual(['Opwarming', 'Shooting'])
    expect(delenVan([], [], ['Opwarming'])).toEqual([])
    expect(delenVan(['shooting'], [b('x', 'Shooting')], [])).toEqual(['shooting'])
  })
  it('oude fase wordt een onderdeel, eigen namen blijven bewaard', () => {
    expect(lb(JSON.stringify([{ ...b('o'), fase: 'opwarming' }, { ...b('y'), fase: 'raar' }, b('s', '  Afgeleide   wedstrijdvorm ')]))).toEqual([
      { ...b('o', 'Opwarming'), fase: 'opwarming' },
      b('y'),
      b('s', 'Afgeleide wedstrijdvorm'),
    ])
    expect(leesDelen('["Shooting","shooting2",""," Shooting "]')).toEqual(['Shooting', 'shooting2'])
    expect(leesDelen('')).toBeNull()
    expect(deelKleur('opwarming', 5)).toBe(deelKleur('Opwarming', 0))
  })
})
