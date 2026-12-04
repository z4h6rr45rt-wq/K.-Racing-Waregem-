import { useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react'
import {
  ELEMENTEN,
  ELEMENT_TYPES,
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
} from '../../../data/schets'
import { Knop, cn } from '../../../ui'
import { useAnimatie } from './Speler'
import { Deel, Icoon, SchetsSvg, opLaag } from './Teken'

type Tool = ElementType | 'kies'
type Sleep =
  | { soort: 'verplaats'; id: string; start: Punt; orig: Pos; bewogen: boolean }
  | { soort: 'greep'; id: string; greep: 'p1' | 'p2' | 'p3' | 'p4' | 'bocht' | 'schaal'; bewogen: boolean }

const klem = (v: number, max: number) => Math.min(max, Math.max(0, v))
const klein = 'px-2 py-1 text-xs'

// Halve breedte en hoogte om een element te raken (in eigen assen)
const RAAK: Partial<Record<ElementType, [number, number]>> = {
  speler: [3.2, 2.7], keeper: [3.2, 2.7], trainer: [2.2, 2.2], bal: [1.5, 1.5], kegel: [1.9, 2.3], hoedje: [1.5, 1.2],
  hoepel: [2.9, 2.9], paal: [1.2, 3.4], pion: [2.6, 1.9], scheids: [3.2, 2.7], stok: [3.5, 1], boog: [2.3, 1.8], hesje: [1.7, 2.2],
  doelfront: [6.4, 2.5], popup: [3.3, 2], ladder: [7.2, 1.9], horde: [2.6, 1.3], pop: [1.7, 3.3], doel: [1.5, 6.2], minidoel: [1, 2.8],
}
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
  const [hx, hy] = e.t === 'tekst' ? [Math.max(2, (e.l ?? 'Tekst').length * 0.85), 1.9] : (RAAK[e.t] ?? [1.5, 1.5])
  const s = e.s ?? 1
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

export function SchetsEditor({ waarde, onChange }: { waarde: Schets; onChange: (s: Schets) => void }) {
  const svg = useRef<SVGSVGElement>(null)
  const [tool, setTool] = useState<Tool>('speler')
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

  function punt(e: RPointerEvent): Punt {
    const m = svg.current!.getScreenCTM()!.inverse()
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m)
    return { x: klem(p.x, SCHETS_B), y: klem(p.y, SCHETS_H) }
  }

  // Bovenste element op een punt; zichtbare gaan voor verborgen
  function zoek(p: Punt): Getekend | null {
    const lijst = opLaag(stand).reverse()
    return lijst.find((e) => e.zicht > 0 && raakt(e, p)) ?? lijst.find((e) => raakt(e, p)) ?? null
  }

  function neer(e: RPointerEvent<SVGSVGElement>) {
    if (voorbeeld.speelt) return
    e.preventDefault()
    svg.current?.focus()
    const p = punt(e)
    if (tool === 'kies') {
      if (gekozen && vorm(gekozen.t) === 'punt' && Math.hypot(schaalGreep(gekozen).x - p.x, schaalGreep(gekozen).y - p.y) < 1.6) {
        setTerug((h) => [...h.slice(-60), waarde])
        setSleep({ soort: 'greep', id: gekozen.id, greep: 'schaal', bewogen: false })
        svg.current?.setPointerCapture(e.pointerId)
        return
      }
      if (gekozen && vorm(gekozen.t) !== 'punt') {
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
        const g = grepen.find(([, q]) => Math.hypot(q.x - p.x, q.y - p.y) < 1.8)
        if (g) {
          setTerug((h) => [...h.slice(-60), waarde])
          setSleep(g[0])
          svg.current?.setPointerCapture(e.pointerId)
          return
        }
      }
      const raak = zoek(p)
      setSel(raak?.id ?? null)
      if (raak) {
        setTerug((h) => [...h.slice(-60), waarde])
        const { x, y, x2, y2 } = raak
        setSleep({ soort: 'verplaats', id: raak.id, start: p, orig: { x, y, x2, y2 }, bewogen: false })
        svg.current?.setPointerCapture(e.pointerId)
      }
      return
    }
    const el: Element = { id: nieuweId(), t: tool, x: p.x, y: p.y, ...voorkeur[tool] }
    if (tool === 'tekst') el.l = 'Tekst'
    if (vorm(tool) === 'punt') {
      zet(voegToe(waarde, stap, el))
      setSel(el.id)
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
      if (!sleep.bewogen && Math.hypot(dx, dy) < 0.3) return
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
      }
      setNieuw(null)
    }
    if (sleep && !sleep.bewogen) setTerug((h) => h.slice(0, -1))
    setSleep(null)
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
    } else if (e.key === 'Escape') {
      setSel(null)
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

  return (
    <div onKeyDown={toets} className="grid gap-3 xl:grid-cols-[14rem_1fr]">
      {/* Gereedschap */}
      <div className="space-y-3">
        <div role="toolbar" aria-label="Tekentool" className="space-y-2">
          <button
            type="button"
            aria-pressed={tool === 'kies'}
            onClick={() => setTool('kies')}
            className={cn('flex w-full items-center gap-2 rounded-md border px-2 py-1 text-xs font-medium', tool === 'kies' ? 'border-rood bg-rood text-white' : 'border-rand hover:border-rood')}
          >
            <span className="flex h-6 w-6 items-center justify-center text-base" aria-hidden="true">⬉</span> Selecteren en verplaatsen
          </button>
          {/* kleur en eigenschappen staan bovenaan, dicht bij het veld */}
          <div className="space-y-3">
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
            <div className="space-y-2 rounded-md border border-rand p-2 text-xs" aria-label="Eigenschappen">
              <p className="font-semibold">{def.naam}{gekozen.zicht === 0 ? ' (verborgen in deze stap)' : ''}</p>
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
              </div>
              {vorm(gekozen.t) === 'vlak' && (
                <>
                  <div className="grid grid-cols-2 gap-1">
                    <div>
                      <label className="label" htmlFor="s-vulling">Vulling</label>
                      <select id="s-vulling" value={gekozen.f ?? 'vlak'} onChange={(e) => eig({ f: e.target.value as Vulling })} className="veld py-1 text-xs">
                        {Object.entries(VULLINGEN).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="label" htmlFor="s-rand">Rand</label>
                      <select id="s-rand" value={gekozen.rs ?? 'stippel'} onChange={(e) => eig({ rs: e.target.value as Rand })} className="veld py-1 text-xs">
                        {Object.entries(RANDEN).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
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
          {GROEPEN.map((g) => (
            <div key={g}>
              <p className="mb-1 text-[11px] font-semibold tracking-wide text-gedempt uppercase">{g}</p>
              <div className="grid grid-cols-3 gap-1 sm:grid-cols-6 xl:grid-cols-3">
                {ELEMENT_TYPES.filter((t) => ELEMENTEN[t].groep === g).map((t) => (
                  <button
                    key={t}
                    type="button"
                    title={ELEMENTEN[t].naam}
                    aria-label={ELEMENTEN[t].naam}
                    aria-pressed={tool === t}
                    onClick={() => {
                      setTool(t)
                      setSel(null)
                    }}
                    className={cn(
                      'flex flex-col items-center gap-0.5 rounded-md border p-1 text-[10px] leading-tight',
                      tool === t ? 'border-rood bg-rood/10 text-rood' : 'border-rand hover:border-rood',
                    )}
                  >
                    <Icoon t={t} k={voorkeur[t]?.k} />
                    <span className="w-full truncate text-center">{ELEMENTEN[t].naam}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-1.5 rounded-md border border-rand p-2">
          <p className="text-[11px] font-semibold tracking-wide text-gedempt uppercase">Opstelling</p>
          <select aria-label="Systeem" value={systeem} onChange={(e) => setSysteem(e.target.value)} className="veld py-1 text-xs">
            {Object.keys(OPSTELLINGEN).map((x) => <option key={x}>{x}</option>)}
          </select>
          <div className="flex gap-1">
            <select aria-label="Ploegkleur" value={ploegKleur} onChange={(e) => setPloegKleur(e.target.value as Kleur)} className="veld py-1 text-xs">
              {KLEURNAMEN.map((x) => <option key={x}>{x}</option>)}
            </select>
            <select aria-label="Kant" value={kant} onChange={(e) => setKant(e.target.value as 'a' | 'b')} className="veld py-1 text-xs">
              <option value="a">{waarde.veld === 'half' || waarde.veld === 'kwart' ? 'onder' : 'links'}</option>
              <option value="b">{waarde.veld === 'half' || waarde.veld === 'kwart' ? 'boven' : 'rechts'}</option>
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

      </div>

      {/* Tekenveld */}
      <div className="min-w-0 xl:sticky xl:top-4 xl:self-start">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1 text-xs">
            <span className="text-gedempt">Veld</span>
            <select
              aria-label="Veld"
              value={waarde.veld}
              onChange={(e) => zet({ ...waarde, veld: e.target.value as Veld })}
              className="veld w-auto! py-1 text-xs"
            >
              {Object.entries(VELDEN).map(([v, naam]) => <option key={v} value={v}>{naam}</option>)}
            </select>
          </label>
          <span className="ml-auto flex gap-1">
            <Knop type="button" variant="stil" className={klein} disabled={!terug.length} onClick={ongedaan} title="Ctrl+Z">Ongedaan maken</Knop>
            <Knop type="button" variant="stil" className={klein} disabled={!vooruit.length} onClick={opnieuw} title="Ctrl+Y">Opnieuw</Knop>
            <Knop
              type="button"
              variant="stil"
              className={klein}
              disabled={!waarde.items.length && n === 1}
              onClick={() => {
                if (window.confirm('De hele schets wissen, met alle stappen?')) {
                  zet({ ...waarde, items: [], stappen: [{}] })
                  setSel(null)
                  setK(0)
                }
              }}
            >
              Alles wissen
            </Knop>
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
            'block w-full touch-none rounded outline-none select-none focus-visible:ring-2 focus-visible:ring-geel',
            voorbeeld.speelt ? 'cursor-default' : tool === 'kies' ? 'cursor-default' : 'cursor-crosshair',
          )}
          onPointerDown={neer}
          onPointerMove={beweeg}
          onPointerUp={los}
          onPointerCancel={los}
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
        <div className="mt-2 rounded-md border border-rand p-2">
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
          Kies een onderdeel en klik op het veld; lijnen en zones teken je door te slepen. Een lijn buig je met de middelste greep.
          Toetsen: Delete verwijdert, pijltjes verschuiven, Ctrl+D dupliceert, Ctrl+Z maakt ongedaan.
        </p>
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
