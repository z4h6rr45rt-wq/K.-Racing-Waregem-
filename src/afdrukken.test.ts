import { describe, expect, it } from 'vitest'
import { naAfdrukken, voorAfdrukken, volleHoogte } from './afdrukken'

describe('afdrukken', () => {
  it('een tekstvak krijgt de hoogte van zijn volledige inhoud en daarna de oude hoogte terug', () => {
    expect(volleHoogte(300, 62, 60)).toBe(302)
    const t = { style: { height: '40px' }, scrollHeight: 250, offsetHeight: 42, clientHeight: 40 }
    const doc = { querySelectorAll: () => [t] } as unknown as Document
    voorAfdrukken(doc)
    expect(t.style.height).toBe('252px')
    naAfdrukken()
    expect(t.style.height).toBe('40px')
  })
})
