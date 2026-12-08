import { describe, expect, it } from 'vitest'
import {
  focusPerOnderdeel,
  leerplanSamenvoegen,
  leesLeerplan,
  kopieerPeriodes,
  onderdeelVan,
  leerdoelenVoor,
  leesNiveaus,
  leesPeriodes,
  metNiveau,
  nieuwIn,
  openWeken,
  overlappingen,
  periodeOp,
  seizoensWeken,
  volgendNiveau,
  type Leerdoel,
  type Periode,
} from './opleiding'

const ld = (v: Partial<Leerdoel>): Leerdoel => ({
  id: 'x', titel: 'Doel', thema: 'balbezit', omschrijving: '', niveaus: {}, volgorde: 0,
  onderdeel: onderdeelVan(v.thema ?? 'balbezit'), subthema: '', spelfasen: [], principes: [], bron: '', ...v,
})
const per = (v: Partial<Periode>): Periode => ({ id: 'p', van: '2026-09-07', tot: '2026-09-27', titel: 'Blok', thema: '', leerdoelIds: [], notitie: '', rust: false, inhoud: {}, ...v })

describe('leerlijnen', () => {
  it('leest enkel geldige niveaus', () => {
    expect(leesNiveaus('{"U10":"a","U12":"b","U99x":"a","U13":"z"}')).toEqual({ U10: 'a', U12: 'b' })
    expect(leesNiveaus('kapot')).toEqual({})
    expect(leesNiveaus('[1]')).toEqual({})
  })
  it('cel aanklikken loopt door de niveaus', () => {
    expect(volgendNiveau(undefined)).toBe('a')
    expect(volgendNiveau('a')).toBe('i')
    expect(volgendNiveau('i')).toBe('b')
    expect(volgendNiveau('b')).toBe('')
    expect(metNiveau({ U10: 'a' }, 'U10', '')).toEqual({})
    expect(metNiveau({}, 'U11', 'i')).toEqual({ U11: 'i' })
  })
  it('leerdoelen per leeftijd, gesorteerd per thema', () => {
    const lijst = [
      ld({ id: '1', thema: 'techniek', niveaus: { U10: 'a' } }),
      ld({ id: '2', thema: 'balbezit', niveaus: { U10: 'i' } }),
      ld({ id: '3', thema: 'balbezit', niveaus: { U12: 'b' } }),
    ]
    expect(leerdoelenVoor(lijst, 'U10').map((l) => [l.id, l.niveau])).toEqual([['2', 'i'], ['1', 'a']])
  })
  it('nieuw of hoger niveau ten opzichte van de vorige leeftijd', () => {
    const codes = ['U10', 'U11', 'U12']
    const l = ld({ niveaus: { U10: 'a', U11: 'a', U12: 'i' } })
    expect(nieuwIn(l, 'U10', codes)).toBe(true)
    expect(nieuwIn(l, 'U11', codes)).toBe(false)
    expect(nieuwIn(l, 'U12', codes)).toBe(true)
  })
})

describe('jaarplan', () => {
  it('leest periodes en laat ongeldige vallen', () => {
    const p = leesPeriodes(JSON.stringify([
      { id: 'b', van: '2026-10-05', tot: '2026-10-25', titel: 'Druk zetten', thema: 'balverlies', leerdoelIds: ['x', 3] },
      { id: 'a', van: '2026-09-07', tot: '2026-09-27', thema: 'onbekend', rust: 'ja' },
      { van: '2026-11-01', tot: '2026-10-01' },
      { van: 'gisteren', tot: '2026-10-01' },
    ]))
    expect(p.map((x) => x.id)).toEqual(['a', 'b'])
    expect(p[0]).toMatchObject({ thema: '', rust: false })
    expect(p[1].leerdoelIds).toEqual(['x'])
    expect(leesPeriodes('kapot')).toEqual([])
  })
  it('weken, periode op datum, overlap en open weken', () => {
    const weken = seizoensWeken('2026-09-01', '2026-10-04')
    expect(weken).toEqual(['2026-08-31', '2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28'])
    const plan = { id: 'j', seizoenId: 's', leeftijdId: 'l', door: '', weken: [], start: '', rustweken: [], doelen: null, periodes: [per({ id: 'a' }), per({ id: 'b', van: '2026-09-21', tot: '2026-10-04' })] }
    expect(periodeOp(plan, '2026-09-10')?.id).toBe('a')
    expect(periodeOp(plan, '2026-08-31')).toBeNull()
    expect(overlappingen(plan.periodes).map(([x, y]) => x.id + y.id)).toEqual(['ab'])
    expect(openWeken(plan.periodes, weken)).toEqual(['2026-08-31'])
  })
  it('kopieert periodes met enkel toegelaten leerdoelen', () => {
    let n = 0
    const k = kopieerPeriodes([per({ id: 'a', leerdoelIds: ['1', '2'] })], new Set(['2']), () => `n${++n}`)
    expect(k).toEqual([per({ id: 'n1', leerdoelIds: ['2'] })])
  })
})

