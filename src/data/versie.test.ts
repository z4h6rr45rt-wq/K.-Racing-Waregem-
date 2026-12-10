import { describe, expect, it } from 'vitest'
import { nieuweVersie } from './versie'

const html = (s: string) => `<html><head><script type="module" crossorigin src="/K.-Racing-Waregem-/assets/${s}"></script></head></html>`
describe('nieuwe versie', () => {
  it('ander hoofdscript = nieuwe versie', () => {
    expect(nieuweVersie(html('index-AAA.js'), 'https://x.github.io/K.-Racing-Waregem-/assets/index-BBB.js')).toBe(true)
    expect(nieuweVersie(html('index-AAA.js'), 'https://x.github.io/K.-Racing-Waregem-/assets/index-AAA.js')).toBe(false)
  })
  it('geen script gevonden: geen melding', () => {
    expect(nieuweVersie('<html></html>', 'x/assets/index-A.js')).toBe(false)
  })
})
