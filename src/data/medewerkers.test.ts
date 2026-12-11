import { describe, expect, it } from 'vitest'
import { clubToekenning, isClubfunctie, isTeamfunctie, teamToekenningen } from './medewerkers'

describe('medewerkers aan teams koppelen', () => {
  const p = { id: 'p1', email: 'trainer@voorbeeld.test' }

  it('één toekenning per gekozen team, in het actieve seizoen', () => {
    expect(teamToekenningen(p, 'r1', ['t1', 't2'], 's1', [])).toEqual([
      { Title: 'trainer@voorbeeld.test', PersoonId: 'p1', RolId: 'r1', TeamId: 't1', LeeftijdId: '', SeizoenId: 's1' },
      { Title: 'trainer@voorbeeld.test', PersoonId: 'p1', RolId: 'r1', TeamId: 't2', LeeftijdId: '', SeizoenId: 's1' },
    ])
  })

  it('slaat teams over waarvoor de medewerker die rol al heeft', () => {
    const bestaande = [{ persoonId: 'p1', rolId: 'r1', teamId: 't1' }, { persoonId: 'p2', rolId: 'r1', teamId: 't2' }, { persoonId: 'p1', rolId: 'r2', teamId: 't2' }]
    expect(teamToekenningen(p, 'r1', ['t1', 't2', 't2', ''], 's1', bestaande).map((x) => x.TeamId)).toEqual(['t2'])
  })

  it('enkel trainers en afgevaardigden zijn teamfuncties', () => {
    expect(isTeamfunctie('hoofdtrainer')).toBe(true)
    expect(isTeamfunctie('teamafgevaardigde')).toBe(true)
    expect(isTeamfunctie('super_admin')).toBe(false)
    expect(isTeamfunctie('medisch')).toBe(false)
  })

  it('clubbrede functies: één toekenning zonder team, niet dubbel', () => {
    expect(clubToekenning(p, 'r9', [])).toEqual([{ Title: 'trainer@voorbeeld.test', PersoonId: 'p1', RolId: 'r9', TeamId: '', LeeftijdId: '', SeizoenId: '' }])
    expect(clubToekenning(p, 'r9', [{ persoonId: 'p1', rolId: 'r9', teamId: '', leeftijdId: '' }])).toEqual([])
    expect(clubToekenning(p, 'r9', [{ persoonId: 'p1', rolId: 'r9', teamId: 't1', leeftijdId: '' }])).toHaveLength(1)
    expect(['tvjo', 'bestuurslid', 'materiaalverantwoordelijke', 'medisch', 'sportief_coordinator', 'jeugdcoordinator'].every(isClubfunctie)).toBe(true)
    expect(isClubfunctie('super_admin')).toBe(false)
  })
})
