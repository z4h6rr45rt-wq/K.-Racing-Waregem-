// Video en wedstrijdanalyse (module 14): zuivere functies, getest in video.test.ts.
// De club filmt met VEO. De beelden blijven bij VEO (staf en spelers kijken met hun
// eigen VEO-account); de app bewaart per opname enkel de link, het tijdstip van de aftrap
// en de momenten die de staf markeert (tijd, tag, spelers, notitie, eventueel een clip-link).

import type { Fiche } from './wedstrijden'

export const TAGS = [
  'doelpunt',
  'tegendoelpunt',
  'kans',
  'kans tegen',
  'balverovering',
  'balverlies',
  'opbouw',
  'pressing',
  'omschakeling',
  'standaardfase',
  'keeper',
  'kaart',
  'goed voorbeeld',
  'werkpunt',
] as const
export type Tag = (typeof TAGS)[number]
const isTag = (v: unknown): v is Tag => (TAGS as readonly unknown[]).includes(v)

export type Moment = {
  id: string
  tijd: number // seconden in de opname
  tag: Tag
  spelers: string[] // persoonId's
  notitie: string
  clip: string // optioneel: link naar een clip of highlight die in VEO gemaakt werd
  bron: string // 'fiche:<index>' als het moment uit de wedstrijdfiche kwam
  door: string
}

export type Opname = {
  id: string
  titel: string
  activiteitId: string
  teamId: string
  datum: string
  url: string // link naar de opname in VEO
  aftrap: number | null // seconden in de opname waarop de wedstrijd start
  tweedeHelft: number | null // seconden in de opname waarop de tweede helft start
  momenten: Moment[]
  door: string
}

const tekst = (v: unknown) => (v === null || v === undefined ? '' : String(v))

/** Enkel https-links */
export const geldigeLink = (url: string) => /^https:\/\/[^\s/]+\.[^\s]+$/i.test(url.trim())
/** Herkent een link naar VEO aan de domeinnaam (voor het label en de knop) */
export function isVeo(url: string) {
  try {
    const host = new URL(url).hostname.toLowerCase()
    return host === 'veo.co' || host.endsWith('.veo.co')
  } catch {
    return false
  }
}

/** "12:34" of "1:02:03" -> seconden; null als ongeldig */
export function leesTijd(v: string): number | null {
  const t = v.trim()
  if (!/^\d{1,3}(:\d{1,2}){0,2}$/.test(t)) return null
  const delen = t.split(':').map(Number)
  if (delen.slice(1).some((x) => x > 59)) return null
  return delen.reduce((a, b) => a * 60 + b, 0)
}
/** seconden -> "m:ss" of "u:mm:ss" */
export function tijdTekst(sec: number | null | undefined) {
  if (sec === null || sec === undefined || !Number.isFinite(sec) || sec < 0) return ''
  const s = Math.floor(sec)
  const u = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = String(s % 60).padStart(2, '0')
  return u ? `${u}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`
}

export function leesMomenten(v: unknown): Moment[] {
  let ruw: unknown = []
  try {
    ruw = typeof v === 'string' && v ? JSON.parse(v) : []
  } catch {
    ruw = []
  }
  if (!Array.isArray(ruw)) return []
  return ruw
    .filter((m): m is Record<string, unknown> => !!m && typeof m === 'object' && Number.isFinite(Number((m as Record<string, unknown>).tijd)))
    .map((m, i) => ({
      id: tekst(m.id) || `m${i + 1}`,
      tijd: Math.max(0, Math.round(Number(m.tijd))),
      tag: isTag(m.tag) ? m.tag : 'werkpunt',
      spelers: Array.isArray(m.spelers) ? m.spelers.map(String) : [],
      notitie: tekst(m.notitie),
      clip: geldigeLink(tekst(m.clip)) ? tekst(m.clip) : '',
      bron: tekst(m.bron),
      door: tekst(m.door),
    }))
    .sort((a, b) => a.tijd - b.tijd)
}

/**
 * Tijd in de opname voor een wedstrijdminuut. Minuut 1 start bij de aftrap;
 * in de tweede helft telt het vanaf de start van de tweede helft. We springen naar
 * 10 seconden in die minuut: zo is de aanloop meestal mee in beeld. Null als de aftrap niet gekend is.
 */
export function tijdVoorMinuut(minuut: number, o: Pick<Opname, 'aftrap' | 'tweedeHelft'>, duur: number): number | null {
  if (o.aftrap === null) return null
  const helft = duur > 0 ? duur / 2 : 0
  const inTweede = helft > 0 && minuut > helft && o.tweedeHelft !== null
  const basis = inTweede ? o.tweedeHelft! : o.aftrap
  const min = inTweede ? minuut - helft : minuut
  return Math.max(0, basis + (Math.max(1, min) - 1) * 60 + 10)
}

/** Momenten voorstellen uit de wedstrijdfiche (doelpunten en kaarten), zonder dubbels */
export function momentenUitFiche(f: Pick<Fiche, 'gebeurtenissen' | 'duur'>, o: Pick<Opname, 'aftrap' | 'tweedeHelft' | 'momenten'>, door: string): Moment[] {
  const al = new Set(o.momenten.map((m) => m.bron).filter(Boolean))
  const uit: Moment[] = []
  f.gebeurtenissen.forEach((g, i) => {
    if (g.soort === 'wissel' || al.has(`fiche:${i}`)) return
    const tijd = tijdVoorMinuut(g.minuut, o, f.duur)
    if (tijd === null) return
    uit.push({
      id: `f${i}`,
      tijd,
      tag: g.soort === 'doelpunt' ? 'doelpunt' : 'kaart',
      spelers: [g.persoonId, g.assistId].filter((x): x is string => !!x),
      notitie: g.soort === 'doelpunt' ? `Doelpunt (minuut ${g.minuut})` : `${g.soort === 'geel' ? 'Gele' : 'Rode'} kaart (minuut ${g.minuut})`,
      clip: '',
      bron: `fiche:${i}`,
      door,
    })
  })
  return uit
}

/** Aantal momenten per tag, meeste eerst */
export function perTag(momenten: Pick<Moment, 'tag'>[]) {
  const m = new Map<Tag, number>()
  for (const x of momenten) m.set(x.tag, (m.get(x.tag) ?? 0) + 1)
  return [...m.entries()].sort((a, b) => b[1] - a[1] || TAGS.indexOf(a[0]) - TAGS.indexOf(b[0]))
}

/** Alle momenten van één speler over de opnames, nieuwste opname eerst */
export function momentenVanSpeler(opnames: Opname[], persoonId: string) {
  return [...opnames]
    .sort((a, b) => b.datum.localeCompare(a.datum))
    .flatMap((o) => o.momenten.filter((m) => m.spelers.includes(persoonId)).map((m) => ({ opname: o, moment: m })))
}

/** Volgende vrije moment-id */
export function nieuwMomentId(momenten: Pick<Moment, 'id'>[]) {
  let n = momenten.length + 1
  while (momenten.some((m) => m.id === `m${n}`)) n++
  return `m${n}`
}
