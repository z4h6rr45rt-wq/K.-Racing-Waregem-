// Schetsen van oefeningen, met animatie in stappen. Zuivere functies,
// getest in schets.test.ts.
//
// Een schets heeft elementen (spelers, materiaal, lijnen, zones) met hun
// plaats in stap 1, en per volgende stap enkel wat verandert: een nieuwe
// plaats (p) of zichtbaar/verborgen (z). Wat in een stap niet verandert,
// blijft staan zoals in de stap ervoor.

export const SCHETS_B = 100 // breedte in schetseenheden
export const SCHETS_H = 64

export const KLEUREN = {
  rood: '#c8102e',
  geel: '#ffd100',
  blauw: '#1d4ed8',
  oranje: '#f97316',
  groen: '#16a34a',
  wit: '#f8fafc',
  zwart: '#18181b',
  roze: '#ec4899',
  paars: '#7c3aed',
  lichtblauw: '#38bdf8',
  grijs: '#71717a',
  bruin: '#92400e',
} as const
export type Kleur = keyof typeof KLEUREN
export const KLEURNAMEN = Object.keys(KLEUREN) as Kleur[]

export const ELEMENT_TYPES = [
  'speler', 'pion', 'keeper', 'trainer', 'scheids',
  'bal', 'kegel', 'hoedje', 'hoepel', 'paal', 'stok', 'boog', 'ladder', 'horde', 'pop', 'hesje',
  'doel', 'doelfront', 'minidoel', 'popup',
  'pass', 'loop', 'dribbel', 'schot', 'lijn', 'stippel',
  'zone', 'cirkel', 'driehoek', 'ruit', 'tekst',
  'schijf', 'rebounder',
] as const
export type ElementType = (typeof ELEMENT_TYPES)[number]
export type Vorm = 'punt' | 'lijn' | 'vlak'

type Def = { naam: string; vorm: Vorm; groep: string; kleur?: Kleur; label?: boolean; draai?: boolean; pijl?: boolean }
export const ELEMENTEN: Record<ElementType, Def> = {
  speler: { naam: 'Speler', vorm: 'punt', groep: 'Spelers', kleur: 'rood', label: true },
  pion: { naam: 'Speler (bovenaanzicht)', vorm: 'punt', groep: 'Spelers', kleur: 'blauw', label: true, draai: true },
  scheids: { naam: 'Scheidsrechter', vorm: 'punt', groep: 'Spelers', kleur: 'geel' },
  keeper: { naam: 'Keeper', vorm: 'punt', groep: 'Spelers', kleur: 'groen', label: true },
  trainer: { naam: 'Trainer', vorm: 'punt', groep: 'Spelers', kleur: 'zwart', label: true },
  bal: { naam: 'Bal', vorm: 'punt', groep: 'Materiaal', kleur: 'wit' },
  kegel: { naam: 'Kegel', vorm: 'punt', groep: 'Materiaal', kleur: 'oranje' },
  hoedje: { naam: 'Hoedje', vorm: 'punt', groep: 'Materiaal', kleur: 'geel' },
  hoepel: { naam: 'Hoepel', vorm: 'punt', groep: 'Materiaal', kleur: 'blauw' },
  paal: { naam: 'Slalompaal', vorm: 'punt', groep: 'Materiaal', kleur: 'geel' },
  stok: { naam: 'Stok op hoedjes', vorm: 'punt', groep: 'Materiaal', kleur: 'geel', draai: true },
  boog: { naam: 'Boogje', vorm: 'punt', groep: 'Materiaal', kleur: 'geel', draai: true },
  hesje: { naam: 'Hesje (op de grond)', vorm: 'punt', groep: 'Materiaal', kleur: 'oranje', draai: true },
  ladder: { naam: 'Loopladder', vorm: 'punt', groep: 'Materiaal', kleur: 'geel', draai: true },
  horde: { naam: 'Horde', vorm: 'punt', groep: 'Materiaal', kleur: 'oranje', draai: true },
  pop: { naam: 'Pop (muur)', vorm: 'punt', groep: 'Materiaal', kleur: 'blauw', draai: true },
  doel: { naam: 'Doel (bovenaanzicht)', vorm: 'punt', groep: 'Doelen', kleur: 'wit', draai: true },
  minidoel: { naam: 'Minidoel', vorm: 'punt', groep: 'Doelen', kleur: 'wit', draai: true },
  doelfront: { naam: 'Doel (vooraanzicht)', vorm: 'punt', groep: 'Doelen', kleur: 'wit', draai: true },
  popup: { naam: 'Pop-up doel', vorm: 'punt', groep: 'Doelen', kleur: 'geel', draai: true },
  pass: { naam: 'Pass', vorm: 'lijn', groep: 'Lijnen', kleur: 'wit', pijl: true },
  loop: { naam: 'Loopactie', vorm: 'lijn', groep: 'Lijnen', kleur: 'wit', pijl: true },
  dribbel: { naam: 'Dribbel', vorm: 'lijn', groep: 'Lijnen', kleur: 'wit', pijl: true },
  schot: { naam: 'Schot', vorm: 'lijn', groep: 'Lijnen', kleur: 'geel', pijl: true },
  lijn: { naam: 'Lijn', vorm: 'lijn', groep: 'Lijnen', kleur: 'wit' },
  stippel: { naam: 'Stippellijn', vorm: 'lijn', groep: 'Lijnen', kleur: 'wit' },
  zone: { naam: 'Rechthoek', vorm: 'vlak', groep: 'Zones en tekst', kleur: 'geel', label: true },
  cirkel: { naam: 'Cirkel', vorm: 'vlak', groep: 'Zones en tekst', kleur: 'blauw', label: true },
  driehoek: { naam: 'Driehoek', vorm: 'vlak', groep: 'Zones en tekst', kleur: 'oranje', label: true },
  ruit: { naam: 'Ruit', vorm: 'vlak', groep: 'Zones en tekst', kleur: 'roze', label: true },
  tekst: { naam: 'Tekst', vorm: 'punt', groep: 'Zones en tekst', kleur: 'wit', label: true },
  schijf: { naam: 'Markeerschijf (plat)', vorm: 'punt', groep: 'Materiaal', kleur: 'oranje' },
  rebounder: { naam: 'Rebounder (kaatsnet)', vorm: 'punt', groep: 'Materiaal', kleur: 'zwart', draai: true },
}
export const vorm = (t: ElementType) => ELEMENTEN[t].vorm

