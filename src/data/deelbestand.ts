// Gegevens delen tussen toestellen via één bestand in een gedeelde map (bv. de SharePoint-map van de club).
// De app kan niet zelf in SharePoint schrijven (geen app-registratie): de gebruiker slaat het bestand
// op en haalt het op. Op een computer (Chrome, Edge) onthoudt de app het gekozen bestand; daarna is het
// één klik, en ziet de app zelf als iemand intussen nieuwere gegevens opsloeg.

import { gewijzigdSleutel } from './store'

export const DEEL_NAAM = 'racone-gegevens.json'

/** Wat dit toestel laatst met het gedeelde bestand uitwisselde: het moment van het bestand (gemaakt) en wanneer */
export type Gesynct = { gemaakt: string; op: string }

export const gesynctSleutel = (sleutel: string) => `racone-deel-gesynct|${sleutel}`

export function leesGesynct(sleutel: string, opslag: Storage | null = globalThis.localStorage ?? null): Gesynct | null {
  try {
    const g = JSON.parse(opslag?.getItem(gesynctSleutel(sleutel)) ?? 'null') as Gesynct | null
    return g && typeof g.gemaakt === 'string' && typeof g.op === 'string' ? g : null
  } catch {
    return null
  }
}

export function zetGesynct(sleutel: string, gemaakt: string, opslag: Storage | null = globalThis.localStorage ?? null, nu = new Date()) {
  opslag?.setItem(gesynctSleutel(sleutel), JSON.stringify({ gemaakt, op: nu.toISOString() } satisfies Gesynct))
}

/** Zijn er op dit toestel wijzigingen die nog niet in het gedeelde bestand staan? */
export function nietOpgeslagen(gewijzigd: string | null, gesynct: Gesynct | null): boolean {
  if (!gewijzigd) return false
  return !gesynct || gewijzigd > gesynct.op
}

/** Het moment waarop een gedeeld bestand gemaakt werd (veld gemaakt van de back-up), of null */
export function gemaaktVan(tekst: string): string | null {
  try {
    const g = (JSON.parse(tekst) as { gemaakt?: unknown }).gemaakt
    return typeof g === 'string' ? g : null
  } catch {
    return null
  }
}

/** Staat er in het bestand iets nieuwers dan wat dit toestel laatst uitwisselde? */
export function bestandNieuwer(bestandGemaakt: string | null, gesynct: Gesynct | null): boolean {
  if (!bestandGemaakt) return false
  return !gesynct || bestandGemaakt > gesynct.gemaakt
}

export function laatsteWijziging(sleutel: string, opslag: Storage | null = globalThis.localStorage ?? null) {
  return opslag?.getItem(gewijzigdSleutel(sleutel)) ?? null
}

// ---- Het gekozen bestand onthouden (enkel op browsers met toegang tot bestanden: Chrome, Edge op de computer)

export type Bestandsgreep = {
  kind: 'file'
  name: string
  getFile(): Promise<File>
  createWritable(): Promise<{ write(d: Blob | string): Promise<void>; close(): Promise<void> }>
  queryPermission?(o: { mode: 'read' | 'readwrite' }): Promise<PermissionState>
  requestPermission?(o: { mode: 'read' | 'readwrite' }): Promise<PermissionState>
}

const DB = 'racone-deelbestand'
const STORE = 'greep'

function open(): Promise<IDBDatabase> {
  return new Promise((ok, fout) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
    r.onsuccess = () => ok(r.result)
    r.onerror = () => fout(r.error)
  })
}

async function doe<T>(modus: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((ok, fout) => {
      const r = f(db.transaction(STORE, modus).objectStore(STORE))
      r.onsuccess = () => ok(r.result)
      r.onerror = () => fout(r.error)
    })
  } finally {
    db.close()
  }
}

export async function haalGreep(sleutel: string): Promise<Bestandsgreep | null> {
  if (typeof indexedDB === 'undefined') return null
  return ((await doe('readonly', (s) => s.get(sleutel)).catch(() => null)) as Bestandsgreep | undefined) ?? null
}
export async function bewaarGreep(sleutel: string, greep: Bestandsgreep) {
  await doe('readwrite', (s) => s.put(greep, sleutel))
}
export async function vergeetGreep(sleutel: string) {
  await doe('readwrite', (s) => s.delete(sleutel)).catch(() => {})
}

/** Mag de app (nog) aan het onthouden bestand zonder te vragen? */
export async function magLezen(greep: Bestandsgreep) {
  return (await greep.queryPermission?.({ mode: 'read' }).catch(() => 'denied' as const)) === 'granted'
}
/** Mag de app het onthouden bestand zonder te vragen lezen én schrijven (automatisch synchroniseren)? */
export async function magSchrijven(greep: Bestandsgreep) {
  return (await greep.queryPermission?.({ mode: 'readwrite' }).catch(() => 'denied' as const)) === 'granted'
}

/** Wat automatisch synchroniseren nu moet doen */
export type AutoActie = 'niets' | 'ophalen' | 'opslaan' | 'conflict' | 'nieuwer'
export function autoActie(o: { teBewaren: boolean; nieuwer: boolean; ophalenMag: boolean }): AutoActie {
  if (o.nieuwer && o.teBewaren) return 'conflict'
  if (o.nieuwer) return o.ophalenMag ? 'ophalen' : 'nieuwer'
  if (o.teBewaren) return 'opslaan'
  return 'niets'
}

/** Toestemming vragen (moet na een klik) */
export async function vraagToegang(greep: Bestandsgreep, mode: 'read' | 'readwrite') {
  if (!greep.requestPermission) return true
  return (await greep.requestPermission({ mode })) === 'granted'
}
