import { describe, expect, it } from 'vitest'
import {
  categorie,
  leesScores,
  magSpelerZien,
  magVerslagWijzigen,
  magVerslagZien,
  mogelijkDubbel,
  overBewaartermijn,
  samenvatting,
  shortlist,
  LEGE_FICHE,
  actiesNodig,
  contactToegelaten,
  faseWissel,
  leesTijdlijn,
  metGebeurtenis,
  heeftContact,
  leesGetal,
  leesParcours,
  parcoursVoorFiche,
  type ExterneSpeler,
  type Opdracht,
  type ScoutRecht,
  type Verslag,
} from './scouting'

const sp = (v: Partial<ExterneSpeler>): ExterneSpeler => ({
  id: 's1', naam: 'Test Speler', geboortejaar: 2014, club: 'FC Fictief', positie: 'middenvelder', voet: 'rechts', status: 'volgen', notitie: '', door: 'a@x.test', aangemaakt: '2026-09-01', ...LEGE_FICHE, ...v,
})
const vs = (v: Partial<Verslag>): Verslag => ({
  id: 'v1', spelerId: 's1', opdrachtId: '', datum: '2026-10-01', context: '', scores: {}, sterktes: '', werkpunten: '', advies: 'opvolgen', door: 'a@x.test', ...v,
})
const op = (v: Partial<Opdracht>): Opdracht => ({
  id: 'o1', titel: '', datum: '2026-10-10', plaats: '', leeftijd: 'U13', scout: 'b@x.test', spelerIds: [], uitleg: '', status: 'open', door: 'c@x.test', ...v,
})
const recht = (letters: string, email: string): ScoutRecht => ({ heeft: (h) => letters.includes(h), email })

describe('scouting', () => {
  it('leest scores binnen de schaal', () => {
    expect(leesScores('{"techniek":3,"inzicht":9,"fysiek":"2","mentaal":0}')).toEqual({ techniek: 3, fysiek: 2 })
    expect(leesScores('kapot')).toEqual({})
  })

  it('scout ziet enkel de eigen dossiers, coördinator alles', () => {
    const scoutA = recht('BAW', 'A@x.test')
    const scoutB = recht('BAW', 'b@x.test')
    const coord = recht('BAWG', 'c@x.test')
    const s = sp({})
    expect(magSpelerZien(s, scoutA, [], [])).toBe(true) // aangemaakt
    expect(magSpelerZien(s, scoutB, [], [])).toBe(false)
    expect(magSpelerZien(s, scoutB, [vs({ door: 'b@x.test' })], [])).toBe(true) // eigen verslag
    expect(magSpelerZien(s, scoutB, [], [op({ spelerIds: ['s1'] })])).toBe(true) // opdracht
    expect(magSpelerZien(s, scoutB, [], [op({ spelerIds: ['s1'], status: 'geannuleerd' })])).toBe(false)
    expect(magSpelerZien(s, coord, [], [])).toBe(true)
    expect(magSpelerZien(s, recht('', 'a@x.test'), [], [])).toBe(false)
  })

  it('verslagen van andere scouts blijven afgeschermd', () => {
    const v = vs({ door: 'a@x.test' })
    expect(magVerslagZien(v, recht('B', 'b@x.test'))).toBe(false)
    expect(magVerslagZien(v, recht('BG', 'c@x.test'))).toBe(true)
    expect(magVerslagWijzigen(v, recht('BAW', 'a@x.test'))).toBe(true)
    expect(magVerslagWijzigen(v, recht('BA', 'a@x.test'))).toBe(false)
  })

  it('vat de verslagen samen', () => {
    const s = samenvatting('s1', [
      vs({ datum: '2026-10-01', scores: { techniek: 3, inzicht: 2 }, advies: 'opvolgen' }),
      vs({ id: 'v2', datum: '2026-11-01', scores: { techniek: 4 }, advies: 'uitnodigen voor testtraining', door: 'b@x.test' }),
      vs({ id: 'v3', spelerId: 's2', scores: { techniek: 1 } }),
    ])
    expect(s).toMatchObject({ aantal: 2, scouts: 2, laatsteAdvies: 'uitnodigen voor testtraining', laatsteDatum: '2026-11-01', per: { techniek: 3.5, inzicht: 2 }, totaal: 2.8 })
    expect(samenvatting('s9', []).totaal).toBeNull()
  })

  it('signaleert dossiers over de bewaartermijn', () => {
    expect(overBewaartermijn(sp({ aangemaakt: '2024-11-01' }), [], '2026-12-06')).toBe(true)
    expect(overBewaartermijn(sp({ aangemaakt: '2024-11-01' }), [vs({ datum: '2026-01-10' })], '2026-12-06')).toBe(false)
    expect(overBewaartermijn(sp({ status: 'niet weerhouden', aangemaakt: '2026-03-01' }), [], '2026-12-06')).toBe(true)
    expect(overBewaartermijn(sp({ status: 'niet weerhouden', aangemaakt: '2026-08-01' }), [], '2026-12-06')).toBe(false)
  })

  it('categorie en dubbele dossiers', () => {
    expect(categorie(2014, 2026)).toBe('U13')
    expect(categorie(null, 2026)).toBe('')
    const b = [sp({ naam: 'Jan  Fictief', geboortejaar: 2014 })]
    expect(mogelijkDubbel({ naam: 'jan fictief', geboortejaar: 2014 }, b)).toHaveLength(1)
    expect(mogelijkDubbel({ naam: 'jan fictief', geboortejaar: 2013 }, b)).toHaveLength(0)
  })
})

