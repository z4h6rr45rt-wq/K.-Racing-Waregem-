import { describe, expect, it } from 'vitest'
import { conflicten, dagNaam, dagenVanWeek, naarIcs, standaardTitel, weekStart, weeknummer, wekelijks, zichtbaar, type Activiteit } from './planning'

const act = (v: Partial<Activiteit>): Activiteit => ({
  id: '1', titel: 'Training', soort: 'training', datum: '2026-12-08', start: '18:00', einde: '19:30', teamIds: ['u12a'],
  locatie: 'Terrein 1', tegenstander: '', thuisUit: '', status: 'gepland', notitie: '', reeksId: '', door: 'a@x.be', ...v,
})

describe('datums', () => {
  it('weekstart is maandag, ook rond de jaarwissel', () => {
    expect(weekStart('2026-12-04')).toBe('2026-11-30') // vrijdag
    expect(weekStart('2026-11-30')).toBe('2026-11-30')
    expect(weekStart('2027-01-03')).toBe('2026-12-28') // zondag
    expect(dagenVanWeek('2026-12-28').at(-1)).toBe('2027-01-03')
    expect(dagNaam('2026-12-04')).toBe('vrijdag')
  })
  it('ISO-weeknummer', () => {
    expect(weeknummer('2026-12-04')).toBe(49)
    expect(weeknummer('2027-01-01')).toBe(53)
    expect(weeknummer('2027-01-04')).toBe(1)
  })
  it('wekelijkse reeks tot en met de einddatum', () => {
    expect(wekelijks('2026-12-01', '2026-12-22')).toEqual(['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22'])
    expect(wekelijks('2026-12-01', '2026-11-01')).toEqual([])
    expect(wekelijks('2026-01-01', '2030-01-01')).toHaveLength(52)
  })
})

describe('conflicten', () => {
  const bestaand = [act({ id: '1' }), act({ id: '2', locatie: 'Terrein 2', teamIds: ['u13a'], start: '18:30', einde: '20:00' })]
  it('zelfde terrein en overlappend uur', () => {
    const c = conflicten(act({ id: undefined, teamIds: ['u10a'], start: '19:00', einde: '20:00' }), bestaand)
    expect(c.map((x) => x.id)).toEqual(['1'])
  })
  it('zelfde team op een ander terrein', () => {
    expect(conflicten(act({ id: 'n', locatie: 'Terrein 3', teamIds: ['u13a'] }), bestaand).map((x) => x.id)).toEqual(['2'])
  })
  it('aansluitend, afgelast of zichzelf is geen conflict', () => {
    expect(conflicten(act({ id: 'n', start: '19:30', einde: '21:00' }), bestaand)).toEqual([])
    expect(conflicten(act({ id: 'n' }), [act({ id: '1', status: 'afgelast' })])).toEqual([])
    expect(conflicten(act({ id: '1' }), [act({ id: '1' })])).toEqual([])
  })
})

describe('titel en zichtbaarheid', () => {
  const naam = (id: string) => ({ u12a: 'U12 A' })[id] ?? id
  it('standaardtitel', () => {
    expect(standaardTitel({ soort: 'training', teamIds: ['u12a'], tegenstander: '', thuisUit: '' }, naam)).toBe('Training U12 A')
    expect(standaardTitel({ soort: 'wedstrijd', teamIds: ['u12a'], tegenstander: 'SV Test', thuisUit: 'uit' }, naam)).toBe('SV Test - U12 A')
    expect(standaardTitel({ soort: 'vergadering', teamIds: [], tegenstander: '', thuisUit: '' }, naam)).toBe('Vergadering')
  })
  it('clubbreed is voor iedereen, anders per team', () => {
    expect(zichtbaar(act({ teamIds: [] }), () => false)).toBe(true)
    expect(zichtbaar(act({ teamIds: ['u12a'] }), (t) => t === 'u13a')).toBe(false)
    expect(zichtbaar(act({ teamIds: ['u12a', 'u13a'] }), (t) => t === 'u13a')).toBe(true)
  })
})

describe('naarIcs', () => {
  it('maakt een geldig agenda-bestand', () => {
    const ics = naarIcs([act({ titel: 'Training; U12, A', notitie: 'Lijn 1\nLijn 2' }), act({ id: '2', status: 'afgelast' })], new Date('2026-12-04T10:00:00Z'))
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(ics).toContain('DTSTART:20261208T180000')
    expect(ics).toContain('DTEND:20261208T193000')
    expect(ics).toContain('SUMMARY:Training\; U12\\, A')
    expect(ics).toContain('DESCRIPTION:Lijn 1\\nLijn 2')
    expect(ics).toContain('STATUS:CANCELLED')
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2)
  })
})
