import { describe, expect, it } from 'vitest'
import { heeftRecht, heeftRechtErgens, isSuper, leesRechten, zichtbareTeams, type Context, type RolDef } from './rechten'

const rol = (id: string, rechten: string, isSuper = false): RolDef => ({ id, naam: id, isSuper, rechten: leesRechten(rechten) })
const rollen = new Map([
  ['super', rol('super', '', true)],
  ['trainer', rol('trainer', 'spelers:B;training:B;training:A')],
  ['medisch', rol('medisch', 'spelers:B;medisch:B;medisch:A')],
])
function ctx(toekenningen: Context['toekenningen'], actief = ['spelers', 'medisch', 'admin']): Context {
  return {
    rollen,
    toekenningen,
    actieveModules: new Set(actief),
    actiefSeizoenId: 's1',
    teamLeeftijd: new Map([['u12a', 'u12'], ['u12b', 'u12'], ['u15a', 'u15']]),
  }
}

describe('leesRechten', () => {
  it('leest geldige rechten en negeert rommel', () => {
    expect([...leesRechten('spelers:B; spelers:W,fout;x:Z')].sort()).toEqual(['spelers:B', 'spelers:W'])
    expect(leesRechten(undefined).size).toBe(0)
  })
})

describe('heeftRecht', () => {
  it('teamscope geeft enkel recht op dat team', () => {
    const c = ctx([{ rolId: 'trainer', teamId: 'u12a' }])
    expect(heeftRecht(c, 'spelers', 'B', 'u12a')).toBe(true)
    expect(heeftRecht(c, 'spelers', 'B', 'u12b')).toBe(false)
    expect(heeftRecht(c, 'spelers', 'B')).toBe(false)
    expect(heeftRecht(c, 'spelers', 'W', 'u12a')).toBe(false)
  })
  it('leeftijdsscope geeft recht op alle teams van die leeftijd', () => {
    const c = ctx([{ rolId: 'trainer', leeftijdId: 'u12' }])
    expect(heeftRecht(c, 'spelers', 'B', 'u12b')).toBe(true)
    expect(heeftRecht(c, 'spelers', 'B', 'u15a')).toBe(false)
  })
  it('toekenning voor een ander seizoen telt niet', () => {
    const c = ctx([{ rolId: 'trainer', teamId: 'u12a', seizoenId: 'oud' }])
    expect(heeftRecht(c, 'spelers', 'B', 'u12a')).toBe(false)
  })
  it('uitgeschakelde module geeft geen recht', () => {
    const c = ctx([{ rolId: 'trainer' }], ['medisch'])
    expect(heeftRecht(c, 'spelers', 'B')).toBe(false)
    expect(heeftRechtErgens(c, 'training', 'B')).toBe(false)
  })
  it('super heeft alles behalve medisch', () => {
    const c = ctx([{ rolId: 'super' }])
    expect(isSuper(c)).toBe(true)
    expect(heeftRecht(c, 'spelers', 'V', 'u15a')).toBe(true)
    expect(heeftRecht(c, 'medisch', 'B')).toBe(false)
  })
  it('medische rol ziet medisch', () => {
    const c = ctx([{ rolId: 'medisch' }])
    expect(heeftRecht(c, 'medisch', 'A')).toBe(true)
    expect(isSuper(c)).toBe(false)
  })
})

describe('zichtbareTeams', () => {
  it('geeft null bij clubbreed recht en anders de teams', () => {
    expect(zichtbareTeams(ctx([{ rolId: 'super' }]), 'spelers', 'B', ['u12a'])).toBeNull()
    const z = zichtbareTeams(ctx([{ rolId: 'trainer', leeftijdId: 'u12' }]), 'spelers', 'B', ['u12a', 'u12b', 'u15a'])
    expect([...z!].sort()).toEqual(['u12a', 'u12b'])
  })
})
