import { describe, expect, it } from 'vitest'
import {
  feedbackSamen,
  feedbackStand,
  feedbackTegen,
  magPlannen,
  mijnKomende,
  mijnOpenFeedback,
  nogTeDoen,
  nummer,
  standTest,
  standaardTrainers,
  type Feedback,
  type Testtraining,
} from './testtraining'

const t = (v: Partial<Testtraining>): Testtraining => ({
  id: 't1', spelerId: 's1', spelerNaam: 'Test', geboortejaar: 2014, positie: 'spits', club: 'FC Fictief', soort: 'groep', datum: '2026-12-07', start: '18:00',
  teamId: 'u12', activiteitId: '', plaats: '', trainers: ['kris@x.test'], status: 'gepland', notitie: '', door: 'tom@x.test', ...v,
})
const f = (v: Partial<Feedback>): Feedback => ({ id: 'f1', testId: 't1', spelerId: 's1', door: 'kris@x.test', op: '2026-12-07T20:00', scores: {}, advies: 'aanraden', sterktes: '', werkpunten: '', opmerking: '', ...v })

describe('gratis testtrainingen', () => {
  it('veldspeler: 3 keer bij de groep', () => {
    expect(nogTeDoen([], false)).toEqual(['groep', 'groep', 'groep'])
    expect(magPlannen([], false, 'keepers')).toMatch(/altijd bij de groep/)
    expect(magPlannen([t({}), t({}), t({})], false, 'groep')).toMatch(/opgebruikt/)
  })
  it('keeper: 2 keer bij de keeperstrainers en 1 keer bij de groep, in eender welke volgorde', () => {
    expect(nogTeDoen([], true)).toEqual(['keepers', 'keepers', 'groep'])
    expect(magPlannen([t({ soort: 'groep' })], true, 'groep')).toMatch(/2 keer bij de keeperstrainers/)
    expect(magPlannen([t({ soort: 'groep' })], true, 'keepers')).toBeNull()
    expect(nogTeDoen([t({ soort: 'keepers' }), t({ soort: 'keepers' })], true)).toEqual(['groep'])
  })
  it('een afgezegde testtraining telt niet mee, een gemiste wel', () => {
    expect(nogTeDoen([t({ status: 'afgezegd' })], false)).toHaveLength(3)
    expect(nogTeDoen([t({ status: 'niet gekomen' })], false)).toHaveLength(2)
  })
  it('volgnummer volgens datum, zonder afgezegde', () => {
    const alle = [t({ id: 'a', datum: '2026-12-10' }), t({ id: 'b', datum: '2026-12-03', status: 'afgezegd' }), t({ id: 'c', datum: '2026-12-01' })]
    expect(nummer(alle[0], alle)).toBe(2)
    expect(nummer(alle[1], alle)).toBe(0)
    expect(nummer(alle[2], alle)).toBe(1)
  })
})

describe('feedback binnen 24 uur', () => {
  it('uiterste moment is 24 uur na de start', () => {
    expect(feedbackTegen(t({}))).toBe('2026-12-08T18:00')
    expect(feedbackTegen(t({ start: '' }))).toBe('2026-12-08T21:00')
  })
  it('stand per trainer', () => {
    const test = t({})
    expect(feedbackStand(test, 'kris@x.test', [], '2026-12-07T10:00')).toBe('nog niet')
    expect(feedbackStand(test, 'kris@x.test', [], '2026-12-07T19:30')).toBe('open')
    expect(feedbackStand(test, 'kris@x.test', [], '2026-12-08T18:01')).toBe('te laat')
    expect(feedbackStand(test, 'KRIS@x.test', [f({})], '2026-12-09T10:00')).toBe('gegeven')
    expect(feedbackStand(t({ status: 'afgezegd' }), 'kris@x.test', [], '2026-12-09T10:00')).toBe('niet nodig')
  })
  it('stand van de test is de slechtste over de trainers', () => {
    const test = t({ trainers: ['kris@x.test', 'joke@x.test'] })
    expect(standTest(test, [f({})], '2026-12-09T10:00')).toBe('te laat')
    expect(standTest(test, [f({}), f({ id: 'f2', door: 'joke@x.test' })], '2026-12-09T10:00')).toBe('gegeven')
  })
  it('open feedback en komende testtrainingen van een trainer', () => {
    const tests = [t({ id: 'a' }), t({ id: 'b', datum: '2026-12-09', trainers: ['ander@x.test'] }), t({ id: 'c', datum: '2026-12-20' })]
    expect(mijnOpenFeedback(tests, 'kris@x.test', [], '2026-12-08T09:00').map((x) => x.test.id)).toEqual(['a'])
    expect(mijnKomende(tests, 'kris@x.test', ['u12'], '2026-12-07').map((x) => x.id)).toEqual(['a', 'b'])
    expect(mijnKomende(tests, 'kris@x.test', [], '2026-12-07').map((x) => x.id)).toEqual(['a'])
  })
})

describe('trainers en samenvatting', () => {
  const staf = [
    { email: 'kris@x.test', rolCodes: new Set(['hoofdtrainer']), teamIds: new Set(['u12']) },
    { email: 'joke@x.test', rolCodes: new Set(['assistent_trainer']), teamIds: new Set(['u12']) },
    { email: 'ander@x.test', rolCodes: new Set(['hoofdtrainer']), teamIds: new Set(['u13']) },
    { email: 'keeper@x.test', rolCodes: new Set(['keeperstrainer']), teamIds: new Set<string>() },
  ]
  it('trainers van het team of de keeperstrainers', () => {
    expect(standaardTrainers('groep', 'u12', staf)).toEqual(['kris@x.test', 'joke@x.test'])
    expect(standaardTrainers('keepers', 'u12', staf)).toEqual(['keeper@x.test'])
  })
  it('gemiddelde en adviezen', () => {
    const s = feedbackSamen([f({ scores: { techniek: 3 }, advies: 'aanraden' }), f({ scores: { techniek: 2 }, advies: 'twijfel' })])
    expect(s.per.techniek).toBe(2.5)
    expect(s.adviezen).toEqual({ aanraden: 1, twijfel: 1, 'niet aanraden': 0 })
  })
})
