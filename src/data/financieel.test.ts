import { describe, expect, it } from 'vitest'
import {
  activiteitenVoor,
  afrekening,
  agendaHerinnering,
  bedrag,
  deadline,
  herinnering,
  inHerinnering,
  laatsteDag,
  leesBedrag,
  maandNaam,
  naarCsv,
  nietIngevuld,
  open,
  plusMaanden,
  soortVan,
  tel,
  teAfsluiten,
  type Prestatie,
} from './financieel'

const pr = (v: Partial<Prestatie>): Prestatie => ({ id: 'p', trainer: 'kris@x.test', datum: '2026-11-10', soort: 'training', activiteitId: '', teamId: 't1', omschrijving: '', gemeld: '', door: '', ...v })
const I = { afsluitdag: 5, herinneringDagen: 7 }

describe('financieel', () => {
  it('maanden', () => {
    expect(plusMaanden('2026-12', 1)).toBe('2027-01')
    expect(plusMaanden('2026-01', -1)).toBe('2025-12')
    expect(laatsteDag('2027-02')).toBe('2027-02-28')
    expect(maandNaam('2026-11')).toBe('november 2026')
  })

  it('afsluitdag, deadline en herinnering', () => {
    expect(deadline('2026-11', 5)).toBe('2026-12-05')
    expect(deadline('2026-12', 31)).toBe('2027-01-05') // ongeldige dag: standaard
    expect(herinnering('2026-11', I)).toBe('2026-11-28')
    expect(teAfsluiten('2026-12-05', 5)).toBe('2026-11')
    expect(teAfsluiten('2026-12-06', 5)).toBe('2026-12')
    expect(inHerinnering('2026-11-27', I)).toBe(null)
    expect(inHerinnering('2026-11-28', I)).toBe('2026-11')
    expect(inHerinnering('2026-12-05', I)).toBe('2026-11')
    expect(inHerinnering('2026-12-06', I)).toBe(null)
    expect(inHerinnering('2026-12-29', I)).toBe('2026-12')
  })

  it('invullen kan tot en met de afsluitdag en niet na een afsluiting', () => {
    expect(open('2026-11', '2026-12-05', 5, false)).toBe(true)
    expect(open('2026-11', '2026-12-06', 5, false)).toBe(false)
    expect(open('2026-11', '2026-12-01', 5, true)).toBe(false)
    expect(open('2027-01', '2026-12-07', 5, false)).toBe(false)
    expect(open('2026-12', '2026-12-07', 5, false)).toBe(true)
  })

  it('tellen en rekenen', () => {
    const t = tel([pr({}), pr({}), pr({ soort: 'wedstrijd' }), pr({ soort: 'andere' })])
    expect(t).toEqual({ training: 2, wedstrijd: 1, andere: 1 })
    expect(bedrag(t, { training: 12.5, wedstrijd: 20, andere: 7.33 })).toBe(52.33)
    expect(bedrag(t, undefined)).toBe(0)
    expect(leesBedrag('12,50')).toBe(12.5)
    expect(leesBedrag('€ 8')).toBe(8)
    expect(leesBedrag('-5')).toBe(-5)
    expect(leesBedrag('abc')).toBe(null)
    expect(leesBedrag('')).toBe(0)
  })

  it('afrekening per trainer, ook voor wie niets invulde', () => {
    const l = afrekening('2026-11', ['kris@x.test', 'joke@x.test'], [pr({}), pr({ datum: '2026-10-30' }), pr({ trainer: 'KRIS@x.test', soort: 'wedstrijd' }), pr({ trainer: 'ander@x.test' })], [
      { id: 't', trainer: 'kris@x.test', training: 10, wedstrijd: 15, andere: 0, notitie: '' },
    ])
    expect(l.map((x) => [x.trainer, x.telling.training, x.telling.wedstrijd, x.bedrag])).toEqual([
      ['kris@x.test', 1, 1, 25],
      ['joke@x.test', 0, 0, 0],
      ['ander@x.test', 1, 0, 0],
    ])
  })

  it('activiteiten van de eigen teams en wat nog niet ingevuld is', () => {
    const a = (id: string, datum: string, soort = 'training', teamIds = ['t1'], status = 'gepland') => ({ id, datum, soort, teamIds, status })
    const lijst = [a('1', '2026-11-03'), a('2', '2026-11-08', 'wedstrijd'), a('3', '2026-11-09', 'training', ['t2']), a('4', '2026-11-10', 'training', ['t1'], 'afgelast'), a('5', '2026-11-20'), a('6', '2026-11-12', 'vergadering')]
    expect(activiteitenVoor(['t1'], '2026-11', '2026-11-15', lijst).map((x) => x.id)).toEqual(['1', '2'])
    expect(nietIngevuld('kris@x.test', ['t1'], '2026-11', '2026-11-30', lijst, [pr({ activiteitId: '1' })]).map((x) => x.id)).toEqual(['2', '5'])
    expect(soortVan('tornooi')).toBe('wedstrijd')
  })

  it('agenda: maandelijks op de afsluitdag met herinnering een week vooraf', () => {
    const ics = agendaHerinnering(I, '2026-12-07', 'https://club.test/#/financieel', 'x@racone')
    expect(ics).toContain('DTSTART;VALUE=DATE:20270105')
    expect(ics).toContain('RRULE:FREQ=MONTHLY;BYMONTHDAY=5')
    expect(ics).toContain('TRIGGER:-P6DT15H')
    expect(ics.split('\r\n')[0]).toBe('BEGIN:VCALENDAR')
  })

  it('csv voor de betaling', () => {
    expect(naarCsv('2026-11', [{ naam: 'Kris', email: 'k@x', training: 2, wedstrijd: 1, andere: 0, bedrag: 45, correctie: -5, reden: 'te laat; deels', totaal: 40 }]).split('\n')[1]).toBe(
      '2026-11;Kris;k@x;2;1;0;45,00;-5,00;"te laat; deels";40,00',
    )
  })
})
