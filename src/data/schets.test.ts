import { describe, expect, it } from 'vitest'
import {
  beeldOp,
  dupliceer,
  leesSchets,
  leegSchets,
  metPositie,
  metZicht,
  momentOp,
  PAUZE,
  schetsNaarTekst,
  sporen,
  standOp,
  stapToevoegen,
  stapVerwijderen,
  totaleDuur,
  verwijder,
  voegToe,
  type Schets,
} from './schets'

const basis = (): Schets => ({
  v: 2,
  veld: 'heel',
  items: [
    { id: 'a', t: 'speler', x: 10, y: 10, k: 'rood', l: '7' },
    { id: 'b', t: 'bal', x: 12, y: 10 },
    { id: 'p', t: 'pass', x: 12, y: 10, x2: 40, y2: 20 },
  ],
  stappen: [{}],
})

describe('lezen en bewaren', () => {
  it('zet een oude schets om', () => {
    const s = leesSchets(JSON.stringify([
      { t: 'rood', x: 10, y: 10 },
      { t: 'geel', x: 20, y: 10 },
      { t: 'pass', x: 10, y: 10, x2: 50, y2: 30 },
      { t: 'pass', x: 10, y: 10 }, // pijl zonder einde
      { t: 'tank', x: 1, y: 1 },
      { t: 'doel', x: 94, y: 32 },
    ]))
    expect(s.items.map((i) => [i.t, i.k, i.r])).toEqual([
      ['speler', 'rood', undefined],
      ['speler', 'geel', undefined],
      ['pass', undefined, undefined],
      ['doel', undefined, 180],
    ])
    expect(s.stappen).toEqual([{}])
    expect(new Set(s.items.map((i) => i.id)).size).toBe(4)
  })
  it('valt terug op een lege schets', () => {
    expect(leesSchets('geen json')).toEqual(leegSchets())
    expect(leesSchets('')).toEqual(leegSchets())
    expect(leesSchets(undefined)).toEqual(leegSchets())
  })
  it('begrenst en filtert', () => {
    const s = leesSchets({
      v: 2, veld: 'raar',
      items: [{ id: 'a', t: 'speler', x: 500, y: -3, k: 'turkoois', l: 'x'.repeat(50), extra: '<script>' }],
      stappen: [{}, { d: 99, p: { a: { x: 20 }, onbekend: { x: 1 } }, z: { a: 'ja' } }],
    })
    expect(s.veld).toBe('heel')
    expect(s.items[0]).toEqual({ id: 'a', t: 'speler', x: 100, y: 0, l: 'x'.repeat(24) })
    expect(s.stappen[1]).toEqual({ d: 10, p: { a: { x: 20 } } })
  })
  it('heen en terug', () => {
    let s = stapToevoegen(basis(), 0)
    s = metPositie(s, 1, 'a', { x: 30.123, y: 15 })
    const terug = leesSchets(schetsNaarTekst(s))
    expect(terug.items).toEqual(basis().items)
    expect(terug.stappen[1].p).toEqual({ a: { x: 30.1, y: 15 } })
    expect(schetsNaarTekst(leegSchets())).toBe('')
  })
})

