import { describe, expect, it } from 'vitest'
import { ficheToegang, historiek, jarenBijClub } from './trainersfiche'

describe('trainersfiche', () => {
  it('toegang: clubadministratie, TVJO (opvolging) en de trainer zelf; anderen niet', () => {
    const f = { beheer: false, schrijven: false, opvolging: false, eigen: false }
    expect(ficheToegang(f).zien).toBe(false)
    expect(ficheToegang({ ...f, eigen: true })).toEqual({ zien: true, gegevens: true, diplomas: true, rollen: false })
    expect(ficheToegang({ ...f, opvolging: true })).toEqual({ zien: true, gegevens: false, diplomas: true, rollen: false })
    expect(ficheToegang({ ...f, beheer: true })).toEqual({ zien: true, gegevens: false, diplomas: false, rollen: true })
    expect(ficheToegang({ ...f, beheer: true, schrijven: true })).toEqual({ zien: true, gegevens: true, diplomas: true, rollen: true })
  })
  it('historiek: functies per seizoen, recentste eerst, doorlopende functies bovenaan, geen super-rol, geen dubbels', () => {
    const seizoenen = [{ id: 's1', naam: '2030-2031', start: '2030-07-01' }, { id: 's2', naam: '2031-2032', start: '2031-07-01' }]
    const teams = [{ id: 't1', naam: 'U9 A', seizoenId: 's1' }, { id: 't2', naam: 'U10 A', seizoenId: 's2' }]
    const rollen = [{ id: 'r1', naam: 'Hoofdtrainer', isSuper: false }, { id: 'r2', naam: 'Coördinator', isSuper: false }, { id: 'r3', naam: 'Super', isSuper: true }]
    const tk = [
      { persoonId: 'p', rolId: 'r1', teamId: 't1', seizoenId: null },
      { persoonId: 'p', rolId: 'r1', teamId: 't2', seizoenId: 's2' },
      { persoonId: 'p', rolId: 'r1', teamId: 't2', seizoenId: null },
      { persoonId: 'p', rolId: 'r2', teamId: null, seizoenId: null },
      { persoonId: 'p', rolId: 'r3', teamId: null, seizoenId: null },
      { persoonId: 'x', rolId: 'r1', teamId: 't1', seizoenId: null },
    ]
    expect(historiek('p', tk, teams, seizoenen, rollen)).toEqual([
      { seizoen: '', start: '', wat: 'Coördinator', waar: 'clubbreed' },
      { seizoen: '2031-2032', start: '2031-07-01', wat: 'Hoofdtrainer', waar: 'U10 A' },
      { seizoen: '2030-2031', start: '2030-07-01', wat: 'Hoofdtrainer', waar: 'U9 A' },
    ])
  })
  it('jaren bij de club', () => {
    expect(jarenBijClub('2020-08-01', '2030-07-31')).toBe(9)
    expect(jarenBijClub('2020-08-01', '2030-08-01')).toBe(10)
    expect(jarenBijClub('', '2030-01-01')).toBeNull()
    expect(jarenBijClub('2031-01-01', '2030-01-01')).toBeNull()
  })
})