export const VELDEN = {
  heel: 'Heel veld',
  zones: 'Heel veld met zones',
  half: 'Half veld',
  kwart: 'Kwart veld (zone voor doel)',
  zone: 'Gras zonder lijnen',
  vak: 'Oefenvak (eigen afmetingen)',
} as const
export type Veld = keyof typeof VELDEN

/** Plaats van een element. Lijn: van (x,y) naar (x2,y2), bocht (bx,by) t.o.v. het midden. Vlak: hoeken (x,y) en (x2,y2). */
export type Pos = { x: number; y: number; x2?: number; y2?: number; bx?: number; by?: number }
export const VULLINGEN = { vlak: 'Vlak', arcering: 'Arcering', kruis: 'Kruisarcering', leeg: 'Geen vulling' } as const
export type Vulling = keyof typeof VULLINGEN
export const RANDEN = { stippel: 'Stippellijn', vol: 'Volle lijn', geen: 'Geen rand' } as const
export type Rand = keyof typeof RANDEN

/** Kleur: een naam uit KLEUREN of een eigen kleur (#rrggbb) */
export type KleurWaarde = Kleur | `#${string}`
export const isKleur = (v: unknown): v is KleurWaarde => typeof v === 'string' && (v in KLEUREN || /^#[0-9a-fA-F]{6}$/.test(v))
export const kleurHex = (k: KleurWaarde): string => (k in KLEUREN ? KLEUREN[k as Kleur] : k)

export const GROOTTE = { min: 0.4, max: 3 }

/**
 * Element. k: kleur, l: label, r: draaiing (graden), s: grootte of lijndikte (1 = standaard),
 * f/rs/o: vulling, rand en dekking van een zone.
 */
export type Element = Pos & {
  id: string
  t: ElementType
  k?: KleurWaarde
  l?: string
  r?: number
  s?: number
  f?: Vulling
  rs?: Rand
  o?: number
}
export type Eigenschappen = Pick<Element, 'k' | 'l' | 'r' | 's' | 'f' | 'rs' | 'o'>
export type Stap = { d?: number; p?: Record<string, Partial<Pos>>; z?: Record<string, boolean> }
/**
 * schaal: spelers en materiaal op de schaal van het veld (nieuwe schetsen; oudere schetsen houden hun vaste grootte tot je het aanzet).
 * vak: afmetingen van het oefenvak in meter (breedte x lengte).
 */
export type Schets = { v: 2; veld: Veld; items: Element[]; stappen: Stap[]; schaal?: boolean; vak?: { b: number; l: number } }

/** Element zoals het op een moment getekend wordt; m = factor voor de schaal van het veld */
export type Getekend = Element & { zicht: number; groei?: number; m?: number }

export const STAP_DUUR = 1.5 // seconden, standaard per overgang
export const PAUZE = 600 // ms stilstand op elke stap
export const MAX_ITEMS = 400
export const MAX_STAPPEN = 40

export const leegSchets = (): Schets => ({ v: 2, veld: 'heel', items: [], stappen: [{}], schaal: true })

// ------------------------------------------------------------ schaal

export const VAK_STANDAARD = { b: 40, l: 30 }
export const VAK_GRENZEN = { min: 5, maxB: 120, maxL: 90 }

/** Schetseenheden per meter, volgens het getekende veld (de lijnen in Teken.tsx) */
export function eenhedenPerMeter(s: Pick<Schets, 'veld' | 'vak'>): number {
  switch (s.veld) {
    case 'heel':
    case 'zones':
      return 94 / 105 // 105 x 68 m in 94 x 58 eenheden
    case 'half':
      return 58 / 52.5 // 52,5 m diep in 58 eenheden
    case 'kwart':
      return 94 / 68 // 68 m breed in 94 eenheden
    case 'vak': {
      const v = s.vak ?? VAK_STANDAARD
      return Math.min(90 / v.b, 54 / v.l) // ruimte rondom voor de maten
    }
    default:
      return 2 // gras zonder lijnen: 50 m breed
  }
}

/**
 * Ware grootte per onderdeel: m meter komt overeen met ref eenheden van het symbool (zie Teken.tsx).
 * min: nooit kleiner dan zoveel schetseenheden, zodat kleine dingen op een groot veld zichtbaar blijven.
 * Spelers en trainers krijgen een leesbare minimummaat (met rugnummer); materiaal en doelen staan op schaal.
 * Materiaal verschilt per merk: de maten zijn gangbare waarden en per onderdeel aan te passen (Grootte).
 */
export const WARE_MAAT: Partial<Record<ElementType, { m: number; ref: number; min: number }>> = {
  speler: { m: 1, ref: 6.3, min: 3.2 },
  keeper: { m: 1, ref: 6.3, min: 3.2 },
  scheids: { m: 1, ref: 6.3, min: 3.2 },
  trainer: { m: 1, ref: 4.2, min: 2.4 },
  pion: { m: 0.8, ref: 5, min: 2.6 },
  bal: { m: 0.22, ref: 2.3, min: 1.1 },
  hoedje: { m: 0.2, ref: 2.8, min: 1.1 },
  schijf: { m: 0.2, ref: 2.4, min: 1.0 },
  kegel: { m: 0.3, ref: 3.8, min: 1.3 },
  hoepel: { m: 0.7, ref: 5.2, min: 1.2 },
  paal: { m: 1.6, ref: 5.3, min: 1.6 },
  stok: { m: 1.2, ref: 6.9, min: 1.5 },
  boog: { m: 0.5, ref: 4.6, min: 1.1 },
  hesje: { m: 0.5, ref: 3.2, min: 1.1 },
  ladder: { m: 4, ref: 14, min: 2 },
  horde: { m: 0.6, ref: 5.2, min: 1.2 },
  pop: { m: 1.8, ref: 5.6, min: 1.8 },
  rebounder: { m: 1, ref: 6, min: 1.5 },
  doel: { m: 7.32, ref: 12, min: 1 },
  doelfront: { m: 7.32, ref: 12, min: 1 },
  minidoel: { m: 1.5, ref: 5.2, min: 1.2 },
  popup: { m: 1.2, ref: 6, min: 1.2 },
}

/** Factor waarmee het symbool getekend wordt (zonder de eigen grootte s); 1 als de schets niet op schaal staat */
export function maatFactor(s: Pick<Schets, 'veld' | 'vak' | 'schaal'>, t: ElementType): number {
  const w = WARE_MAAT[t]
  if (!s.schaal || !w) return 1
  return Math.max(w.m * eenhedenPerMeter(s), w.min) / w.ref
}

/** Wordt dit onderdeel op dit veld groter getekend dan ware grootte (om zichtbaar te blijven)? */
export function vergroot(s: Pick<Schets, 'veld' | 'vak'>, t: ElementType): boolean {
  const w = WARE_MAAT[t]
  return !!w && w.m * eenhedenPerMeter(s) < w.min
}

/** Ware afmeting in meter van een onderdeel met grootte s (voor het eigenschappenvak) */
export const wareMeter = (t: ElementType, s = 1) => (WARE_MAAT[t] ? WARE_MAAT[t]!.m * s : null)
/** Grootte s die bij een afmeting in meter hoort */
export const grootteVoorMeter = (t: ElementType, meter: number) => {
  const w = WARE_MAAT[t]
  return w ? Math.round(klem(meter / w.m, GROOTTE.min, GROOTTE.max) * 100) / 100 : 1
}

/** Lengte van de schaalbalk (meter) en zijn lengte in schetseenheden */
export function schaalBalk(s: Pick<Schets, 'veld' | 'vak'>): { meter: number; lengte: number } {
  const e = eenhedenPerMeter(s)
  const meter = [1, 2, 5, 10, 20].find((m) => m * e >= 8) ?? 20
  return { meter, lengte: meter * e }
}
export const heeftInhoud = (s: Schets) => s.items.length > 0
export const isAnimatie = (s: Schets) => s.stappen.length > 1
export const nieuweId = () => Math.random().toString(36).slice(2, 9)

// ------------------------------------------------------------ lezen/bewaren

const klem = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const getal = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

function leesPos(o: Record<string, unknown>, deels: boolean): Partial<Pos> | null {
  const p: Partial<Pos> = {}
  for (const [sleutel, max] of [['x', SCHETS_B], ['y', SCHETS_H], ['x2', SCHETS_B], ['y2', SCHETS_H]] as const) {
    if (getal(o[sleutel])) p[sleutel] = klem(o[sleutel] as number, 0, max)
  }
  for (const sleutel of ['bx', 'by'] as const) if (getal(o[sleutel])) p[sleutel] = klem(o[sleutel] as number, -100, 100)
  if (!deels && (p.x === undefined || p.y === undefined)) return null
  return p
}

// Oude schetsen (een lijst zonder stappen) omzetten
const OUD: Record<string, Partial<Element>> = {
  rood: { t: 'speler', k: 'rood' },
  geel: { t: 'speler', k: 'geel' },
  kegel: { t: 'kegel' },
  bal: { t: 'bal' },
  doel: { t: 'doel' },
  pass: { t: 'pass' },
  loop: { t: 'loop' },
  dribbel: { t: 'dribbel' },
}

function leesElement(ruw: unknown, ids: Set<string>): Element | null {
  if (!ruw || typeof ruw !== 'object') return null
  const o = ruw as Record<string, unknown>
  let t = String(o.t ?? '')
  let k = o.k
  if (OUD[t]) {
    k = k ?? OUD[t].k
    t = OUD[t].t!
  }
  if (!(ELEMENT_TYPES as readonly string[]).includes(t)) return null
  const type = t as ElementType
  const pos = leesPos(o, false) as Pos | null
  if (!pos) return null
  if (vorm(type) !== 'punt' && (pos.x2 === undefined || pos.y2 === undefined)) return null
  let id = typeof o.id === 'string' && o.id && o.id.length <= 20 ? o.id : nieuweId()
  while (ids.has(id)) id = nieuweId()
  ids.add(id)
  const el: Element = { id, t: type, ...pos }
  if (isKleur(k)) el.k = k
  if (getal(o.s) && o.s !== 1) el.s = klem(o.s, GROOTTE.min, GROOTTE.max)
  if (vorm(type) === 'vlak') {
    if (typeof o.f === 'string' && o.f in VULLINGEN && o.f !== 'vlak') el.f = o.f as Vulling
    if (typeof o.rs === 'string' && o.rs in RANDEN && o.rs !== 'stippel') el.rs = o.rs as Rand
    if (getal(o.o)) el.o = klem(o.o, 0.05, 1)
  }
  if (typeof o.l === 'string' && o.l) el.l = o.l.slice(0, 24)
  if (ELEMENTEN[type].draai && getal(o.r) && o.r % 360 !== 0) el.r = ((Math.round(o.r) % 360) + 360) % 360
  // Doel rechts in een oude schets: opening naar het veld
  if (type === 'doel' && !getal(o.r) && OUD[String(o.t)] && pos.x > SCHETS_B / 2) el.r = 180
  return el
}

/** Leest een bewaarde schets (tekst of object); ongeldige delen vallen weg */
export function leesSchets(invoer: unknown): Schets {
  let ruw: unknown = invoer
  if (typeof invoer === 'string' || invoer == null) {
    try {
      ruw = JSON.parse(String(invoer ?? '') || 'null')
    } catch {
      return leegSchets()
    }
  }
  const ids = new Set<string>()
  if (Array.isArray(ruw)) {
    const items = ruw.map((i) => leesElement(i, ids)).filter((i): i is Element => !!i).slice(0, MAX_ITEMS)
    return { ...leegSchets(), items, schaal: undefined }
  }
  if (!ruw || typeof ruw !== 'object') return leegSchets()
  const o = ruw as Record<string, unknown>
  const items = (Array.isArray(o.items) ? o.items : [])
    .map((i) => leesElement(i, ids))
    .filter((i): i is Element => !!i)
    .slice(0, MAX_ITEMS)
  const bekend = new Set(items.map((i) => i.id))
  const stappen: Stap[] = (Array.isArray(o.stappen) ? o.stappen : [])
    .slice(0, MAX_STAPPEN)
    .map((st) => {
      const r = (st && typeof st === 'object' ? st : {}) as Record<string, unknown>
      const stap: Stap = {}
      if (getal(r.d)) stap.d = klem(r.d, 0.2, 10)
      if (r.p && typeof r.p === 'object') {
        const p: Record<string, Partial<Pos>> = {}
        for (const [id, v] of Object.entries(r.p as Record<string, unknown>)) {
          if (bekend.has(id) && v && typeof v === 'object') {
            const pos = leesPos(v as Record<string, unknown>, true)
            if (pos && Object.keys(pos).length) p[id] = pos
          }
        }
        if (Object.keys(p).length) stap.p = p
      }
      if (r.z && typeof r.z === 'object') {
        const z: Record<string, boolean> = {}
        for (const [id, v] of Object.entries(r.z as Record<string, unknown>)) if (bekend.has(id) && typeof v === 'boolean') z[id] = v
        if (Object.keys(z).length) stap.z = z
      }
      return stap
    })
  if (stappen.length === 0) stappen.push({})
  const veld = typeof o.veld === 'string' && o.veld in VELDEN ? (o.veld as Veld) : 'heel'
  const uit: Schets = { v: 2, veld, items, stappen }
  if (o.schaal === true) uit.schaal = true
  const vak = o.vak as Record<string, unknown> | undefined
  if (vak && typeof vak === 'object' && getal(vak.b) && getal(vak.l))
    uit.vak = { b: klem(Math.round(vak.b), VAK_GRENZEN.min, VAK_GRENZEN.maxB), l: klem(Math.round(vak.l), VAK_GRENZEN.min, VAK_GRENZEN.maxL) }
  return uit
}

const rond = (v: number) => Math.round(v * 10) / 10
const rondAlles = <T extends object>(o: T): T =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? rond(v) : v])) as T

