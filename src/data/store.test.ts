import { describe, expect, it, vi } from 'vitest'
import { DemoStore, GeenToegangFout, GraphStore } from './store'

function antwoord(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), { status })
}

function nepGraph(routes: (url: string, init: RequestInit) => Response) {
  const oproepen: { url: string; init: RequestInit }[] = []
  const f = vi.fn(async (url: string | URL | Request, init: RequestInit = {}) => {
    oproepen.push({ url: String(url), init })
    return routes(String(url), init)
  })
  const store = new GraphStore(async () => 'TOKEN', 'club.sharepoint.com', { hoofd: '/sites/racone', medisch: '/sites/racone-medisch' }, f as unknown as typeof fetch)
  return { store, oproepen }
}

describe('GraphStore', () => {
  it('zoekt de site op, leest alle pagina\'s en zet het token', async () => {
    const { store, oproepen } = nepGraph((url) => {
      if (url.endsWith('/sites/club.sharepoint.com:/sites/racone')) return antwoord(200, { id: 'SITE1' })
      if (url.includes('/sites/SITE1/lists/RO_Teams/items?'))
        return antwoord(200, { value: [{ id: '1', fields: { Title: 'U12 A' } }], '@odata.nextLink': 'https://graph.microsoft.com/v1.0/volgende' })
      if (url.endsWith('/volgende')) return antwoord(200, { value: [{ id: '2', fields: { Title: 'U13 A' } }] })
      return antwoord(500)
    })
    const items = await store.alle('teams')
    expect(items.map((i) => i.Title)).toEqual(['U12 A', 'U13 A'])
    expect(items[0].id).toBe('1')
    expect((oproepen[1].init.headers as Record<string, string>).Authorization).toBe('Bearer TOKEN')
    await store.alle('teams')
    // site-id wordt onthouden
    expect(oproepen.filter((o) => o.url.includes(':/sites/racone')).length).toBe(1)
  })

  it('medische lijsten gaan naar de medische site', async () => {
    const { store, oproepen } = nepGraph((url) => {
      if (url.endsWith(':/sites/racone-medisch')) return antwoord(200, { id: 'MED' })
      return antwoord(200, { value: [] })
    })
    await store.alle('blessures')
    expect(oproepen[1].url).toContain('/sites/MED/lists/RO_Blessures/items')
  })

  it('maakt items zonder lege velden en wijzigt via fields', async () => {
    const { store, oproepen } = nepGraph((url, init) => {
      if (url.includes(':/sites/')) return antwoord(200, { id: 'S' })
      if (init.method === 'POST') return antwoord(201, { id: '9', fields: { Title: 'x' } })
      return antwoord(200, {})
    })
    const item = await store.maak('personen', { Title: 'x', Email: '', Telefoon: null })
    expect(item.id).toBe('9')
    expect(JSON.parse(String(oproepen[1].init.body))).toEqual({ fields: { Title: 'x' } })
    await store.wijzig('personen', '9', { Gearchiveerd: true })
    expect(oproepen[2].url).toMatch(/items\/9\/fields$/)
    expect(oproepen[2].init.method).toBe('PATCH')
  })

  it('403 wordt GeenToegangFout', async () => {
    const { store } = nepGraph(() => antwoord(403))
    await expect(store.alle('personen')).rejects.toBeInstanceOf(GeenToegangFout)
  })

  it('ontbrekend geeft lijsten die 404 antwoorden', async () => {
    const { store } = nepGraph((url) => {
      if (url.includes(':/sites/')) return antwoord(200, { id: 'S' })
      if (url.includes('RO_Teams') || url.includes('RO_Blessures')) return antwoord(404, { error: {} })
      return antwoord(200, { id: 'L' })
    })
    expect(await store.ontbrekend()).toEqual(['teams', 'blessures'])
  })

  it('inrichten maakt een lijst met de juiste kolomtypes', async () => {
    const { store, oproepen } = nepGraph((url) => (url.includes(':/sites/') ? antwoord(200, { id: 'S' }) : antwoord(201, {})))
    await store.inrichten('teams')
    const body = JSON.parse(String(oproepen[1].init.body))
    expect(body.displayName).toBe('RO_Teams')
    expect(body.list.template).toBe('genericList')
    expect(body.columns).toContainEqual({ name: 'Actief', boolean: {} })
    expect(body.columns).toContainEqual({ name: 'SeizoenId', text: {} })
  })
})

describe('DemoStore', () => {
  it('bewaart in de opslag en geeft unieke ids', async () => {
    const geheugen = new Map<string, string>()
    const opslag = {
      getItem: (k: string) => geheugen.get(k) ?? null,
      setItem: (k: string, v: string) => void geheugen.set(k, v),
    } as unknown as Storage
    const a = new DemoStore(() => ({ teams: [{ id: '5', Title: 'U12' }] }), opslag)
    const n = await a.maak('teams', { Title: 'U13' })
    expect(n.id).toBe('6')
    await a.wijzig('teams', '6', { Title: 'U14' })
    const b = new DemoStore(() => ({}), opslag)
    expect((await b.alle('teams')).map((t) => t.Title)).toEqual(['U12', 'U14'])
    await b.verwijder('teams', '5')
    expect((await b.alle('teams')).length).toBe(1)
    expect(await b.ontbrekend()).toContain('personen')
  })
})
