import { SCHETS_B, SCHETS_H, isAnimatie, momentOp, totaleDuur, type Schets } from '../../../data/schets'
import { LETTER, SchetsSvg } from './Teken'

// Afbeelding (PNG) en video (MP4 of WebM) van een schets, met een balk
// onderaan met het clublogo en de titel. Alles gebeurt in de browser.

const B = 1280
const VELD_H = Math.round((B * SCHETS_H) / SCHETS_B) // 819
const BALK = 66
const H = (VELD_H + BALK) % 2 ? VELD_H + BALK + 1 : VELD_H + BALK // even, voor video

let server: typeof import('react-dom/server') | null = null
async function markup(schets: Schets, k: number, t: number, metSporen: boolean): Promise<string> {
  server ??= await import('react-dom/server')
  return server.renderToStaticMarkup(<SchetsSvg schets={schets} stap={k} t={t} metSporen={metSporen} breedte={B} />)
}

function laadBeeld(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, fout) => {
    const img = new Image()
    img.onload = () => ok(img)
    img.onerror = () => fout(new Error('Afbeelding kon niet geladen worden.'))
    img.src = src
  })
}

async function svgBeeld(tekst: string) {
  const url = URL.createObjectURL(new Blob([tekst], { type: 'image/svg+xml' }))
  try {
    return await laadBeeld(url)
  } finally {
    URL.revokeObjectURL(url)
  }
}

let logo: Promise<HTMLImageElement | null> | null = null
const clublogo = () => (logo ??= laadBeeld(`${import.meta.env.BASE_URL}logo-klein.png`).catch(() => null))

async function tekenBalk(ctx: CanvasRenderingContext2D, titel: string, stap?: string) {
  ctx.fillStyle = '#c8102e'
  ctx.fillRect(0, VELD_H, B, H - VELD_H)
  ctx.fillStyle = '#ffd100'
  ctx.fillRect(0, VELD_H, B, 4)
  const l = await clublogo()
  let x = 22
  if (l) {
    const h = 46
    const w = (l.width / l.height) * h
    ctx.drawImage(l, x, VELD_H + (H - VELD_H - h) / 2 + 2, w, h)
    x += w + 16
  }
  ctx.fillStyle = '#fff'
  ctx.textBaseline = 'middle'
  const midden = VELD_H + (H - VELD_H) / 2 + 2
  ctx.font = `700 26px ${LETTER}`
  ctx.fillText(titel.slice(0, 60), x, midden)
  ctx.textAlign = 'right'
  ctx.font = `600 20px ${LETTER}`
  ctx.fillText(stap ? `${stap}  ·  K. Racing Waregem` : 'K. Racing Waregem', B - 24, midden)
  ctx.textAlign = 'left'
}

function canvas() {
  const c = document.createElement('canvas')
  c.width = B
  c.height = H
  return [c, c.getContext('2d')!] as const
}

async function tekenFrame(ctx: CanvasRenderingContext2D, schets: Schets, k: number, t: number, titel: string, metSporen: boolean) {
  const img = await svgBeeld(await markup(schets, k, t, metSporen))
  ctx.drawImage(img, 0, 0, B, VELD_H)
  const n = schets.stappen.length
  await tekenBalk(ctx, titel, n > 1 ? `Stap ${Math.min(n, k + (t > 0.5 ? 2 : 1))}/${n}` : undefined)
}

/** PNG van stap k (bij een animatie zonder stap: beginbeeld met looplijnen) */
export async function maakAfbeelding(schets: Schets, titel: string, k?: number): Promise<Blob> {
  const [c, ctx] = canvas()
  await tekenFrame(ctx, schets, k ?? 0, 0, titel, k === undefined && isAnimatie(schets))
  return new Promise((ok, fout) => c.toBlob((b) => (b ? ok(b) : fout(new Error('Afbeelding maken mislukt.'))), 'image/png'))
}

export function videoFormaat(): string | null {
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return null
  return ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) ?? null
}

/** Video van de animatie, in echte tijd opgenomen */
export async function maakVideo(schets: Schets, titel: string, voortgang?: (deel: number) => void): Promise<Blob> {
  const mime = videoFormaat()
  if (!mime) throw new Error('Deze browser kan geen video maken. Gebruik Chrome, Edge of Safari.')
  const [c, ctx] = canvas()
  await tekenFrame(ctx, schets, 0, 0, titel, false)
  const stroom = c.captureStream(30)
  const opname = new MediaRecorder(stroom, { mimeType: mime, videoBitsPerSecond: 5_000_000 })
  const delen: Blob[] = []
  opname.ondataavailable = (e) => e.data.size && delen.push(e.data)
  const klaar = new Promise<void>((ok) => (opname.onstop = () => ok()))
  opname.start(250)
  const totaal = totaleDuur(schets) + 400
  const start = performance.now()
  for (;;) {
    const ms = performance.now() - start
    const { k, t } = momentOp(schets, Math.min(ms, totaal))
    await tekenFrame(ctx, schets, k, t, titel, false)
    voortgang?.(Math.min(1, ms / totaal))
    if (ms >= totaal) break
    await new Promise((r) => requestAnimationFrame(() => r(null)))
  }
  opname.stop()
  await klaar
  stroom.getTracks().forEach((s) => s.stop())
  return new Blob(delen, { type: mime.split(';')[0] })
}

export const extensie = (b: Blob) => (b.type.includes('mp4') ? 'mp4' : b.type.includes('webm') ? 'webm' : 'png')
export const bestandsnaam = (titel: string) =>
  (titel || 'oefening')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()
    .slice(0, 60) || 'oefening'

export function download(blob: Blob, naam: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = naam
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

/** Delen via het deelmenu van het toestel (gsm, tablet); anders downloaden */
export async function deel(blob: Blob, naam: string, titel: string): Promise<'gedeeld' | 'gedownload' | 'geannuleerd'> {
  const bestand = new File([blob], naam, { type: blob.type })
  if (navigator.canShare?.({ files: [bestand] })) {
    try {
      await navigator.share({ files: [bestand], title: titel })
      return 'gedeeld'
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'geannuleerd'
    }
  }
  download(blob, naam)
  return 'gedownload'
}

/** Enkel het veld als PNG (data-URL), bv. voor de trainingsfiche in PDF */
export async function veldAfbeelding(schets: Schets, breedte = 900): Promise<string> {
  const h = Math.round((breedte * SCHETS_H) / SCHETS_B)
  const c = document.createElement('canvas')
  c.width = breedte
  c.height = h
  const img = await svgBeeld(await markup(schets, 0, 0, isAnimatie(schets)))
  c.getContext('2d')!.drawImage(img, 0, 0, breedte, h)
  return c.toDataURL('image/png')
}
