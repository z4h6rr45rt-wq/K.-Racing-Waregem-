import { describe, expect, it } from 'vitest'
import { controleer, kolomnaam, leesDatum } from './importcontrole'

describe('leesDatum', () => {
  it('leest beide formaten', () => {
    expect(leesDatum('2014-03-05')).toBe('2014-03-05')
    expect(leesDatum('5/3/2014')).toBe('2014-03-05')
    expect(leesDatum('05.03.2014')).toBe('2014-03-05')
  })
  it('weigert onmogelijke datums', () => {
    expect(leesDatum('31/02/2014')).toBe('ongeldig')
    expect(leesDatum('gisteren')).toBe('ongeldig')
    expect(leesDatum(' ')).toBeNull()
  })
})

describe('kolomnaam', () => {
  it('herkent synoniemen', () => {
    expect(kolomnaam('Familienaam')).toBe('achternaam')
    expect(kolomnaam('E-mail')).toBe('email')
    expect(kolomnaam('Ploeg')).toBe('team')
    expect(kolomnaam('GSM')).toBe('telefoon')
  })
})

describe('controleer', () => {
  const teams = [{ id: 't1', naam: 'U12 A' }]
  const bestaand = [{ voornaam: 'Jan', achternaam: 'Peeters', geboortedatum: '2014-01-01', email: 'jan@x.be' }]
  const r = (v: Record<string, string>) => ({ voornaam: 'A', achternaam: 'B', geboortedatum: '2014-02-02', ...v })

  it('goede rij heeft geen fouten en krijgt teamId', () => {
    const [x] = controleer([r({ team: 'u12 a' })], bestaand, teams, '2026-12-01')
    expect(x.fouten).toEqual([])
    expect(x.teamId).toBe('t1')
  })
  it('vindt alle soorten fouten', () => {
    const rijen = controleer(
      [
        r({ voornaam: '' }),
        r({ geboortedatum: '2030-01-01' }),
        r({ email: 'geen-mail' }),
        r({ email: 'JAN@x.be' }),
        r({ team: 'U99' }),
        r({ voornaam: 'Jan', achternaam: 'Peeters', geboortedatum: '01/01/2014' }),
        r({ voornaam: 'Zelfde' }),
        r({ voornaam: 'Zelfde' }),
      ],
      bestaand,
      teams,
      '2026-12-01',
    )
    const f = rijen.map((x) => x.fouten.join(','))
    expect(f[0]).toContain('voornaam ontbreekt')
    expect(f[1]).toContain('onmogelijk')
    expect(f[2]).toContain('ongeldig')
    expect(f[3]).toContain('bestaat al')
    expect(f[4]).toContain('U99')
    expect(f[5]).toContain('speler bestaat al')
    expect(f[6]).toBe('')
    expect(f[7]).toContain('dubbele rij')
  })
  it('geboortedatum is optioneel', () => {
    const rijen = controleer(
      [r({ geboortedatum: '' }), { voornaam: 'Zonder', achternaam: 'Datum' }, { voornaam: 'Zonder', achternaam: 'Datum' }, { voornaam: 'Oud', achternaam: 'Lid' }],
      [...bestaand, { voornaam: 'Oud', achternaam: 'Lid', geboortedatum: '', email: '' }],
      teams,
      '2026-12-01',
    )
    expect(rijen.map((x) => x.fouten.join(','))).toEqual(['', '', 'dubbele rij in het bestand', 'speler met dezelfde naam bestaat al (zonder geboortedatum)'])
    expect(rijen[0].geboortedatum).toBe('')
  })
})
