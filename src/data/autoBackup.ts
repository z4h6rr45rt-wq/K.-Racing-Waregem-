// Automatische back-up van de proefomgeving: elke dag om 22u00 (of bij het eerste openen daarna)
// een kopie in de browser (IndexedDB), de laatste 7 dagen bewaard. Optioneel ook als bestand downloaden.
// Een opdracht in de cloud kan dit niet: de gegevens staan enkel in deze browser.

export const AUTO_UUR = 22
export const AUTO_BEWAREN = 7
export const AUTO_LAATSTE = 'racone-auto-backup-laatste' // + '|' + sleutel
export const AUTO_DOWNLOAD = 'racone-auto-backup-download' // '1' = ook als bestand downloaden

/** Het meest recente geplande moment (vandaag of gisteren om 22u00, lokale tijd) */
export function laatsteMoment(nu: Date, uur = AUTO_UUR): Date {
  const m = new Date(nu.getFullYear(), nu.getMonth(), nu.getDate(), uur, 0, 0, 0)
  if (m > nu) m.setDate(m.getDate() - 1)
  return m
}

/** Moet er nu een back-up gemaakt worden? Ja als de laatste van voor het meest recente 22u00-moment is. */
export function backupNodig(nu: Date, laatste: string | null, uur = AUTO_UUR): boolean {
  if (!laatste) return nu >= new Date(nu.getFullYear(), nu.getMonth(), nu.getDate(), uur)
  const t = Date.parse(laatste)
  return !Number.isFinite(t) || t < laatsteMoment(nu, uur).getTime()
}

export type AutoBackup = { id: string; sleutel: string; gemaakt: string; grootte: number }

const DB = 'racone-backups'
const STORE = 'backups'

function open(): Promise<IDBDatabase> {
  return new Promise((ok, fout) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' })
    r.onsuccess = () => ok(r.result)
    r.onerror = () => fout(r.error)
  })
}
function verzoek<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((ok, fout) => {
    r.onsuccess = () => ok(r.result)
    r.onerror = () => fout(r.error)
  })
}
type Rij = AutoBackup & { tekst: string }

/** Lijst van de automatische back-ups van deze omgeving, nieuwste eerst (zonder inhoud) */
export async function lijstAuto(sleutel: string): Promise<AutoBackup[]> {
  const db = await open()
  const alle = (await verzoek(db.transaction(STORE).objectStore(STORE).getAll())) as Rij[]
  db.close()
  return alle.filter((r) => r.sleutel === sleutel).map(({ id, sleutel, gemaakt, grootte }) => ({ id, sleutel, gemaakt, grootte })).sort((a, b) => b.gemaakt.localeCompare(a.gemaakt))
}

export async function haalAuto(id: string): Promise<string | null> {
  const db = await open()
  const r = (await verzoek(db.transaction(STORE).objectStore(STORE).get(id))) as Rij | undefined
  db.close()
  return r?.tekst ?? null
}

/** Bewaart een back-up en ruimt op tot de laatste AUTO_BEWAREN */
export async function bewaarAuto(sleutel: string, tekst: string, gemaakt = new Date().toISOString()): Promise<void> {
  const db = await open()
  const st = db.transaction(STORE, 'readwrite').objectStore(STORE)
  await verzoek(st.put({ id: `${sleutel}|${gemaakt}`, sleutel, gemaakt, grootte: tekst.length, tekst } satisfies Rij))
  db.close()
  const oud = (await lijstAuto(sleutel)).slice(AUTO_BEWAREN)
  if (oud.length) {
    const db2 = await open()
    const st2 = db2.transaction(STORE, 'readwrite').objectStore(STORE)
    for (const o of oud) await verzoek(st2.delete(o.id))
    db2.close()
  }
}