describe('onderdelen', () => {
  it('koppelt thema aan onderdeel', () => {
    expect(onderdeelVan('techniek')).toBe('basics')
    expect(onderdeelVan('omschakeling')).toBe('teamtactics')
  })
  it('leest inhoud per onderdeel en negeert onbekende', () => {
    const [p] = leesPeriodes(JSON.stringify([{ van: '2026-09-07', tot: '2026-09-13', inhoud: { basics: 'Passen', foo: 'x', mentaal: '  ' } }]))
    expect(p.inhoud).toEqual({ basics: 'Passen' })
  })
  it('geeft focus per onderdeel', () => {
    const doelen = [ld({ id: '1', thema: 'techniek' }), ld({ id: '2', thema: 'balverlies' }), ld({ id: '3', thema: 'keeper' })]
    const f = focusPerOnderdeel(per({ leerdoelIds: ['1', '2'], inhoud: { fysiek: 'Loopschool' } }), doelen)
    expect(f.map((x) => [x.onderdeel, x.tekst, x.leerdoelen.map((l) => l.id)])).toEqual([
      ['basics', '', ['1']],
      ['teamtactics', '', ['2']],
      ['fysiek', 'Loopschool', []],
    ])
    expect(focusPerOnderdeel(per({ rust: true, leerdoelIds: ['1'] }), doelen)).toEqual([])
  })
})

describe('leerplan importeren', () => {
  const kop = ['Leerlijn: de speler kan…', 'BA/TT', 'Basic - Thema', 'Categorie', 'LeerlijnFase', 'Teamprincipe', 'Spelfase', 'Hoofdmoment', 'Format']
  const rijen = [
    ['TITEL'],
    kop,
    ['01. bal\u00a0aannemen\u200b', 'Basic', 'Balaanname', 'U8', 'Nieuw', '01. Opbouw', '1a. Opbouw', 'Balbezit', '5v5'],
    ['01. bal aannemen', 'Basic', 'Balaanname', 'U9', 'Reeds gekend', '02. Infiltratie', '2a. Doelkans', 'Balbezit', '5v5'],
    ['01. bal aannemen', 'Basic', 'B- iets', 'U9', 'Reeds gekend', '01. Opbouw', '1a. Opbouw', 'Balbezit', '5v5'],
    ['01. Openen: breed', 'Teamtactic', null, 'U10', 'Nieuw', '01. Opbouw', '1a. Opbouw', 'Balbezit', '8v8'],
    ['05. Druk zetten', 'Teamtactic', null, 'U12', 'Nieuw', '05. Pressing', '1b. Opbouw verstoren', 'Balverlies', '8v8'],
    ['x', 'Basic', 'Passing', 'U99', 'Nieuw', '', '', 'Onbekend', ''],
  ]
  it('groepeert per leerlijn met niveau per leeftijd', () => {
    const { doelen, fouten } = leesLeerplan(rijen)
    expect(fouten).toHaveLength(1)
    expect(doelen.map((d) => [d.titel, d.onderdeel, d.thema])).toEqual([
      ['01. bal aannemen', 'basics', 'balbezit'],
      ['01. Openen: breed', 'teamtactics', 'balbezit'],
      ['05. Druk zetten', 'teamtactics', 'balverlies'],
    ])
    expect(doelen[0].niveaus).toEqual({ U8: 'a', U9: 'i' })
    expect(doelen[0].spelfasen).toEqual(['1a. Opbouw', '2a. Doelkans'])
    expect(doelen[0].subthema).toBe('Balaanname')
    expect(doelen[0].principes).toEqual(['01. Opbouw', '02. Infiltratie'])
  })
  it('weigert een blad zonder leerlijnen', () => {
    expect(leesLeerplan([['OPLEIDINGSVISIE', 'LEERPLAN']]).fouten[0]).toMatch(/TLeerlijn/)
  })
  it('werkt bestaande leerdoelen bij en voegt de rest toe', () => {
    const { doelen } = leesLeerplan(rijen)
    const bestaand = [ld({ id: '7', titel: '01. Bal aannemen', onderdeel: 'basics', thema: 'balbezit', volgorde: 4 })]
    const r = leerplanSamenvoegen(bestaand, doelen)
    expect(r.wijzigingen.map((w) => w.id)).toEqual(['7'])
    expect(r.nieuw.map((n) => [n.Title, n.Onderdeel, n.Volgorde])).toEqual([
      ['01. Openen: breed', 'teamtactics', 6],
      ['05. Druk zetten', 'teamtactics', 7],
    ])
  })
})
