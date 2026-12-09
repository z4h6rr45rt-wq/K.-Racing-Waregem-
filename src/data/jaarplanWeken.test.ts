import { describe, expect, it } from 'vitest'
import { begrippenIn, leeftijdCodes, leesDoelen, leesJaarplanImport, leesRustweken, leesWeken, perBlok, weekMaandagen, weekOp, weekPerGroep } from './jaarplanWeken'

describe('sportief jaarplan per week', () => {
  it('leest weken veilig: dubbels, ongeldige nummers en onbekende velden vallen weg', () => {
    const w = leesWeken(JSON.stringify([
      { nr: 2, blok: 1, velden: { teamfase: ' OPBOUW ', onbekend: 'x', basics: 'a\r\n\r\nb' } },
      { nr: 2, blok: 1, velden: { teamfase: 'dubbel' } },
      { nr: 0, velden: {} },
      { nr: 1, velden: {} },
    ]))
    expect(w).toEqual([{ nr: 1, blok: 0, velden: {} }, { nr: 2, blok: 1, velden: { teamfase: 'OPBOUW', basics: 'a\nb' } }])
    expect(leesWeken('kapot')).toEqual([])
    expect(leesDoelen('')).toBeNull()
    expect(leesDoelen({ hoofddoel: 'x', vakken: { technisch: ['a', 5] } })?.vakken.technisch).toEqual(['a', '5'])
    expect(leesRustweken(['2026-12-23', 'x', '2026-12-21'])).toEqual(['2026-12-21'])
  })

  it('rekent weeknummers om naar datums en slaat rustweken over', () => {
    expect(weekMaandagen('2026-11-04', 3, ['2026-11-09'])).toEqual(['2026-11-02', '2026-11-16', '2026-11-23'])
    const plan = { start: '2026-11-02', rustweken: ['2026-11-09'], weken: [1, 2, 3].map((nr) => ({ nr, blok: 1, velden: {} })) }
    expect(weekOp(plan, '2026-11-04')?.nr).toBe(1)
    expect(weekOp(plan, '2026-11-11')).toBeNull()
    expect(weekOp(plan, '2026-11-18')?.nr).toBe(2)
    expect(weekOp(plan, '2026-12-30')).toBeNull()
    expect(weekOp({ ...plan, start: '' }, '2026-11-04')).toBeNull()
  })

  it('groepeert per blok en per onderdeel', () => {
    const w = [{ nr: 1, blok: 1, velden: {} }, { nr: 2, blok: 1, velden: {} }, { nr: 3, blok: 2, velden: {} }]
    expect(perBlok(w).map((b) => [b.blok, b.weken.length])).toEqual([[1, 2], [2, 1]])
    const g = weekPerGroep({ nr: 1, blok: 1, velden: { basics: 'b', teamfase: 't', mentaal: 'm' } })
    expect(g.map((x) => [x.groep, x.velden.map((v) => v.veld)])).toEqual([['tactisch', ['teamfase', 'basics']], ['mentaal', ['mentaal']]])
  })

  it('herkent leeftijden en afkortingen', () => {
    expect(leeftijdCodes('U10-U11')).toEqual(['U10', 'U11'])
    expect(leeftijdCodes('U14 & U15')).toEqual(['U14', 'U15'])
    expect(leeftijdCodes('u9')).toEqual(['U9'])
    expect(leeftijdCodes('')).toEqual([])
    const b = [{ term: 'EDT', uitleg: 'x' }, { term: 'SS', uitleg: 'y' }, { term: 'HH', uitleg: 'z' }]
    expect(begrippenIn('EDT + SVV\nRust HH = 2', b).map((x) => x.term)).toEqual(['EDT', 'HH'])
  })

  it('leest het Excel-bestand met weken, doelen en begrippen', () => {
    const r = leesJaarplanImport([
      {
        sheet: 'Weken',
        data: [
          ['Leeftijd', 'Week', 'Blok', 'Teamfunctie / teamfase', 'Wedstrijdsituatie', 'Teamtactics (TT)', 'Basics', 'Cyclus', 'Coördinatie'],
          ['U10-U11', 1, 1, 'OPBOUW', 'Situatie a', 'TT a', 'Een\nTwee', '', ''],
          ['U10-U11', 3, 1, 'VERDEDIGEN', '', '', '', 'EDT', 'Opwarming'],
          ['U10', 'x', 1, '', '', '', '', '', ''],
          [null, null],
        ],
      },
      { sheet: 'Doelen', data: [['Leeftijd', 'Fase', 'Hoofddoel', 'Accenten', 'Technisch'], ['U10 & U11', 'Fase A', 'Doel', '• a\n• b', 'c']] },
      { sheet: 'Begrippen', data: [['Afkorting', 'Betekenis'], ['EDT', 'Extensieve duurtraining']] },
    ])
    expect(r.fouten).toEqual(['Weken, rij 4: leeftijd of weeknummer (1-60) ontbreekt.'])
    expect(r.plannen.map((p) => p.code)).toEqual(['U10', 'U11'])
    const u10 = r.plannen[0]
    expect(u10.weken.map((w) => w.nr)).toEqual([1, 3])
    expect(u10.weken[0].velden).toEqual({ teamfase: 'OPBOUW', situatie: 'Situatie a', teamtactics: 'TT a', basics: 'Een\nTwee' })
    expect(u10.weken[1].velden).toEqual({ teamfase: 'VERDEDIGEN', cyclus: 'EDT', coordinatie: 'Opwarming' })
    expect(u10.doelen?.accenten).toEqual(['a', 'b'])
    expect(u10.doelen?.vakken.technisch).toEqual(['c'])
    expect(u10.doelen?.begrippen).toEqual([{ term: 'EDT', uitleg: 'Extensieve duurtraining' }])
    expect(r.waarschuwingen).toContain('U10: geen rij voor week 2.')
  })

  it('meldt een bestand zonder herkenbare tabbladen', () => {
    expect(leesJaarplanImport([{ sheet: 'Blad1', data: [['a', 'b']] }]).fouten[0]).toMatch(/Geen tabblad/)
  })
})

