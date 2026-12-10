import { describe, expect, it } from 'vitest'
import { autoActie, bestandNieuwer, gemaaktVan, leesGesynct, nietOpgeslagen, zetGesynct } from './deelbestand'
import { DemoStore, gewijzigdSleutel } from './store'

function geheugen(): Storage {
  const m = new Map<string, string>()
  return {
    get length() {
      return m.size
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  }
}

describe('gedeeld bestand', () => {
  it('niet opgeslagen: enkel als er na de laatste uitwisseling iets gewijzigd is', () => {
    expect(nietOpgeslagen(null, null)).toBe(false)
    expect(nietOpgeslagen('2026-12-10T10:00:00.000Z', null)).toBe(true)
    const g = { gemaakt: '2026-12-10T09:00:00.000Z', op: '2026-12-10T10:00:00.000Z' }
    expect(nietOpgeslagen('2026-12-10T09:59:00.000Z', g)).toBe(false)
    expect(nietOpgeslagen('2026-12-10T10:01:00.000Z', g)).toBe(true)
  })

  it('bestand nieuwer: vergelijkt het moment van het bestand met wat dit toestel laatst zag', () => {
    const g = { gemaakt: '2026-12-10T09:00:00.000Z', op: '2026-12-10T10:00:00.000Z' }
    expect(bestandNieuwer('2026-12-10T09:00:00.000Z', g)).toBe(false)
    expect(bestandNieuwer('2026-12-10T11:00:00.000Z', g)).toBe(true)
    expect(bestandNieuwer('2026-12-10T08:00:00.000Z', g)).toBe(false)
    expect(bestandNieuwer('2026-12-10T08:00:00.000Z', null)).toBe(true)
    expect(bestandNieuwer(null, null)).toBe(false)
    expect(gemaaktVan('{"gemaakt":"2026-12-10T08:00:00.000Z"}')).toBe('2026-12-10T08:00:00.000Z')
    expect(gemaaktVan('geen json')).toBeNull()
  })

  it('openen telt niet als wijziging; aanpassen en terugzetten wel', async () => {
    const opslag = geheugen()
    const store = new DemoStore(() => ({ teams: [] }), opslag, 'proef')
    expect(opslag.getItem(gewijzigdSleutel('proef'))).toBeNull()
    await store.maak('teams', { Title: 'U9' })
    const na = opslag.getItem(gewijzigdSleutel('proef'))
    expect(na).not.toBeNull()
    zetGesynct('proef', '2026-12-10T09:00:00.000Z', opslag, new Date(Date.parse(na!) + 1))
    expect(nietOpgeslagen(opslag.getItem(gewijzigdSleutel('proef')), leesGesynct('proef', opslag))).toBe(false)
    new DemoStore(() => ({}), opslag, 'proef') // opnieuw openen
    expect(opslag.getItem(gewijzigdSleutel('proef'))).toBe(na)
  })
  it('automatisch: ophalen bij openen, opslaan na een wijziging, nooit over andermans werk heen', () => {
    expect(autoActie({ teBewaren: false, nieuwer: false, ophalenMag: true })).toBe('niets')
    expect(autoActie({ teBewaren: true, nieuwer: false, ophalenMag: false })).toBe('opslaan')
    expect(autoActie({ teBewaren: false, nieuwer: true, ophalenMag: true })).toBe('ophalen')
    expect(autoActie({ teBewaren: false, nieuwer: true, ophalenMag: false })).toBe('nieuwer')
    expect(autoActie({ teBewaren: true, nieuwer: true, ophalenMag: true })).toBe('conflict')
  })
})