export function schetsNaarTekst(s: Schets): string {
  if (!heeftInhoud(s) && !isAnimatie(s)) return ''
  return JSON.stringify({
    v: 2,
    veld: s.veld,
    ...(s.schaal ? { schaal: true } : {}),
    ...(s.vak ? { vak: s.vak } : {}),
    items: s.items.map(rondAlles),
    stappen: s.stappen.map((st) => {
      const uit: Stap = {}
      if (st.d !== undefined) uit.d = rond(st.d)
      if (st.p && Object.keys(st.p).length) uit.p = Object.fromEntries(Object.entries(st.p).map(([id, p]) => [id, rondAlles(p)]))
      if (st.z && Object.keys(st.z).length) uit.z = st.z
      return uit
    }),
  })
}

// --------------------------------------------------------------- stappen

/** Elementen zoals ze in stap k staan (met zicht 0 of 1) */
export function standOp(s: Schets, k: number): Getekend[] {
  const laatste = Math.min(Math.max(0, k), s.stappen.length - 1)
  return s.items.map((el) => {
    let e: Getekend = { ...el, zicht: 1 }
    const m = maatFactor(s, el.t)
    if (m !== 1) e.m = m
    for (let j = 0; j <= laatste; j++) {
      const st = s.stappen[j]
      if (j > 0 && st.p?.[el.id]) e = { ...e, ...st.p[el.id] }
      if (st.z?.[el.id] !== undefined) e.zicht = st.z[el.id] ? 1 : 0
    }
    return e
  })
}

