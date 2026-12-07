import { describe, expect, it } from 'vitest'
import {
  controleerBijscholing,
  controleerDiploma,
  geldigheid,
  keuzeGebruikt,
  leesPunten,
  magBezoekWijzigen,
  magBezoekZien,
  magDossierAanvullen,
  magDossierZien,
  magReageren,
  naarCsv,
  samenvatting,
  voorMij,
  type Bezoek,
  type Bijscholing,
  type Diploma,
  type TrRecht,
} from './trainers'

const recht = (rechten: string, email = 'ik@x.test'): TrRecht => ({ email, heeft: (h) => rechten.includes(h) })
const dip = (v: Partial<Diploma>): Diploma => ({ id: 'd', trainer: 'kris@x.test', diplomaId: 'k1', behaald: '2020-01-01', geldigTot: '', notitie: '', door: '', ...v })
const bij = (v: Partial<Bijscholing>): Bijscholing => ({ id: 'b', trainer: 'kris@x.test', titel: 'Workshop', datum: '2026-10-01', uren: 3, organisator: '', notitie: '', door: '', ...v })
const bez = (v: Partial<Bezoek>): Bezoek => ({ id: 'z', trainer: 'kris@x.test', bezoeker: 'tom@x.test', datum: '2026-11-01', teamId: '', punten: [], algemeen: '', gedeeld: false, reactie: '', reactieOp: '', ...v })

describe('trainersontwikkeling', () => {
  it('dossier: trainer zelf of begeleider (W), andere trainers niet', () => {
    expect(magDossierZien('kris@x.test', recht('BA', 'KRIS@x.test'))).toBe(true)
    expect(magDossierZien('kris@x.test', recht('BA', 'joke@x.test'))).toBe(false)
    expect(magDossierZien('kris@x.test', recht('BAW'))).toBe(true)
    expect(magDossierAanvullen('kris@x.test', recht('B', 'kris@x.test'))).toBe(false)
    expect(magDossierAanvullen('kris@x.test', recht('BA', 'kris@x.test'))).toBe(true)
  })

  it('bezoek: trainer ziet het pas als het gedeeld is en past het nooit aan', () => {
    const kris = recht('BA', 'kris@x.test')
    expect(magBezoekZien(bez({}), kris)).toBe(false)
    expect(magBezoekZien(bez({ gedeeld: true }), kris)).toBe(true)
    expect(magBezoekZien(bez({ gedeeld: true }), recht('BA', 'joke@x.test'))).toBe(false)
    expect(magBezoekWijzigen(bez({}), recht('BAW', 'tom@x.test'))).toBe(true)
    expect(magBezoekWijzigen(bez({}), recht('BAW', 'coord@x.test'))).toBe(false)
    expect(magBezoekWijzigen(bez({}), recht('BAWV', 'coord@x.test'))).toBe(true)
    expect(magBezoekWijzigen(bez({ trainer: 'tom@x.test' }), recht('BAWV', 'tom@x.test'))).toBe(false)
    expect(magReageren(bez({ gedeeld: true }), kris)).toBe(true)
    expect(magReageren(bez({}), kris)).toBe(false)
  })

  it('geldigheid van een diploma', () => {
    expect(geldigheid(dip({}), '2026-12-07')).toBe('geldig')
    expect(geldigheid(dip({ geldigTot: '2026-12-01' }), '2026-12-07')).toBe('verlopen')
    expect(geldigheid(dip({ geldigTot: '2027-02-01' }), '2026-12-07')).toBe('verloopt')
    expect(geldigheid(dip({ geldigTot: '2027-06-01' }), '2026-12-07')).toBe('geldig')
  })

  it('samenvatting per trainer binnen het seizoen', () => {
    const sz = { start: '2026-07-01', einde: '2027-06-30' }
    const r = samenvatting('kris@x.test', [dip({ geldigTot: '2027-01-15' })], [bij({}), bij({ uren: 2.5 }), bij({ datum: '2025-10-01' }), bij({ trainer: 'a@x.test' })], [bez({}), bez({ datum: '2025-01-01' })], '2026-12-07', sz)
    expect(r).toEqual({ diplomas: 1, diploma: 'verloopt', uren: 5.5, bezoeken: 1, laatsteBezoek: '2026-11-01', aandacht: true })
    expect(samenvatting('x@x.test', [], [], [], '2026-12-07', sz).diploma).toBe('geen')
    expect(samenvatting('kris@x.test', [dip({})], [], [], '2026-12-07', sz).aandacht).toBe(false)
  })

  it('voor de trainer: nieuwe feedback en diploma met aandacht', () => {
    const m = voorMij('kris@x.test', [dip({ geldigTot: '2026-01-01' }), dip({ id: 'e' })], [bez({ gedeeld: true }), bez({ id: 'y' }), bez({ id: 'w', gedeeld: true, reactie: 'ok' })], '2026-12-07')
    expect(m.nieuweFeedback.map((b) => b.id)).toEqual(['z'])
    expect(m.diplomas.map((d) => d.id)).toEqual(['d'])
  })

  it('punten veilig lezen', () => {
    expect(leesPunten('[{"puntId":"p1","beoordeling":"sterk","feedback":"goed"},{"puntId":"p2","beoordeling":"raar"},{"x":1}]')).toEqual([
      { puntId: 'p1', beoordeling: 'sterk', feedback: 'goed' },
      { puntId: 'p2', beoordeling: '', feedback: '' },
    ])
    expect(leesPunten('kapot')).toEqual([])
  })

  it('controles, gebruik van keuzes en export', () => {
    expect(controleerDiploma({ diplomaId: '', behaald: '', geldigTot: '' })).toEqual(['Kies een diploma.'])
    expect(controleerDiploma({ diplomaId: 'k', behaald: '2026-01-01', geldigTot: '2025-01-01' })).toHaveLength(1)
    expect(controleerBijscholing({ titel: '', datum: '', uren: 0 })).toHaveLength(3)
    const k = { id: 'p1', soort: 'aandachtspunt' as const, naam: 'x', omschrijving: '', actief: true, volgorde: 1 }
    expect(keuzeGebruikt(k, [], [bez({ punten: [{ puntId: 'p1', beoordeling: '', feedback: '' }] })])).toBe(true)
    expect(keuzeGebruikt({ ...k, soort: 'diploma' }, [], [])).toBe(false)
    expect(naarCsv([{ naam: 'Kris; T', email: 'k@x', rollen: 'Hoofdtrainer', diplomas: 'A', uren: 3, bezoeken: 1 }]).split('\n')[1]).toBe('"Kris; T";k@x;Hoofdtrainer;A;3;1')
  })
})
