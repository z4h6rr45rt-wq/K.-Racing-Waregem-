import { describe, expect, it } from 'vitest'
import { toestand } from './inactiviteit'

describe('inactiviteit', () => {
  it('waarschuwt een minuut vooraf en meldt af na de limiet', () => {
    expect(toestand(0, 30)).toBe('actief')
    expect(toestand(28 * 60_000, 30)).toBe('actief')
    expect(toestand(29 * 60_000 + 1, 30)).toBe('waarschuwing')
    expect(toestand(30 * 60_000, 30)).toBe('afmelden')
    expect(toestand(10 * 3600_000, 0)).toBe('actief')
  })
})
