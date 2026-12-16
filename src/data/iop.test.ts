import { describe, expect, it } from 'vitest'
import { achterstallig, teamStand, leesDoelen, leesOpvolging, nieuwId, stand, voorstellenUitEvaluatie, voorstellenUitJaarplan, zelfdeTitel } from './iop'
import { leesCriteria, leesSchaal } from './evaluaties'

describe('IOP', () => {
  it('leest doelen en opvolging veilig', () => {
    const d = leesDoelen(JSON.stringify([{ id: 'a', titel: 'Passing', rubriek: 'raar', status: 'raar', deadline: '15/01/2027' }, { titel: ' ' }, 'x']))
    expect(d).toEqual([{ id: 'a', titel: 'Passing', rubriek: 'techniek', toelichting: '', acties: '', deadline: '', status: 'open', bron: '' }])
    const o = leesOpvolging(JSON.stringify([{ datum: '2026-11-01', tekst: 'eerste' }, { datum: '2026-12-01', tekst: 'tweede' }, { tekst: '' }]))
    expect(o.map((x) => x.tekst)).toEqual(['tweede', 'eerste'])
    expect(leesDoelen('{kapot')).toEqual([])
  })
  it('berekent stand en achterstallige doelen', () => {
    const doelen = leesDoelen(JSON.stringify([
      { titel: 'A', status: 'bereikt', deadline: '2026-10-01' },
      { titel: 'B', status: 'loopt', deadline: '2026-11-01' },
      { titel: 'C', status: 'open', deadline: '2027-01-01' },
      { titel: 'D', status: 'niet bereikt' },
    ]))
    expect(achterstallig(doelen[1], '2026-12-06')).toBe(true)
    expect(achterstallig(doelen[0], '2026-12-06')).toBe(false)
    expect(stand({ doelen, opvolging: leesOpvolging(JSON.stringify([{ datum: '2026-11-20', tekst: 'x' }])) }, '2026-12-06')).toEqual({
      totaal: 4, bereikt: 1, lopend: 2, achterstallig: 1, procent: 25, laatsteOpvolging: '2026-11-20',
    })
  })
  it('stelt doelen voor uit de laagste scores van een evaluatie', () => {
    const f = { schaal: leesSchaal(''), criteria: leesCriteria(JSON.stringify([
      { id: 'a', titel: 'Passing', rubriek: 'techniek' },
      { id: 'b', titel: 'Kopspel', rubriek: 'techniek' },
      { id: 'c', titel: 'Inzet', rubriek: 'mentaal' },
      { id: 'd', titel: 'Snelheid', rubriek: 'fysiek' },
    ])) }
    const v = voorstellenUitEvaluatie({ periode: 'Winter', scores: { a: 2, b: 1, c: 4, d: 2 } }, f, [{ titel: 'snelheid' }])
    expect(v.map((x) => x.titel)).toEqual(['Kopspel', 'Passing'])
    expect(v[0].bron).toBe('Winter: Kopspel (1/4)')
    expect(voorstellenUitEvaluatie({ periode: 'Winter', scores: { a: 2, b: 1 } }, f, [{ titel: 'Beter koppen', bron: 'Herfst: Kopspel (1/4)' }]).map((x) => x.titel)).toEqual(['Passing'])
  })
  it('geeft een vrije id', () => {
    expect(nieuwId('d', [{ id: 'd1' }, { id: 'd2' }])).toBe('d3')
    expect(nieuwId('d', [{ id: 'd2' }])).toBe('d3')
  })
  it('herkent bijna gelijke doelen', () => {
    expect(zelfdeTitel('Uitkomen bij hoge ballen', 'Uitkomen en hoge ballen')).toBe(true)
    expect(zelfdeTitel('Coördinatie', 'coordinatie')).toBe(true)
    expect(zelfdeTitel('Hoge ballen', 'Lage ballen')).toBe(false)
    expect(zelfdeTitel('Uitkomen', 'Uitkomen bij hoge ballen')).toBe(false)
  })
  it('stelt doelen voor uit de ontwikkelingsdoelen van het jaarplan', () => {
    const doelen = { fase: '', hoofddoel: '', accenten: [], trainingsopbouw: [], begrippen: [], vakken: { technisch: ['Dribbelen', 'Lange passing'], tactisch: ['Vrijlopen'], mentaal: [], fysiek: ['Coördinatie'] } }
    const v = voorstellenUitJaarplan(doelen, 'U12', [{ titel: 'lange passing' }])
    expect(v.map((g) => [g.vak, g.doelen.map((d) => d.titel)])).toEqual([['technisch', ['Dribbelen']], ['tactisch', ['Vrijlopen']], ['fysiek', ['Coördinatie']]])
    expect(v[1].doelen[0]).toEqual({ titel: 'Vrijlopen', rubriek: 'inzicht', bron: 'Jaarplan U12: tactisch' })
    expect(voorstellenUitJaarplan(null, 'U12', [])).toEqual([])
  })
})