describe('stappen', () => {
  it('posities lopen door naar volgende stappen', () => {
    let s = stapToevoegen(stapToevoegen(basis(), 0), 1)
    s = metPositie(s, 1, 'a', { x: 30 })
    expect(standOp(s, 0)[0].x).toBe(10)
    expect(standOp(s, 1)[0].x).toBe(30)
    expect(standOp(s, 2)[0].x).toBe(30)
    s = metPositie(s, 0, 'a', { y: 5 }) // stap 1 wijzigt het element zelf
    expect(s.items[0].y).toBe(5)
    expect(standOp(s, 2)[0].y).toBe(5)
  })
  it('nieuw element in een latere stap verschijnt pas dan', () => {
    let s = stapToevoegen(basis(), 0)
    s = voegToe(s, 1, { id: 'n', t: 'loop', x: 1, y: 1, x2: 9, y2: 9 })
    expect(standOp(s, 0).find((e) => e.id === 'n')!.zicht).toBe(0)
    expect(standOp(s, 1).find((e) => e.id === 'n')!.zicht).toBe(1)
    expect(beeldOp(s, 0).some((e) => e.id === 'n')).toBe(false)
    // een lijn die verschijnt, tekent zich tijdens de overgang
    const n = beeldOp(s, 0, 0.5).find((e) => e.id === 'n')!
    expect(n.groei).toBeCloseTo(0.5)
  })
  it('overgang verloopt tussen twee standen', () => {
    let s = stapToevoegen(basis(), 0)
    s = metPositie(s, 1, 'a', { x: 30 })
    expect(beeldOp(s, 0, 0.5).find((e) => e.id === 'a')!.x).toBeCloseTo(20)
    expect(beeldOp(s, 0, 1).find((e) => e.id === 'a')!.x).toBe(30)
    s = metZicht(s, 1, 'b', false)
    expect(beeldOp(s, 0, 0.5).find((e) => e.id === 'b')!.zicht).toBeCloseTo(0.5)
    expect(beeldOp(s, 1).some((e) => e.id === 'b')).toBe(false)
  })
  it('stap verwijderen houdt de latere stappen gelijk', () => {
    let s = stapToevoegen(stapToevoegen(basis(), 0), 1)
    s = metPositie(s, 1, 'a', { x: 30, y: 30 })
    s = metPositie(s, 2, 'a', { y: 40 })
    const voor = standOp(s, 2)
    const na = stapVerwijderen(s, 1)
    expect(na.stappen.length).toBe(2)
    expect(standOp(na, 1)).toEqual(voor)
    expect(stapVerwijderen(s, 0)).toBe(s)
  })
  it('verwijderen en dupliceren', () => {
    let s = stapToevoegen(basis(), 0)
    s = metPositie(s, 1, 'a', { x: 30 })
    const d = dupliceer(s, 1, 'a')
    expect(d.schets.items.at(-1)).toMatchObject({ t: 'speler', x: 32.5, l: '7' })
    expect(standOp(d.schets, 0).find((e) => e.id === d.id)!.zicht).toBe(0)
    s = verwijder(s, 'a')
    expect(s.items.some((e) => e.id === 'a')).toBe(false)
    expect(s.stappen[1].p?.a).toBeUndefined()
  })
  it('tijdlijn', () => {
    let s = stapToevoegen(basis(), 0)
    s = { ...s, stappen: [{}, { d: 2 }] }
    expect(totaleDuur(s)).toBe(2 * PAUZE + 2000)
    expect(momentOp(s, 0)).toEqual({ k: 0, t: 0 })
    expect(momentOp(s, PAUZE + 1000)).toEqual({ k: 0, t: 0.5 })
    expect(momentOp(s, 99999)).toEqual({ k: 1, t: 0 })
  })
  it('sporen van wat beweegt', () => {
    let s = stapToevoegen(basis(), 0)
    s = metPositie(s, 1, 'b', { x: 40, y: 20 })
    expect(sporen(s)).toEqual([{ id: 'b', punten: [{ x: 12, y: 10 }, { x: 40, y: 20 }], kleur: '#f8fafc' }])
    expect(sporen(basis())).toEqual([])
  })
})

describe('opstellingen', () => {
  it('plaatst alle spelers binnen het veld, keeper eerst', async () => {
    const { OPSTELLINGEN, opstelling } = await import('./schets')
    for (const systeem of Object.keys(OPSTELLINGEN)) {
      for (const veld of ['heel', 'half'] as const) {
        const a = opstelling(veld, systeem, 'a', 'rood')
        expect(a.length).toBe(OPSTELLINGEN[systeem].length)
        expect(a[0]).toMatchObject({ t: 'keeper', l: '1', k: 'groen' })
        expect(a.slice(1).every((e) => e.t === 'speler' && e.k === 'rood')).toBe(true)
        expect(a.every((e) => e.x >= 0 && e.x <= 100 && e.y >= 0 && e.y <= 64)).toBe(true)
      }
    }
    // ploeg b staat op de andere helft
    const [ka] = opstelling('heel', '5 tegen 5: 1-2-1-1', 'a', 'rood')
    const [kb] = opstelling('heel', '5 tegen 5: 1-2-1-1', 'b', 'blauw')
    expect(ka.x).toBeLessThan(10)
    expect(kb.x).toBeGreaterThan(90)
  })
})

