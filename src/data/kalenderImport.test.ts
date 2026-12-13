import { describe, expect, it } from 'vitest'
import { leesDatum, leesIcs, leesTabel, leesUur, nieuweWedstrijd, splitsWedstrijd, voorstellen, wijzigingen } from './kalenderImport'
import type { Activiteit } from './planning'

// Fictieve ploegen en wedstrijden
const ICS = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'BEGIN:VEVENT',
  'UID:m-1001',
  'DTSTART;TZID=Europe/Brussels:20270109T100000',
  'DTEND;TZID=Europe/Brussels:20270109T113000',
  'SUMMARY:K. Racing Waregem U12 - FC Voorbeeld U12',
  'LOCATION:Terrein 1\\, Waregem',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:m-1002',
  'DTSTART:20270116T130000Z',
  'SUMMARY:SV Fictief - K. Racing',
  '  Waregem U12',
  'STATUS:CANCELLED',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n')

const act = (v: Partial<Activiteit>): Activiteit => ({
  id: 'a1', titel: 'x', soort: 'wedstrijd', datum: '2027-01-09', start: '10:00', einde: '11:30', teamIds: ['u12a'],
  locatie: 'Terrein 1, Waregem', tegenstander: 'FC Voorbeeld U12', thuisUit: 'thuis', status: 'gepland', notitie: '', reeksId: '', door: 'a@x.be', ...v,
})

describe('kalender lezen', () => {
  it('ICS met tijdzone, UTC, gevouwen regels en afgelaste wedstrijd', () => {
    const r = leesIcs(ICS)
    expect(r).toHaveLength(2)
    expect(r[0]).toMatchObject({ externId: 'm-1001', datum: '2027-01-09', start: '10:00', einde: '11:30', thuis: 'K. Racing Waregem U12', uit: 'FC Voorbeeld U12', locatie: 'Terrein 1, Waregem', afgelast: false })
    expect(r[1]).toMatchObject({ datum: '2027-01-16', start: '14:00', thuis: 'SV Fictief', uit: 'K. Racing Waregem U12', afgelast: true })
  })
  it('datums en uren in veelgebruikte schrijfwijzen', () => {
    expect(leesDatum('9/1/2027')).toBe('2027-01-09')
    expect(leesDatum('09-01-27')).toBe('2027-01-09')
    expect(leesDatum('2027-01-09')).toBe('2027-01-09')
    expect(leesDatum(new Date(Date.UTC(2027, 0, 9)))).toBe('2027-01-09')
    expect(leesDatum(46396)).toBe('2027-01-09')
    expect(leesDatum('zaterdag')).toBe('')
    expect(leesUur('15u00')).toBe('15:00')
    expect(leesUur('9h30')).toBe('09:30')
    expect(leesUur('14.45')).toBe('14:45')
    expect(leesUur(0.4375)).toBe('10:30')
    expect(leesUur('')).toBe('')
    expect(splitsWedstrijd('A vs B')).toEqual(['A', 'B'])
  })
  it('tabel: kopregel zoeken, kolommen op naam, datum met uur', () => {
    const t = leesTabel([
      ['Speelkalender (fictief)'],
      ['Wedstrijdnr', 'Reeks', 'Datum', 'Aanvang', 'Thuisploeg', 'Bezoekers', 'Terrein', 'Status'],
      ['5001', 'U12 Reeks A', '09/01/2027', '10:00', 'K. Racing Waregem', 'FC Voorbeeld', 'Terrein 1', ''],
      ['5002', 'U12 Reeks A', '16/01/2027', '14u00', 'SV Fictief', 'K. Racing Waregem', '', 'Uitgesteld'],
      ['', '', 'tussentitel', '', '', '', '', ''],
    ])
    expect(t.fouten).toEqual([])
    expect(t.herkend).toMatchObject({ datum: 'Datum', uur: 'Aanvang', thuis: 'Thuisploeg', uit: 'Bezoekers', nummer: 'Wedstrijdnr', reeks: 'Reeks' })
    expect(t.rijen).toHaveLength(2)
    expect(t.rijen[1]).toMatchObject({ externId: '5002', start: '14:00', afgelast: true })
    const zonderUur = leesTabel([['Datum', 'Wedstrijd'], ['09/01/2027 10:00', 'A - B']])
    expect(zonderUur.rijen[0]).toMatchObject({ start: '10:00', thuis: 'A', uit: 'B' })
    expect(leesTabel([['Naam', 'Adres']]).fouten[0]).toMatch(/Geen kopregel/)
  })
})

describe('vergelijken met de planning', () => {
  const rijen = leesIcs(ICS)
  it('nieuw, thuis/uit en tegenstander; einde uit de duur', () => {
    const v = voorstellen(rijen, [], { teamId: 'u12a', zoek: 'Racing Waregem', duur: 75 })
    expect(v.map((x) => [x.soort, x.thuisUit, x.tegenstander])).toEqual([
      ['nieuw', 'thuis', 'FC Voorbeeld U12'],
      ['nieuw', 'uit', 'SV Fictief'],
    ])
    expect(v[1].einde).toBe('15:15')
    const velden = nieuweWedstrijd(v[1], 'u12a', 'titel', 'a@x.be')
    expect(velden).toMatchObject({ Soort: 'wedstrijd', TeamIds: 'u12a', ThuisUit: 'uit', Status: 'afgelast', ExternId: 'm-1002' })
  })
  it('bestaande wedstrijd herkennen; enkel gewijzigde velden aanpassen', () => {
    const zelfde = voorstellen(rijen, [act({ externId: 'm-1001' })], { teamId: 'u12a', zoek: 'Racing Waregem', duur: 90 })
    expect(zelfde[0].soort).toBe('zelfde')
    const verplaatst = voorstellen(rijen, [act({ externId: 'm-1001', datum: '2027-01-08', start: '09:00', notitie: 'eigen notitie' })], { teamId: 'u12a', zoek: 'Racing Waregem', duur: 90 })
    expect(verplaatst[0].soort).toBe('gewijzigd')
    expect(verplaatst[0].verschillen).toEqual(['datum 2027-01-08 → 2027-01-09', 'uur 09:00 → 10:00'])
    expect(wijzigingen(verplaatst[0])).toEqual({ Datum: '2027-01-09', Start: '10:00', Einde: '11:30' })
    // zonder wedstrijdnummer: zelfde datum en tegenstander
    const opNaam = voorstellen(rijen, [act({})], { teamId: 'u12a', zoek: 'Racing Waregem', duur: 90 })
    expect(opNaam[0].soort).toBe('zelfde')
    expect(wijzigingen(opNaam[0])).toEqual({ ExternId: 'm-1001' })
    // een ander team telt niet mee
    expect(voorstellen(rijen, [act({ teamIds: ['u13'] })], { teamId: 'u12a', zoek: 'Racing Waregem', duur: 90 })[0].soort).toBe('nieuw')
  })
  it('filters: andere clubs, vroeger dan vandaag, reeks', () => {
    expect(voorstellen(rijen, [], { teamId: 'u12a', zoek: 'Andere club', duur: 90 })).toHaveLength(0)
    expect(voorstellen(rijen, [], { teamId: 'u12a', zoek: 'Waregem', duur: 90, vanaf: '2027-01-10' })).toHaveLength(1)
    expect(voorstellen(rijen, [], { teamId: 'u12a', zoek: '', duur: 90, reeks: 'X' })).toHaveLength(0)
  })
})