describe('POP/PAP voorbeeld', () => {
  it('geeft drie open doelen met deadlines na vandaag', async () => {
    const { voorbeeldDoelen } = await import('./iop')
    const d = voorbeeldDoelen('2026-12-12')
    expect(d.map((x) => x.rubriek)).toEqual(['techniek', 'inzicht', 'mentaal'])
    expect(d.map((x) => x.deadline)).toEqual(['2027-01-23', '2027-02-20', '2027-03-20'])
    expect(d.every((x) => x.status === 'open' && x.bron.startsWith('Voorbeeld'))).toBe(true)
    expect(leesDoelen(JSON.stringify(d))).toEqual(d)
  })
})

describe('POP/PAP-templates', () => {
  it('leest templatedoelen veilig en zet weken om naar deadlines', async () => {
    const { leesSjabloonDoelen, doelenUitSjabloon, sjabloonUitDoelen, sjablonenVoor } = await import('./iop')
    const t = leesSjabloonDoelen(JSON.stringify([{ titel: ' Koppen ', rubriek: 'raar', weken: '4' }, { titel: 'Zonder', weken: -3 }, { titel: '' }, 7]))
    expect(t).toEqual([
      { titel: 'Koppen', rubriek: 'techniek', toelichting: '', acties: '', weken: 4 },
      { titel: 'Zonder', rubriek: 'techniek', toelichting: '', acties: '', weken: 0 },
    ])
    expect(leesSjabloonDoelen('{kapot')).toEqual([])
    const d = doelenUitSjabloon(t, '2026-12-12', 'Template: Test')
    expect(d.map((x) => [x.id, x.deadline, x.status, x.bron])).toEqual([['d1', '2027-01-09', 'open', 'Template: Test'], ['d2', '', 'open', 'Template: Test']])
    // terug naar een template: weken vanaf vandaag, lege titels vallen weg
    expect(sjabloonUitDoelen([...d, { ...d[0], titel: ' ' }], '2026-12-12').map((x) => x.weken)).toEqual([4, 0])
    expect(sjabloonUitDoelen([{ ...d[0], deadline: '2026-01-01' }], '2026-12-12')[0].weken).toBe(1)
    const s = (id: string, titel: string, leeftijdId: string) => ({ id, titel, leeftijdId, omschrijving: '', doelen: [], afspraken: '', door: '' })
    expect(sjablonenVoor([s('a', 'Alle', ''), s('b', 'U12', 'l12'), s('c', 'U15', 'l15')], 'l12').map((x) => x.id)).toEqual(['b', 'a'])
  })
})

describe('POP/PAP-voorstel met zelfscore', () => {
  it('vermeldt de score van de speler zelf in de bron', () => {
    const f = { criteria: leesCriteria(JSON.stringify([{ id: 'p1', rubriek: 'inzicht', titel: 'Testding', uitleg: '' }])), schaal: leesSchaal(JSON.stringify({ max: 4 })) }
    const v = voorstellenUitEvaluatie({ periode: 'Profiel', scores: { p1: 1 }, zelfscores: { p1: 4 } }, f, [])
    expect(v[0].bron).toBe('Profiel: Testding (1/4, speler zelf 4/4)')
    expect(voorstellenUitEvaluatie({ periode: 'Profiel', scores: { p1: 1 }, zelfscores: { p1: 4 } }, f, [{ titel: 'x', bron: v[0].bron }])).toEqual([])
  })
})

