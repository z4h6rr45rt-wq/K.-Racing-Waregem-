import { describe, expect, it, vi } from 'vitest'

const instelling = vi.hoisted(() => ({ spelersportaal: true }))
vi.mock('./config', async (orig) => {
  const echt = await orig<typeof import('./config')>()
  return { ...echt, config: new Proxy(echt.config, { get: (d, k) => (k === 'spelersportaal' ? instelling.spelersportaal : d[k as keyof typeof d]) }) }
})

import { laadSessie } from './sessie'
import { DemoStore } from './data/store'
import { demoStartgegevens, DEMO_PORTAAL } from './data/demo'

const nieuweStore = () => new DemoStore(demoStartgegevens, null)
const niets = () => {}

describe('spelersportaal bij het aanmelden', () => {
  it('speler en ouder komen in het portaal, de staf niet', async () => {
    instelling.spelersportaal = true
    const store = nieuweStore()
    const speler = await laadSessie(store, DEMO_PORTAAL[0].email, niets, niets)
    const ouder = await laadSessie(store, DEMO_PORTAAL[1].email, niets, niets)
    const trainer = await laadSessie(store, 'trainer.u12a@racone.test', niets, niets)
    if (speler.soort !== 'ok' || ouder.soort !== 'ok' || trainer.soort !== 'ok') throw new Error('geen sessie')
    expect(speler.sessie.portaal).toBe(true)
    expect(speler.sessie.kinderen).toEqual([speler.sessie.persoon.id])
    expect(ouder.sessie.portaal).toBe(true)
    expect(ouder.sessie.kinderen).toEqual([speler.sessie.persoon.id])
    expect(trainer.sessie.portaal).toBe(false)
    expect(trainer.sessie.kinderen).toEqual([])
  })
  it('ouder zonder rol via het contact-e-mailadres van de spelersfiche', async () => {
    instelling.spelersportaal = true
    const store = nieuweStore()
    const kind = (await store.alle('personen')).find((p) => !p.Email && String(p.Achternaam).includes('fictief'))!
    await store.wijzig('personen', kind.id, { Contact2Email: 'Papa@Voorbeeld.test' })
    const s = await laadSessie(store, 'papa@voorbeeld.test', niets, niets)
    if (s.soort !== 'ok') throw new Error(s.soort)
    expect(s.sessie.portaal).toBe(true)
    expect(s.sessie.kinderen).toEqual([kind.id])
    const onbekend = await laadSessie(store, 'niemand@voorbeeld.test', niets, niets)
    expect(onbekend.soort).toBe('geen-toegang')
  })
  it('zonder spelersportaal (productie tot de DPIA rond is): geen toegang', async () => {
    instelling.spelersportaal = false
    const s = await laadSessie(nieuweStore(), DEMO_PORTAAL[0].email, niets, niets)
    expect(s.soort).toBe('geen-toegang')
    if (s.soort === 'geen-toegang') expect(s.reden).toMatch(/DPIA/)
    const t = await laadSessie(nieuweStore(), 'trainer.u12a@racone.test', niets, niets)
    expect(t.soort).toBe('ok')
  })
})