const zacht = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const tussen = (a: number | undefined, b: number | undefined, t: number) =>
  a === undefined ? b : b === undefined ? a : a + (b - a) * t

/** Beeld tijdens de overgang van stap k naar k+1 (t van 0 tot 1) */
export function beeldOp(s: Schets, k: number, t = 0): Getekend[] {
  const a = standOp(s, k)
  if (t <= 0 || k >= s.stappen.length - 1) return a.filter((e) => e.zicht > 0)
  if (t >= 1) return standOp(s, k + 1).filter((e) => e.zicht > 0)
  const b = standOp(s, k + 1)
  const e = zacht(t)
  const uit: Getekend[] = []
  a.forEach((x, i) => {
    const y = b[i]
    const pos: Pos = {
      x: tussen(x.x, y.x, e)!,
      y: tussen(x.y, y.y, e)!,
      x2: tussen(x.x2, y.x2, e),
      y2: tussen(x.y2, y.y2, e),
      bx: tussen(x.bx, y.bx, e),
      by: tussen(x.by, y.by, e),
    }
    for (const sl of ['x2', 'y2', 'bx', 'by'] as const) if (pos[sl] === undefined) delete pos[sl]
    if (x.zicht === 0 && y.zicht === 0) return
    if (x.zicht === 0 && vorm(x.t) === 'lijn') uit.push({ ...x, ...pos, zicht: 1, groei: e }) // lijn tekent zich
    else uit.push({ ...x, ...pos, zicht: x.zicht + (y.zicht - x.zicht) * e })
  })
  return uit
}

