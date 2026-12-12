import { describe, expect, it } from 'vitest'
import {
  AVATAR, AVATAR_DELEN, STANDAARD_AVATAR, inzendingVan, isVoor, leesAvatar, leesSpelers, magFilmpjeZien, portaalKinderen, sterrenVan, stand, teamSpelers,
  volgende, voorWie, vrij, zichtbaarVoorSpelers, type Inzending,
} from './huiswerk'

const inz = (x: Partial<Inzending>): Inzending => ({
  id: 'i', opdrachtId: 'o1', persoonId: 'p1', video: 'lokaal:x', op: '2026-12-01T10:00:00Z', door: '', opmerking: '',
  sterren: null, feedback: '', beoordeeldDoor: '', beoordeeldOp: '', gedeeld: false, ...x,
})

describe('huiswerk', () => {
  const st = [
    { teamId: 't1', persoonId: 'p1', van: '2026-07-01', tot: null },
    { teamId: 't1', persoonId: 'p2', van: '2026-07-01', tot: null },
    { teamId: 't1', persoonId: 'p3', van: '2026-07-01', tot: '2026-10-01' },
    { teamId: 't2', persoonId: 'p4', van: '2026-07-01', tot: null },
  ]
  it('opdracht voor heel het team of voor een groep', () => {
    const team = teamSpelers(st, 't1', '2026-12-12')
    expect(team).toEqual(['p1', 'p2'])
    expect(voorWie({ spelers: [] }, team)).toEqual(['p1', 'p2'])
    expect(voorWie({ spelers: ['p2'] }, team)).toEqual(['p2'])
    const teamVan = (t: string) => teamSpelers(st, t, '2026-12-12')
    expect(isVoor({ teamId: 't1', spelers: [] }, 'p1', teamVan)).toBe(true)
    expect(isVoor({ teamId: 't1', spelers: [] }, 'p4', teamVan)).toBe(false)
    expect(isVoor({ teamId: 't1', spelers: ['p2'] }, 'p1', teamVan)).toBe(false)
    expect(leesSpelers(' p1, ,p2 ')).toEqual(['p1', 'p2'])
    expect(leesSpelers(undefined)).toEqual([])
  })
  it('stand en laatste inzending', () => {
    const a = inz({ id: 'a', op: '2026-12-01' })
    const b = inz({ id: 'b', op: '2026-12-03', sterren: 4 })
    expect(inzendingVan([a, b], 'o1', 'p1')?.id).toBe('b')
    expect(stand({ deadline: '2026-12-10' }, undefined, '2026-12-05')).toBe('open')
    expect(stand({ deadline: '2026-12-10' }, undefined, '2026-12-11')).toBe('te laat')
    expect(stand({ deadline: '2026-12-10' }, a, '2026-12-11')).toBe('ingediend')
    expect(stand({ deadline: '2026-12-10' }, b, '2026-12-11')).toBe('beoordeeld')
    expect(zichtbaarVoorSpelers({ van: '2026-12-20' }, '2026-12-12')).toBe(false)
    expect(zichtbaarVoorSpelers({ van: '' }, '2026-12-12')).toBe(true)
  })
  it('filmpje: staf altijd, eigen kind, ploegmaat enkel als gedeeld', () => {
    const i = inz({ persoonId: 'p1' })
    expect(magFilmpjeZien(i, { staf: true, eigen: [], ploegmaat: false })).toBe(true)
    expect(magFilmpjeZien(i, { staf: false, eigen: ['p1'], ploegmaat: false })).toBe(true)
    expect(magFilmpjeZien(i, { staf: false, eigen: ['p2'], ploegmaat: true })).toBe(false)
    expect(magFilmpjeZien({ ...i, gedeeld: true }, { staf: false, eigen: ['p2'], ploegmaat: true })).toBe(true)
  })
  it('sterren: enkel de laatste inzending per opdracht telt', () => {
    const lijst = [
      inz({ id: 'a', opdrachtId: 'o1', op: '2026-12-01', sterren: 2 }),
      inz({ id: 'b', opdrachtId: 'o1', op: '2026-12-02', sterren: 5 }),
      inz({ id: 'c', opdrachtId: 'o2', op: '2026-12-02', sterren: 3 }),
      inz({ id: 'd', opdrachtId: 'o3', op: '2026-12-02' }),
      inz({ id: 'e', opdrachtId: 'o1', persoonId: 'p2', sterren: 1 }),
    ]
    expect(sterrenVan(lijst, 'p1')).toBe(8)
    expect(sterrenVan(lijst, 'p2')).toBe(1)
    expect(sterrenVan([], 'p1')).toBe(0)
  })
  it('portaal: speler zelf en kinderen via het contact-e-mailadres', () => {
    const p = (id: string, email: string, c1 = '', c2 = '', gearchiveerd = false) => ({ id, email, gearchiveerd, fiche: { contactEmail: c1, contact2Email: c2 } })
    const ouder = p('o', 'Mama@test.be')
    const personen = [ouder, p('k1', '', 'mama@test.be'), p('k2', '', '', 'MAMA@test.be'), p('k3', '', 'ander@test.be'), p('k4', '', 'mama@test.be', '', true)]
    expect(portaalKinderen(personen, ouder, false, true)).toEqual(['k1', 'k2'])
    expect(portaalKinderen(personen, personen[1], true, false)).toEqual(['k1'])
  })
})

describe('avatar', () => {
  it('standaard bij leeg of kapot', () => {
    expect(leesAvatar('')).toEqual(STANDAARD_AVATAR)
    expect(leesAvatar('{kapot')).toEqual(STANDAARD_AVATAR)
    expect(leesAvatar(undefined)).toEqual(STANDAARD_AVATAR)
  })
  it('niet vrijgespeelde onderdelen vallen terug op de standaard', () => {
    const k = JSON.stringify({ ...STANDAARD_AVATAR, kapsel: 'hanenkam', shirt: 'training', extra: 'onbekend' })
    expect(leesAvatar(k, 3)).toEqual({ ...STANDAARD_AVATAR, shirt: 'training' })
    expect(leesAvatar(k, 100).kapsel).toBe('hanenkam')
  })
  it('elk onderdeel heeft een gratis keuze en de standaard is vrij', () => {
    for (const d of AVATAR_DELEN) {
      expect(AVATAR[d].keuzes.some((k) => k.sterren === 0)).toBe(true)
      expect(vrij(d, STANDAARD_AVATAR[d], 0)).toBe(true)
    }
  })
  it('volgende om vrij te spelen', () => {
    expect(volgende(0)?.sterren).toBe(3)
    expect(volgende(1000)).toBeNull()
  })
})
