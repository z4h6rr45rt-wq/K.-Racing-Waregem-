// Foto's en filmpjes bij een oefening.
// - Foto van een tekening op papier: verkleind tot een JPEG (data-URL) en bewaard bij de oefening,
//   dus ook in de back-up en de gedeelde map.
// - Filmpje: te groot voor de gegevens in de browser en voor het gedeelde bestand. Het blijft op dit
//   toestel (IndexedDB); de oefening bewaart enkel de sleutel (lokaal:...).

/** Langste zijde van een verkleinde foto (pixels) */
export const FOTO_MAX_ZIJDE = 1600
/** Bovengrens voor een foto als data-URL (tekens): houdt de opslag in de browser klein */
export const FOTO_MAX_TEKENS = 450_000
/** Bovengrens voor een filmpje (MB) */
export const VIDEO_MAX_MB = 200

/** Afmetingen na verkleinen, met behoud van verhouding */
export function verkleind(breedte: number, hoogte: number, max = FOTO_MAX_ZIJDE): { breedte: number; hoogte: number } {
  const f = Math.min(1, max / Math.max(breedte, hoogte, 1))
  return { breedte: Math.max(1, Math.round(breedte * f)), hoogte: Math.max(1, Math.round(hoogte * f)) }
}

export const isLokaleVideo = (v: string | undefined) => Boolean(v?.startsWith('lokaal:'))

/** Foutmelding voor een gekozen filmpje, of null */
export function videoFout(f: { type: string; size: number }): string | null {
  if (!f.type.startsWith('video/')) return 'Kies een filmpje (video).'
  if (f.size > VIDEO_MAX_MB * 1024 * 1024) return `Het filmpje is te groot (${Math.round(f.size / 1024 / 1024)} MB). Neem een korter filmpje (max. ${VIDEO_MAX_MB} MB).`
  return null
}

/** Profielfoto: klein houden (vierkant uitgesneden wordt ze pas bij het tonen) */
export const PROFIELFOTO = { maxZijde: 320, maxTekens: 40_000 }

/** Foto verkleinen tot een JPEG-data-URL (in de browser) */
export async function fotoVerkleinen(bestand: Blob, opties: { maxZijde?: number; maxTekens?: number } = {}): Promise<string> {
  const maxTekens = opties.maxTekens ?? FOTO_MAX_TEKENS
  if (!bestand.type.startsWith('image/')) throw new Error('Kies een foto.')
  const beeld = await createImageBitmap(bestand)
  let max = opties.maxZijde ?? FOTO_MAX_ZIJDE
  for (let poging = 0; poging < 5; poging++) {
    const { breedte, hoogte } = verkleind(beeld.width, beeld.height, max)
    const doek = document.createElement('canvas')
    doek.width = breedte
    doek.height = hoogte
    const ctx = doek.getContext('2d')
    if (!ctx) throw new Error('Deze browser kan de foto niet verwerken.')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, breedte, hoogte)
    ctx.drawImage(beeld, 0, 0, breedte, hoogte)
    const url = doek.toDataURL('image/jpeg', 0.72)
    if (url.length <= maxTekens) return url
    max = Math.round(max * 0.75)
  }
  throw new Error('De foto is te groot, ook na verkleinen. Neem een foto van dichterbij of met minder details.')
}

// --------------------------------------------------------------- filmpjes op dit toestel

function open(): Promise<IDBDatabase> {
  return new Promise((ok, fout) => {
    const r = indexedDB.open('racone-media', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('videos')
    r.onsuccess = () => ok(r.result)
    r.onerror = () => fout(r.error)
  })
}

async function doe<T>(modus: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((ok, fout) => {
      const r = f(db.transaction('videos', modus).objectStore('videos'))
      r.onsuccess = () => ok(r.result)
      r.onerror = () => fout(r.error)
    })
  } finally {
    db.close()
  }
}

/** Filmpje bewaren op dit toestel; geeft de sleutel (lokaal:...) */
export async function bewaarVideo(bestand: Blob): Promise<string> {
  const sleutel = `lokaal:${crypto.randomUUID()}`
  await doe('readwrite', (s) => s.put(bestand, sleutel))
  return sleutel
}

/** Filmpje van dit toestel, of null als het op een ander toestel opgenomen werd */
export async function haalVideo(sleutel: string): Promise<Blob | null> {
  if (!isLokaleVideo(sleutel)) return null
  return ((await doe('readonly', (s) => s.get(sleutel))) as Blob | undefined) ?? null
}

/** Een bestand (bv. een Word-sjabloon) bewaren op dit toestel, buiten de gegevens van de browser; geeft de sleutel (lokaal:...) */
export const bewaarOpToestel = (bestand: Blob) => bewaarVideo(bestand)
/** Bestand van dit toestel, of null als het op een ander toestel bewaard werd */
export const haalVanToestel = (sleutel: string) => haalVideo(sleutel)
