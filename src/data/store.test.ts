import { describe, expect, it, vi } from 'vitest'
import { DemoStore, GeenToegangFout, GraphStore, backupInfo, backupVergelijking, vergelijkBackup } from './store'

function antwoord(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), { status })
}

function nepGraph(routes: (url: string, init: RequestInit) => Response | undefined) {
  const oproepen: { url: string; init: RequestInit }[] = []
  const f = vi.fn(async (url: string | URL | Request, init: RequestInit = {}) => {
    const u = decodeURIComponent(String(url))
    oproepen.push({ url: u, init })
    if (u.endsWith('/sites/club.sharepoint.com:/sites/Club:/drive?$select=id')) return antwoord(200, { id: 'D' })
    return routes(u, init) ?? antwoord(404, { error: { code: 'itemNotFound' } })
  })
  const store = new GraphStore(
    async () => 'TOKEN',
    { host: 'club.sharepoint.com', locaties: {
      hoofd: { site: '/sites/Club', map: 'Algemeen/Soccer app', submap: 'Gegevens' },
      medisch: { site: '/sites/Club', map: 'Algemeen/Soccer app', submap: 'Medisch' },
      sportief: { site: '/sites/Club', map: 'Algemeen/Soccer app', submap: 'Sportief' },
      financieel: { site: '/sites/Club', map: 'Algemeen/Soccer app', submap: 'Financieel' },
    } },
    f as unknown as typeof fetch,
  )
  return { store, oproepen }
}

const BASIS = '/drives/D/root:/Algemeen/Soccer app'

/** Nagebootste documentbibliotheek: bestanden met eTag */
function bibliotheek(bestanden: Record<string, unknown>) {
  const inhoud = new Map(Object.entries(bestanden).map(([k, v]) => [k, JSON.stringify(v)]))
  const etag = new Map([...inhoud.keys()].map((k) => [k, 'e1']))
  let versie = 1
  let conflict = 0
  const route = (url: string, init: RequestInit): Response | undefined => {
    if (url.startsWith('https://download/')) return new Response(inhoud.get(url.slice(17)) ?? '', { status: 200 })
    const m = /root:\/Algemeen\/Soccer app\/(.+?)(:\/content.*|\?.*)?$/.exec(url)
    if (!m) return
    const naam = m[1]
    if (m[2]?.startsWith(':/content') && init.method === 'PUT') {
      const h = init.headers as Record<string, string>
      if (h['If-Match'] && conflict > 0) {
        conflict--
        etag.set(naam, `e${++versie}`)
        return antwoord(412)
      }
      if (h['If-Match'] && h['If-Match'] !== etag.get(naam)) return antwoord(412)
      if (url.includes('conflictBehavior=fail') && inhoud.has(naam)) return antwoord(409)
      inhoud.set(naam, String(init.body))
      etag.set(naam, `e${++versie}`)
      return antwoord(200, { eTag: etag.get(naam) })
    }
    if (inhoud.has(naam)) return antwoord(200, { id: naam, eTag: etag.get(naam), '@microsoft.graph.downloadUrl': `https://download/${naam}` })
  }
  return { route, inhoud, conflictBijVolgendeSchrijf: (n = 1) => (conflict = n) }
}

