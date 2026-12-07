import { describe, expect, it } from 'vitest'
import {
  beschikbaar,
  controleerAanvraag,
  controleerOnderhoud,
  controleerUitlening,
  leesHistoriek,
  leverPlan,
  magAanvraagZien,
  magDefectAanpassen,
  magDefectVerwijderen,
  magIntrekken,
  magUitvoeren,
  onderMinimum,
  onderhoudStatus,
  sorteerDefecten,
  teDoen,
  terugbrengen,
  uitgevoerd,
  volgendeDatum,
  type Defect,
  type InfraRecht,
  type Materiaal,
  type Onderhoud,
  type Uitlening,
} from './infrastructuur'

const recht = (rechten: string, email = 'ik@x.test'): InfraRecht => ({ email, heeft: (h) => rechten.includes(h) })
const ballen: Materiaal = { id: 'm1', naam: 'Ballen maat 4', categorie: 'ballen', aantal: 30, minimum: 10, locatie: '', notitie: '' }
const uit = (v: Partial<Uitlening>): Uitlening => ({ id: 'u', materiaalId: 'm1', teamId: 't1', aan: '', aantal: 12, van: '2026-09-01', terugOp: '', terug: 0, notitie: '', door: '', ...v })
const def = (v: Partial<Defect>): Defect => ({ id: 'd', titel: 'Net stuk', plaats: 'materiaal', locatie: '', omschrijving: '', dringend: false, status: 'open', melder: 'ik@x.test', gemeld: '2026-12-01', opgelost: '', oplossing: '', ...v })
const ond = (v: Partial<Onderhoud>): Onderhoud => ({ id: 'o', titel: 'AED nakijken', locatie: '', om: 1, eenheid: 'maanden', volgende: '2026-12-20', verantwoordelijke: 'mat@x.test', notitie: '', historiek: [], ...v })

describe('infrastructuur en materiaal', () => {
  it('beschikbaar, uitgeleend en minimum', () => {
    const l = [uit({}), uit({ id: 'v', aantal: 5, terugOp: '2026-10-01' }), uit({ id: 'w', aantal: 10 })]
    expect(beschikbaar(ballen, l)).toBe(8)
    expect(onderMinimum(ballen, l)).toBe(true)
    expect(onderMinimum({ ...ballen, minimum: 0 }, l)).toBe(false)
    expect(controleerUitlening(9, ballen, l, { teamId: 't2', aan: '' })).toEqual(['Er zijn maar 8 Ballen maat 4 beschikbaar.'])
    expect(controleerUitlening(2, ballen, l, { teamId: '', aan: ' ' })).toHaveLength(1)
    expect(controleerUitlening(8, ballen, l, { teamId: '', aan: 'Kamp' })).toEqual([])
  })

  it('terugbrengen: wat niet terugkomt is kwijt', () => {
    expect(terugbrengen(uit({}), 10)).toEqual({ terug: 10, kwijt: 2 })
    expect(() => terugbrengen(uit({}), 13)).toThrow()
  })

  it('defecten: melder zolang open, beheerder altijd; dringend eerst', () => {
    expect(magDefectAanpassen(def({}), recht('BA'))).toBe(true)
    expect(magDefectAanpassen(def({ status: 'in behandeling' }), recht('BA'))).toBe(false)
    expect(magDefectAanpassen(def({ melder: 'a@x.test' }), recht('BAW'))).toBe(true)
    expect(magDefectVerwijderen(def({ status: 'opgelost' }), recht('BAW'))).toBe(false)
    expect(magDefectVerwijderen(def({ status: 'opgelost' }), recht('BAWV'))).toBe(true)
    const l = sorteerDefecten([
      def({ id: '1', gemeld: '2026-11-01' }),
      def({ id: '2', status: 'opgelost', opgelost: '2026-12-02' }),
      def({ id: '3', dringend: true, gemeld: '2026-12-05' }),
      def({ id: '4', status: 'opgelost', opgelost: '2026-12-04' }),
    ])
    expect(l.map((d) => d.id)).toEqual(['3', '1', '4', '2'])
  })

  it('aanvragen: zien, intrekken en levering als uitlening', () => {
    const a = { aanvrager: 'ik@x.test', status: 'aangevraagd' as const }
    expect(magAanvraagZien(a, recht('BA'))).toBe(true)
    expect(magAanvraagZien(a, recht('BA', 'ander@x.test'))).toBe(false)
    expect(magAanvraagZien(a, recht('BAW', 'ander@x.test'))).toBe(true)
    expect(magIntrekken({ ...a, status: 'goedgekeurd' }, recht('BA'))).toBe(false)
    expect(leverPlan({ materiaalId: 'm1', teamId: 't1', aantal: 5 }, [ballen], [uit({})]).uitlenen).toBe(true)
    expect(leverPlan({ materiaalId: 'm1', teamId: 't1', aantal: 20 }, [ballen], [uit({})]).reden).toMatch(/maar 18/)
    expect(leverPlan({ materiaalId: '', teamId: 't1', aantal: 5 }, [ballen], []).uitlenen).toBe(false)
    expect(controleerAanvraag({ titel: '', aantal: 0 })).toHaveLength(2)
  })

  it('onderhoud: volgende datum, status en uitvoeren', () => {
    expect(volgendeDatum('2026-01-31', 1, 'maanden')).toBe('2026-02-28')
    expect(volgendeDatum('2026-11-15', 3, 'maanden')).toBe('2027-02-15')
    expect(volgendeDatum('2026-12-01', 2, 'weken')).toBe('2026-12-15')
    expect(onderhoudStatus(ond({ volgende: '2026-12-01' }), '2026-12-07')).toBe('te laat')
    expect(onderhoudStatus(ond({}), '2026-12-07')).toBe('binnenkort')
    expect(onderhoudStatus(ond({ volgende: '2027-01-30' }), '2026-12-07')).toBe('gepland')
    const u = uitgevoerd(ond({ historiek: [{ datum: '2026-11-07', door: 'x', opmerking: '' }] }), '2026-12-07', 'mat@x.test', ' ok ')
    expect(u.volgende).toBe('2027-01-07')
    expect(u.historiek[0]).toEqual({ datum: '2026-12-07', door: 'mat@x.test', opmerking: 'ok' })
    expect(u.historiek).toHaveLength(2)
    expect(magUitvoeren(ond({}), recht('B', 'MAT@x.test'))).toBe(true)
    expect(magUitvoeren(ond({}), recht('BA'))).toBe(false)
    expect(leesHistoriek('[{"datum":"2026-01-01"},{"x":1}]')).toEqual([{ datum: '2026-01-01', door: '', opmerking: '' }])
    expect(controleerOnderhoud({ titel: '', om: 0, volgende: '' })).toHaveLength(3)
  })

  it('te doen voor de beheerder', () => {
    expect(teDoen([def({ dringend: true }), def({ status: 'opgelost' })], [], [ond({ volgende: '2026-01-01' })], [ballen], [uit({ aantal: 25 })], '2026-12-07')).toEqual({
      dringend: 1, open: 1, aanvragen: 0, teLaat: 1, tekort: 1,
    })
  })
})
