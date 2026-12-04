import { useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import { SCHETS_B, SCHETS_H, isPijl, type SchetsDeel, type SchetsItem } from '../../data/training'
import { Knop, cn } from '../../ui'

// Eenvoudige tekentool voor oefeningen: spelers, kegels, bal, doelen en
// pijlen (pass, loopactie, dribbel) op een voetbalveld.

const TOOLS: { t: SchetsDeel | 'kies' | 'gom'; label: string }[] = [
  { t: 'kies', label: 'Verplaatsen' },
  { t: 'rood', label: 'Speler (eigen)' },
  { t: 'geel', label: 'Tegenstander' },
  { t: 'kegel', label: 'Kegel' },
  { t: 'bal', label: 'Bal' },
  { t: 'doel', label: 'Doel' },
  { t: 'pass', label: 'Pass' },
  { t: 'loop', label: 'Loopactie' },
  { t: 'dribbel', label: 'Dribbel' },
  { t: 'gom', label: 'Gom' },
]

const klem = (v: number, max: number) => Math.min(max, Math.max(0, v))

function Deel({ i, gekozen }: { i: SchetsItem; gekozen?: boolean }) {
  const rand = gekozen ? '#ffd100' : undefined
  switch (i.t) {
    case 'rood':
      return <circle cx={i.x} cy={i.y} r={2.4} fill="#c8102e" stroke={rand ?? '#fff'} strokeWidth={0.6} />
    case 'geel':
      return <circle cx={i.x} cy={i.y} r={2.4} fill="#ffd100" stroke={rand ?? '#27272a'} strokeWidth={0.6} />
    case 'kegel':
      return <polygon points={`${i.x},${i.y - 1.8} ${i.x - 1.6},${i.y + 1.3} ${i.x + 1.6},${i.y + 1.3}`} fill="#f97316" stroke={rand ?? '#7c2d12'} strokeWidth={0.3} />
    case 'bal':
      return <circle cx={i.x} cy={i.y} r={1.2} fill="#fff" stroke={rand ?? '#111'} strokeWidth={0.4} />
    case 'doel':
      return <rect x={i.x - 1} y={i.y - 5} width={2} height={10} fill="none" stroke={rand ?? '#fff'} strokeWidth={0.7} />
    default: {
      const streep = i.t === 'loop' ? '2 1.2' : i.t === 'dribbel' ? '0.5 0.9' : undefined
      return (
        <line
          x1={i.x}
          y1={i.y}
          x2={i.x2}
          y2={i.y2}
          stroke={rand ?? '#fff'}
          strokeWidth={i.t === 'dribbel' ? 0.8 : 0.55}
          strokeDasharray={streep}
          strokeLinecap="round"
          markerEnd="url(#pijlpunt)"
        />
      )
    }
  }
}

function Veld({ children }: { children?: ReactNode }) {
  return (
    <>
      <defs>
        <marker id="pijlpunt" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="#fff" />
        </marker>
      </defs>
      <rect x={0} y={0} width={SCHETS_B} height={SCHETS_H} fill="#2f8a3b" />
      {Array.from({ length: 10 }, (_, k) => (
        <rect key={k} x={k * 10} y={0} width={5} height={SCHETS_H} fill="#fff" opacity={0.04} />
      ))}
      <g fill="none" stroke="#fff" strokeWidth={0.35} opacity={0.75}>
        <rect x={2} y={2} width={SCHETS_B - 4} height={SCHETS_H - 4} />
        <line x1={SCHETS_B / 2} y1={2} x2={SCHETS_B / 2} y2={SCHETS_H - 2} />
        <circle cx={SCHETS_B / 2} cy={SCHETS_H / 2} r={7} />
        <rect x={2} y={SCHETS_H / 2 - 14} width={14} height={28} />
        <rect x={SCHETS_B - 16} y={SCHETS_H / 2 - 14} width={14} height={28} />
      </g>
      {children}
    </>
  )
}

/** Alleen tonen (in lijsten en de trainingsvoorbereiding) */
export function SchetsBeeld({ items, className }: { items: SchetsItem[]; className?: string }) {
  return (
    <svg viewBox={`0 0 ${SCHETS_B} ${SCHETS_H}`} className={cn('w-full rounded', className)} role="img" aria-label="Schets van de oefening">
      <Veld>
        {items.map((i, k) => (
          <Deel key={k} i={i} />
        ))}
      </Veld>
    </svg>
  )
}

/** Tekenen en bewerken */
export function SchetsEditor({ waarde, onChange }: { waarde: SchetsItem[]; onChange: (v: SchetsItem[]) => void }) {
  const svg = useRef<SVGSVGElement>(null)
  const [tool, setTool] = useState<(typeof TOOLS)[number]['t']>('rood')
  const [geschiedenis, setGeschiedenis] = useState<SchetsItem[][]>([])
  const [pijl, setPijl] = useState<SchetsItem | null>(null)
  const [sleep, setSleep] = useState<{ index: number; dx: number; dy: number } | null>(null)

  function punt(e: RPointerEvent): { x: number; y: number } {
    const m = svg.current!.getScreenCTM()!.inverse()
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m)
    return { x: klem(p.x, SCHETS_B), y: klem(p.y, SCHETS_H) }
  }

  function zet(n: SchetsItem[]) {
    setGeschiedenis((g) => [...g.slice(-30), waarde])
    onChange(n)
  }

  // Dichtstbijzijnde deel bij een punt (pijlen: dichtbij begin of einde)
  function zoek(p: { x: number; y: number }) {
    let beste = -1
    let afstand = 4
    waarde.forEach((i, k) => {
      const kandidaten = isPijl(i.t) ? [[i.x, i.y], [i.x2!, i.y2!], [(i.x + i.x2!) / 2, (i.y + i.y2!) / 2]] : [[i.x, i.y]]
      for (const [x, y] of kandidaten) {
        const d = Math.hypot(x - p.x, y - p.y)
        if (d < afstand) [afstand, beste] = [d, k]
      }
    })
    return beste
  }

  function neer(e: RPointerEvent<SVGSVGElement>) {
    e.preventDefault()
    const p = punt(e)
    if (tool === 'kies') {
      const k = zoek(p)
      if (k >= 0) {
        setGeschiedenis((g) => [...g.slice(-30), waarde])
        setSleep({ index: k, dx: p.x - waarde[k].x, dy: p.y - waarde[k].y })
        svg.current?.setPointerCapture(e.pointerId)
      }
    } else if (tool === 'gom') {
      const k = zoek(p)
      if (k >= 0) zet(waarde.filter((_, j) => j !== k))
    } else if (isPijl(tool)) {
      setPijl({ t: tool, x: p.x, y: p.y, x2: p.x, y2: p.y })
      svg.current?.setPointerCapture(e.pointerId)
    } else {
      zet([...waarde, { t: tool, ...p }])
    }
  }

  function beweeg(e: RPointerEvent<SVGSVGElement>) {
    if (pijl) {
      const p = punt(e)
      setPijl({ ...pijl, x2: p.x, y2: p.y })
    } else if (sleep) {
      const p = punt(e)
      const oud = waarde[sleep.index]
      const nx = klem(p.x - sleep.dx, SCHETS_B)
      const ny = klem(p.y - sleep.dy, SCHETS_H)
      const n = [...waarde]
      n[sleep.index] = isPijl(oud.t)
        ? { ...oud, x: nx, y: ny, x2: klem(oud.x2! + nx - oud.x, SCHETS_B), y2: klem(oud.y2! + ny - oud.y, SCHETS_H) }
        : { ...oud, x: nx, y: ny }
      onChange(n)
    }
  }

  function los() {
    if (pijl && Math.hypot(pijl.x2! - pijl.x, pijl.y2! - pijl.y) > 2) zet([...waarde, pijl])
    setPijl(null)
    setSleep(null)
  }

  return (
    <div>
      <div role="toolbar" aria-label="Tekentool" className="mb-2 flex flex-wrap gap-1">
        {TOOLS.map((x) => (
          <button
            key={x.t}
            type="button"
            aria-pressed={tool === x.t}
            onClick={() => setTool(x.t)}
            className={cn(
              'rounded-md border px-2 py-1 text-xs font-medium',
              tool === x.t ? 'border-rood bg-rood text-white' : 'border-rand hover:border-rood hover:text-rood',
            )}
          >
            {x.label}
          </button>
        ))}
        <span className="ml-auto flex gap-1">
          <Knop
            type="button"
            variant="stil"
            className="px-2 py-1 text-xs"
            disabled={geschiedenis.length === 0}
            onClick={() => {
              onChange(geschiedenis.at(-1)!)
              setGeschiedenis((g) => g.slice(0, -1))
            }}
          >
            Ongedaan maken
          </Knop>
          <Knop type="button" variant="stil" className="px-2 py-1 text-xs" disabled={waarde.length === 0} onClick={() => zet([])}>
            Wissen
          </Knop>
        </span>
      </div>
      <svg
        ref={svg}
        viewBox={`0 0 ${SCHETS_B} ${SCHETS_H}`}
        className={cn('w-full touch-none select-none rounded', tool === 'kies' ? 'cursor-move' : 'cursor-crosshair')}
        role="application"
        aria-label="Tekenveld"
        onPointerDown={neer}
        onPointerMove={beweeg}
        onPointerUp={los}
        onPointerCancel={los}
      >
        <Veld>
          {waarde.map((i, k) => (
            <Deel key={k} i={i} gekozen={sleep?.index === k} />
          ))}
          {pijl && <Deel i={pijl} />}
        </Veld>
      </svg>
      <p className="mt-1 text-xs text-gedempt">
        Kies een onderdeel en klik op het veld. Pijlen: klik en sleep. Met Verplaatsen sleep je een onderdeel, met Gom verwijder je het.
      </p>
    </div>
  )
}
