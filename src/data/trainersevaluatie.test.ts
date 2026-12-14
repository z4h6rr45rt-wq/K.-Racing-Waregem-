import { describe, expect, it } from 'vitest'
import {
  deadlineZelf, evaluatorScoresZichtbaar, evolutie, gespreksvolgorde, herinneringZelf, isVergrendeld, leesScoresTe, magAanmaken, naarVolgende, observatieWaarschuwing,
  ontbrekend, rolVoor, schaalUit, spelvormVoor, stapVan, tekstBewerkbaar, tekstZichtbaar, leesTekstblokken, leesTeksten, verschil, vorige, zelfTerugneembaar, zichtbaarVoorTrainer, type Competentie, type TrainerEvaluatie,
} from './trainersevaluatie'
import { map } from './repo'

const comp = (n: number): Competentie => ({ id: `k${n}`, nummer: n, titel: `Competentie ${n}`, criteria: '', niveaus: ['', '', '', ''], actief: true })
const ev = (p: Partial<TrainerEvaluatie> = {}): TrainerEvaluatie => ({
  id: 'e1', trainerId: 't', teamId: 'team', evaluatorId: 'ev', seizoenId: 's', moment: 'tussentijds', gespreksdatum: '2027-01-20', status: 'zelfevaluatie',
  spelvorm: null, behaaldDiploma: '', competenties: [comp(1), comp(2)], schaal: [], scores: {}, observaties: [], sterktes: '', werkpunten: [], opvolging: {},
  akkoordTrainer: '', akkoordEvaluator: '', log: [], gearchiveerd: false, door: '', ...p,
})

