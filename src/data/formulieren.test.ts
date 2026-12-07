import { describe, expect, it } from 'vitest'
import { SJABLONEN, controleer, controleerOpzet, kanInvullen, leesAntwoorden, leesVragen, naarCsv, overBewaartermijn, respons, samenvatting, schoon, teBeantwoorden, vanSjabloon, type Formulier, type Inzending, type Vraag } from './formulieren'

const vr = (id: string, soort: Vraag['soort'], extra: Partial<Vraag> = {}): Vraag => ({ id, soort, vraag: id, uitleg: '', opties: [], verplicht: false, ...extra })
const fm = (v: Partial<Formulier>): Formulier => ({ id: 'f1', titel: 'T', uitleg: '', soort: 'enquete', vragen: [], doelgroep: { iedereen: true, teams: [], rollen: [] }, status: 'open', tot: '', door: 'maker@x.test', ...v })
const inz = (v: Partial<Inzending>): Inzending => ({ id: '1', formulierId: 'f1', email: 'a@x.test', ingediend: '2026-12-01T10:00:00Z', antwoorden: {}, status: 'nieuw', notitie: '', ...v })
const ik = (email: string, rollen = ['hoofdtrainer']) => ({ email, rolCodes: new Set(rollen), teamIds: new Set<string>() })