describe('GraphStore (bestanden in een SharePoint-map)', () => {
  it('leest het bestand van de lijst, met token, en gebruikt de cache bij gelijke eTag', async () => {
    const b = bibliotheek({ 'Gegevens/RO_Teams.json': { volgende: 3, items: [{ id: '1', Title: 'U12 A' }, { id: '2', Title: 'U13 A' }] } })
    const { store, oproepen } = nepGraph(b.route)
    const items = await store.alle('teams')
    expect(items.map((i) => i.Title)).toEqual(['U12 A', 'U13 A'])
    expect(oproepen.find((o) => o.url.includes('RO_Teams'))!.url).toContain(`${BASIS}/Gegevens/RO_Teams.json`)
    expect((oproepen[0].init.headers as Record<string, string>).Authorization).toBe('Bearer TOKEN')
    const downloads = () => oproepen.filter((o) => o.url.startsWith('https://download/')).length
    await store.alle('teams')
    expect(downloads()).toBe(1)
  })

  it('medische gegevens staan in de submap Medisch', async () => {
    const b = bibliotheek({ 'Medisch/RO_Blessures.json': { volgende: 1, items: [] } })
    const { store, oproepen } = nepGraph(b.route)
    await store.alle('blessures')
    expect(oproepen.some((o) => o.url.includes(`${BASIS}/Medisch/RO_Blessures.json`))).toBe(true)
  })

  it('maakt, wijzigt en verwijdert met If-Match', async () => {
    const b = bibliotheek({ 'Gegevens/RO_Personen.json': { volgende: 1, items: [] } })
    const { store, oproepen } = nepGraph(b.route)
    const item = await store.maak('personen', { Title: 'x', Email: '', Telefoon: null })
    expect(item.id).toBe('1')
    expect(item.Email).toBeUndefined()
    const put = oproepen.find((o) => o.init.method === 'PUT')!
    expect((put.init.headers as Record<string, string>)['If-Match']).toBe('e1')
    await store.wijzig('personen', '1', { Gearchiveerd: true })
    await store.maak('personen', { Title: 'y' })
    await store.verwijder('personen', '1')
    const opgeslagen = JSON.parse(b.inhoud.get('Gegevens/RO_Personen.json')!)
    expect(opgeslagen.items.map((i: { id: string }) => i.id)).toEqual(['2'])
    expect(opgeslagen.volgende).toBe(3)
  })

  it('probeert opnieuw als iemand anders tegelijk schreef', async () => {
    const b = bibliotheek({ 'Gegevens/RO_Teams.json': { volgende: 1, items: [] } })
    const { store } = nepGraph(b.route)
    b.conflictBijVolgendeSchrijf(2)
    await store.maak('teams', { Title: 'U12 A' })
    expect(JSON.parse(b.inhoud.get('Gegevens/RO_Teams.json')!).items).toHaveLength(1)
  })

  it('403 wordt GeenToegangFout; onzichtbare map ook', async () => {
    const { store } = nepGraph(() => antwoord(403))
    await expect(store.alle('personen')).rejects.toBeInstanceOf(GeenToegangFout)
    const { store: zonderMap } = nepGraph(() => undefined)
    await expect(zonderMap.alle('personen')).rejects.toBeInstanceOf(GeenToegangFout)
  })

  it('ontbrekend bestand in een zichtbare map geeft 404 (inrichten nodig)', async () => {
    const b = bibliotheek({})
    const { store } = nepGraph((u, i) => (u.endsWith(`${BASIS}?$select=id`) ? antwoord(200, { id: 'map' }) : b.route(u, i)))
    await expect(store.alle('personen')).rejects.toMatchObject({ status: 404 })
  })

  it('later toegevoegde lijst: leeg zolang het bestand ontbreekt, aangemaakt bij eerste schrijfactie', async () => {
    const b = bibliotheek({})
    const { store, oproepen } = nepGraph((u, i) => (u.endsWith(`${BASIS}?$select=id`) ? antwoord(200, { id: 'map' }) : b.route(u, i)))
    expect(await store.alle('activiteiten')).toEqual([])
    const item = await store.maak('activiteiten', { Title: 'Training U12 A' })
    expect(item.id).toBe('1')
    const put = oproepen.find((o) => o.init.method === 'PUT')!
    expect(put.url).toContain('conflictBehavior=fail')
    expect((put.init.headers as Record<string, string>)['If-Match']).toBeUndefined()
    expect(JSON.parse(b.inhoud.get('Gegevens/RO_Activiteiten.json')!).items).toHaveLength(1)
    expect(await store.ontbrekend()).not.toContain('activiteiten')
  })

  it('scouting en rekrutering in een eigen map Sportief, die bij de eerste schrijfactie gemaakt wordt', async () => {
    const b = bibliotheek({})
    const mappen: string[] = []
    const { store } = nepGraph((u, i) => {
      if (u.endsWith(`${BASIS}?$select=id`)) return antwoord(200, { id: 'map' })
      if (u.endsWith(`${BASIS}:/children`) && i.method === 'POST') {
        mappen.push(JSON.parse(String(i.body)).name)
        return antwoord(201, {})
      }
      return b.route(u, i)
    })
    expect(await store.alle('scoutspelers')).toEqual([])
    await store.maak('scoutspelers', { Title: 'Fictief' })
    expect(mappen).toEqual(['Sportief'])
    expect(JSON.parse(b.inhoud.get('Sportief/RO_ScoutingSpelers.json')!).items).toHaveLength(1)
  })

  it('map Sportief bestaat maar is niet zichtbaar: geen toegang', async () => {
    const { store } = nepGraph((u, i) => {
      if (u.endsWith(`${BASIS}?$select=id`)) return antwoord(200, { id: 'map' })
      if (u.endsWith(`${BASIS}:/children`) && i.method === 'POST') return antwoord(409, {})
    })
    await expect(store.maak('rekrutering', { Title: 'x' })).rejects.toBeInstanceOf(GeenToegangFout)
  })

  it('inrichten maakt submappen en lege bestanden; ontbrekend wordt leeg', async () => {
    const b = bibliotheek({})
    const mappen = new Set<string>()
    const { store, oproepen } = nepGraph((u, i) => {
      if (u.endsWith(':/children') && i.method === 'POST') {
        mappen.add(JSON.parse(String(i.body)).name)
        return antwoord(201, {})
      }
      const m = /Soccer app\/(Gegevens|Medisch)\?\$select=id$/.exec(u)
      if (m) return mappen.has(m[1]) ? antwoord(200, { id: m[1] }) : antwoord(404)
      return b.route(u, i)
    })
    const ontbrekend = await store.ontbrekend()
    expect(ontbrekend).toHaveLength(12)
    for (const l of ontbrekend) await store.inrichten(l)
    expect([...mappen].sort()).toEqual(['Gegevens', 'Medisch'])
    expect(oproepen.filter((o) => o.url.endsWith(':/children')).length).toBe(2)
    expect(await store.ontbrekend()).toEqual([])
    expect(await store.alle('modules')).toEqual([])
    expect(b.inhoud.has('Medisch/RO_Blessures.json')).toBe(true)
  })
})

