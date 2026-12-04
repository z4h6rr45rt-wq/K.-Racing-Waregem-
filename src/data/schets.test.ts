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
      items: [{ id: 'a', t: 'speler', x: 500, y: -3, k: 'paars', l: 'x'.repeat(50), extra: '<script>' }],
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
    expect(sporen(s)).toEqual([{ id: 'b', punten: [{ x: 12, y: 10 }, { x: 40, y: 20 }], kleur: '#ffffff' }])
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