describe('formulieren', () => {
  it('vragen veilig lezen: lege vragen weg, dubbele id’s hersteld, opties enkel bij keuzevragen', () => {
    const v = leesVragen('[{"id":"a","soort":"keuze","vraag":"Kleur","opties":["rood","rood",""]},{"id":"a","soort":"raar","vraag":"Waarom","opties":["x"]},{"vraag":" "}]')
    expect(v.map((x) => [x.id, x.soort, x.opties])).toEqual([['a', 'keuze', ['rood']], ['a_', 'kort', []]])
    expect(leesVragen('kapot')).toEqual([])
    expect(leesAntwoorden('{"a":"x","b":["1",2]}')).toEqual({ a: 'x', b: ['1', '2'] })
  })

  it('controle van antwoorden', () => {
    const vragen = [vr('k', 'keuze', { opties: ['a', 'b'], verplicht: true }), vr('g', 'getal'), vr('s', 'schaal'), vr('j', 'janee'), vr('m', 'meerkeuze', { opties: ['x', 'y'] }), vr('t', 'kort', { verplicht: true })]
    expect(controleer(vragen, { k: 'c', g: 'twee', s: '6', j: 'misschien', m: ['z'], t: ' ' })).toEqual({ k: 'Kies een van de opties.', g: 'Geef een getal.', s: 'Kies 1 tot 5.', j: 'Kies ja of nee.', m: 'Kies uit de opties.', t: 'Verplicht.' })
    expect(controleer(vragen, { k: 'a', g: '2,5', s: '4', j: 'ja', m: ['y'], t: 'ok' })).toEqual({})
    expect(schoon(vragen, { k: 'a', g: '2,5', m: ['y', 'x'], onbekend: 'weg', t: ' ok ' })).toEqual({ k: 'a', g: '2.5', m: ['x', 'y'], t: 'ok' })
  })

  it('invullen enkel als open en de einddatum niet voorbij', () => {
    expect(kanInvullen({ status: 'open', tot: '' }, '2026-12-07')).toBe(true)
    expect(kanInvullen({ status: 'open', tot: '2026-12-06' }, '2026-12-07')).toBe(false)
    expect(kanInvullen({ status: 'concept', tot: '' }, '2026-12-07')).toBe(false)
  })

  it('te beantwoorden: open enquêtes voor mij, nog niet ingevuld, niet van mezelf', () => {
    const lijst = [
      fm({ id: '1', tot: '2026-12-20' }),
      fm({ id: '2', tot: '2026-12-10' }),
      fm({ id: '3', soort: 'formulier' }),
      fm({ id: '4', door: 'a@x.test' }),
      fm({ id: '5', doelgroep: { iedereen: false, teams: [], rollen: ['scout'] } }),
      fm({ id: '6', status: 'gesloten' }),
      fm({ id: '7' }),
    ]
    expect(teBeantwoorden(lijst, ik('A@x.test'), [inz({ formulierId: '7' })], '2026-12-07').map((f) => f.id)).toEqual(['2', '1'])
  })

  it('respons zonder de maker', () => {
    const staf = [{ email: 'maker@x.test', profiel: ik('maker@x.test') }, { email: 'a@x.test', profiel: ik('a@x.test') }, { email: 'b@x.test', profiel: ik('b@x.test') }, { email: 'c@x.test', profiel: ik('c@x.test', ['scout']) }]
    const r = respons(fm({ doelgroep: { iedereen: false, teams: [], rollen: ['hoofdtrainer'] } }), staf, [inz({})])
    expect(r.ingevuld.map((p) => p.email)).toEqual(['a@x.test'])
    expect(r.open.map((p) => p.email)).toEqual(['b@x.test'])
    expect(r.totaal).toBe(2)
  })

  it('samenvatting per vraagsoort', () => {
    const lijst = [inz({ antwoorden: { s: '4', k: 'a', m: ['x', 'y'], g: '2', t: 'goed' } }), inz({ antwoorden: { s: '5', k: 'b', m: ['x'], g: '4.5' } }), inz({ antwoorden: {} })]
    expect(samenvatting(vr('s', 'schaal'), lijst)).toMatchObject({ soort: 'schaal', aantal: 2, gemiddelde: 4.5 })
    expect(samenvatting(vr('m', 'meerkeuze', { opties: ['x', 'y', 'z'] }), lijst)).toEqual({ soort: 'telling', aantal: 2, per: [['x', 2], ['y', 1], ['z', 0]] })
    expect(samenvatting(vr('g', 'getal'), lijst)).toEqual({ soort: 'getal', aantal: 2, gemiddelde: 3.3, min: 2, max: 4.5 })
    expect(samenvatting(vr('t', 'lang'), lijst)).toEqual({ soort: 'tekst', aantal: 1, antwoorden: ['goed'] })
  })

  it('CSV met ; en zonder formules', () => {
    const f = { soort: 'enquete' as const, vragen: [vr('t', 'kort', { vraag: 'Opmerking' })] }
    const csv = naarCsv(f, [inz({ antwoorden: { t: '=HYPERLINK("x")' } }), inz({ ingediend: '2026-11-30T09:00:00Z', antwoorden: { t: 'a;b' } })], () => 'Naam')
    expect(csv.split('\r\n')).toEqual(['Ingediend;Door;Opmerking', '2026-11-30 09:00;Naam;"a;b"', '2026-12-01 10:00;Naam;"\'=HYPERLINK(""x"")"'])
  })

  it('bewaartermijn enkel voor gesloten formulieren', () => {
    const oud = [inz({ ingediend: '2024-11-01T00:00:00Z' }), inz({ ingediend: '2025-12-31T00:00:00Z' })]
    expect(overBewaartermijn({ status: 'gesloten' }, oud, '2026-12-07')).toHaveLength(1)
    expect(overBewaartermijn({ status: 'open' }, oud, '2026-12-07')).toHaveLength(0)
  })

  it('opzet nakijken voor het openzetten', () => {
    expect(controleerOpzet(fm({ titel: ' ', vragen: [] }), '2026-12-07')).toEqual(['Geef een titel.', 'Voeg minstens één vraag toe.'])
    expect(controleerOpzet(fm({ vragen: [vr('k', 'keuze', { opties: ['a'] })], doelgroep: { iedereen: false, teams: [], rollen: [] }, tot: '2026-12-01' }), '2026-12-07')).toEqual([
      'Vraag 1 heeft minstens twee opties nodig.', 'Kies voor wie het is.', 'De einddatum ligt in het verleden.',
    ])
  })

  it('sjablonen zijn geldig', () => {
    for (const s of SJABLONEN) {
      const f = vanSjabloon(s)
      expect(leesVragen(JSON.stringify(f.vragen))).toEqual(f.vragen)
      expect(controleerOpzet({ ...f, doelgroep: { iedereen: true, teams: [], rollen: [] }, tot: '' }, '2026-12-07')).toEqual([])
    }
  })
})
