import { LIJSTEN, type Item, type LijstSleutel, type Lijstdefinitie } from './schema'

// Opslaglaag: SharePoint (via Microsoft Graph) of demo (in de browser).
export interface Store {
  soort: 'sharepoint' | 'demo'
  alle(lijst: LijstSleutel): Promise<Item[]>
  maak(lijst: LijstSleutel, velden: Record<string, unknown>): Promise<Item>
  wijzig(lijst: LijstSleutel, id: string, velden: Record<string, unknown>): Promise<void>
  verwijder(lijst: LijstSleutel, id: string): Promise<void>
  /** Veel items in één keer toevoegen en wijzigen (één schrijfactie) */
  bulk(lijst: LijstSleutel, nieuw: Record<string, unknown>[], wijzigingen: { id: string; velden: Record<string, unknown> }[]): Promise<number>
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

// Bewaart elke "lijst" als JSON-bestand in een map van een SharePoint-
// documentbibliotheek (via Microsoft Graph):
//   <map>/Gegevens/RO_Teams.json, ...   <map>/Medisch/RO_Blessures.json
// Schrijven gebeurt met If-Match (eTag): bewerkten twee mensen tegelijk,
// dan wordt opnieuw gelezen en opnieuw toegepast. SharePoint bewaart van
// elk bestand de versiegeschiedenis.

const GRAPH = 'https://graph.microsoft.com/v1.0'

type Fetch = typeof fetch
type Bestand = { volgende: number; items: Item[] }
type Fout = Error & { status?: number }

export type MapLocatie = {
  host: string // dikaioma.sharepoint.com
  site: string // /sites/RacingWaregem
  map: string // Algemeen/Soccer app (in de standaard documentbibliotheek)
  submappen: Record<'hoofd' | 'medisch', string>
}

const pad = (...delen: string[]) =>
  delen
    .join('/')
    .split('/')
    .filter(Boolean)
    .map(encodeURIComponent)
    .join('/')

export class GraphStore implements Store {
  soort = 'sharepoint' as const
  private drive: Promise<string> | null = null
  private cache = new Map<string, { eTag: string; data: Bestand }>()

  constructor(
    private token: () => Promise<string>,
    private plaats: MapLocatie,
    private doFetch: Fetch = fetch.bind(globalThis),
  ) {}

  private async vraag(url: string, init: RequestInit = {}): Promise<Response> {
    const res = await this.doFetch(url.startsWith('http') ? url : GRAPH + url, {
      ...init,
      headers: {
        Authorization: `Bearer ${await this.token()}`,
        ...(init.headers ?? {}),
      },
    })
    if (res.status === 401 || res.status === 403) throw new GeenToegangFout(url)
    if (!res.ok && res.status !== 412) {
      const tekst = await res.text().catch(() => '')
      const fout: Fout = new Error(`SharePoint antwoordde ${res.status}: ${tekst.slice(0, 300)}`)
      fout.status = res.status
      throw fout
    }
    return res
  }

  /** id van de standaard documentbibliotheek van de site */
  private driveId(): Promise<string> {
    if (!this.drive) {
      this.drive = this.vraag(`/sites/${this.plaats.host}:${this.plaats.site}:/drive?$select=id`)
        .then((r) => r.json() as Promise<{ id: string }>)
        .then((d) => d.id)
      this.drive.catch(() => (this.drive = null))
    }
    return this.drive
  }

  private bestandPad(lijst: LijstSleutel) {
    const def = LIJSTEN[lijst]
    return pad(this.plaats.map, this.plaats.submappen[def.site], `${def.naam}.json`)
  }

  private async url(relatief: string) {
    return `/drives/${await this.driveId()}/root:/${relatief}`
  }

  /** Leest een bestand; gebruikt de cache als het niet veranderd is */
  private async lees(lijst: LijstSleutel): Promise<{ eTag: string; data: Bestand }> {
    const p = this.bestandPad(lijst)
    let meta: { eTag: string; '@microsoft.graph.downloadUrl'?: string }
    try {
      meta = await (await this.vraag(await this.url(p))).json()
    } catch (e) {
      // Niet gevonden: bestaat niet, of de map is voor deze persoon niet zichtbaar
      if ((e as Fout).status === 404 && LIJSTEN[lijst].site === 'hoofd') {
        if (!(await this.mapZichtbaar())) throw new GeenToegangFout(this.plaats.map)
        // Later toegevoegde lijst: nog leeg, het bestand komt bij de eerste schrijfactie
        if ((LIJSTEN[lijst] as Lijstdefinitie).later) return { eTag: '', data: { volgende: 1, items: [] } }
      }
      throw e
    }
    const bewaard = this.cache.get(p)
    if (bewaard && bewaard.eTag === meta.eTag) return structuredClone(bewaard)
    const inhoud = meta['@microsoft.graph.downloadUrl']
      ? await this.doFetch(meta['@microsoft.graph.downloadUrl'])
      : await this.vraag(`${await this.url(p)}:/content`)
    if (!inhoud.ok) throw new Error(`Bestand ${p} kon niet gelezen worden (${inhoud.status})`)
    const data = leesBestand(await inhoud.text())
    this.cache.set(p, { eTag: meta.eTag, data })
    return structuredClone({ eTag: meta.eTag, data })
  }

  private async mapZichtbaar(): Promise<boolean> {
    try {
      await this.vraag(`${await this.url(pad(this.plaats.map))}?$select=id`)
      return true
    } catch {
      return false
    }
  }