const duurVan = (s: Schets, j: number) => (s.stappen[j]?.d ?? STAP_DUUR) * 1000

/** Totale duur van de animatie in ms (pauze op elke stap, overgangen ertussen) */
export function totaleDuur(s: Schets): number {
  let ms = PAUZE * s.stappen.length
  for (let j = 1; j < s.stappen.length; j++) ms += duurVan(s, j)
  return ms
}

/** Welke stap en hoever in de overgang, op tijdstip ms */
export function momentOp(s: Schets, ms: number): { k: number; t: number } {
  let rest = Math.max(0, ms)
  for (let k = 0; k < s.stappen.length - 1; k++) {
    if (rest < PAUZE) return { k, t: 0 }
    rest -= PAUZE
    const d = duurVan(s, k + 1)
    if (rest < d) return { k, t: rest / d }
    rest -= d
  }
  return { k: s.stappen.length - 1, t: 0 }
}

/** Begintijd van stap k in ms */
export function startVanStap(s: Schets, k: number): number {
  let ms = 0
  for (let j = 1; j <= k; j++) ms += PAUZE + duurVan(s, j)
  return ms
}

// ------------------------------------------------------------- wijzigen

const kopieStappen = (s: Schets) => s.stappen.map((st) => ({ ...st, p: st.p && { ...st.p }, z: st.z && { ...st.z } }))