describe('trainersevaluatie', () => {
  it('leest ontbrekende waarden met een standaard', () => {
    const e = map.trainerEvaluatie({ id: '1' } as never)
    expect(e).toMatchObject({ status: 'zelfevaluatie', moment: 'tussentijds', competenties: [], werkpunten: [], spelvorm: null, gearchiveerd: false })
    expect(leesScoresTe('{"k1":{"zelf":3,"evaluator":"nvt"},"k2":{"zelf":7}}')).toEqual({ k1: { zelf: 3, evaluator: 'nvt' }, k2: {} })
    expect(schaalUit([{ nummer: 3, naam: 'Voldoet', omschrijving: 'x' }]).map((n) => n.naam)).toEqual(['1', '2', 'Voldoet', '4'])
  })

  it('rollen: trainer ziet enkel de eigen evaluatie, de score evaluator pas vanaf het gesprek', () => {
    expect(rolVoor(ev(), { beheerder: false, ikId: 't' })).toBe('trainer')
    expect(rolVoor(ev(), { beheerder: false, ikId: 'ev' })).toBe('evaluator')
    expect(rolVoor(ev(), { beheerder: true, ikId: 'x' })).toBe('beheerder')
    expect(rolVoor(ev(), { beheerder: false, ikId: 'andere' })).toBeNull()
    expect(evaluatorScoresZichtbaar('observatie', 'trainer')).toBe(false)
    expect(evaluatorScoresZichtbaar('gesprek', 'trainer')).toBe(true)
    expect(evaluatorScoresZichtbaar('observatie', 'evaluator')).toBe(true)
    expect(magAanmaken('t', { beheerder: false, ikId: 'ev', toegewezen: ['t'] })).toBe(true)
    expect(magAanmaken('t2', { beheerder: false, ikId: 'ev', toegewezen: ['t'] })).toBe(false)
    expect(magAanmaken('ev', { beheerder: true, ikId: 'ev', toegewezen: [] })).toBe(false)
  })

  it('naar het gesprek pas met alle scores (of n.v.t.) van beide kanten', () => {
    expect(naarVolgende(ev())).toMatch(/zelfscore/)
    const zelf = ev({ scores: { k1: { zelf: 3 }, k2: { zelf: 'nvt' } } })
    expect(naarVolgende(zelf)).toBeNull()
    expect(naarVolgende({ ...zelf, status: 'observatie' })).toMatch(/score evaluator/)
    expect(ontbrekend({ ...zelf, scores: { k1: { zelf: 3, evaluator: 1 } } }, 'evaluator')).toEqual(['2. Competentie 2'])
    expect(naarVolgende({ ...zelf, status: 'observatie', scores: { k1: { zelf: 3, evaluator: 1 }, k2: { zelf: 'nvt', evaluator: 2 } } })).toBeNull()
    expect(naarVolgende(ev({ status: 'afspraken', werkpunten: [1, 2, 3, 4].map((i) => ({ id: `w${i}`, werkpunt: 'x', actie: '', ondersteuning: '', deadline: '' })) }))).toMatch(/Maximaal 3/)
  })

  it('evaluator start: de trainer ziet de evaluatie pas als de zelfevaluatie gevraagd is', () => {
    expect(zichtbaarVoorTrainer('aangemaakt')).toBe(false)
    expect(zichtbaarVoorTrainer('zelfevaluatie')).toBe(true)
    expect(rolVoor(ev({ status: 'aangemaakt' }), { beheerder: false, ikId: 't' })).toBeNull()
    expect(rolVoor(ev({ status: 'aangemaakt' }), { beheerder: true, ikId: 't' })).toBeNull()
    expect(rolVoor(ev({ status: 'aangemaakt' }), { beheerder: false, ikId: 'ev' })).toBe('evaluator')
    expect(rolVoor(ev({ status: 'observatie' }), { beheerder: false, ikId: 't' })).toBe('trainer')
    expect(naarVolgende(ev({ status: 'aangemaakt' }))).toMatch(/Vraag eerst de zelfevaluatie/)
    expect(herinneringZelf(ev({ status: 'aangemaakt' }), '2027-01-19')).toBe(false)
    expect(zelfTerugneembaar(ev())).toBe(true)
    expect(zelfTerugneembaar(ev({ scores: { k1: { zelf: 2 } } }))).toBe(false)
    expect(zelfTerugneembaar(ev({ scores: { k1: { zelfToelichting: 'x' } } }))).toBe(false)
    expect(zelfTerugneembaar(ev({ status: 'aangemaakt' }))).toBe(false)
    // verder zonder zelfevaluatie: naar het gesprek met enkel de scores van de evaluator
    const enkelEval = { k1: { evaluator: 3 as const }, k2: { evaluator: 'nvt' as const } }
    expect(naarVolgende(ev({ status: 'observatie', scores: enkelEval }))).toMatch(/zelfevaluatie is niet volledig/)
    expect(naarVolgende(ev({ status: 'observatie', scores: enkelEval, zonderZelf: true }))).toBeNull()
    expect(map.trainerEvaluatie({ id: '1', ZonderZelf: true } as never).zonderZelf).toBe(true)
  })

  it('tekstblokken: wie invult en wie wanneer ziet; oude evaluaties zonder tekstblokken', () => {
    const tr = { invuller: 'trainer' as const }
    const evb = { invuller: 'evaluator' as const }
    const T = { trainer: true, evaluator: false }
    const E = { trainer: false, evaluator: true }
    expect(tekstBewerkbaar(tr, 'aangemaakt', T)).toBe(false)
    expect(tekstBewerkbaar(tr, 'zelfevaluatie', T)).toBe(true)
    expect(tekstBewerkbaar(tr, 'observatie', T)).toBe(false)
    expect(tekstBewerkbaar(tr, 'afspraken', T)).toBe(true)
    expect(tekstBewerkbaar(tr, 'zelfevaluatie', E)).toBe(false)
    expect(tekstBewerkbaar(evb, 'aangemaakt', E)).toBe(true)
    expect(tekstBewerkbaar(evb, 'afspraken', E)).toBe(true)
    expect(tekstBewerkbaar(evb, 'akkoord', E)).toBe(false)
    expect(tekstBewerkbaar(evb, 'gesprek', T)).toBe(false)
    expect(tekstZichtbaar(tr, 'zelfevaluatie', 'evaluator')).toBe(false)
    expect(tekstZichtbaar(tr, 'observatie', 'evaluator')).toBe(true)
    expect(tekstZichtbaar(evb, 'observatie', 'trainer')).toBe(false)
    expect(tekstZichtbaar(evb, 'gesprek', 'trainer')).toBe(true)
    expect(leesTekstblokken('[{"id":"a","nummer":7,"titel":"Feedback","invuller":"trainer"},{"id":"b"},{"id":"c","titel":"X","invuller":"raar"}]')).toEqual([
      { id: 'a', nummer: 7, titel: 'Feedback', uitleg: '', invuller: 'trainer', actief: true },
      { id: 'c', nummer: 0, titel: 'X', uitleg: '', invuller: 'evaluator', actief: true },
    ])
    expect(leesTeksten('{"a":"tekst","b":3,"c":""}')).toEqual({ a: 'tekst' })
    const oud = map.trainerEvaluatie({ id: '1' } as never)
    expect(oud.tekstblokken).toEqual([])
    expect(oud.teksten).toEqual({})
  })

  it('verschillen van twee niveaus of meer eerst', () => {
    const e = ev({ competenties: [comp(1), comp(2), comp(3)], scores: { k1: { zelf: 3, evaluator: 3 }, k2: { zelf: 'nvt', evaluator: 1 }, k3: { zelf: 4, evaluator: 2 } } })
    expect(verschil(e.scores.k3)).toBe(-2)
    expect(verschil(e.scores.k2)).toBeNull()
    expect(gespreksvolgorde(e).map((x) => [x.c.id, x.signaal])).toEqual([['k3', true], ['k1', false], ['k2', false]])
  })

  it('observaties, deadlines, vergrendeling en stappen', () => {
    expect(observatieWaarschuwing([])).toBe('Nog niet genoeg observaties: registreer nog 2 trainingen en een wedstrijd.')
    expect(observatieWaarschuwing([{ id: '1', type: 'training', datum: '', notitie: '' }, { id: '2', type: 'training', datum: '', notitie: '' }, { id: '3', type: 'wedstrijd', datum: '', notitie: '' }])).toBeNull()
    expect(deadlineZelf('2027-01-20')).toBe('2027-01-13')
    expect(herinneringZelf(ev(), '2027-01-10')).toBe(false)
    expect(herinneringZelf(ev(), '2027-01-11')).toBe(true)
    expect(isVergrendeld(ev({ status: 'afgesloten' }))).toBe(true)
    expect(stapVan('gesprek')).toBe(3)
    expect(stapVan('afgesloten')).toBe(6)
    expect(spelvormVoor([{ id: 's', naam: '5v5', diploma: '', accentInhoud: '', accentWedstrijd: '', leeftijden: ['U8', 'U9'] }], 'U9')?.naam).toBe('5v5')
  })

  it('vorige werkpunten en evolutie per competentie', () => {
    const a = ev({ id: 'a', status: 'afgesloten', gespreksdatum: '2026-05-20', scores: { k1: { zelf: 2, evaluator: 2 } } })
    const b = ev({ id: 'b', status: 'afgesloten', gespreksdatum: '2027-01-20', scores: { k1: { zelf: 3, evaluator: 3 } } })
    const c = ev({ id: 'c', status: 'zelfevaluatie', gespreksdatum: '2027-05-20' })
    expect(vorige([a, b, c], c)?.id).toBe('b')
    expect(vorige([a, b, c, ev({ id: 'x', trainerId: 'ander', status: 'afgesloten', gespreksdatum: '2027-03-01' })], c)?.id).toBe('b')
    const evo = evolutie([b, c, a])
    expect(evo.evaluaties.map((e) => e.id)).toEqual(['a', 'b'])
    expect(evo.rijen[0].scores.map((s) => s.evaluator)).toEqual([2, 3])
  })
})
