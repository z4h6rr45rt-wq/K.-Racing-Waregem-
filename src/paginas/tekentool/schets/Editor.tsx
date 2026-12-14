import { hoofdletter } from '../../../data/tekst'
import { useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react'
import {
  ELEMENTEN,
  ELEMENT_TYPES,
  MAAT,
  KLEUREN,
  KLEURNAMEN,
  MAX_STAPPEN,
  OPSTELLINGEN,
  GROOTTE,
  RANDEN,
  VULLINGEN,
  inVeelhoek,
  kleurHex,
  vlakPunten,
  type Eigenschappen,
  type KleurWaarde,
  type Rand,
  type Vulling,
  opstelling,
  SCHETS_B,
  SCHETS_H,
  STAP_DUUR,
  VELDEN,
  afstandTotLijn,
  dupliceer,
  lijnPunten,
  metEigenschap,
  metPositie,
  metStapDuur,
  metZicht,
  nieuweId,
  opBocht,
  standOp,
  stapToevoegen,
  stapVerwijderen,
  verwijder,
  voegToe,
  vorm,
  type Element,
  type ElementType,
  type Getekend,
  type Kleur,
  type Pos,
  type Punt,
  type Schets,
  type Veld,
  VAK_GRENZEN,
  VAK_STANDAARD,
  grootteVoorMeter,
  wareMeter,
  vergroot,
} from '../../../data/schets'
import { Knop, cn } from '../../../ui'
import { useAnimatie } from './Speler'
import { Deel, Icoon, SchetsSvg, opLaag } from './Teken'
import { Icoon as LijnIcoon } from '../../../iconen'

type Tool = ElementType | 'kies'
type Sleep =
  | { soort: 'verplaats'; id: string; start: Punt; orig: Pos; bewogen: boolean; geschiedenis: boolean; bijKlik?: Element }
  | { soort: 'greep'; id: string; greep: 'p1' | 'p2' | 'p3' | 'p4' | 'bocht' | 'schaal'; bewogen: boolean }

const klem = (v: number, max: number) => Math.min(max, Math.max(0, v))
const klein = 'px-2 py-1 text-xs'

function raakt(e: Getekend, p: Punt): boolean {
  const v = vorm(e.t)
  if (v === 'lijn') return afstandTotLijn(e, p) < 1.3
  if (v === 'vlak') {
    const poly = vlakPunten(e)
    if (inVeelhoek(poly, p)) return true
    return e.f === 'leeg' ? false : poly.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 0.8)
  }
  const hoek = (-(e.r ?? 0) * Math.PI) / 180
  const [dx, dy] = [p.x - e.x, p.y - e.y]
  const [lx, ly] = [dx * Math.cos(hoek) - dy * Math.sin(hoek), dx * Math.sin(hoek) + dy * Math.cos(hoek)]
  const [hx, hy] = halveMaat(e)
  return Math.abs(lx) <= Math.max(hx, 1.5) && Math.abs(ly) <= Math.max(hy, 1.5)
}

/** Halve breedte en hoogte van een punt-element, met zijn grootte */
function halveMaat(e: Getekend): [number, number] {
  const [hx, hy] = e.t === 'tekst' ? [Math.max(2, (e.l ?? 'Tekst').length * 0.85), 1.9] : (MAAT[e.t] ?? [1.5, 1.5])
  const s = (e.s ?? 1) * (e.m ?? 1)
  return [hx * s, hy * s]
}

/** Greep om de grootte te wijzigen: rechtsonder het kader, mee gedraaid */
function schaalGreep(e: Getekend): Punt {
  const [hx, hy] = halveMaat(e)
  const a = ((e.r ?? 0) * Math.PI) / 180
  const [lx, ly] = [hx + 0.4, hy + 0.4]
  return { x: e.x + lx * Math.cos(a) - ly * Math.sin(a), y: e.y + lx * Math.sin(a) + ly * Math.cos(a) }
}

const bochtGreep = (e: Pos): Punt => {
  const [a, , b] = lijnPunten(e)
  return { x: (a.x + b.x) / 2 + (e.bx ?? 0), y: (a.y + b.y) / 2 + (e.by ?? 0) }
}

const GROEPEN = [...new Set(ELEMENT_TYPES.map((t) => ELEMENTEN[t].groep))]
const GROEP_KORT: Record<string, string> = { 'Zones en tekst': 'Zones' }
const SLEEP_TYPE = 'application/x-racone-onderdeel'
/** Korte namen onder de iconen; de volledige naam staat in de tooltip */
const KORT: Partial<Record<ElementType, string>> = {
  pion: 'Speler (boven)', scheids: 'Scheids', hesje: 'Hesje', stok: 'Stok op hoedjes', doel: 'Doel (boven)', doelfront: 'Doel (voor)', pop: 'Pop', paal: 'Slalompaal',
}