  /** Lezen, aanpassen en terugschrijven; opnieuw bij gelijktijdige wijziging */
  private async bewerk<T>(lijst: LijstSleutel, f: (d: Bestand) => T): Promise<T> {
    const p = this.bestandPad(lijst)
    for (let poging = 0; poging < 5; poging++) {
      const { eTag, data } = await this.lees(lijst)
      const uit = f(data)
      // Nieuw bestand (eTag leeg): aanmaken, maar niet als iemand anders het intussen deed
      const res = await this.vraag(`${await this.url(p)}:/content${eTag ? '' : '?@microsoft.graph.conflictBehavior=fail'}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...(eTag ? { 'If-Match': eTag } : {}) },
        body: JSON.stringify(data),
      }).catch((e: Fout) => {
        if (e.status === 409) return new Response(null, { status: 412 })
        throw e
      })
      if (res.status === 412) {
        this.cache.delete(p)
        continue
      }
      const nieuw = (await res.json()) as { eTag: string }
      this.cache.set(p, { eTag: nieuw.eTag, data: structuredClone(data) })
      return uit
    }
    throw new Error('Iemand anders past dezelfde gegevens aan. Probeer opnieuw.')
  }

  async alle(lijst: LijstSleutel): Promise<Item[]> {
    return (await this.lees(lijst)).data.items
  }

  async maak(lijst: LijstSleutel, velden: Record<string, unknown>): Promise<Item> {
    return this.bewerk(lijst, (d) => {
      const item: Item = { ...zonderLeeg(velden), id: String(d.volgende++), Created: new Date().toISOString() }
      d.items.push(item)
      return structuredClone(item)
    })
  }

  async wijzig(lijst: LijstSleutel, id: string, velden: Record<string, unknown>): Promise<void> {
    await this.bewerk(lijst, (d) => {
      const item = d.items.find((i) => i.id === id)
      if (!item) throw new Error('Item niet gevonden (misschien door iemand anders verwijderd).')
      Object.assign(item, velden, { Modified: new Date().toISOString() })
    })
  }

  async verwijder(lijst: LijstSleutel, id: string): Promise<void> {
    await this.bewerk(lijst, (d) => {
      d.items = d.items.filter((i) => i.id !== id)
    })
  }

  async bulk(lijst: LijstSleutel, nieuw: Record<string, unknown>[], wijzigingen: { id: string; velden: Record<string, unknown> }[]): Promise<number> {
    return this.bewerk(lijst, (d) => pasBulkToe(d.items, nieuw, wijzigingen, () => String(d.volgende++)))
  }

  async ontbrekend(): Promise<LijstSleutel[]> {
    const uit: LijstSleutel[] = []
    for (const sleutel of Object.keys(LIJSTEN) as LijstSleutel[]) {
      if ((LIJSTEN[sleutel] as Lijstdefinitie).later) continue
      try {
        await this.vraag(`${await this.url(this.bestandPad(sleutel))}?$select=id`)
      } catch (e) {
        if ((e as Fout).status === 404) uit.push(sleutel)
        else if (!(e instanceof GeenToegangFout)) throw e
      }
    }
    return uit
  }

  private async zorgVoorMap(naam: string) {
    try {
      await this.vraag(`${await this.url(pad(this.plaats.map, naam))}?$select=id`)
    } catch (e) {
      if ((e as Fout).status !== 404) throw e
      await this.vraag(`${await this.url(pad(this.plaats.map))}:/children`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: naam, folder: {}, '@microsoft.graph.conflictBehavior': 'fail' }),
      })
    }
  }

  async inrichten(lijst: LijstSleutel): Promise<void> {
    await this.zorgVoorMap(this.plaats.submappen[LIJSTEN[lijst].site])
    const leeg: Bestand = { volgende: 1, items: [] }
    await this.vraag(`${await this.url(this.bestandPad(lijst))}:/content?@microsoft.graph.conflictBehavior=fail`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(leeg),
    })
  }
}

function leesBestand(tekst: string): Bestand {
  const d = JSON.parse(tekst || '{}') as Partial<Bestand>
  const items = Array.isArray(d.items) ? d.items : []
  const hoogste = Math.max(0, ...items.map((i) => Number(i.id) || 0))
  return { volgende: Math.max(Number(d.volgende) || 1, hoogste + 1), items }
}

// Lege velden niet meesturen bij aanmaken (SharePoint weigert soms null)
function zonderLeeg(v: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(v).filter(([, w]) => w !== null && w !== undefined && w !== ''))
}

// ------------------------------------------------------------------- Demo

const DEMO_SLEUTEL = 'racone-demo-v11'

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
  async bulk(lijst: LijstSleutel, nieuw: Record<string, unknown>[], wijzigingen: { id: string; velden: Record<string, unknown> }[]) {
    const n = pasBulkToe((this.data[lijst] ??= []), nieuw, wijzigingen, () => String(this.teller++))
    this.bewaar()
    return n
  }
  async ontbrekend() {
    return (Object.keys(LIJSTEN) as LijstSleutel[]).filter((k) => !this.data[k])
  }
  async inrichten(lijst: LijstSleutel) {
    this.data[lijst] ??= []
    this.bewaar()
  }
}

function pasBulkToe(items: Item[], nieuw: Record<string, unknown>[], wijzigingen: { id: string; velden: Record<string, unknown> }[], id: () => string) {
  const nu = new Date().toISOString()
  for (const w of wijzigingen) {
    const item = items.find((i) => i.id === w.id)
    if (item) Object.assign(item, w.velden, { Modified: nu })
  }
  for (const v of nieuw) items.push({ ...zonderLeeg(v), id: id(), Created: nu })
  return nieuw.length + wijzigingen.length
}