/** Nieuwe plaats van een element in stap k */
export function metPositie(s: Schets, k: number, id: string, p: Partial<Pos>): Schets {
  if (k === 0) return { ...s, items: s.items.map((e) => (e.id === id ? { ...e, ...p } : e)) }
  const stappen = kopieStappen(s)
  const st = stappen[k]
  st.p = { ...st.p, [id]: { ...st.p?.[id], ...p } }
  return { ...s, stappen }
}

/** Eigenschappen die in elke stap gelden (kleur, nummer, draaiing) */
export function metEigenschap(s: Schets, id: string, v: Partial<Eigenschappen>): Schets {
  return {
    ...s,
    items: s.items.map((e) => {
      if (e.id !== id) return e
      const n = { ...e, ...v }
      if (!n.l) delete n.l
      if (!n.r) delete n.r
      if (n.s === 1 || n.s === undefined) delete n.s
      else n.s = klem(n.s, GROOTTE.min, GROOTTE.max)
      if (n.f === 'vlak' || !n.f) delete n.f
      if (n.rs === 'stippel' || !n.rs) delete n.rs
      if (n.o === undefined) delete n.o
      return n
    }),
  }
}

export function metZicht(s: Schets, k: number, id: string, zicht: boolean): Schets {
  const stappen = kopieStappen(s)
  stappen[k].z = { ...stappen[k].z, [id]: zicht }
  return { ...s, stappen }
}

/** Element toevoegen; in een latere stap verschijnt het pas vanaf die stap */
export function voegToe(s: Schets, k: number, el: Element): Schets {
  if (s.items.length >= MAX_ITEMS) return s
  let n: Schets = { ...s, items: [...s.items, el] }
  if (k > 0) n = metZicht(metZicht(n, 0, el.id, false), k, el.id, true)
  return n
}

export function verwijder(s: Schets, id: string): Schets {
  const stappen = s.stappen.map((st) => {
    const n: Stap = { ...st }
    if (st.p?.[id]) {
      n.p = { ...st.p }
      delete n.p[id]
    }
    if (st.z?.[id] !== undefined) {
      n.z = { ...st.z }
      delete n.z[id]
    }
    return n
  })
  return { ...s, items: s.items.filter((e) => e.id !== id), stappen }
}

/** Kopie van een element zoals het in stap k staat, iets verschoven */
export function dupliceer(s: Schets, k: number, id: string): { schets: Schets; id: string } {
  const e = standOp(s, k).find((x) => x.id === id)
  if (!e) return { schets: s, id }
  const { zicht: _z, groei: _g, ...rest } = e
  void _z
  void _g
  const d = 2.5
  const kopie: Element = {
    ...rest,
    id: nieuweId(),
    x: klem(e.x + d, 0, SCHETS_B),
    y: klem(e.y + d, 0, SCHETS_H),
    ...(e.x2 !== undefined ? { x2: klem(e.x2 + d, 0, SCHETS_B), y2: klem(e.y2! + d, 0, SCHETS_H) } : {}),
  }
  return { schets: voegToe(s, k, kopie), id: kopie.id }
}

/** Nieuwe stap na stap k: begint gelijk aan stap k */
export function stapToevoegen(s: Schets, k: number): Schets {
  if (s.stappen.length >= MAX_STAPPEN) return s
  const stappen = [...s.stappen]
  stappen.splice(k + 1, 0, {})
  return { ...s, stappen }
}

/** Stap k weghalen; de volgende stappen blijven er hetzelfde uitzien */
export function stapVerwijderen(s: Schets, k: number): Schets {
  if (k <= 0 || k >= s.stappen.length) return s
  const stappen = kopieStappen(s)
  const weg = stappen[k]
  const volgende = stappen[k + 1]
  if (volgende) {
    volgende.p = { ...weg.p, ...volgende.p }
    for (const [id, p] of Object.entries(weg.p ?? {})) volgende.p[id] = { ...p, ...volgende.p[id] }
    volgende.z = { ...weg.z, ...volgende.z }
    if (!Object.keys(volgende.p).length) delete volgende.p
    if (!Object.keys(volgende.z).length) delete volgende.z
  }
  stappen.splice(k, 1)
  return { ...s, stappen }
}