export function SchetsEditor({ waarde, onChange }: { waarde: Schets; onChange: (s: Schets) => void }) {
  const svg = useRef<SVGSVGElement>(null)
  const [tool, setTool] = useState<Tool>('speler')
  const [groep, setGroep] = useState<string>(GROEPEN[0])
  const [sel, setSel] = useState<string | null>(null)
  const [k, setK] = useState(0)
  const [terug, setTerug] = useState<Schets[]>([])
  const [vooruit, setVooruit] = useState<Schets[]>([])
  const [sleep, setSleep] = useState<Sleep | null>(null)
  const [nieuw, setNieuw] = useState<Element | null>(null)
  const [voorkeur, setVoorkeur] = useState<Partial<Record<ElementType, Partial<Eigenschappen>>>>({})
  const voorbeeld = useAnimatie(waarde, { lus: false, snelheid: 1 })
  const [systeem, setSysteem] = useState(Object.keys(OPSTELLINGEN)[0])
  const [ploegKleur, setPloegKleur] = useState<Kleur>('rood')
  const [kant, setKant] = useState<'a' | 'b'>('a')

  const stap = Math.min(k, waarde.stappen.length - 1)
  const stand = standOp(waarde, stap)
  const gekozen = stand.find((e) => e.id === sel) ?? null
  const n = waarde.stappen.length

  function zet(s: Schets) {
    setTerug((g) => [...g.slice(-60), waarde])
    setVooruit([])
    onChange(s)
  }
  function ongedaan() {
    if (!terug.length) return
    setVooruit((v) => [waarde, ...v])
    onChange(terug.at(-1)!)
    setTerug((g) => g.slice(0, -1))
  }
  function opnieuw() {
    if (!vooruit.length) return
    setTerug((g) => [...g, waarde])
    onChange(vooruit[0])
    setVooruit((v) => v.slice(1))
  }

  function punt(e: { clientX: number; clientY: number }): Punt {
    const m = svg.current!.getScreenCTM()!.inverse()
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m)
    return { x: klem(p.x, SCHETS_B), y: klem(p.y, SCHETS_H) }
  }

  // Bovenste element op een punt; zichtbare gaan voor verborgen
  function zoek(p: Punt, enkelPunten = false): Getekend | null {
    const lijst = opLaag(stand).reverse().filter((e) => !enkelPunten || vorm(e.t) === 'punt')
    return lijst.find((e) => e.zicht > 0 && raakt(e, p)) ?? lijst.find((e) => raakt(e, p)) ?? null
  }

  /** Greep van het gekozen element onder het punt (grootte, hoeken, uiteinden, bocht) */
  function greepOp(p: Punt): (Sleep & { soort: 'greep' }) | null {
    if (!gekozen) return null
    if (vorm(gekozen.t) === 'punt') {
      const g = schaalGreep(gekozen)
      return Math.hypot(g.x - p.x, g.y - p.y) < 1.6 ? { soort: 'greep', id: gekozen.id, greep: 'schaal', bewogen: false } : null
    }
    const grepen: [Sleep & { soort: 'greep' }, Punt][] = [
      [{ soort: 'greep', id: gekozen.id, greep: 'p1', bewogen: false }, { x: gekozen.x, y: gekozen.y }],
      [{ soort: 'greep', id: gekozen.id, greep: 'p2', bewogen: false }, { x: gekozen.x2!, y: gekozen.y2! }],
    ]
    if (vorm(gekozen.t) === 'lijn') grepen.push([{ soort: 'greep', id: gekozen.id, greep: 'bocht', bewogen: false }, bochtGreep(gekozen)])
    else
      grepen.push(
        [{ soort: 'greep', id: gekozen.id, greep: 'p3', bewogen: false }, { x: gekozen.x2!, y: gekozen.y }],
        [{ soort: 'greep', id: gekozen.id, greep: 'p4', bewogen: false }, { x: gekozen.x, y: gekozen.y2! }],
      )
    return grepen.find(([, q]) => Math.hypot(q.x - p.x, q.y - p.y) < 1.8)?.[0] ?? null
  }

  function pakVast(e: RPointerEvent<SVGSVGElement>, el: Getekend, p: Punt, bijKlik?: Element) {
    setTerug((h) => [...h.slice(-60), waarde])
    const { x, y, x2, y2 } = el
    setSleep({ soort: 'verplaats', id: el.id, start: p, orig: { x, y, x2, y2 }, bewogen: false, geschiedenis: true, bijKlik })
    svg.current?.setPointerCapture(e.pointerId)
  }

  const nieuwElement = (t: ElementType, p: Punt): Element => ({ id: nieuweId(), t, x: p.x, y: p.y, ...voorkeur[t], ...(t === 'tekst' ? { l: 'Tekst' } : {}) })

  function neer(e: RPointerEvent<SVGSVGElement>) {
    if (voorbeeld.speelt) return
    e.preventDefault()
    svg.current?.focus()
    const p = punt(e)
    // grepen van het gekozen element werken met elk gereedschap
    const g = greepOp(p)
    if (g) {
      setTerug((h) => [...h.slice(-60), waarde])
      setSleep(g)
      svg.current?.setPointerCapture(e.pointerId)
      return
    }
    if (tool === 'kies') {
      const raak = zoek(p)
      setSel(raak?.id ?? null)
      if (raak) pakVast(e, raak, p)
      return
    }
    const el = nieuwElement(tool, p)
    if (vorm(tool) === 'punt') {
      // slepen aan iets wat er al staat verplaatst het; een klik plaatst een nieuw onderdeel
      const raak = zoek(p, true)
      if (raak) {
        setSel(raak.id)
        pakVast(e, raak, p, el)
        return
      }
      zet(voegToe(waarde, stap, el))
      setSel(el.id)
      setSleep({ soort: 'verplaats', id: el.id, start: p, orig: { x: p.x, y: p.y }, bewogen: false, geschiedenis: false })
      svg.current?.setPointerCapture(e.pointerId)
    } else {
      setNieuw({ ...el, x2: p.x, y2: p.y })
      svg.current?.setPointerCapture(e.pointerId)
    }
  }

  function beweeg(e: RPointerEvent<SVGSVGElement>) {
    if (!nieuw && !sleep) return
    const p = punt(e)
    if (nieuw) {
      if (e.shiftKey && vorm(nieuw.t) === 'vlak') {
        const d = Math.max(Math.abs(p.x - nieuw.x), Math.abs(p.y - nieuw.y))
        return setNieuw({ ...nieuw, x2: nieuw.x + Math.sign(p.x - nieuw.x || 1) * d, y2: nieuw.y + Math.sign(p.y - nieuw.y || 1) * d })
      }
      return setNieuw({ ...nieuw, x2: p.x, y2: p.y })
    }
    if (!sleep) return
    if (sleep.soort === 'verplaats') {
      const [dx, dy] = [p.x - sleep.start.x, p.y - sleep.start.y]
      if (!sleep.bewogen && Math.hypot(dx, dy) < (sleep.bijKlik ? 0.8 : 0.3)) return
      const o = sleep.orig
      const nieuwePos: Partial<Pos> = { x: klem(o.x + dx, SCHETS_B), y: klem(o.y + dy, SCHETS_H) }
      if (o.x2 !== undefined) Object.assign(nieuwePos, { x2: klem(o.x2 + dx, SCHETS_B), y2: klem(o.y2! + dy, SCHETS_H) })
      onChange(metPositie(waarde, stap, sleep.id, nieuwePos))
    } else {
      const el = stand.find((x) => x.id === sleep.id)!
      let pos: Partial<Pos>
      if (sleep.greep === 'schaal') {
        const [hx, hy] = halveMaat({ ...el, s: 1 })
        const s = Math.hypot(p.x - el.x, p.y - el.y) / Math.hypot(hx + 0.4, hy + 0.4)
        onChange(metEigenschap(waarde, el.id, { s: Math.round(Math.min(GROOTTE.max, Math.max(GROOTTE.min, s)) * 20) / 20 }))
        if (!sleep.bewogen) setSleep({ ...sleep, bewogen: true })
        return
      }
      if (sleep.greep === 'p1') pos = { x: p.x, y: p.y }
      else if (sleep.greep === 'p2') pos = { x2: p.x, y2: p.y }
      else if (sleep.greep === 'p3') pos = { x2: p.x, y: p.y }
      else if (sleep.greep === 'p4') pos = { x: p.x, y2: p.y }
      else {
        const [a, , b] = lijnPunten(el)
        const [bx, by] = [p.x - (a.x + b.x) / 2, p.y - (a.y + b.y) / 2]
        pos = Math.hypot(bx, by) < 0.8 ? { bx: 0, by: 0 } : { bx, by }
      }
      onChange(metPositie(waarde, stap, sleep.id, pos))
    }
    if (!sleep.bewogen) setSleep({ ...sleep, bewogen: true })
  }

  function los() {
    if (nieuw) {
      const groot = vorm(nieuw.t) === 'lijn' ? Math.hypot(nieuw.x2! - nieuw.x, nieuw.y2! - nieuw.y) > 1.5 : Math.abs(nieuw.x2! - nieuw.x) > 2 && Math.abs(nieuw.y2! - nieuw.y) > 2
      if (groot) {
        zet(voegToe(waarde, stap, nieuw))
        setSel(nieuw.id)
      } else {
        // een klik zonder te slepen kiest wat er ligt
        setSel(zoek(nieuw)?.id ?? null)
      }
      setNieuw(null)
    }
    if (sleep && !sleep.bewogen) {
      if (sleep.soort === 'greep' || sleep.geschiedenis) setTerug((h) => h.slice(0, -1))
      if (sleep.soort === 'verplaats' && sleep.bijKlik) {
        zet(voegToe(waarde, stap, sleep.bijKlik))
        setSel(sleep.bijKlik.id)
      }
    }
    setSleep(null)
  }

  /** Onderdeel uit het palet op het veld laten vallen */
  function laatVallen(t: ElementType, p: Punt) {
    const el = nieuwElement(t, p)
    if (vorm(t) === 'lijn') Object.assign(el, { x: klem(p.x - 5, SCHETS_B), y: klem(p.y + 3, SCHETS_H), x2: klem(p.x + 5, SCHETS_B), y2: klem(p.y - 3, SCHETS_H) })
    if (vorm(t) === 'vlak') Object.assign(el, { x: klem(p.x - 6, SCHETS_B), y: klem(p.y - 4, SCHETS_H), x2: klem(p.x + 6, SCHETS_B), y2: klem(p.y + 4, SCHETS_H) })
    zet(voegToe(waarde, stap, el))
    setSel(el.id)
    svg.current?.focus()
  }

  function toets(e: KeyboardEvent) {
    const doel = e.target as HTMLElement
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(doel.tagName)) return
    const ctrl = e.ctrlKey || e.metaKey
    if (ctrl && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      if (e.shiftKey) opnieuw()
      else ongedaan()
    } else if (ctrl && e.key.toLowerCase() === 'y') {
      e.preventDefault()
      opnieuw()
    } else if (ctrl && e.key.toLowerCase() === 'd' && gekozen) {
      e.preventDefault()
      kopie()
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && gekozen) {
      e.preventDefault()
      weg()
    } else if (e.key === 'Escape' || (!ctrl && e.key.toLowerCase() === 'v')) {
      if (e.key === 'Escape') setSel(null)
      setTool('kies')
    } else if (gekozen && e.key.startsWith('Arrow')) {
      e.preventDefault()
      const d = e.shiftKey ? 2 : 0.5
      const [dx, dy] = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key] ?? [0, 0]
      const pos: Partial<Pos> = { x: klem(gekozen.x + dx, SCHETS_B), y: klem(gekozen.y + dy, SCHETS_H) }
      if (gekozen.x2 !== undefined) Object.assign(pos, { x2: klem(gekozen.x2 + dx, SCHETS_B), y2: klem(gekozen.y2! + dy, SCHETS_H) })
      zet(metPositie(waarde, stap, gekozen.id, pos))
    }
  }

  const weg = () => {
    if (!gekozen) return
    zet(verwijder(waarde, gekozen.id))
    setSel(null)
  }
  const kopie = () => {
    if (!gekozen) return
    const d = dupliceer(waarde, stap, gekozen.id)
    zet(d.schets)
    setSel(d.id)
  }
  /** Eigenschap van het gekozen element (en onthouden voor nieuwe van dat soort) */
  function eig(v: Partial<Eigenschappen>, opGeschiedenis = true) {
    const t = gekozen?.t ?? (tool !== 'kies' ? tool : null)
    if (t) {
      const { l: _l, ...rest } = v
      void _l
      setVoorkeur((x) => ({ ...x, [t]: { ...x[t], ...rest } }))
    }
    if (gekozen) (opGeschiedenis ? zet : onChange)(metEigenschap(waarde, gekozen.id, v))
  }
  const geschiedenisMoment = () => setTerug((h) => [...h.slice(-60), waarde])
  const bewegingInStap = gekozen && stap > 0 && waarde.stappen[stap].p?.[gekozen.id]
  function bewegingWeg() {
    if (!gekozen) return
    const stappen = [...waarde.stappen]
    const p = { ...stappen[stap].p }
    delete p[gekozen.id]
    stappen[stap] = { ...stappen[stap], p }
    zet({ ...waarde, stappen })
  }

  // Waar spelers en materiaal in de vorige stap stonden
  const vorige = stap > 0 && !voorbeeld.speelt ? standOp(waarde, stap - 1) : []
  const verschoven = vorige.filter((v, i) => {
    const h = stand[i]
    return vorm(v.t) === 'punt' && v.zicht > 0 && h.zicht > 0 && Math.hypot(v.x - h.x, v.y - h.y) > 0.3
  })

  const kleurType = gekozen?.t ?? (tool !== 'kies' ? tool : null)
  const toonKleur = kleurType && ELEMENTEN[kleurType].kleur
  const actieveKleur: KleurWaarde | undefined = gekozen
    ? (gekozen.k ?? ELEMENTEN[gekozen.t].kleur)
    : kleurType
      ? (voorkeur[kleurType]?.k ?? ELEMENTEN[kleurType].kleur)
      : undefined
  const def = gekozen ? ELEMENTEN[gekozen.t] : null

  const tegel = (t: ElementType) => (
    <button
      key={t}
      type="button"
      title={`${ELEMENTEN[t].naam}: klik en klik dan op het veld, of sleep naar het veld`}
      aria-label={ELEMENTEN[t].naam}
      aria-pressed={tool === t}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(SLEEP_TYPE, t)
        e.dataTransfer.effectAllowed = 'copy'
      }}
      onClick={() => {
        setTool(t)
        setSel(null)
      }}
      className={cn(
        'flex cursor-grab flex-col items-center gap-1 rounded-lg border px-1 pt-1.5 pb-1 text-[11px] leading-tight transition-colors active:cursor-grabbing',
        tool === t ? 'border-rood bg-rood/5 text-rood ring-1 ring-rood' : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400 hover:bg-zinc-50',
      )}
    >
      <span className="flex h-11 w-full items-center justify-center rounded-md bg-zinc-100">
        <Icoon t={t} k={voorkeur[t]?.k} className="h-9 w-9" />
      </span>
      <span className="line-clamp-2 min-h-[2lh] text-center">{KORT[t] ?? ELEMENTEN[t].naam}</span>
    </button>
  )
  const icoonKnop = 'inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 disabled:hover:bg-transparent'

  return (
    <div onKeyDown={toets} className="grid gap-3 lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)_15rem]">
      {/* Palet */}
      <div className="space-y-2 lg:self-start">
        <div role="tablist" aria-label="Onderdelen" className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-100 p-1 sm:grid-cols-6 lg:grid-cols-3">
          {[...GROEPEN, 'Opstelling'].map((g) => (
            <button
              key={g}
              type="button"
              role="tab"
              aria-selected={groep === g}
              onClick={() => setGroep(g)}
              className={cn('rounded-lg px-2 py-1 text-xs font-medium', groep === g ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600 hover:text-zinc-900')}
            >
              {GROEP_KORT[g] ?? g}
            </button>
          ))}
        </div>
        <div role="tabpanel" aria-label={groep}>
          {groep === 'Opstelling' ? (
        <div className="space-y-1.5">
          <p className="text-xs text-gedempt">Plaats een volledig team in een systeem. De volgende keer komt de tegenstander aan de andere kant.</p>
          <select aria-label="Systeem" value={systeem} onChange={(e) => setSysteem(e.target.value)} className="veld py-1 text-xs">
            {Object.keys(OPSTELLINGEN).map((x) => <option key={x} value={x}>{hoofdletter(String(x))}</option>)}
          </select>
          <div className="flex gap-1">
            <select aria-label="Ploegkleur" value={ploegKleur} onChange={(e) => setPloegKleur(e.target.value as Kleur)} className="veld py-1 text-xs">
              {KLEURNAMEN.map((x) => <option key={x} value={x}>{hoofdletter(String(x))}</option>)}
            </select>
            <select aria-label="Kant" value={kant} onChange={(e) => setKant(e.target.value as 'a' | 'b')} className="veld py-1 text-xs">
              <option value="a">{hoofdletter(String(waarde.veld === 'half' || waarde.veld === 'kwart' ? 'onder' : 'links'))}</option>
              <option value="b">{hoofdletter(String(waarde.veld === 'half' || waarde.veld === 'kwart' ? 'boven' : 'rechts'))}</option>
            </select>
          </div>
          <Knop
            type="button"
            variant="secundair"
            className={cn(klein, 'w-full')}
            onClick={() => {
              let s = waarde
              for (const el of opstelling(waarde.veld, systeem, kant, ploegKleur)) s = voegToe(s, stap, el)
              zet(s)
              setSel(null)
              setKant(kant === 'a' ? 'b' : 'a')
              setPloegKleur(ploegKleur === 'rood' ? 'blauw' : 'rood')
            }}
          >
            Opstelling plaatsen
          </Knop>
        </div>

          ) : (
            <div role="toolbar" aria-label="Tekentool" className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 lg:grid-cols-3">
              {ELEMENT_TYPES.filter((t) => ELEMENTEN[t].groep === groep).map(tegel)}
            </div>
          )}
        </div>
        <p className="hidden text-[11px] leading-snug text-gedempt lg:block">
          Klik een onderdeel aan en klik op het veld, of sleep het naar het veld. Wat er al staat, versleep je meteen.
        </p>
      </div>

      {/* Tekenveld */}
      <div className="min-w-0 lg:row-span-2 xl:sticky xl:top-4 xl:self-start">
        <div className="mb-2 flex flex-wrap items-center gap-1 rounded-xl border border-rand bg-white p-1">
          <button
            type="button"
            aria-label="Selecteren en verplaatsen"
            title="Selecteren en verplaatsen (V of Esc)"
            aria-pressed={tool === 'kies'}
            onClick={() => setTool('kies')}
            className={cn(icoonKnop, tool === 'kies' && 'bg-zinc-900 text-white hover:bg-zinc-900')}
          >
            <LijnIcoon naam="cursor" grootte={16} /> Selecteren
          </button>
          <span className="mx-1 h-5 w-px bg-zinc-200" aria-hidden="true" />
          <label className="flex items-center gap-1.5 text-xs">
            <span className="text-gedempt">Veld</span>
            <select
              aria-label="Veld"
              value={waarde.veld}
              onChange={(e) => zet({ ...waarde, veld: e.target.value as Veld })}
              className="veld w-auto! py-1 text-xs"
            >
              {Object.entries(VELDEN).map(([v, naam]) => <option key={v} value={v}>{hoofdletter(String(naam))}</option>)}
            </select>
          </label>
          {waarde.veld === 'vak' && (
            <span className="flex items-center gap-1 text-xs">
              {(['b', 'l'] as const).map((k) => (
                <input
                  key={k}
                  type="number"
                  aria-label={k === 'b' ? 'Breedte oefenvak (m)' : 'Lengte oefenvak (m)'}
                  title={k === 'b' ? 'Breedte in meter' : 'Lengte in meter'}
                  min={VAK_GRENZEN.min}
                  max={k === 'b' ? VAK_GRENZEN.maxB : VAK_GRENZEN.maxL}
                  value={(waarde.vak ?? VAK_STANDAARD)[k]}
                  onChange={(e) => {
                    const v = Math.round(Number(e.target.value))
                    if (!Number.isFinite(v) || v < VAK_GRENZEN.min || v > (k === 'b' ? VAK_GRENZEN.maxB : VAK_GRENZEN.maxL)) return
                    zet({ ...waarde, vak: { ...(waarde.vak ?? VAK_STANDAARD), [k]: v } })
                  }}
                  className="veld w-16! py-1 text-xs"
                />
              )).flatMap((x, i) => (i ? [<span key="x" className="text-gedempt">×</span>, x] : [x]))}
              <span className="text-gedempt">m</span>
            </span>
          )}
          <label className="flex items-center gap-1 text-xs" title="Materiaal en doelen op de schaal van het veld; spelers blijven leesbaar">
            <input type="checkbox" checked={!!waarde.schaal} onChange={(e) => zet({ ...waarde, schaal: e.target.checked || undefined })} />
            Op schaal
          </label>
          <span className="ml-auto flex items-center gap-0.5">
            <button type="button" className={icoonKnop} disabled={!terug.length} onClick={ongedaan} aria-label="Ongedaan maken" title="Ongedaan maken (Ctrl+Z)">
              <LijnIcoon naam="ongedaan" grootte={16} />
            </button>
            <button type="button" className={icoonKnop} disabled={!vooruit.length} onClick={opnieuw} aria-label="Opnieuw" title="Opnieuw (Ctrl+Y)">
              <LijnIcoon naam="opnieuw" grootte={16} />
            </button>
            <button
              type="button"
              className={icoonKnop}
              disabled={!waarde.items.length && n === 1}
              aria-label="Alles wissen"
              title="Alles wissen"
              onClick={() => {
                if (window.confirm('De hele schets wissen, met alle stappen?')) {
                  zet({ ...waarde, items: [], stappen: [{}] })
                  setSel(null)
                  setK(0)
                }
              }}
            >
              <LijnIcoon naam="prullenbak" grootte={16} />
            </button>
          </span>
        </div>

        <SchetsSvg
          ref={svg}
          schets={waarde}
          stap={voorbeeld.speelt ? voorbeeld.k : stap}
          t={voorbeeld.speelt ? voorbeeld.t : 0}
          tabIndex={0}
          role="application"
          label="Tekenveld"
          className={cn(
            'block w-full touch-none rounded-xl shadow-sm outline-none select-none focus-visible:ring-2 focus-visible:ring-geel',
            voorbeeld.speelt ? 'cursor-default' : tool === 'kies' ? 'cursor-default' : 'cursor-crosshair',
          )}
          onPointerDown={neer}
          onPointerMove={beweeg}
          onPointerUp={los}
          onPointerCancel={los}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes(SLEEP_TYPE)) e.preventDefault()
          }}
          onDrop={(e) => {
            const t = e.dataTransfer.getData(SLEEP_TYPE) as ElementType
            if (!ELEMENTEN[t] || voorbeeld.speelt) return
            e.preventDefault()
            laatVallen(t, punt(e))
          }}
        >
          {!voorbeeld.speelt && (
            <>
              {/* verborgen elementen, vaag */}
              {stand.filter((e) => e.zicht === 0).map((e) => (
                <g key={`v${e.id}`} opacity={0.25}>
                  <Deel e={{ ...e, zicht: 1 }} />
                </g>
              ))}
              {/* waar ze in de vorige stap stonden */}
              {verschoven.map((v) => {
                const h = stand.find((x) => x.id === v.id)!
                return (
                  <g key={`g${v.id}`} pointerEvents="none">
                    <g opacity={0.3}><Deel e={v} /></g>
                    <line x1={v.x} y1={v.y} x2={h.x} y2={h.y} stroke="#fff" strokeWidth={0.25} strokeDasharray="0.6 0.6" opacity={0.8} />
                  </g>
                )
              })}
              {nieuw && <Deel e={{ ...nieuw, zicht: 1 }} />}
              {gekozen && <Selectie e={gekozen} />}
            </>
          )}
        </SchetsSvg>

        {/* Stappen */}
        <div className="mt-2 rounded-xl border border-rand bg-zinc-50 p-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold">Animatie</span>
            {waarde.stappen.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Stap ${i + 1}`}
                aria-pressed={i === stap && !voorbeeld.speelt}
                onClick={() => {
                  voorbeeld.pauze()
                  setK(i)
                }}
                className={cn('h-7 min-w-7 rounded-md border px-1 text-xs font-semibold', i === stap ? 'border-rood bg-rood text-white' : 'border-rand hover:border-rood')}
              >
                {i + 1}
              </button>
            ))}
            <Knop
              type="button"
              variant="secundair"
              className={klein}
              disabled={n >= MAX_STAPPEN}
              onClick={() => {
                zet(stapToevoegen(waarde, stap))
                setK(stap + 1)
              }}
            >
              + Stap
            </Knop>
            {stap > 0 && (
              <>
                <label className="flex items-center gap-1 text-xs">
                  <span className="text-gedempt">overgang</span>
                  <select
                    aria-label="Duur van de overgang"
                    value={waarde.stappen[stap].d ?? STAP_DUUR}
                    onChange={(e) => zet(metStapDuur(waarde, stap, Number(e.target.value)))}
                    className="veld w-auto! py-1 text-xs"
                  >
                    {[0.5, 1, 1.5, 2, 3, 4, 6].map((d) => <option key={d} value={d}>{String(d).replace('.', ',')} s</option>)}
                  </select>
                </label>
                <Knop
                  type="button"
                  variant="stil"
                  className={klein}
                  onClick={() => {
                    zet(stapVerwijderen(waarde, stap))
                    setK(stap - 1)
                  }}
                >
                  Stap verwijderen
                </Knop>
              </>
            )}
            {n > 1 && (
              <Knop type="button" className={cn(klein, 'ml-auto')} onClick={voorbeeld.speelt ? voorbeeld.pauze : voorbeeld.opnieuw}>
                {voorbeeld.speelt ? '■ Stop' : '▶ Afspelen'}
              </Knop>
            )}
          </div>
          <p className="mt-1.5 text-xs text-gedempt">
            {n === 1
              ? 'Teken de beginopstelling. Met + Stap maak je een animatie: verplaats in de nieuwe stap spelers en bal naar hun volgende plaats.'
              : stap === 0
                ? 'Stap 1 is de beginopstelling. Kies een volgende stap om bewegingen te tekenen.'
                : `Stap ${stap + 1}: sleep wat beweegt naar de nieuwe plaats (de stippellijn toont waar het vandaan komt). Wat je hier toevoegt, verschijnt pas vanaf deze stap.`}
          </p>
        </div>
        <p className="mt-1 text-xs text-gedempt">
          Lijnen en zones teken je door te slepen; een lijn buig je met de middelste greep. Toetsen: V of Esc selecteert, Delete verwijdert,
          pijltjes verschuiven, Ctrl+D dupliceert, Ctrl+Z maakt ongedaan.
        </p>
      </div>

      {/* Eigenschappen */}
      <div className="space-y-3 rounded-xl border border-rand bg-white p-2.5 lg:self-start">
        <p className="text-[11px] font-semibold tracking-wide text-gedempt uppercase">
          {gekozen && def ? def.naam : tool !== 'kies' ? `Nieuw: ${ELEMENTEN[tool].naam}` : 'Eigenschappen'}
        </p>
        {!toonKleur && !gekozen && <p className="text-xs text-gedempt">Klik op iets in het veld om het aan te passen.</p>}
        {toonKleur && (
            <div>
              <p className="mb-1 text-[11px] font-semibold tracking-wide text-gedempt uppercase">
                {kleurType === 'speler' || kleurType === 'keeper' ? 'Hesje' : 'Kleur'}
              </p>
              <div className="flex flex-wrap gap-1" role="group" aria-label="Kleur">
                {KLEURNAMEN.map((kl) => (
                  <button
                    key={kl}
                    type="button"
                    aria-label={kl}
                    aria-pressed={actieveKleur === kl}
                    onClick={() => eig({ k: kl })}
                    className={cn('h-6 w-6 rounded-full border-2', actieveKleur === kl ? 'border-zinc-900 ring-2 ring-geel' : 'border-zinc-300')}
                    style={{ background: KLEUREN[kl] }}
                  />
                ))}
                <label
                  title="Eigen kleur"
                  className={cn(
                    'relative flex h-6 w-6 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 text-[10px] font-bold',
                    actieveKleur?.startsWith('#') ? 'border-zinc-900 ring-2 ring-geel' : 'border-zinc-300',
                  )}
                  style={{ background: actieveKleur?.startsWith('#') ? actieveKleur : 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }}
                >
                  <input
                    type="color"
                    aria-label="Eigen kleur"
                    value={actieveKleur ? kleurHex(actieveKleur) : '#ffffff'}
                    onFocus={geschiedenisMoment}
                    onChange={(e) => eig({ k: e.target.value as KleurWaarde }, false)}
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                </label>
              </div>
            </div>
          )}

        {gekozen && def && (
            <div className="space-y-2 border-t border-rand pt-2 text-xs" aria-label="Eigenschappen">
              {gekozen.zicht === 0 && <p className="font-semibold">Verborgen in deze stap</p>}
              {def.label && (
                <div>
                  <label className="label" htmlFor="s-label">
                    {gekozen.t === 'speler' || gekozen.t === 'keeper' ? 'Nummer of letter' : gekozen.t === 'zone' || gekozen.t === 'cirkel' ? 'Naam van de zone' : 'Tekst'}
                  </label>
                  <input
                    id="s-label"
                    value={gekozen.l ?? ''}
                    maxLength={24}
                    onChange={(e) => onChange(metEigenschap(waarde, gekozen.id, { l: e.target.value }))}
                    onFocus={() => setTerug((h) => [...h.slice(-60), waarde])}
                    className="veld py-1 text-xs"
                  />
                </div>
              )}
              {def.draai && (
                <div>
                  <label className="label" htmlFor="s-draai">Draaiing ({gekozen.r ?? 0}°)</label>
                  <input
                    id="s-draai"
                    type="range"
                    min={0}
                    max={345}
                    step={15}
                    value={gekozen.r ?? 0}
                    onPointerDown={() => setTerug((h) => [...h.slice(-60), waarde])}
                    onChange={(e) => onChange(metEigenschap(waarde, gekozen.id, { r: Number(e.target.value) }))}
                    className="w-full accent-rood"
                  />
                </div>
              )}
              <div>
                <label className="label" htmlFor="s-grootte">
                  {vorm(gekozen.t) === 'punt' ? 'Grootte' : 'Lijndikte'} ({Math.round((gekozen.s ?? 1) * 100)}%)
                </label>
                <input
                  id="s-grootte"
                  type="range"
                  min={GROOTTE.min}
                  max={GROOTTE.max}
                  step={0.05}
                  value={gekozen.s ?? 1}
                  onPointerDown={geschiedenisMoment}
                  onKeyDown={geschiedenisMoment}
                  onChange={(e) => eig({ s: Number(e.target.value) }, false)}
                  className="w-full accent-rood"
                />
                {waarde.schaal && wareMeter(gekozen.t) !== null && ELEMENTEN[gekozen.t].groep !== 'Spelers' && (
                  <div className="mt-1 flex items-center gap-1 text-xs">
                    <label htmlFor="s-meter" className="text-gedempt">Ware grootte</label>
                    <input
                      id="s-meter"
                      type="number"
                      step={0.05}
                      min={0.05}
                      className="veld w-20! py-1 text-xs"
                      value={Math.round(wareMeter(gekozen.t, gekozen.s ?? 1)! * 100) / 100}
                      onFocus={geschiedenisMoment}
                      onChange={(e) => {
                        const m = Number(e.target.value)
                        if (m > 0) eig({ s: grootteVoorMeter(gekozen.t, m) }, false)
                      }}
                    />
                    <span className="text-gedempt">m</span>
                    {vergroot(waarde, gekozen.t) && <span className="text-gedempt">(op dit veld groter getekend, anders onzichtbaar)</span>}
                  </div>
                )}
              </div>
              {vorm(gekozen.t) === 'vlak' && (
                <>
                  <div className="grid grid-cols-2 gap-1">
                    <div>
                      <label className="label" htmlFor="s-vulling">Vulling</label>
                      <select id="s-vulling" value={gekozen.f ?? 'vlak'} onChange={(e) => eig({ f: e.target.value as Vulling })} className="veld py-1 text-xs">
                        {Object.entries(VULLINGEN).map(([v, n]) => <option key={v} value={v}>{hoofdletter(String(n))}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="label" htmlFor="s-rand">Rand</label>
                      <select id="s-rand" value={gekozen.rs ?? 'stippel'} onChange={(e) => eig({ rs: e.target.value as Rand })} className="veld py-1 text-xs">
                        {Object.entries(RANDEN).map(([v, n]) => <option key={v} value={v}>{hoofdletter(String(n))}</option>)}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="label" htmlFor="s-dekking">Dekking ({Math.round((gekozen.o ?? 0.22) * 100)}%)</label>
                    <input
                      id="s-dekking"
                      type="range"
                      min={0.05}
                      max={1}
                      step={0.05}
                      value={gekozen.o ?? 0.22}
                      onPointerDown={geschiedenisMoment}
                      onKeyDown={geschiedenisMoment}
                      onChange={(e) => eig({ o: Number(e.target.value) }, false)}
                      className="w-full accent-rood"
                    />
                  </div>
                  <p className="text-[11px] text-gedempt">
                    Breedte {Math.round(Math.abs(gekozen.x2! - gekozen.x) * 10) / 10} × hoogte {Math.round(Math.abs(gekozen.y2! - gekozen.y) * 10) / 10}. Sleep de hoeken om de afmetingen te wijzigen.
                  </p>
                </>
              )}
              <div className="flex flex-wrap gap-1">
                {vorm(gekozen.t) === 'lijn' && (gekozen.bx || gekozen.by) ? (
                  <Knop type="button" variant="secundair" className={klein} onClick={() => zet(metPositie(waarde, stap, gekozen.id, { bx: 0, by: 0 }))}>
                    Recht maken
                  </Knop>
                ) : null}
                {vorm(gekozen.t) === 'vlak' && (
                  <Knop
                    type="button"
                    variant="secundair"
                    className={klein}
                    onClick={() => {
                      const d = Math.min(Math.abs(gekozen.x2! - gekozen.x), Math.abs(gekozen.y2! - gekozen.y))
                      zet(metPositie(waarde, stap, gekozen.id, { x2: gekozen.x + Math.sign(gekozen.x2! - gekozen.x || 1) * d, y2: gekozen.y + Math.sign(gekozen.y2! - gekozen.y || 1) * d }))
                    }}
                  >
                    {gekozen.t === 'cirkel' ? 'Echte cirkel' : 'Gelijke zijden'}
                  </Knop>
                )}
                <Knop type="button" variant="secundair" className={klein} onClick={kopie}>Dupliceren</Knop>
                <Knop type="button" variant="secundair" className={klein} onClick={() => zet(metZicht(waarde, stap, gekozen.id, gekozen.zicht === 0))}>
                  {gekozen.zicht === 0 ? 'Tonen vanaf deze stap' : stap > 0 ? 'Verbergen vanaf deze stap' : 'Verbergen bij de start'}
                </Knop>
                {bewegingInStap && (
                  <Knop type="button" variant="secundair" className={klein} onClick={bewegingWeg}>
                    Beweging in deze stap ongedaan
                  </Knop>
                )}
                <Knop type="button" variant="gevaar" className={klein} onClick={weg}>Verwijderen</Knop>
              </div>
            </div>
          )}
      </div>
    </div>
  )
}

function Selectie({ e }: { e: Getekend }) {
  const v = vorm(e.t)
  const greep = (p: Punt, vorm: 'rond' | 'ruit' = 'rond', key?: string) =>
    vorm === 'rond' ? (
      <circle key={key} cx={p.x} cy={p.y} r={0.9} fill="#ffd100" stroke="#18181b" strokeWidth={0.2} />
    ) : (
      <rect key={key} x={p.x - 0.8} y={p.y - 0.8} width={1.6} height={1.6} transform={`rotate(45 ${p.x} ${p.y})`} fill="#fff" stroke="#18181b" strokeWidth={0.2} />
    )
  if (v === 'lijn') {
    const pts = lijnPunten(e)
    const m = opBocht(pts, 0.5)
    return (
      <g pointerEvents="none">
        {greep(pts[0], 'rond', 'a')}
        {greep(pts[2], 'rond', 'b')}
        {greep(m, 'ruit', 'm')}
      </g>
    )
  }
  if (v === 'vlak') {
    return (
      <g pointerEvents="none">
        <rect x={Math.min(e.x, e.x2!)} y={Math.min(e.y, e.y2!)} width={Math.abs(e.x2! - e.x)} height={Math.abs(e.y2! - e.y)} fill="none" stroke="#ffd100" strokeWidth={0.25} strokeDasharray="0.8 0.5" />
        {greep({ x: e.x, y: e.y }, 'rond', 'a')}
        {greep({ x: e.x2!, y: e.y2! }, 'rond', 'b')}
        {greep({ x: e.x2!, y: e.y }, 'rond', 'c')}
        {greep({ x: e.x, y: e.y2! }, 'rond', 'd')}
      </g>
    )
  }
  const [hx, hy] = halveMaat(e)
  return (
    <g pointerEvents="none">
      <g transform={`translate(${e.x},${e.y})${e.r ? ` rotate(${e.r})` : ''}`}>
        <rect x={-hx - 0.4} y={-hy - 0.4} width={2 * hx + 0.8} height={2 * hy + 0.8} rx={0.6} fill="none" stroke="#ffd100" strokeWidth={0.3} strokeDasharray="0.8 0.5" />
      </g>
      {greep(schaalGreep(e), 'ruit', 's')}
    </g>
  )
}