describe('POP/PAP: doel kiezen uit een formulier', () => {
  it('groepeert per rubriek, toont scores en laat bestaande doelen weg', async () => {
    const { keuzesUitFormulier } = await import('./iop')
    const f = {
      naam: 'Spelersprofiel test',
      schaal: leesSchaal(JSON.stringify({ max: 4 })),
      criteria: leesCriteria(JSON.stringify([
        { id: 'p1', rubriek: 'mentaal', titel: 'Testding A', uitleg: 'Blok · fase' },
        { id: 'p2', rubriek: 'inzicht', titel: 'Testding B', uitleg: '' },
        { id: 'p3', rubriek: 'inzicht', titel: 'Testding C', uitleg: '' },
      ])),
    }
    const g = keuzesUitFormulier(f, { periode: 'Najaar', scores: { p2: 2 }, zelfscores: { p2: 3 } }, [{ titel: 'testding c' }])
    expect(g.map((x) => [x.rubriek, x.items.map((i) => i.label)])).toEqual([
      ['inzicht', ['Testding B (coach 2/4, speler zelf 3/4)']],
      ['mentaal', ['Testding A']],
    ])
    expect(g[0].items[0].bron).toBe('Najaar: Testding B (coach 2/4, speler zelf 3/4)')
    expect(g[1].items[0]).toMatchObject({ bron: 'Spelersprofiel test', toelichting: 'Blok · fase' })
    expect(keuzesUitFormulier(f, undefined, [])[0].items[0].label).toBe('Testding B')
  })
})

describe('POP/PAP-basistemplate', () => {
  it('één doel per rubriek, app-templates herkenbaar', async () => {
    const { BASIS_SJABLOON, APP_SJABLONEN, isAppSjabloon, doelenUitSjabloon } = await import('./iop')
    expect(BASIS_SJABLOON.doelen.map((d) => d.rubriek)).toEqual(['techniek', 'inzicht', 'fysiek', 'mentaal'])
    expect(APP_SJABLONEN.map((x) => x.id)).toEqual(['basis', 'standaard'])
    expect(isAppSjabloon('basis') && isAppSjabloon('standaard') && !isAppSjabloon('abc')).toBe(true)
    expect(doelenUitSjabloon(BASIS_SJABLOON.doelen, '2026-12-12', 'b').map((d) => d.deadline)).toEqual(['2027-02-06', '2027-02-06', '2027-03-06', '2027-03-06'])
  })
})

describe('POP/PAP-overzicht per team', () => {
  const doelen = (x: object[]) => leesDoelen(JSON.stringify(x))
  const basis = { doelen: [], opvolging: [], besproken: '', status: 'actief' as const, seizoenId: 's1' }
  const iops = [
    { ...basis, id: 'i1', persoonId: 'a', doelen: doelen([{ titel: 'A', status: 'bereikt' }, { titel: 'B', status: 'loopt', deadline: '2026-11-01' }]), besproken: '2026-12-01' },
    { ...basis, id: 'i2', persoonId: 'b', doelen: doelen([{ titel: 'C' }]), opvolging: leesOpvolging(JSON.stringify([{ datum: '2026-09-01', tekst: 'x' }])) },
    { ...basis, id: 'i3', persoonId: 'c', status: 'afgerond' as const, doelen: doelen([{ titel: 'D', status: 'bereikt' }]) },
    { ...basis, id: 'i4', persoonId: 'd', seizoenId: 's0' },
  ]
  it('telt per team en zegt wie aandacht vraagt', () => {
    const x = teamStand('t1', ['a', 'b', 'c', 'd'], iops, 's1', '2026-12-16', 6)
    expect([x.spelers, x.metPlan, x.besproken, x.doelen, x.bereikt, x.overDeadline, x.stil, x.afgerond]).toEqual([4, 3, 1, 4, 2, 1, 1, 1])
    expect(x.aandacht).toEqual([
      { persoonId: 'a', iopId: 'i1', redenen: ['1 doel over de deadline'], sinds: '' },
      { persoonId: 'b', iopId: 'i2', redenen: ['niet besproken', 'niet meer opgevolgd'], sinds: '2026-09-01' },
      { persoonId: 'd', iopId: '', redenen: ['nog geen POP/PAP'], sinds: '' },
    ])
  })
  it('de periode zonder opvolging is instelbaar', () => {
    expect(teamStand('t1', ['b'], iops, 's1', '2026-12-16', 16).stil).toBe(0)
    expect(teamStand('t1', ['a'], iops, 's1', '2027-02-01', 6).aandacht[0].redenen).toContain('niet meer opgevolgd')
  })
})