describe('vormen, kleur en grootte', () => {
  it('leest grootte, eigen kleur, vulling, rand en dekking', async () => {
    const { leesSchets } = await import('./schets')
    const s = leesSchets({
      v: 2,
      items: [
        { id: 'a', t: 'kegel', x: 5, y: 5, s: 9, k: '#12abEF' },
        { id: 'b', t: 'driehoek', x: 1, y: 1, x2: 20, y2: 20, f: 'arcering', rs: 'vol', o: 0.5, k: 'paars' },
        { id: 'c', t: 'zone', x: 1, y: 1, x2: 20, y2: 20, f: 'raar', k: 'red; background:url(x)' },
        { id: 'd', t: 'bal', x: 5, y: 5, f: 'arcering', o: 0.3 },
      ],
      stappen: [{}],
    })
    expect(s.items[0]).toMatchObject({ s: 3, k: '#12abEF' })
    expect(s.items[1]).toMatchObject({ f: 'arcering', rs: 'vol', o: 0.5, k: 'paars' })
    expect(s.items[2].f).toBeUndefined()
    expect(s.items[2].k).toBeUndefined()
    expect(s.items[3]).toEqual({ id: 'd', t: 'bal', x: 5, y: 5 })
  })
  it('metEigenschap begrenst en ruimt standaardwaarden op', async () => {
    const { metEigenschap } = await import('./schets')
    const s = metEigenschap(basis(), 'a', { s: 10, k: 'roze' })
    expect(s.items[0]).toMatchObject({ s: 3, k: 'roze' })
    expect(metEigenschap(s, 'a', { s: 1 }).items[0].s).toBeUndefined()
  })
  it('arcering blijft binnen de vorm', async () => {
    const { arceerLijnen, inVeelhoek, vlakPunten } = await import('./schets')
    for (const t of ['zone', 'cirkel', 'driehoek', 'ruit'] as const) {
      const poly = vlakPunten({ t, x: 10, y: 10, x2: 40, y2: 30 })
      const lijnen = arceerLijnen(poly, -Math.PI / 4, 1.6)
      expect(lijnen.length).toBeGreaterThan(5)
      for (const [p, q] of lijnen) {
        const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }
        expect(inVeelhoek(poly, m)).toBe(true)
      }
    }
    expect(inVeelhoek(vlakPunten({ t: 'driehoek', x: 0, y: 0, x2: 10, y2: 10 }), { x: 1, y: 1 })).toBe(false)
  })

  it('op schaal: materiaal volgens het veld, kleine dingen blijven zichtbaar, oude schetsen ongewijzigd', async () => {
    const { maatFactor, eenhedenPerMeter, WARE_MAAT, grootteVoorMeter, wareMeter, schaalBalk, vergroot } = await import('./schets')
    const heel = { veld: 'heel' as const, schaal: true }
    // een groot doel is 7,32 m: op het hele veld 7,32 x 94/105 eenheden breed
    const doel = WARE_MAAT.doel!
    expect(doel.ref * maatFactor(heel, 'doel')).toBeCloseTo(7.32 * (94 / 105), 5)
    // verhouding doel en ladder klopt met de ware maten
    const ladder = WARE_MAAT.ladder!
    expect((ladder.ref * maatFactor(heel, 'ladder')) / (doel.ref * maatFactor(heel, 'doel'))).toBeCloseTo(4 / 7.32, 5)
    // een bal is op het hele veld te klein: minimumgrootte
    expect(WARE_MAAT.bal!.ref * maatFactor(heel, 'bal')).toBeCloseTo(WARE_MAAT.bal!.min, 5)
    expect(vergroot(heel, 'bal')).toBe(true)
    // in een oefenvak van 10 x 8 m is alles groter, en de bal op ware grootte
    const vak = { veld: 'vak' as const, vak: { b: 10, l: 8 }, schaal: true }
    expect(eenhedenPerMeter(vak)).toBeCloseTo(Math.min(90 / 10, 54 / 8), 5)
    expect(maatFactor(vak, 'ladder')).toBeGreaterThan(maatFactor(heel, 'ladder'))
    expect(WARE_MAAT.bal!.ref * maatFactor(vak, 'bal')).toBeCloseTo(0.22 * eenhedenPerMeter(vak), 5)
    expect(vergroot(vak, 'bal')).toBe(false)
    // zonder schaal: vaste grootte zoals vroeger; lijnen en tekst nooit
    expect(maatFactor({ veld: 'heel' }, 'doel')).toBe(1)
    expect(maatFactor(heel, 'tekst')).toBe(1)
    // ware grootte in meter en terug
    expect(grootteVoorMeter('doel', 5)).toBeCloseTo(5 / 7.32, 2)
    expect(wareMeter('doel', grootteVoorMeter('doel', 5))).toBeCloseTo(5, 1)
    expect(wareMeter('pass')).toBeNull()
    expect(schaalBalk(heel)).toEqual({ meter: 10, lengte: 10 * (94 / 105) })
    // nieuwe schetsen staan op schaal; bewaarde schetsen zonder schaal blijven zoals ze waren
    expect(leegSchets().schaal).toBe(true)
    const oud = leesSchets(JSON.stringify({ v: 2, veld: 'heel', items: [{ id: 'a', t: 'doel', x: 5, y: 30 }], stappen: [{}] }))
    expect(oud.schaal).toBeUndefined()
    expect(beeldOp(oud, 0)[0].m).toBeUndefined()
    const nieuw = leesSchets(schetsNaarTekst({ ...oud, schaal: true, veld: 'vak', vak: { b: 30, l: 20 } }))
    expect(nieuw).toMatchObject({ schaal: true, veld: 'vak', vak: { b: 30, l: 20 } })
    expect(beeldOp(nieuw, 0)[0].m).toBeCloseTo(maatFactor(nieuw, 'doel'), 5)
    expect(leesSchets(JSON.stringify({ v: 2, veld: 'vak', vak: { b: 999, l: 1 }, items: [], stappen: [{}] })).vak).toEqual({ b: 120, l: 5 })
    expect(leesSchets([{ id: 'a', t: 'bal', x: 1, y: 1 }]).schaal).toBeUndefined()
  })
})