describe('shortlist', () => {
  it('groepeert per positie, prioriteit eerst', () => {
    const spelers = [
      sp({ id: 'a', positie: 'spits', status: 'interessant' }),
      sp({ id: 'b', positie: 'spits', status: 'prioriteit' }),
      sp({ id: 'c', positie: 'doelman', status: 'volgen' }),
      sp({ id: 'd', positie: '', status: 'interessant', geboortejaar: 2010 }),
    ]
    const l = shortlist(spelers, [], 'U13', 2026)
    expect(l.map((g) => g.positie)).toEqual(['spits'])
    expect(l[0].spelers.map((k) => k.speler.id)).toEqual(['b', 'a'])
    expect(shortlist(spelers, [], '', 2026).map((g) => g.positie)).toEqual(['spits', 'andere'])
  })
})

describe('spelerfiche en tijdlijn', () => {
  const coord: ScoutRecht = { heeft: () => true, email: 'tvjo@x.test' }
  const scout: ScoutRecht = { heeft: (h) => h !== 'G' && h !== 'V', email: 'a@x.test' }
  it('aanbod, akkoord en stoppen enkel door TVJO of hoofdscout', () => {
    expect(faseWissel(sp({ fase: 'opgebeld' }), 'testtraining', scout)).toBeNull()
    expect(faseWissel(sp({ fase: 'beslissing' }), 'aanbod', scout)).toMatch(/TVJO of de hoofdscout/)
    expect(faseWissel(sp({ fase: 'aanbod' }), 'beslissing', scout)).toMatch(/TVJO of de hoofdscout/)
    expect(faseWissel(sp({ fase: 'beslissing' }), 'aanbod', coord)).toBeNull()
    expect(faseWissel(sp({}), 'gestopt', coord)).toMatch(/reden/)
    expect(faseWissel(sp({}), 'gestopt', coord, 'Kiest voor een andere club')).toBeNull()
  })
  it('tijdlijn: nieuwste bovenaan met een uniek id', () => {
    const l = metGebeurtenis(metGebeurtenis([], { datum: '2026-12-01', soort: 'telefoon', tekst: 'Moeder gebeld', door: 'a@x.test' }), { datum: '2026-12-02', soort: 'notitie', tekst: 'x', door: 'a@x.test' })
    expect(l.map((g) => g.id)).toEqual(['g2', 'g1'])
    expect(leesTijdlijn(JSON.stringify(l))[1].tekst).toBe('Moeder gebeld')
    expect(leesTijdlijn('kapot')).toEqual([])
  })
  it('contact enkel met een geldige datum van toestemming', () => {
    expect(contactToegelaten(sp({ toestemming: '2026-12-01' }))).toBe(true)
    expect(contactToegelaten(sp({ toestemming: 'ja' }))).toBe(false)
  })
  it('wat moet er gebeuren', () => {
    expect(actiesNodig(sp({ fase: 'op te bellen' }), '2026-12-07')).toEqual(['bellen'])
    expect(actiesNodig(sp({ fase: 'opgebeld', volgendeDatum: '2026-12-01' }), '2026-12-07')).toEqual(['actie te laat'])
    expect(actiesNodig(sp({ fase: 'testtraining' }), '2026-12-07', { feedbackTeLaat: 1, testsKlaar: true })).toEqual(['feedback te laat', 'beslissen'])
    expect(actiesNodig(sp({ fase: 'akkoord' }), '2026-12-07')).toEqual(['aansluiten'])
    expect(actiesNodig(sp({ fase: 'gestopt', volgendeDatum: '2026-01-01' }), '2026-12-07')).toEqual([])
  })
})

describe('aanmelding: parcours, school en fysiek profiel', () => {
  it('leest het parcours en laat lege of foute lijnen weg', () => {
    expect(leesParcours('kapot')).toEqual([])
    expect(leesParcours(JSON.stringify([{ seizoen: '2025-2026', club: 'VV Testdorp' }, { seizoen: '2024-2025' }, null, { club: 'zonder seizoen' }]))).toEqual([
      { seizoen: '2025-2026', club: 'VV Testdorp', competitie: '', categorie: '', trainer: '', coordinator: '' },
    ])
  })
  it('toont altijd dit en vorig seizoen; dit seizoen neemt club en niveau van de fiche', () => {
    const p = parcoursVoorFiche(sp({ club: 'FC Fictief', niveau: 'provinciaal', parcours: [{ seizoen: '2026-2027', club: 'oud', competitie: 'oud', categorie: 'U13', trainer: 'T', coordinator: '' }] }), 2026)
    expect(p.map((x) => x.seizoen)).toEqual(['2026-2027', '2025-2026'])
    expect(p[0]).toMatchObject({ club: 'FC Fictief', competitie: 'provinciaal', categorie: 'U13', trainer: 'T' })
    expect(p[1].club).toBe('')
  })
  it('leest getallen, ook met een komma', () => {
    expect(leesGetal('14,5')).toBe(14.5)
    expect(leesGetal('')).toBeNull()
    expect(leesGetal('abc')).toBeNull()
    expect(leesGetal(-3)).toBeNull()
  })
  it('adres en school tellen als gegevens die toestemming vragen', () => {
    expect(heeftContact(sp({ adres: 'Straat 1' }))).toBe(true)
    expect(heeftContact(sp({ schoolNaam: 'School' }))).toBe(true)
    expect(heeftContact(sp({ lengte: 150, nationaliteit: 'Belg' }))).toBe(false)
  })
})