describe('GraphStore.vulLeeg (gegevens uit de proefomgeving)', () => {
  it('vult een lege lijst met dezelfde ids en overschrijft nooit bestaande items', async () => {
    const b = bibliotheek({ 'Gegevens/RO_Teams.json': { volgende: 1, items: [] } })
    const { store } = nepGraph(b.route)
    expect(await store.vulLeeg('teams', [{ id: '7', Title: 'U12 A' }, { id: '3', Title: 'U9 B' }])).toBe(true)
    const bestand = JSON.parse(b.inhoud.get('Gegevens/RO_Teams.json')!)
    expect(bestand.items.map((i: { id: string }) => i.id)).toEqual(['7', '3'])
    expect(bestand.volgende).toBe(8)
    expect(await store.vulLeeg('teams', [{ id: '1', Title: 'Ander' }])).toBe(false)
    expect((await store.alle('teams')).map((i) => i.Title)).toEqual(['U12 A', 'U9 B'])
    expect((await store.maak('teams', { Title: 'Nieuw' })).id).toBe('8')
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

describe('back-up terugzetten', () => {
  const tekst = JSON.stringify({ app: 'racone', versie: 1, sleutel: 'proef', gemaakt: '2026-12-13T09:41:00.000Z', data: { personen: [{ id: '1' }, { id: '2' }], teams: [{ id: '3' }], leeg: [] } })

  it('vat een back-up samen', () => {
    expect(backupInfo(tekst)).toEqual({ gemaakt: '2026-12-13T09:41:00.000Z', items: 3, lijsten: 2 })
    expect(backupInfo('geen json')).toBeNull()
    expect(backupVergelijking(tekst, 1)).toMatch(/bevat 3 items in 2 lijsten\. Nu staan er 1 items/)
  })

  it('meldt te weinig opslagruimte en laat de gegevens staan', () => {
    const bewaard = new Map<string, string>([['proef', 'oud']])
    const vol = {
      getItem: (k: string) => bewaard.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (v.length > 10) throw new DOMException('vol', 'QuotaExceededError')
        bewaard.set(k, v)
      },
    } as unknown as Storage
    expect(DemoStore.terugzetten(tekst, 'proef', vol)).toMatch(/niet genoeg opslagruimte/)
    expect(bewaard.get('proef')).toBe('oud')
  })
})

describe('back-up vergelijken', () => {
  it('toont per lijst wat enkel in het bestand, enkel hier of anders is', () => {
    const backup = { personen: [{ id: '1', Title: 'A' }, { id: '2', Title: 'B' }, { id: '3', Title: 'C' }], teams: [{ id: '9' }] }
    const hier = { personen: [{ id: '1', Title: 'A' }, { id: '2', Title: 'B2' }, { id: '4', Title: 'D' }], teams: [{ id: '9' }] }
    expect(vergelijkBackup(backup, hier)).toEqual([{ lijst: 'personen', inBackup: 3, hier: 3, enkelInBackup: 1, enkelHier: 1, anders: 1 }])
    expect(vergelijkBackup(hier, hier)).toEqual([])
  })
})
