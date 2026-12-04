import { LIJSTEN, type Item, type LijstSleutel, type Lijstdefinitie } from './schema'

// Opslaglaag: SharePoint (via Microsoft Graph) of demo (in de browser).
export interface Store {
  soort: 'sharepoint' | 'demo'
  alle(lijst: LijstSleutel): Promise<Item[]>
  maak(lijst: LijstSleutel, velden: Record<string, unknown>): Promise<Item>
  wijzig(lijst: LijstSleutel, id: string, velden: Record<string, unknown>): Promise<void>
  verwijder(lijst: LijstSleutel, id: string): Promise<void>
  /** Welke lijsten ontbreken nog (per site) */
  ontbrekend(): Promise<LijstSleutel[]>
  /** Lijst aanmaken met kolommen */
  inrichten(lijst: LijstSleutel): Promise<void>
}

export class GeenToegangFout extends Error {
  constructor(public lijst: string) {
    super(`Geen toegang tot ${lijst}`)
  }
}

// ------------------------------------------------------------------ Graph

const GRAPH = 'https://graph.microsoft.com/v1.0'

type Fetch = typeof fetch

export class GraphStore implements Store {
  soort = 'sharepoint' as const
  private siteIds = new Map<string, Promise<string>>()

  constructor(
    private token: () => Promise<string>,
    private host: string,
    private sites: { hoofd: string; medisch: string },
    private doFetch: Fetch = fetch.bind(globalThis),
  ) {}

  private async vraag<T>(url: string, init: RequestInit = {}): Promise<T> {
    const res = await this.doFetch(url.startsWith('http') ? url : GRAPH + url, {
      ...init,
      headers: {
        Authorization: `Bearer ${await this.token()}`,
        'Content-Type': 'application/json',
        Prefer: 'HonorNonIndexedQueriesWarningMayFailRandomly',
        ...(init.headers ?? {}),
      },
    })
    if (res.status === 401 || res.status === 403) throw new GeenToegangFout(url)
    if (!res.ok) {
      const tekst = await res.text().catch(() => '')
      const fout = new Error(`SharePoint antwoordde ${res.status}: ${tekst.slice(0, 300)}`)
      ;(fout as Error & { status?: number }).status = res.status
      throw fout
    }
    if (res.status === 204) return undefined as T
    return (await res.json()) as T
  }

  private site(def: Lijstdefinitie): Promise<string> {
    const pad = this.sites[def.site]
    let p = this.siteIds.get(pad)
    if (!p) {
      p = this.vraag<{ id: string }>(`/sites/${this.host}:${pad}`).then((s) => s.id)
      p.catch(() => this.siteIds.delete(pad))
      this.siteIds.set(pad, p)
    }
    return p
  }

  private async lijstUrl(lijst: LijstSleutel): Promise<string> {
    const def = LIJSTEN[lijst]
    return `/sites/${await this.site(def)}/lists/${encodeURIComponent(def.naam)}`
  }

  async alle(lijst: LijstSleutel): Promise<Item[]> {
    const uit: Item[] = []
    let url: string | undefined = `${await this.lijstUrl(lijst)}/items?$expand=fields&$top=999`
    while (url) {
      const pagina: { value: { id: string; fields: Record<string, unknown> }[]; '@odata.nextLink'?: string } =
        await this.vraag(url)
      for (const i of pagina.value) uit.push({ ...i.fields, id: i.id })
      url = pagina['@odata.nextLink']
    }
    return uit
  }

  async maak(lijst: LijstSleutel, velden: Record<string, unknown>): Promise<Item> {
    const res = await this.vraag<{ id: string; fields: Record<string, unknown> }>(
      `${await this.lijstUrl(lijst)}/items`,
      { method: 'POST', body: JSON.stringify({ fields: zonderLeeg(velden) }) },
    )
    return { ...res.fields, id: res.id }
  }

  async wijzig(lijst: LijstSleutel, id: string, velden: Record<string, unknown>): Promise<void> {
    await this.vraag(`${await this.lijstUrl(lijst)}/items/${id}/fields`, {
      method: 'PATCH',
      body: JSON.stringify(velden),
    })
  }

