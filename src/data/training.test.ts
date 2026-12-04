import { describe, expect, it } from 'vitest'
import { filterOefeningen, leesBlokken, leesSchets, minutenTussen, oefeningZichtbaar, schetsNaarTekst, telAanwezig, totaleDuur, verplaats, type Oefening } from './training'

const oef = (v: Partial<Oefening>): Oefening => ({
  id: '1', titel: 'Rondo 4v1', categorie: 'positiespel', leeftijden: ['U10', 'U12'], duur: 15, spelers: '5', materiaal: '', doel: 'balbezit',
  beschrijving: '', coaching: '', schets: [], status: 'goedgekeurd', door: 'a@x.be', ...v,
})

describe('schets', () => {
  it('leest geldige delen en laat ongeldige vallen', () => {
    const s = leesSchets(JSON.stringify([
      { t: 'rood', x: 10, y: 10 },
      { t: 'pass', x: 10, y: 10, x2: 50, y2: 30 },
      { t: 'pass', x: 10, y: 10 }, // pijl zonder einde
      { t: 'tank', x: 1, y: 1 },
      { t: 'bal', x: 500, y: 1 },
      { t: 'kegel', x: 5, y: 5, extra: '<script>' },
    ]))
    expect(s).toEqual([{ t: 'rood', x: 10, y: 10 }, { t: 'pass', x: 10, y: 10, x2: 50, y2: 30 }, { t: 'kegel', x: 5, y: 5 }])
    expect(leesSchets('geen json')).toEqual([])
    expect(leesSchets('{"t":"bal"}')).toEqual([])
  })
  it('rondt af bij bewaren', () => {
    expect(schetsNaarTekst([{ t: 'bal', x: 1.234, y: 2.25 }])).toBe('[{"t":"bal","x":1.2,"y":2.3}]')
  })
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