import { voegBegrippenToe } from './jaarplanWeken'
describe('afkortingen apart bijwerken', () => {
  it('enkel een tabblad Begrippen is een geldige import', () => {
    const r = leesJaarplanImport([{ sheet: 'Begrippen', data: [['Afkorting', 'Betekenis'], ['PP', 'Testbetekenis']] }])
    expect(r.fouten).toEqual([])
    expect(r.plannen).toEqual([])
    expect(r.begrippen).toEqual([{ term: 'PP', uitleg: 'Testbetekenis' }])
  })
  it('voegt toe en werkt bij, de rest van de doelen blijft', () => {
    const d = voegBegrippenToe({ fase: 'f', hoofddoel: 'h', accenten: ['a'], vakken: { technisch: [], tactisch: ['t'], mentaal: [], fysiek: [] }, trainingsopbouw: [], begrippen: [{ term: 'HH', uitleg: 'Herhaling' }, { term: 'pp', uitleg: 'oud' }] }, [{ term: 'PP', uitleg: 'nieuw' }])
    expect(d.hoofddoel).toBe('h')
    expect(d.vakken.tactisch).toEqual(['t'])
    expect(d.begrippen).toEqual([{ term: 'HH', uitleg: 'Herhaling' }, { term: 'PP', uitleg: 'nieuw' }])
    expect(voegBegrippenToe(null, [{ term: 'X', uitleg: 'y' }]).begrippen).toEqual([{ term: 'X', uitleg: 'y' }])
  })
  it('doelen enkel als eigenDoelen wanneer het bestand doelen heeft', () => {
    const r = leesJaarplanImport([
      { sheet: 'Weken', data: [['Leeftijd', 'Week', 'Wedstrijdsituatie'], ['U10', 1, 'x']] },
      { sheet: 'Begrippen', data: [['Afkorting', 'Betekenis'], ['PP', 'y']] },
    ])
    expect(r.plannen[0].eigenDoelen).toBe(false)
    expect(r.plannen[0].doelen?.begrippen).toEqual([{ term: 'PP', uitleg: 'y' }])
  })
})