export function metStapDuur(s: Schets, k: number, seconden: number): Schets {
  const stappen = [...s.stappen]
  stappen[k] = { ...stappen[k], d: klem(seconden, 0.2, 10) }
  return { ...s, stappen }
}

/** Looplijnen over alle stappen (voor een stilstaand beeld of afdruk) */
export function sporen(s: Schets): { id: string; punten: { x: number; y: number }[]; kleur: string }[] {
  if (!isAnimatie(s)) return []
  const standen = s.stappen.map((_, k) => standOp(s, k))
  return s.items
    .filter((e) => vorm(e.t) === 'punt' && e.t !== 'tekst')
    .map((e) => {
      const punten: { x: number; y: number }[] = []
      for (const stand of standen) {
        const x = stand.find((y) => y.id === e.id)!
        if (!x.zicht) continue
        const vorige = punten.at(-1)
        if (!vorige || Math.hypot(vorige.x - x.x, vorige.y - x.y) > 0.3) punten.push({ x: x.x, y: x.y })
      }
      return { id: e.id, punten, kleur: kleurHex(e.k ?? ELEMENTEN[e.t].kleur ?? 'wit') }
    })
    .filter((x) => x.punten.length > 1)
}

// -------------------------------------------------------------- meetkunde

export type Punt = { x: number; y: number }

/** Begin, controlepunt en einde van een (gebogen) lijn */
export function lijnPunten(e: Pos): [Punt, Punt, Punt] {
  const a = { x: e.x, y: e.y }
  const b = { x: e.x2 ?? e.x, y: e.y2 ?? e.y }
  const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  // controlepunt zodat de lijn door de bochtgreep (midden + b) loopt
  return [a, { x: m.x + 2 * (e.bx ?? 0), y: m.y + 2 * (e.by ?? 0) }, b]
}

export function opBocht([a, c, b]: [Punt, Punt, Punt], t: number): Punt {
  const u = 1 - t
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y }
}

/** Eerste stuk (tot fractie g) van een bocht */
export function deelBocht([a, c, b]: [Punt, Punt, Punt], g: number): [Punt, Punt, Punt] {
  const q = { x: a.x + (c.x - a.x) * g, y: a.y + (c.y - a.y) * g }
  return [a, q, opBocht([a, c, b], g)]
}

/** Kortste afstand van p tot de lijn */
export function afstandTotLijn(e: Pos, p: Punt): number {
  const pts = lijnPunten(e)
  let min = Infinity
  for (let i = 0; i <= 40; i++) {
    const q = opBocht(pts, i / 40)
    min = Math.min(min, Math.hypot(q.x - p.x, q.y - p.y))
  }
  return min
}

// ------------------------------------------------------------- opstellingen

/** Posities: diepte (0 = eigen doel, 1 = middenlijn) en breedte (0-1), rugnummer */
export const OPSTELLINGEN: Record<string, [number, number, string][]> = {
  '11 tegen 11: 4-3-3': [[0.03, 0.5, '1'], [0.3, 0.88, '2'], [0.24, 0.63, '4'], [0.24, 0.37, '5'], [0.3, 0.12, '3'], [0.52, 0.5, '6'], [0.64, 0.72, '8'], [0.64, 0.28, '10'], [0.9, 0.86, '7'], [0.94, 0.5, '9'], [0.9, 0.14, '11']],
  '11 tegen 11: 4-4-2': [[0.03, 0.5, '1'], [0.3, 0.88, '2'], [0.24, 0.63, '4'], [0.24, 0.37, '5'], [0.3, 0.12, '3'], [0.6, 0.88, '7'], [0.56, 0.62, '6'], [0.56, 0.38, '8'], [0.6, 0.12, '11'], [0.92, 0.62, '9'], [0.92, 0.38, '10']],
  '11 tegen 11: 3-5-2': [[0.03, 0.5, '1'], [0.25, 0.75, '4'], [0.22, 0.5, '5'], [0.25, 0.25, '3'], [0.58, 0.92, '2'], [0.5, 0.5, '6'], [0.62, 0.7, '8'], [0.62, 0.3, '10'], [0.58, 0.08, '11'], [0.92, 0.62, '9'], [0.92, 0.38, '7']],
  '8 tegen 8: 1-3-3-1': [[0.03, 0.5, '1'], [0.3, 0.8, '2'], [0.26, 0.5, '4'], [0.3, 0.2, '3'], [0.62, 0.82, '7'], [0.56, 0.5, '6'], [0.62, 0.18, '8'], [0.92, 0.5, '9']],
  '5 tegen 5: 1-2-1-1': [[0.03, 0.5, '1'], [0.35, 0.72, '2'], [0.35, 0.28, '3'], [0.62, 0.5, '6'], [0.92, 0.5, '9']],
}

