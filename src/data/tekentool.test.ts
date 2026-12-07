import { describe, expect, it } from 'vitest'
import { leegSchets } from './schets'
import { filter, kopieTitel, leesSoort, magVerwijderen, magWijzigen, magZien, type Tekening, type TekenRecht } from './tekentool'

const recht = (rechten: string, email = 'ik@x.test'): TekenRecht => ({ email, heeft: (h) => rechten.includes(h) })
const tk = (v: Partial<Tekening>): Tekening => ({ id: '1', titel: 'T', soort: 'tactiek', omschrijving: '', schets: leegSchets(), gedeeld: true, door: 'ander@x.test', gewijzigd: '2026-12-01', ...v })

describe('tekentool', () => {
  it('soort veilig lezen', () => {
    expect(leesSoort('standaardsituatie')).toBe('standaardsituatie')
    expect(leesSoort('raar')).toBe('andere')
  })

  it('persoonlijke tekeningen enkel voor de maker', () => {
    const prive = tk({ gedeeld: false })
    expect(magZien(prive, recht('BAWV'))).toBe(false)
    expect(magZien(prive, recht('BA', 'ANDER@x.test'))).toBe(true)
    expect(magZien(tk({}), recht('B'))).toBe(true)
    expect(magZien(tk({}), recht(''))).toBe(false)
  })

  it('wijzigen en verwijderen: eigen met A, van anderen met W of V', () => {
    const eigen = tk({ door: 'ik@x.test', gedeeld: false })
    expect(magWijzigen(eigen, recht('BA'))).toBe(true)
    expect(magVerwijderen(eigen, recht('BA'))).toBe(true)
    expect(magWijzigen(eigen, recht('B'))).toBe(false)
    expect(magWijzigen(tk({}), recht('BA'))).toBe(false)
    expect(magWijzigen(tk({}), recht('BAW'))).toBe(true)
    expect(magVerwijderen(tk({}), recht('BAW'))).toBe(false)
    expect(magVerwijderen(tk({}), recht('BAWV'))).toBe(true)
    expect(magVerwijderen(tk({ gedeeld: false }), recht('BAWV'))).toBe(false)
  })

  it('filteren en sorteren', () => {
    const lijst = [
      tk({ id: 'a', titel: 'Hoekschop', soort: 'standaardsituatie', gewijzigd: '2026-11-01' }),
      tk({ id: 'b', titel: 'Opbouw', door: 'ik@x.test', gedeeld: false, gewijzigd: '2026-12-05' }),
      tk({ id: 'c', titel: 'Pressing', omschrijving: 'hoog druk zetten', gewijzigd: '2026-12-03' }),
      tk({ id: 'd', titel: 'Geheim', gedeeld: false }),
    ]
    const r = recht('BA')
    expect(filter(lijst, r, { wie: 'alle', soort: '', zoek: '' }).map((t) => t.id)).toEqual(['b', 'c', 'a'])
    expect(filter(lijst, r, { wie: 'mijn', soort: '', zoek: '' }).map((t) => t.id)).toEqual(['b'])
    expect(filter(lijst, r, { wie: 'gedeeld', soort: 'standaardsituatie', zoek: '' }).map((t) => t.id)).toEqual(['a'])
    expect(filter(lijst, r, { wie: 'alle', soort: '', zoek: 'DRUK' }).map((t) => t.id)).toEqual(['c'])
  })

  it('titel van een kopie', () => {
    expect(kopieTitel('Hoekschop', [])).toBe('Kopie van Hoekschop')
    expect(kopieTitel('Kopie van Hoekschop', ['Kopie van Hoekschop'])).toBe('Kopie van Hoekschop (2)')
  })
})
