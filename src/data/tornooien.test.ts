import { describe, expect, it } from 'vitest'
import { aankomend, dagen, editieFout, leesPlanning, leesStatus, leesTeams, nogTePlannen, planSleutel, planningVelden, statusOp, volgendeEditie, type Editie } from './tornooien'
import { map } from './repo'

const ed = (p: Partial<Editie>): Editie => ({
  id: 'e', tornooiId: 't', naam: 'Paastornooi 2027', van: '2027-04-03', tot: '', status: 'gepland', teamIds: [], inschrijvenTot: '', kost: '',
  link: '', beheerLink: '', notitie: '', evaluatie: '', planning: {}, door: '', ...p,
})

describe('tornooien', () => {
  it('leest ontbrekende of foute waarden met een standaard', () => {
    expect(leesStatus(undefined)).toBe('gepland')
    expect(leesStatus('bevestigd')).toBe('bevestigd')
    expect(leesTeams(' a, ,b ')).toEqual(['a', 'b'])
    expect(leesPlanning('geen json')).toEqual({})
    expect(leesPlanning('{"a|2027-04-03":"x"}')).toEqual({ 'a|2027-04-03': 'x' })
    const t = map.tornooiEditie({ id: '1', Title: 'X' } as never)
    expect(t).toMatchObject({ status: 'gepland', teamIds: [], planning: {}, beheerLink: '' })
    expect(map.tornooi({ id: '2', Title: 'Y' } as never).soort).toBe('eigen')
  })

  it('controleert een editie', () => {
    expect(editieFout(ed({}))).toBeNull()
    expect(editieFout(ed({ naam: ' ' }))).toMatch(/naam/)
    expect(editieFout(ed({ van: '' }))).toMatch(/dag van het tornooi/)
    expect(editieFout(ed({ tot: '2027-04-01' }))).toMatch(/voor de eerste dag/)
    expect(editieFout(ed({ tot: '2027-06-01' }))).toMatch(/31 dagen/)
    expect(editieFout(ed({ beheerLink: 'javascript:alert(1)' }))).toMatch(/https/)
    expect(editieFout(ed({ link: 'https://voorbeeld.test/tornooi' }))).toBeNull()
  })

  it('geeft dagen, aankomende edities en status', () => {
    expect(dagen(ed({ tot: '2027-04-05' }))).toEqual(['2027-04-03', '2027-04-04', '2027-04-05'])
    const lijst = [ed({ id: 'a', van: '2027-05-01' }), ed({ id: 'b', van: '2027-04-01', tot: '2027-04-02' }), ed({ id: 'c', van: '2027-04-10', status: 'geannuleerd' }), ed({ id: 'd', van: '2027-03-01' })]
    expect(aankomend(lijst, '2027-04-02').map((e) => e.id)).toEqual(['b', 'a'])
    expect(volgendeEditie('t', lijst, '2027-04-03')?.id).toBe('a')
    expect(statusOp(ed({ status: 'bevestigd' }), '2027-04-04')).toBe('afgelopen')
    expect(statusOp(ed({ status: 'geannuleerd' }), '2027-04-04')).toBe('geannuleerd')
  })

  it('plant enkel wat nog niet in de planning staat', () => {
    const e = ed({ tot: '2027-04-04', teamIds: ['u10', 'u11'], planning: { [planSleutel('u10', '2027-04-03')]: 'act1', [planSleutel('u10', '2027-04-04')]: 'weg' } })
    expect(nogTePlannen(e, new Set(['act1']))).toEqual([
      { teamId: 'u10', datum: '2027-04-04' },
      { teamId: 'u11', datum: '2027-04-03' },
      { teamId: 'u11', datum: '2027-04-04' },
    ])
    const v = planningVelden(e, { locatie: 'Sportpark', organisator: 'FC Voorbeeld', soort: 'extern' }, { teamId: 'u11', datum: '2027-04-03', start: '09:00', einde: '17:00', door: 'x' })
    expect(v).toMatchObject({ Soort: 'tornooi', TeamIds: 'u11', Datum: '2027-04-03', Locatie: 'Sportpark', Notitie: 'Organisator: FC Voorbeeld' })
  })
})