/** Spelers van een opstelling op het veld; kant 'a' = links (of onder bij half/kwart veld) */
export function opstelling(veld: Veld, systeem: string, kant: 'a' | 'b', kleur: KleurWaarde): Element[] {
  const pos = OPSTELLINGEN[systeem] ?? []
  return pos.map(([d, b, nr], i) => {
    let x: number
    let y: number
    if (veld === 'half' || veld === 'kwart') {
      // doel boven: ploeg a verdedigt onder, ploeg b het doel boven
      const diep = kant === 'b' ? 5 + d * 50 : 59 - d * 50
      x = 15 + b * 70
      y = diep
    } else {
      x = kant === 'a' ? 4 + d * 44 : 96 - d * 44
      y = 5 + (kant === 'a' ? b : 1 - b) * 54
    }
    const keeper = i === 0
    return {
      id: nieuweId(),
      t: keeper ? 'keeper' : 'speler',
      x: klem(x, 0, SCHETS_B),
      y: klem(y, 0, SCHETS_H),
      l: nr,
      ...(keeper ? { k: kleur === 'groen' ? 'zwart' : 'groen' } : { k: kleur }),
    } as Element
  })
}

/** Hoekpunten van een zone (cirkel benaderd met 48 punten) */
export function vlakPunten(e: Pos & { t: ElementType }): Punt[] {
  const [x0, x1, y0, y1] = [Math.min(e.x, e.x2!), Math.max(e.x, e.x2!), Math.min(e.y, e.y2!), Math.max(e.y, e.y2!)]
  const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2]
  switch (e.t) {
    case 'cirkel':
      return Array.from({ length: 48 }, (_, i) => {
        const a = (i / 48) * Math.PI * 2
        return { x: mx + ((x1 - x0) / 2) * Math.cos(a), y: my + ((y1 - y0) / 2) * Math.sin(a) }
      })
    case 'driehoek':
      return [{ x: mx, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
    case 'ruit':
      return [{ x: mx, y: y0 }, { x: x1, y: my }, { x: mx, y: y1 }, { x: x0, y: my }]
    default:
      return [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
  }
}

/** Ligt p in een convexe veelhoek */
export function inVeelhoek(poly: Punt[], p: Punt): boolean {
  let teken = 0
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const c = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)
    if (Math.abs(c) < 1e-9) continue
    if (teken === 0) teken = Math.sign(c)
    else if (Math.sign(c) !== teken) return false
  }
  return true
}

/** Arceerlijnen (onder hoek, met tussenafstand) binnen een convexe veelhoek */
export function arceerLijnen(poly: Punt[], hoek: number, afstand: number): [Punt, Punt][] {
  if (poly.length < 3) return []
  const [dx, dy] = [Math.cos(hoek), Math.sin(hoek)]
  const [nx, ny] = [-dy, dx]
  const proj = poly.map((p) => p.x * nx + p.y * ny)
  const [min, max] = [Math.min(...proj), Math.max(...proj)]
  const uit: [Punt, Punt][] = []
  for (let c = Math.ceil(min / afstand) * afstand; c <= max; c += afstand) {
    // snijpunten van de lijn {p . n = c} met de randen
    const snij: Punt[] = []
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i]
      const b = poly[(i + 1) % poly.length]
      const [pa, pb] = [proj[i], proj[(i + 1) % poly.length]]
      if ((pa - c) * (pb - c) > 0 || pa === pb) continue
      const t = (c - pa) / (pb - pa)
      snij.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
    }
    if (snij.length < 2) continue
    snij.sort((p, q) => p.x * dx + p.y * dy - (q.x * dx + q.y * dy))
    const [p, q] = [snij[0], snij[snij.length - 1]]
    if (Math.hypot(q.x - p.x, q.y - p.y) > 0.05) uit.push([p, q])
  }
  return uit
}

// Halve breedte en hoogte van punt-elementen (in eigen assen), om te raken en voor de iconen
export const MAAT: Partial<Record<ElementType, [number, number]>> = {
  speler: [3.2, 2.7], keeper: [3.2, 2.7], trainer: [2.2, 2.2], bal: [1.5, 1.5], kegel: [1.9, 2.3], hoedje: [1.5, 1.2],
  hoepel: [2.9, 2.9], paal: [1.2, 3.4], pion: [2.6, 1.9], scheids: [3.2, 2.7], stok: [3.5, 1], boog: [2.3, 1.8], hesje: [1.7, 2.2],
  doelfront: [6.4, 2.5], popup: [3.3, 2], ladder: [7.2, 1.9], horde: [2.6, 1.3], pop: [1.7, 3.3], doel: [1.5, 6.2], minidoel: [1, 2.8],
  schijf: [1.3, 1.3], rebounder: [3.2, 2],
}
