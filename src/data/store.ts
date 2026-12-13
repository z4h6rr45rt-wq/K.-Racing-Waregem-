import { LIJSTEN, type Item, type LijstSleutel, type Lijstdefinitie, type Site } from './schema'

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
  /** Items met hun id overnemen (gegevens uit de proefomgeving), enkel in een lege lijst; true als ze overgenomen zijn */
  vulLeeg(lijst: LijstSleutel, items: Item[]): Promise<boolean>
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

/** Waar een soort gegevens staat: site, map in de standaard documentbibliotheek, submap */
export type Locatie = {
  site: string // /sites/RacingWaregem
  map: string // Algemeen/Soccer app
  submap: string // Gegevens
}
export type MapLocatie = {
  host: string // dikaioma.sharepoint.com
  /** per soort gegevens: hoofd (Gegevens), medisch en sportief kunnen in een eigen, strenger afgeschermde site staan */
  locaties: Record<Site, Locatie>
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
  private drives = new Map<string, Promise<string>>()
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

  /** id van de standaard documentbibliotheek van een site */
  private driveId(site: string): Promise<string> {
    let d = this.drives.get(site)
    if (!d) {
      d = this.vraag(`/sites/${this.plaats.host}:${site}:/drive?$select=id`)
        .then((r) => r.json() as Promise<{ id: string }>)
        .then((x) => x.id)
      d.catch(() => this.drives.delete(site))
      this.drives.set(site, d)
    }
    return d
  }

  private locatie(lijst: LijstSleutel): Locatie {
    return this.plaats.locaties[LIJSTEN[lijst].site]
  }

  private bestandPad(lijst: LijstSleutel) {
    const l = this.locatie(lijst)
    return pad(l.map, l.submap, `${LIJSTEN[lijst].naam}.json`)
  }

  private async url(l: Locatie, relatief: string) {
    return `/drives/${await this.driveId(l.site)}/root:/${relatief}`
  }

  /** Leest een bestand; gebruikt de cache als het niet veranderd is */
  private async lees(lijst: LijstSleutel): Promise<{ eTag: string; data: Bestand }> {
    const p = this.bestandPad(lijst)
    const l = this.locatie(lijst)
    const sleutel = `${l.site}|${p}`
    let meta: { eTag: string; '@microsoft.graph.downloadUrl'?: string }
    try {
      meta = await (await this.vraag(await this.url(l, p))).json()
    } catch (e) {
      // Niet gevonden: bestaat niet, of de map is voor deze persoon niet zichtbaar
      if ((e as Fout).status === 404 && (LIJSTEN[lijst].site === 'hoofd' || (LIJSTEN[lijst] as Lijstdefinitie).later)) {
        if (!(await this.mapZichtbaar(l))) throw new GeenToegangFout(l.map)
        // Later toegevoegde lijst: nog leeg, het bestand komt bij de eerste schrijfactie
        if ((LIJSTEN[lijst] as Lijstdefinitie).later) return { eTag: '', data: { volgende: 1, items: [] } }
      }
      throw e
    }
    const bewaard = this.cache.get(sleutel)
    if (bewaard && bewaard.eTag === meta.eTag) return structuredClone(bewaard)
    const inhoud = meta['@microsoft.graph.downloadUrl']
      ? await this.doFetch(meta['@microsoft.graph.downloadUrl'])
      : await this.vraag(`${await this.url(l, p)}:/content`)
    if (!inhoud.ok) throw new Error(`Bestand ${p} kon niet gelezen worden (${inhoud.status})`)
    const data = leesBestand(await inhoud.text())
    this.cache.set(sleutel, { eTag: meta.eTag, data })
    return structuredClone({ eTag: meta.eTag, data })
  }

  private async mapZichtbaar(l: Locatie): Promise<boolean> {
    try {
      await this.vraag(`${await this.url(l, pad(l.map))}?$select=id`)
      return true
    } catch {
      return false
    }
  }

  /** Lezen, aanpassen en terugschrijven; opnieuw bij gelijktijdige wijziging */
  private async bewerk<T>(lijst: LijstSleutel, f: (d: Bestand) => T): Promise<T> {
    const p = this.bestandPad(lijst)
    const l = this.locatie(lijst)
    const sleutel = `${l.site}|${p}`
    for (let poging = 0; poging < 5; poging++) {
      const { eTag, data } = await this.lees(lijst)
      const uit = f(data)
      // Later toegevoegde lijst in een nieuwe submap (bv. Sportief): eerst de map maken
      if (!eTag && LIJSTEN[lijst].site !== 'hoofd') await this.zorgVoorMap(l)
      // Nieuw bestand (eTag leeg): aanmaken, maar niet als iemand anders het intussen deed
      const res = await this.vraag(`${await this.url(l, p)}:/content${eTag ? '' : '?@microsoft.graph.conflictBehavior=fail'}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...(eTag ? { 'If-Match': eTag } : {}) },
        body: JSON.stringify(data),
      }).catch((e: Fout) => {
        if (e.status === 409) return new Response(null, { status: 412 })
        throw e
      })
      if (res.status === 412) {
        this.cache.delete(sleutel)
        continue
      }
      const nieuw = (await res.json()) as { eTag: string }
      this.cache.set(sleutel, { eTag: nieuw.eTag, data: structuredClone(data) })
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
        await this.vraag(`${await this.url(this.locatie(sleutel), this.bestandPad(sleutel))}?$select=id`)
      } catch (e) {
        if ((e as Fout).status === 404) uit.push(sleutel)
        else if (!(e instanceof GeenToegangFout)) throw e
      }
    }
    return uit
  }

  private async zorgVoorMap(l: Locatie) {
    try {
      await this.vraag(`${await this.url(l, pad(l.map, l.submap))}?$select=id`)
    } catch (e) {
      if ((e as Fout).status !== 404) throw e
      await this.vraag(`${await this.url(l, pad(l.map))}:/children`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: l.submap, folder: {}, '@microsoft.graph.conflictBehavior': 'fail' }),
      }).catch((f: Fout) => {
        // De map bestaat wel, maar is voor deze persoon niet zichtbaar
        if (f.status === 409) throw new GeenToegangFout(pad(l.map, l.submap))
        throw f
      })
    }
  }

  async vulLeeg(lijst: LijstSleutel, items: Item[]): Promise<boolean> {
    return this.bewerk(lijst, (d) => vulBestand(d, items))
  }

  async inrichten(lijst: LijstSleutel): Promise<void> {
    const l = this.locatie(lijst)
    await this.zorgVoorMap(l)
    const leeg: Bestand = { volgende: 1, items: [] }
    await this.vraag(`${await this.url(l, this.bestandPad(lijst))}:/content?@microsoft.graph.conflictBehavior=fail`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(leeg),
    })
  }
}

/** Lege lijst vullen met items uit de proefomgeving (ids blijven, zodat verwijzingen kloppen); nooit over bestaande items heen */
function vulBestand(d: Bestand, items: Item[]): boolean {
  if (d.items.length || !items.length) return false
  d.items = structuredClone(items)
  d.volgende = Math.max(d.volgende, ...items.map((i) => (Number(i.id) || 0) + 1))
  return true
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

export const DEMO_SLEUTEL = 'racone-demo-v25'
/** Lege proefomgeving: eigen sleutel, zodat oude voorbeeldgegevens niet terugkomen */
export const LEEG_SLEUTEL = 'racone-leeg-v1'

type DemoData = Record<string, Item[]>

/** Sleutel met het moment van de laatste wijziging in de opslag van deze browser (voor de gedeelde map) */
export const gewijzigdSleutel = (sleutel: string) => `${sleutel}|gewijzigd`

/** Datum en uur van de laatste download van een back-up (in deze browser) */
export const LAATSTE_BACKUP = 'racone-laatste-backup'

/** Bestandsnaam met datum en uur, bv. racone-backup-2026-12-09-1430.json */
export function backupNaam(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `racone-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`
}

/** Back-up van de proefomgeving: alle lijsten uit de browser, als JSON-bestand */
export type Backup = { app: 'racone'; versie: 1; sleutel: string; gemaakt: string; data: DemoData }

/** Controleert een back-upbestand; geeft de gegevens of een foutmelding in gewone taal */
export function leesBackup(tekst: string, sleutel: string): { data: DemoData } | { fout: string } {
  let b: unknown
  try {
    b = JSON.parse(tekst)
  } catch {
    return { fout: 'Dit is geen back-upbestand van de app.' }
  }
  const o = b as Partial<Backup> | null
  if (!o || typeof o !== 'object' || o.app !== 'racone' || o.versie !== 1 || !o.data || typeof o.data !== 'object' || Array.isArray(o.data))
    return { fout: 'Dit is geen back-upbestand van de app.' }
  if (o.sleutel !== sleutel) return { fout: 'Deze back-up hoort bij een andere omgeving van de app (bv. de demo met voorbeelden).' }
  for (const [lijst, items] of Object.entries(o.data)) {
    if (!(lijst in LIJSTEN)) continue // lijst van een latere versie: bewaren zoals ze is
    if (!Array.isArray(items) || items.some((i) => !i || typeof i !== 'object' || typeof (i as Item).id !== 'string'))
      return { fout: `De back-up is beschadigd (lijst ${lijst}).` }
  }
  if (!Array.isArray(o.data.personen) || !o.data.personen.length) return { fout: 'De back-up bevat geen personen; terugzetten zou de app leeg maken.' }
  return { data: o.data }
}

/** Korte samenvatting van een back-upbestand (voor de bevestiging vóór het terugzetten), of null */
export function backupInfo(tekst: string): { gemaakt: string; items: number; lijsten: number } | null {
  try {
    const o = JSON.parse(tekst) as Partial<Backup>
    if (!o || o.app !== 'racone' || !o.data || typeof o.data !== 'object') return null
    const lijsten = Object.values(o.data).filter((l) => Array.isArray(l) && l.length)
    return { gemaakt: typeof o.gemaakt === 'string' ? o.gemaakt : '', items: lijsten.reduce((a, l) => a + l.length, 0), lijsten: lijsten.length }
  } catch {
    return null
  }
}

/** Tekst voor de bevestiging: wat de back-up bevat tegenover wat nu in deze browser staat */
export function backupVergelijking(tekst: string, nuItems: number): string {
  const i = backupInfo(tekst)
  if (!i) return ''
  const wanneer = i.gemaakt ? new Date(i.gemaakt).toLocaleString('nl-BE', { dateStyle: 'short', timeStyle: 'short' }) : 'onbekend'
  return `De back-up is gemaakt op ${wanneer} en bevat ${i.items} items in ${i.lijsten} lijsten. Nu staan er ${nuItems} items in deze browser.`
}

export type Verschil = { lijst: string; inBackup: number; hier: number; enkelInBackup: number; enkelHier: number; anders: number }

/** Per lijst wat verschilt tussen een back-up en de gegevens in deze browser (enkel lijsten met een verschil) */
export function vergelijkBackup(backup: DemoData, hier: DemoData): Verschil[] {
  const uit: Verschil[] = []
  for (const lijst of [...new Set([...Object.keys(backup), ...Object.keys(hier)])].sort()) {
    const a = Array.isArray(backup[lijst]) ? backup[lijst] : []
    const b = Array.isArray(hier[lijst]) ? hier[lijst] : []
    const bijId = new Map(b.map((i) => [i.id, JSON.stringify(i)]))
    const idsA = new Set(a.map((i) => i.id))
    const enkelInBackup = a.filter((i) => !bijId.has(i.id)).length
    const enkelHier = b.filter((i) => !idsA.has(i.id)).length
    const anders = a.filter((i) => bijId.has(i.id) && bijId.get(i.id) !== JSON.stringify(i)).length
    if (enkelInBackup || enkelHier || anders) uit.push({ lijst, inBackup: a.length, hier: b.length, enkelInBackup, enkelHier, anders })
  }
  return uit
}

// Bewaart alles in localStorage van deze browser. Enkel fictieve gegevens.
export class DemoStore implements Store {
  soort = 'demo' as const
  private data: DemoData
  private teller: number

  constructor(startgegevens: () => DemoData, private opslag: Storage | null = globalThis.localStorage ?? null, private sleutel = DEMO_SLEUTEL) {
    const bewaard = this.opslag?.getItem(sleutel)
    this.data = bewaard ? (JSON.parse(bewaard) as DemoData) : startgegevens()
    this.teller =
      Math.max(0, ...Object.values(this.data).flatMap((l) => l.map((i) => Number(i.id) || 0))) + 1
    this.bewaar(false)
  }

  private bewaar(gewijzigd = true) {
    this.opslag?.setItem(this.sleutel, JSON.stringify(this.data))
    if (gewijzigd) this.opslag?.setItem(gewijzigdSleutel(this.sleutel), new Date().toISOString())
  }

  get opslagSleutel() {
    return this.sleutel
  }

  /** Aantal items per lijst (voor het back-upscherm) */
  tellingen(): Record<string, number> {
    return Object.fromEntries(Object.entries(this.data).map(([k, v]) => [k, v.length]))
  }

  /** Een back-upbestand vergelijken met wat nu in deze browser staat (er verandert niets) */
  vergelijk(tekst: string): Verschil[] | string {
    const r = leesBackup(tekst, this.sleutel)
    return 'fout' in r ? r.fout : vergelijkBackup(r.data, this.data)
  }

  /** Alle gegevens als back-upbestand (JSON) */
  backup(): string {
    const b: Backup = { app: 'racone', versie: 1, sleutel: this.sleutel, gemaakt: new Date().toISOString(), data: this.data }
    return JSON.stringify(b)
  }

  /** Back-up terugzetten in de opslag van de browser; daarna de pagina herladen */
  static terugzetten(tekst: string, sleutel: string, opslag: Storage | null = globalThis.localStorage ?? null): string | null {
    const r = leesBackup(tekst, sleutel)
    if ('fout' in r) return r.fout
    try {
      opslag?.setItem(sleutel, JSON.stringify(r.data))
    } catch {
      // bv. QuotaExceededError: de browser bewaart niets, de vorige gegevens blijven staan
      return `Deze browser heeft niet genoeg opslagruimte voor deze back-up (${(tekst.length / 1_000_000).toFixed(1)} MB). Er is niets veranderd.`
    }
    opslag?.setItem(gewijzigdSleutel(sleutel), new Date().toISOString())
    return null
  }

  /** Back-up rechtstreeks uit de opslag van de browser (zonder geopende app); null als er nog niets staat */
  static backupUitOpslag(sleutel: string, opslag: Storage | null = globalThis.localStorage ?? null, nu = new Date()): string | null {
    const tekst = opslag?.getItem(sleutel)
    if (!tekst) return null
    const data = JSON.parse(tekst) as DemoData
    if (!Array.isArray(data.personen) || !data.personen.length) return null
    const b: Backup = { app: 'racone', versie: 1, sleutel, gemaakt: nu.toISOString(), data }
    return JSON.stringify(b)
  }

  static wissen(sleutel = DEMO_SLEUTEL) {
    globalThis.localStorage?.removeItem(sleutel)
  }

  /** Huidige inhoud van een lijst, zonder te wachten (voor het kiesscherm van de demo) */
  nu(lijst: LijstSleutel): Item[] {
    return structuredClone(this.data[lijst] ?? [])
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
  async vulLeeg(lijst: LijstSleutel, items: Item[]) {
    if ((this.data[lijst] ?? []).length || !items.length) return false
    this.data[lijst] = structuredClone(items)
    this.teller = Math.max(this.teller, ...items.map((i) => (Number(i.id) || 0) + 1))
    this.bewaar()
    return true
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
