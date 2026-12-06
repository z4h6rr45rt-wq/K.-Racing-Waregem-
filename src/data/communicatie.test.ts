import { describe, expect, it } from 'vitest'
import { actueel, gelezenOp, inhoudGewijzigd, isVoor, leesDoelgroep, leesstand, mailtoHerinnering, ongelezen, profielVan, sorteer, type Lezing, type Mededeling } from './communicatie'

const md = (v: Partial<Mededeling>): Mededeling => ({
  id: '1', titel: 'x', tekst: '', doelgroep: { iedereen: true, teams: [], rollen: [] }, belangrijk: false, vastgepind: false, datum: '2026-12-01', tot: '', versie: 1, door: 'a@x.test', ...v,
})
const lz = (mededelingId: string, email: string, versie = 1, op = '2026-12-02'): Lezing => ({ id: mededelingId + email + versie, mededelingId, email, versie, op })

describe('communicatie', () => {
  it('doelgroep veilig lezen', () => {
    expect(leesDoelgroep('')).toEqual({ iedereen: true, teams: [], rollen: [] })
    expect(leesDoelgroep('kapot')).toEqual({ iedereen: true, teams: [], rollen: [] })
    expect(leesDoelgroep('{"teams":["t1","t1"],"rollen":["hoofdtrainer"]}')).toEqual({ iedereen: false, teams: ['t1'], rollen: ['hoofdtrainer'] })
  })

  it('profiel: teams via team of leeftijd, enkel het actieve seizoen', () => {
    const rolCode = new Map([['r1', 'hoofdtrainer'], ['r2', 'jeugdcoordinator'], ['r3', 'tvjo']])
    const teams = [{ id: 't1', leeftijdId: 'u12', seizoenId: 's1' }, { id: 't2', leeftijdId: 'u12', seizoenId: 's1' }, { id: 't3', leeftijdId: 'u14', seizoenId: 's1' }]
    const tk = [
      { persoonId: 'p', rolId: 'r1', teamId: 't3', leeftijdId: null, seizoenId: 's1' },
      { persoonId: 'p', rolId: 'r2', teamId: null, leeftijdId: 'u12', seizoenId: 's1' },
      { persoonId: 'p', rolId: 'r3', teamId: null, leeftijdId: null, seizoenId: 'oud' },
    ]
    const ik = profielVan('p', 'p@x.test', tk, rolCode, teams, 's1')
    expect([...ik.teamIds].sort()).toEqual(['t1', 't2', 't3'])
    expect([...ik.rolCodes].sort()).toEqual(['hoofdtrainer', 'jeugdcoordinator'])
  })

  it('voor wie: hele staf, team of rol; nooit voor wie geen staf is', () => {
    const ik = { rolCodes: new Set(['assistent_trainer']), teamIds: new Set(['t1']) }
    expect(isVoor(md({}), ik)).toBe(true)
    expect(isVoor(md({ doelgroep: { iedereen: false, teams: ['t1'], rollen: [] } }), ik)).toBe(true)
    expect(isVoor(md({ doelgroep: { iedereen: false, teams: ['t2'], rollen: ['hoofdtrainer'] } }), ik)).toBe(false)
    expect(isVoor(md({ doelgroep: { iedereen: false, teams: [], rollen: ['assistent_trainer'] } }), ik)).toBe(true)
    expect(isVoor(md({}), { rolCodes: new Set(), teamIds: new Set() })).toBe(false)
  })

  it('een nieuwe versie moet opnieuw gelezen worden', () => {
    const l = [lz('1', 'B@x.test', 1)]
    expect(gelezenOp(md({}), 'b@x.test', l)).toBe('2026-12-02')
    expect(gelezenOp(md({ versie: 2 }), 'b@x.test', l)).toBe('')
    expect(inhoudGewijzigd({ titel: 'a', tekst: 'b ' }, { titel: 'a', tekst: 'b' })).toBe(false)
    expect(inhoudGewijzigd({ titel: 'a', tekst: 'b' }, { titel: 'a', tekst: 'c' })).toBe(true)
  })

  it('ongelezen: actueel, voor mij, niet van mezelf; vastgepind en belangrijk eerst', () => {
    const ik = { email: 'b@x.test', rolCodes: new Set(['hoofdtrainer']), teamIds: new Set<string>() }
    const lijst = [
      md({ id: '1', datum: '2026-12-05' }),
      md({ id: '2', belangrijk: true, datum: '2026-11-01' }),
      md({ id: '3', vastgepind: true, datum: '2026-10-01' }),
      md({ id: '4', tot: '2026-11-30' }),
      md({ id: '5', door: 'b@x.test' }),
      md({ id: '6' }),
    ]
    expect(actueel(lijst[3], '2026-12-06')).toBe(false)
    expect(ongelezen(lijst, ik, [lz('6', 'b@x.test')], '2026-12-06').map((m) => m.id)).toEqual(['3', '2', '1'])
    expect(sorteer(lijst.slice(0, 3), 'b@x.test', [lz('2', 'b@x.test')]).map((m) => m.id)).toEqual(['3', '1', '2'])
  })

  it('leesstand zonder de afzender', () => {
    const p = (email: string) => ({ email })
    const st = leesstand(md({}), [p('a@x.test'), p('b@x.test'), p('c@x.test')], [lz('1', 'b@x.test')])
    expect(st.gelezen.map((x) => x.persoon.email)).toEqual(['b@x.test'])
    expect(st.open.map((x) => x.email)).toEqual(['c@x.test'])
    expect(st.totaal).toBe(2)
  })

  it('herinnering via Outlook in BCC, niet te lang', () => {
    const url = mailtoHerinnering('Terreinen', ['b@x.test', 'kapot', 'b@x.test'], 'https://app.test/#/communicatie/1')!
    expect(url.startsWith('mailto:?bcc=b%40x.test&subject=Herinnering')).toBe(true)
    expect(mailtoHerinnering('x', [], '')).toBeNull()
    expect(mailtoHerinnering('x', Array.from({ length: 80 }, (_, i) => `persoon${i}@voorbeeld.test`), '')).toBeNull()
  })
})