  async verwijder(lijst: LijstSleutel, id: string): Promise<void> {
    await this.vraag(`${await this.lijstUrl(lijst)}/items/${id}`, { method: 'DELETE' })
  }

  async ontbrekend(): Promise<LijstSleutel[]> {
    const uit: LijstSleutel[] = []
    for (const sleutel of Object.keys(LIJSTEN) as LijstSleutel[]) {
      try {
        await this.vraag(`${await this.lijstUrl(sleutel)}?$select=id`)
      } catch (e) {
        if ((e as { status?: number }).status === 404) uit.push(sleutel)
        else if (!(e instanceof GeenToegangFout)) throw e
      }
    }
    return uit
  }

  async inrichten(lijst: LijstSleutel): Promise<void> {
    const def = LIJSTEN[lijst]
    const kolommen = Object.entries(def.kolommen).map(([naam, type]) => ({
      name: naam,
      ...(type === 'tekst' ? { text: {} } : {}),
      ...(type === 'lang' ? { text: { allowMultipleLines: true, linesForEditing: 6 } } : {}),
      ...(type === 'getal' ? { number: {} } : {}),
      ...(type === 'janee' ? { boolean: {} } : {}),
    }))
    await this.vraag(`/sites/${await this.site(def)}/lists`, {
      method: 'POST',
      body: JSON.stringify({
        displayName: def.naam,
        description: def.omschrijving,
        columns: kolommen,
        list: { template: 'genericList' },
      }),
    })
  }
}

// Lege velden niet meesturen bij aanmaken (SharePoint weigert soms null)
function zonderLeeg(v: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(v).filter(([, w]) => w !== null && w !== undefined && w !== ''))
}

// ------------------------------------------------------------------- Demo

const DEMO_SLEUTEL = 'racone-demo-v1'

type DemoData = Record<string, Item[]>

// Bewaart alles in localStorage van deze browser. Enkel fictieve gegevens.
export class DemoStore implements Store {
  soort = 'demo' as const
  private data: DemoData
  private teller: number

  constructor(startgegevens: () => DemoData, private opslag: Storage | null = globalThis.localStorage ?? null) {
    const bewaard = this.opslag?.getItem(DEMO_SLEUTEL)
    this.data = bewaard ? (JSON.parse(bewaard) as DemoData) : startgegevens()
    this.teller =
      Math.max(0, ...Object.values(this.data).flatMap((l) => l.map((i) => Number(i.id) || 0))) + 1
    this.bewaar()
  }

  private bewaar() {
    this.opslag?.setItem(DEMO_SLEUTEL, JSON.stringify(this.data))
  }

  static wissen() {
    globalThis.localStorage?.removeItem(DEMO_SLEUTEL)
  }

  async alle(lijst: LijstSleutel) {
    return structuredClone(this.data[lijst] ?? [])
  }
  async maak(lijst: LijstSleutel, velden: Record<string, unknown>) {
    const item: Item = { ...zonderLeeg(velden), id: String(this.teller++), Created: new Date().toISOString() }
    ;(this.data[lijst] ??= []).push(item)
    this.bewaar()
    return structuredClone(item)
  }
  async wijzig(lijst: LijstSleutel, id: string, velden: Record<string, unknown>) {
    const item = (this.data[lijst] ?? []).find((i) => i.id === id)
    if (!item) throw new Error('Item niet gevonden')
    Object.assign(item, velden)
    this.bewaar()
  }
  async verwijder(lijst: LijstSleutel, id: string) {
    this.data[lijst] = (this.data[lijst] ?? []).filter((i) => i.id !== id)
    this.bewaar()
  }
  async ontbrekend() {
    return (Object.keys(LIJSTEN) as LijstSleutel[]).filter((k) => !this.data[k])
  }
  async inrichten(lijst: LijstSleutel) {
    this.data[lijst] ??= []
    this.bewaar()
  }
}
