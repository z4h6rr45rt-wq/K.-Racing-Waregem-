import { describe, expect, it } from 'vitest'
import type { Activiteit } from './planning'
import type { Fiche } from './wedstrijden'
import { clubTotalen, csv, periodeVan, sorteer, spelerCijfers, spelersIn, teamCijfers, type Bron } from './rapportage'

const act = (v: Partial<Activiteit>): Activiteit => ({
  id: 'a', titel: '', soort: 'training', datum: '2026-11-10', start: '', einde: '', teamIds: ['t1'], locatie: '', tegenstander: '', thuisUit: '', status: 'gepland', notitie: '', reeksId: '', door: '', ...v,
})
const fiche = (v: Partial<Fiche>): Fiche => ({ id: 'f', activiteitId: 'w1', selectie: [], afwezig: {}, formatie: '', opstelling: {}, gebeurtenissen: [], scoreVoor: null, scoreTegen: null, duur: 60, verslag: '', door: '', ...v })
const P = { van: '2026-11-01', tot: '2026-11-30' }

const bron: Bron = {
  activiteiten: [
    act({ id: 'tr1' }),
    act({ id: 'tr2', datum: '2026-11-12' }),
    act({ id: 'tr3', datum: '2026-11-14', status: 'afgelast' }),
    act({ id: 'tr4', datum: '2026-10-01' }),
    act({ id: 'tr5', datum: '2026-11-20' }),
    act({ id: 'w1', soort: 'wedstrijd', datum: '2026-11-15' }),
    act({ id: 'w2', soort: 'wedstrijd', datum: '2026-11-22' }),
    act({ id: 'x', teamIds: ['t2'] }),
  ],
  aanwezigheden: [
    { activiteitId: 'tr1', statussen: { p1: 'aanwezig', p2: 'afwezig', p3: 'geblesseerd' } },
    { activiteitId: 'tr2', statussen: { p1: 'aanwezig', p2: 'aanwezig', p3: 'verontschuldigd' } },
    { activiteitId: 'tr4', statussen: { p1: 'afwezig' } },
  ],
  fiches: [
    fiche({ selectie: ['p1', 'p2'], opstelling: { a: 'p1' }, gebeurtenissen: [{ minuut: 30, soort: 'wissel', persoonId: 'p1', inId: 'p2' }, { minuut: 40, soort: 'doelpunt', persoonId: 'p2' }], scoreVoor: 1, scoreTegen: 0 }),
  ],
  spelerTeams: [
    { persoonId: 'p1', teamId: 't1', van: '2026-07-01', tot: '' },
    { persoonId: 'p2', teamId: 't1', van: '2026-07-01', tot: '' },
    { persoonId: 'p3', teamId: 't1', van: '2026-07-01', tot: '' },
    { persoonId: 'p4', teamId: 't1', van: '2026-07-01', tot: '2026-10-15' },
    { persoonId: 'p5', teamId: 't2', van: '2026-07-01', tot: '' },
  ],
  evaluaties: [{ teamId: 't1', status: 'concept' }, { teamId: 't1', status: 'gepubliceerd' }, { teamId: 't1', status: 'ingediend' }],
}

describe('rapportage', () => {
  it('periode tot vandaag', () => {
    expect(periodeVan('seizoen', { start: '2026-07-01', einde: '2027-06-30' }, '2026-12-07')).toEqual({ van: '2026-07-01', tot: '2026-12-07' })
    expect(periodeVan('4w', null, '2026-12-07')).toEqual({ van: '2026-11-10', tot: '2026-12-07' })
    expect(periodeVan('eigen', null, '2026-12-07', { van: '2026-11-01', tot: '2027-01-01' })).toEqual({ van: '2026-11-01', tot: '2026-12-07' })
  })

  it('spelers die in de periode in het team zaten', () => {
    expect(spelersIn('t1', bron, P)).toEqual(['p1', 'p2', 'p3'])
    expect(spelersIn('t1', bron, { van: '2026-09-01', tot: '2026-09-30' })).toHaveLength(4)
  })

  it('cijfers per team', () => {
    expect(teamCijfers('t1', bron, P)).toEqual({
      teamId: 't1', spelers: 3, trainingen: 3, geregistreerd: 2, aanwezigheid: 60, wedstrijden: 1, zonderFiche: 1,
      gewonnen: 1, gelijk: 0, verloren: 0, voor: 1, tegen: 0, speeltijdMin: 50, speeltijdMax: 50, evaluatiesOpen: 2,
    })
  })

  it('cijfers per speler en sorteren', () => {
    const l = spelerCijfers('t1', bron, P)
    expect(l.find((x) => x.persoonId === 'p1')).toMatchObject({ trainingen: 2, aanwezig: 2, aanwezigheid: 100, wedstrijden: 1, basis: 1, minuten: 30, speeltijd: 50 })
    expect(l.find((x) => x.persoonId === 'p2')).toMatchObject({ aanwezig: 1, afwezig: 1, aanwezigheid: 50, minuten: 30, doelpunten: 1 })
    expect(l.find((x) => x.persoonId === 'p3')).toMatchObject({ geblesseerd: 1, verontschuldigd: 1, aanwezigheid: 0, speeltijd: null })
    expect(sorteer(l, 'aanwezigheid', (id) => id).map((x) => x.persoonId)).toEqual(['p3', 'p2', 'p1'])
    expect(sorteer(l, 'speeltijd', (id) => id).map((x) => x.persoonId)).toEqual(['p1', 'p2', 'p3'])
  })

  it('club: gewogen gemiddelde over de teams', () => {
    const t = [teamCijfers('t1', bron, P), teamCijfers('t2', bron, P)]
    expect(clubTotalen(t, bron, P)).toMatchObject({ spelers: 4, trainingen: 4, aanwezigheid: 60, wedstrijden: 1, evaluatiesOpen: 2 })
  })

  it('csv', () => {
    expect(csv(['a', 'b'], [['x;y', null], [1, 'z']])).toBe('a;b\n"x;y";\n1;z')
  })
})
