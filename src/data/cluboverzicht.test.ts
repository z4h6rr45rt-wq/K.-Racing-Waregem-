import { describe, expect, it } from 'vitest'
import { initialen, spelersVanTeam } from './cluboverzicht'

const p = (id: string, voornaam: string, achternaam: string, gearchiveerd = false) => ({ id, voornaam, achternaam, email: '', gearchiveerd, geboortedatum: '' })

describe('cluboverzicht', () => {
  const personen = new Map([p('a', 'Bram', 'Peeters'), p('b', 'Arne', 'Maes'), p('c', 'Cas', 'Claes'), p('d', 'Oud', 'Weg', true)].map((x) => [x.id, x]))
  const st = [
    { teamId: 't1', persoonId: 'a', van: '2026-07-01', tot: '', rugnummer: 7 },
    { teamId: 't1', persoonId: 'b', van: '2026-07-01', tot: '', rugnummer: null },
    { teamId: 't1', persoonId: 'c', van: '2026-07-01', tot: '2026-10-01', rugnummer: 3 },
    { teamId: 't1', persoonId: 'd', van: '2026-07-01', tot: '', rugnummer: 1 },
    { teamId: 't2', persoonId: 'c', van: '2026-10-02', tot: '', rugnummer: 3 },
    { teamId: 't1', persoonId: 'a', van: '2026-07-01', tot: '', rugnummer: 7 },
  ]
  it('enkel huidige, niet-gearchiveerde spelers, één keer', () => {
    expect(spelersVanTeam('t1', st, personen, '2026-12-13').map((x) => x.persoon.id)).toEqual(['b', 'a'])
    expect(spelersVanTeam('t2', st, personen, '2026-12-13').map((x) => x.persoon.id)).toEqual(['c'])
  })
  it('sorteren op rugnummer (zonder nummer achteraan)', () => {
    expect(spelersVanTeam('t1', st, personen, '2026-12-13', 'rugnummer').map((x) => x.rugnummer)).toEqual([7, null])
  })
  it('initialen', () => {
    expect(initialen({ voornaam: 'Ibe', achternaam: 'Dubois (fictief)' })).toBe('ID')
    expect(initialen({ voornaam: 'Jan', achternaam: 'van den Broeck' })).toBe('JB')
    expect(initialen({ voornaam: '', achternaam: '' })).toBe('?')
  })
})
