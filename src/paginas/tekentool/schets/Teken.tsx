import type { ReactNode, SVGProps } from 'react'
import {
  ELEMENTEN,
  MAAT,
  arceerLijnen,
  kleurHex,
  vlakPunten,
  SCHETS_B,
  SCHETS_H,
  beeldOp,
  deelBocht,
  lijnPunten,
  opBocht,
  sporen as sporenVan,
  vorm,
  type Element,
  type Getekend,
  type Punt,
  type Schets,
  type Veld as VeldType,
  VAK_STANDAARD,
  eenhedenPerMeter,
  schaalBalk,
} from '../../../data/schets'

// Tekent een schets als SVG. Geen hooks of id's, zodat dezelfde code ook
// dient om afbeeldingen en video's te maken.

export const LETTER = 'Inter, "Segoe UI", Arial, sans-serif'

export function kleurVan(e: Pick<Element, 't' | 'k'>): string {
  return kleurHex(e.k ?? ELEMENTEN[e.t].kleur ?? 'wit')
}

/** Donkerder tint (voor randen en schaduwkanten) */
export function donker(hex: string, f = 0.62): string {
  const n = parseInt(hex.slice(1), 16)
  const c = (s: number) => Math.round(((n >> s) & 255) * f).toString(16).padStart(2, '0')
  return `#${c(16)}${c(8)}${c(0)}`
}
/** Lichte kleur (donkere tekst erop) */
const licht = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 165
}

// -------------------------------------------------------------------- veld

const GRAS = ['#3c9a4a', '#358c42']

export function Veld({ type, vak }: { type: VeldType; vak?: Schets['vak'] }) {
  const strepen = Array.from({ length: 12 }, (_, k) =>
    type === 'half' || type === 'kwart' ? (
      <rect key={k} x={0} y={(k * SCHETS_H) / 12} width={SCHETS_B} height={SCHETS_H / 12} fill={GRAS[k % 2]} />
    ) : (
      <rect key={k} x={(k * SCHETS_B) / 12} y={0} width={SCHETS_B / 12} height={SCHETS_H} fill={GRAS[k % 2]} />
    ),
  )
  return (
    <g>
      <rect x={0} y={0} width={SCHETS_B} height={SCHETS_H} fill={GRAS[0]} />
      {strepen}
      <g fill="none" stroke="#fff" strokeWidth={0.32} strokeOpacity={0.85}>
        {(type === 'heel' || type === 'zones') && <HeelVeld />}
        {type === 'zones' && <Zones />}
        {type === 'half' && <HalfVeld />}
        {type === 'kwart' && <KwartVeld />}
        {type === 'vak' && <OefenVak vak={vak ?? VAK_STANDAARD} />}
      </g>
    </g>
  )
}

function HeelVeld() {
  // 105 x 68 m in 94 x 58 eenheden
  const [x0, x1, y0, y1, m] = [3, 97, 3, 61, 32]
  const sx = 94 / 105
  const sy = 58 / 68
  const strafD = 16.5 * sx
  const strafB = (40.3 * sy) / 2
  const doelD = 5.5 * sx
  const doelB = (18.3 * sy) / 2
  const stip = 11 * sx
  const r = 8.2
  const boogY = Math.sqrt(r * r - (strafD - stip) ** 2)
  const kant = (x: number, z: 1 | -1) => (
    <>
      <rect x={z === 1 ? x : x - strafD} y={m - strafB} width={strafD} height={strafB * 2} />
      <rect x={z === 1 ? x : x - doelD} y={m - doelB} width={doelD} height={doelB * 2} />
      <circle cx={x + z * stip} cy={m} r={0.3} fill="#fff" />
      <path d={`M${x + z * strafD},${m - boogY} A${r},${r} 0 0 ${z === 1 ? 1 : 0} ${x + z * strafD},${m + boogY}`} />
      <rect x={z === 1 ? x - 1.6 : x} y={m - 3.2} width={1.6} height={6.4} strokeWidth={0.28} />
    </>
  )
  return (
    <>
      <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} />
      <line x1={50} y1={y0} x2={50} y2={y1} />
      <circle cx={50} cy={m} r={r} />
      <circle cx={50} cy={m} r={0.3} fill="#fff" />
      {kant(x0, 1)}
      {kant(x1, -1)}
      {[[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]].map(([x, y, a, b], i) => (
        <path key={i} d={`M${x + a},${y} A1,1 0 0 ${a * b > 0 ? 1 : 0} ${x},${y + b}`} />
      ))}
    </>
  )
}

// Zones voor positiespel: strafschopgebieden, halfruimtes en flanken
function Zones() {
  const [x0, x1, y0, y1, m] = [3, 97, 3, 61, 32]
  const strafD = 16.5 * (94 / 105)
  const strafB = (40.3 * (58 / 68)) / 2
  const halfB = (18.3 * (58 / 68)) / 2
  const [a, b] = [x0 + strafD, x1 - strafD]
  const derde = (b - a) / 4
  return (
    <g strokeDasharray="1.4 0.9" strokeWidth={0.28} strokeOpacity={0.75}>
      <line x1={a} y1={y0} x2={a} y2={y1} />
      <line x1={b} y1={y0} x2={b} y2={y1} />
      <line x1={x0} y1={m - strafB} x2={x1} y2={m - strafB} />
      <line x1={x0} y1={m + strafB} x2={x1} y2={m + strafB} />
      <line x1={a} y1={m - halfB} x2={b} y2={m - halfB} />
      <line x1={a} y1={m + halfB} x2={b} y2={m + halfB} />
      {[a + derde, b - derde].map((x) => (
        <g key={x}>
          <line x1={x} y1={y0} x2={x} y2={m - strafB} />
          <line x1={x} y1={m + strafB} x2={x} y2={y1} />
        </g>
      ))}
    </g>
  )
}

// Kwart veld: doel boven, volle breedte (68 m), 40 m diep
function KwartVeld() {
  const s = 94 / 68
  const [x0, x1, y0] = [3, 97, 4]
  const y1 = y0 + 40 * s
  const strafB = 20.15 * s
  const strafD = 16.5 * s
  const doelB = 9.15 * s
  const doelD = 5.5 * s
  const stip = 11 * s
  const r = 9.15 * s
  const boogX = Math.sqrt(r * r - (strafD - stip) ** 2)
  return (
    <>
      <path d={`M${x0},${y1} L${x0},${y0} L${x1},${y0} L${x1},${y1}`} />
      <line x1={x0} y1={y1} x2={x1} y2={y1} strokeDasharray="1.4 0.9" strokeOpacity={0.6} />
      <rect x={50 - strafB} y={y0} width={strafB * 2} height={strafD} />
      <rect x={50 - doelB} y={y0} width={doelB * 2} height={doelD} />
      <circle cx={50} cy={y0 + stip} r={0.35} fill="#fff" />
      <path d={`M${50 - boogX},${y0 + strafD} A${r},${r} 0 0 0 ${50 + boogX},${y0 + strafD}`} />
      <rect x={50 - 5} y={y0 - 2} width={10} height={2} strokeWidth={0.3} />
      <path d={`M${x0 + 1},${y0} A1,1 0 0 1 ${x0},${y0 + 1}`} />
      <path d={`M${x1 - 1},${y0} A1,1 0 0 0 ${x1},${y0 + 1}`} />
    </>
  )
}

// Oefenvak met eigen afmetingen (meter), gecentreerd en op schaal
function OefenVak({ vak }: { vak: { b: number; l: number } }) {
  const e = eenhedenPerMeter({ veld: 'vak', vak })
  const [w, h] = [vak.b * e, vak.l * e]
  const [x0, y0] = [50 - w / 2, 32 - h / 2]
  const tekst = (x: number, y: number, s: string, draai = false) => (
    <text x={x} y={y} textAnchor="middle" fontFamily={LETTER} fontSize={1.6} fontWeight={600} fill="#fff" fillOpacity={0.8} stroke="none" transform={draai ? `rotate(-90 ${x} ${y})` : undefined}>{s}</text>
  )
  return (
    <>
      <rect x={x0} y={y0} width={w} height={h} />
      {[x0, x0 + w].map((x) => [y0, y0 + h].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r={0.45} fill="#f97316" stroke="none" />))}
      {tekst(50, y0 + h + 2.2, `${vak.b} m`)}
      {tekst(x0 - 1.2, 32, `${vak.l} m`, true)}
    </>
  )
}

/** Schaalbalk linksonder (enkel bij een schets op schaal) */
function SchaalBalk({ schets }: { schets: Schets }) {
  const { meter, lengte } = schaalBalk(schets)
  const [x, y] = [3, SCHETS_H - 1.4]
  return (
    <g aria-hidden="true">
      <rect x={x - 0.6} y={y - 2.6} width={lengte + 1.2} height={3.4} rx={0.5} fill="#000" opacity={0.35} />
      <path d={`M${x},${y - 0.8} L${x},${y} L${x + lengte},${y} L${x + lengte},${y - 0.8}`} fill="none" stroke="#fff" strokeWidth={0.3} />
      <text x={x + lengte / 2} y={y - 0.6} textAnchor="middle" fontFamily={LETTER} fontSize={1.5} fontWeight={700} fill="#fff">{meter} m</text>
    </g>
  )
}

function HalfVeld() {
  // Halve veld, doel boven: 68 x 52,5 m
  const s = 58 / 52.5
  const [x0, x1, y0, y1] = [50 - 34 * s, 50 + 34 * s, 3, 61]
  const strafB = 20.15 * s
  const strafD = 16.5 * s
  const doelB = 9.15 * s
  const doelD = 5.5 * s
  const stip = 11 * s
  const r = 9.15 * s
  const boogX = Math.sqrt(r * r - (strafD - stip) ** 2)
  return (
    <>
      <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} />
      <rect x={50 - strafB} y={y0} width={strafB * 2} height={strafD} />
      <rect x={50 - doelB} y={y0} width={doelB * 2} height={doelD} />
      <circle cx={50} cy={y0 + stip} r={0.3} fill="#fff" />
      <path d={`M${50 - boogX},${y0 + strafD} A${r},${r} 0 0 0 ${50 + boogX},${y0 + strafD}`} />
      <path d={`M${50 - r},${y1} A${r},${r} 0 0 1 ${50 + r},${y1}`} />
      <rect x={50 - 4} y={y0 - 1.8} width={8} height={1.8} strokeWidth={0.28} />
      <path d={`M${x0 + 1},${y0} A1,1 0 0 1 ${x0},${y0 + 1}`} />
      <path d={`M${x1 - 1},${y0} A1,1 0 0 0 ${x1},${y0 + 1}`} />
    </>
  )
}

// -------------------------------------------------------------- elementen

const schaduw = (rx: number, ry: number, y: number) => <ellipse cx={0.35} cy={y} rx={rx} ry={ry} fill="#000" opacity={0.22} />

/** Shirt (speler, keeper): 6 breed, 5 hoog */
const SHIRT = 'M-1.15,-2.45 L-2.7,-1.75 L-3.15,0.1 L-2.05,0.45 L-1.95,2.5 L1.95,2.5 L2.05,0.45 L3.15,0.1 L2.7,-1.75 L1.15,-2.45 Q0,-1.55 -1.15,-2.45 Z'

function Punt({ e }: { e: Getekend }) {
  const k = kleurVan(e)
  const rand = donker(k)
  switch (e.t) {
    case 'speler':
    case 'keeper':
      return (
        <>
          {schaduw(2.6, 0.9, 2.6)}
          <path d={SHIRT} fill={k} stroke={rand} strokeWidth={0.28} strokeLinejoin="round" />
          {e.t === 'keeper' && <path d="M-3.1,-0.1 L-2.1,0.3 M3.1,-0.1 L2.1,0.3" stroke="#fff" strokeWidth={0.5} />}
          <path d="M-1.15,-2.45 Q0,-1.55 1.15,-2.45" fill="none" stroke={rand} strokeWidth={0.35} />
          {e.l && (
            <text y={1.55} textAnchor="middle" fontFamily={LETTER} fontWeight={700} fontSize={e.l.length > 2 ? 1.5 : 2.1} fill={licht(k) ? '#18181b' : '#fff'}>
              {e.l}
            </text>
          )}
        </>
      )
    case 'pion': {
      const huid = '#c48a5c'
      return (
        <>
          <ellipse cx={0.35} cy={0.65} rx={2.6} ry={1.55} fill="#000" opacity={0.2} />
          <ellipse cy={0.35} rx={2.5} ry={1.45} fill={k} stroke="#fff" strokeWidth={0.3} />
          <circle cy={-0.15} r={1.2} fill={huid} stroke="#fff" strokeWidth={0.25} />
          <path d="M-1.05,-0.45 Q0,-1.75 1.05,-0.45 Q0,-0.95 -1.05,-0.45 Z" fill="#5b3a22" />
          {e.l && (
            <text y={2.85} textAnchor="middle" fontFamily={LETTER} fontWeight={700} fontSize={1.5} fill="#fff" stroke="rgba(0,0,0,.5)" strokeWidth={0.3} paintOrder="stroke" transform={e.r ? `rotate(${-e.r})` : undefined}>
              {e.l}
            </text>
          )}
        </>
      )
    }
    case 'scheids':
      return (
        <>
          {schaduw(2.6, 0.9, 2.6)}
          <path d={SHIRT} fill={k} stroke={rand} strokeWidth={0.28} strokeLinejoin="round" />
          <path d="M-1.2,-2 L-1.2,2.45 M0,-1.75 L0,2.45 M1.2,-2 L1.2,2.45 M-2.4,-1.55 L-2.75,0 M2.4,-1.55 L2.75,0" stroke="#18181b" strokeWidth={0.42} />
          <rect x={0.45} y={-1.25} width={0.75} height={1} rx={0.1} fill="#dc2626" stroke="#fff" strokeWidth={0.1} />
        </>
      )
    case 'trainer':
      return (
        <>
          {schaduw(2, 0.7, 2)}
          <circle r={2.1} fill={k} stroke={licht(k) ? rand : '#fff'} strokeWidth={0.35} />
          <text y={0.75} textAnchor="middle" fontFamily={LETTER} fontWeight={700} fontSize={2} fill={licht(k) ? '#18181b' : '#fff'}>
            {e.l || 'T'}
          </text>
        </>
      )
    case 'bal':
      return (
        <>
          {schaduw(1, 0.4, 1.1)}
          <circle r={1.15} fill={k} stroke="#18181b" strokeWidth={0.18} />
          <path d="M0,-0.42 L0.4,-0.13 L0.25,0.34 L-0.25,0.34 L-0.4,-0.13 Z" fill="#18181b" />
          <path d="M0,-0.42 L0,-1.1 M0.4,-0.13 L1.05,-0.35 M0.25,0.34 L0.65,0.9 M-0.25,0.34 L-0.65,0.9 M-0.4,-0.13 L-1.05,-0.35" stroke="#18181b" strokeWidth={0.12} />
        </>
      )
    case 'kegel':
      return (
        <>
          {schaduw(1.7, 0.45, 1.45)}
          <path d="M-1.9,1.05 L1.9,1.05 L1.9,1.5 L-1.9,1.5 Z" fill={rand} />
          <path d="M-0.25,-2.3 L0.25,-2.3 L1.4,1.1 L-1.4,1.1 Z" fill={k} />
          <path d="M-0.62,-0.55 L0.62,-0.55 L0.82,0.05 L-0.82,0.05 Z" fill="#fff" opacity={0.9} />
          <path d="M0.25,-2.3 L1.4,1.1 L0.6,1.1 Z" fill="#000" opacity={0.12} />
        </>
      )
    case 'hoedje':
      return (
        <>
          {schaduw(1.3, 0.45, 0.55)}
          <ellipse rx={1.4} ry={0.75} fill={k} stroke={rand} strokeWidth={0.15} />
          <ellipse cy={-0.12} rx={0.55} ry={0.28} fill={rand} />
        </>
      )
    case 'hoepel':
      return (
        <>
          <circle cx={0.3} cy={0.3} r={2.6} fill="none" stroke="#000" strokeWidth={0.45} opacity={0.18} />
          <circle r={2.6} fill="none" stroke={k} strokeWidth={0.5} />
          <circle r={2.6} fill="none" stroke="#fff" strokeWidth={0.12} opacity={0.5} />
        </>
      )
    case 'paal':
      return (
        <>
          {schaduw(1, 0.35, 1.9)}
          <ellipse cy={1.85} rx={0.9} ry={0.32} fill="#27272a" />
          <rect x={-0.3} y={-3.4} width={0.6} height={5.3} rx={0.25} fill={k} stroke={rand} strokeWidth={0.1} />
          <rect x={-0.3} y={-2.2} width={0.6} height={0.6} fill="#fff" opacity={0.9} />
          <rect x={-0.3} y={-0.6} width={0.6} height={0.6} fill="#fff" opacity={0.9} />
        </>
      )
    case 'stok':
      return (
        <>
          <line x1={-2.7} y1={0.35} x2={2.7} y2={0.35} stroke="#000" strokeOpacity={0.2} strokeWidth={0.5} />
          <circle cx={-2.7} r={0.75} fill="#dc2626" stroke="#7f1d1d" strokeWidth={0.12} />
          <circle cx={2.7} r={0.75} fill="#dc2626" stroke="#7f1d1d" strokeWidth={0.12} />
          <line x1={-2.7} x2={2.7} y1={0} y2={0} stroke={k} strokeWidth={0.45} strokeLinecap="round" />
          <circle cx={-2.7} r={0.25} fill="#7f1d1d" />
          <circle cx={2.7} r={0.25} fill="#7f1d1d" />
        </>
      )
    case 'boog':
      return (
        <>
          <path d="M-1.9,1.2 A1.9,2.1 0 0 1 1.9,1.2" fill="none" stroke={k} strokeWidth={0.42} strokeLinecap="round" />
          <path d="M-2.3,1.2 L-1.5,1.2 M1.5,1.2 L2.3,1.2" stroke={rand} strokeWidth={0.35} strokeLinecap="round" />
        </>
      )
    case 'hesje':
      return (
        <>
          <path d="M-1.3,-2 L-0.55,-2.1 Q0,-1.2 0.55,-2.1 L1.3,-2 L1.6,-0.9 L1.45,2.1 L-1.45,2.1 L-1.6,-0.9 Z" fill="#000" opacity={0.2} transform="translate(0.3,0.3)" />
          <path d="M-1.3,-2 L-0.55,-2.1 Q0,-1.2 0.55,-2.1 L1.3,-2 L1.6,-0.9 L1.45,2.1 L-1.45,2.1 L-1.6,-0.9 Z" fill={k} stroke={rand} strokeWidth={0.15} strokeLinejoin="round" />
          <path d="M-1.1,0.3 L1.1,0.3" stroke="#fff" strokeOpacity={0.5} strokeWidth={0.2} />
        </>
      )
    case 'ladder':
      return (
        <g stroke={k} strokeLinecap="round">
          <path d="M-7,-1.6 L7,-1.6 M-7,1.6 L7,1.6" strokeWidth={0.38} />
          {Array.from({ length: 8 }, (_, i) => (
            <line key={i} x1={-7 + i * 2} y1={-1.6} x2={-7 + i * 2} y2={1.6} strokeWidth={0.28} />
          ))}
          <line x1={7} y1={-1.6} x2={7} y2={1.6} strokeWidth={0.28} />
        </g>
      )
    case 'horde':
      return (
        <>
          <path d="M-2,0.9 L-2,-0.8 L2,-0.8 L2,0.9" fill="none" stroke={k} strokeWidth={0.5} strokeLinejoin="round" />
          <path d="M-2.6,0.9 L-1.4,0.9 M1.4,0.9 L2.6,0.9" stroke={rand} strokeWidth={0.4} strokeLinecap="round" />
        </>
      )
    case 'pop':
      return (
        <>
          {schaduw(1.6, 0.45, 2.9)}
          <path d="M-0.15,2.7 L-1.4,2.9 M0.15,2.7 L1.4,2.9" stroke="#27272a" strokeWidth={0.35} strokeLinecap="round" />
          <path d="M-1.5,-1.25 Q0,-1.7 1.5,-1.25 L1.05,1.3 L0.6,2.7 L-0.6,2.7 L-1.05,1.3 Z" fill={k} stroke={rand} strokeWidth={0.18} strokeLinejoin="round" />
          <circle cy={-2.35} r={0.85} fill={k} stroke={rand} strokeWidth={0.18} />
        </>
      )
    case 'doel':
    case 'minidoel': {
      const h = e.t === 'doel' ? 6 : 2.6
      const d = e.t === 'doel' ? 2.4 : 1.4
      return (
        <>
          <rect x={-d / 2} y={-h} width={d} height={h * 2} fill={k} opacity={0.18} />
          <g stroke={k} strokeWidth={0.08} opacity={0.65}>
            {Array.from({ length: Math.round((h * 2) / 0.8) }, (_, i) => (
              <line key={i} x1={-d / 2} y1={-h + i * 0.8} x2={d / 2} y2={-h + i * 0.8} />
            ))}
            <line x1={0} y1={-h} x2={0} y2={h} />
          </g>
          <path d={`M${d / 2},${-h} L${-d / 2},${-h} L${-d / 2},${h} L${d / 2},${h}`} fill="none" stroke={k} strokeWidth={0.22} />
          <line x1={d / 2} y1={-h} x2={d / 2} y2={h} stroke={k} strokeWidth={0.6} strokeLinecap="round" />
        </>
      )
    }
    case 'doelfront':
      return (
        <>
          <ellipse cx={0} cy={2.35} rx={6.6} ry={0.5} fill="#000" opacity={0.2} />
          <g stroke={k} strokeWidth={0.07} opacity={0.6}>
            {Array.from({ length: 16 }, (_, i) => <line key={`v${i}`} x1={-5.6 + i * 0.75} y1={-1.6} x2={-6.2 + i * 0.83} y2={2.2} />)}
            {Array.from({ length: 5 }, (_, i) => <line key={`h${i}`} x1={-6} y1={-1.6 + i * 0.95} x2={6} y2={-1.6 + i * 0.95} />)}
          </g>
          <path d="M-6,2.2 L-6,-2.2 L6,-2.2 L6,2.2" fill="none" stroke={k} strokeWidth={0.55} strokeLinejoin="round" />
          <path d="M-6,-2.2 L-5.4,-1.6 L5.4,-1.6 L6,-2.2" fill="none" stroke={k} strokeWidth={0.18} opacity={0.8} />
          <line x1={-6.4} y1={2.2} x2={6.4} y2={2.2} stroke={k} strokeWidth={0.2} />
        </>
      )
    case 'popup':
      return (
        <>
          <ellipse cx={0.3} cy={1.6} rx={3.3} ry={0.5} fill="#000" opacity={0.2} />
          <path d="M-3,1.5 A3,2.9 0 0 1 3,1.5 Z" fill="#fff" fillOpacity={0.18} />
          <g stroke="#fff" strokeWidth={0.07} opacity={0.6} fill="none">
            {[-2, -1, 0, 1, 2].map((x) => <line key={x} x1={x} y1={1.5} x2={x * 0.92} y2={-Math.sqrt(Math.max(0, 9 - x * x)) * 0.95 + 1.5} />)}
            <path d="M-2.6,0.3 L2.6,0.3 M-1.9,-0.6 L1.9,-0.6" />
          </g>
          <path d="M-3,1.5 A3,2.9 0 0 1 3,1.5" fill="none" stroke={k} strokeWidth={0.45} strokeLinecap="round" />
          <line x1={-3.3} y1={1.5} x2={3.3} y2={1.5} stroke="#18181b" strokeWidth={0.25} strokeLinecap="round" />
        </>
      )
    case 'schijf':
      return (
        <>
          <ellipse cx={0.2} cy={0.25} rx={1.25} ry={1.2} fill="#000" opacity={0.2} />
          <circle r={1.2} fill={k} stroke={rand} strokeWidth={0.12} />
          <circle r={0.75} fill="none" stroke="#fff" strokeOpacity={0.45} strokeWidth={0.12} />
        </>
      )
    case 'rebounder':
      return (
        <>
          <rect x={-2.8} y={-1.2} width={6} height={2.8} rx={0.3} fill="#000" opacity={0.18} />
          <rect x={-3} y={-1.5} width={6} height={2.6} rx={0.3} fill="#fff" fillOpacity={0.12} stroke={k} strokeWidth={0.4} />
          <g stroke={k} strokeWidth={0.07} opacity={0.6}>
            {[-2, -1, 0, 1, 2].map((x) => <line key={`v${x}`} x1={x} y1={-1.5} x2={x} y2={1.1} />)}
            {[-0.85, -0.2, 0.45].map((y) => <line key={`h${y}`} x1={-3} y1={y} x2={3} y2={y} />)}
          </g>
          <path d="M-2.6,1.1 L-3.1,1.9 M2.6,1.1 L3.1,1.9" stroke={k} strokeWidth={0.35} strokeLinecap="round" />
        </>
      )
    case 'tekst':
      return (
        <text
          y={1}
          textAnchor="middle"
          fontFamily={LETTER}
          fontWeight={700}
          fontSize={2.8}
          fill={k}
          stroke={licht(k) ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.7)'}
          strokeWidth={0.45}
          paintOrder="stroke"
          strokeLinejoin="round"
        >
          {e.l || 'Tekst'}
        </text>
      )
    default:
      return null
  }
}

const pad = ([a, c, b]: [Punt, Punt, Punt]) => `M${a.x},${a.y} Q${c.x},${c.y} ${b.x},${b.y}`

/** Golvende lijn langs een bocht (dribbel); het laatste stuk recht voor de pijlpunt */
function golf(pts: [Punt, Punt, Punt], eindeRecht: number): string {
  const stappen = 80
  const lengtes = [0]
  let vorige = opBocht(pts, 0)
  const punten = [vorige]
  for (let i = 1; i <= stappen; i++) {
    const p = opBocht(pts, i / stappen)
    lengtes.push(lengtes[i - 1] + Math.hypot(p.x - vorige.x, p.y - vorige.y))
    punten.push(p)
    vorige = p
  }
  const totaal = lengtes[stappen]
  let d = `M${punten[0].x},${punten[0].y}`
  for (let i = 1; i <= stappen; i++) {
    const p = punten[i]
    const q = punten[i - 1]
    const len = Math.hypot(p.x - q.x, p.y - q.y) || 1
    const [nx, ny] = [-(p.y - q.y) / len, (p.x - q.x) / len]
    const rest = totaal - lengtes[i]
    const a = rest < eindeRecht ? 0 : 0.6 * Math.sin((lengtes[i] / 2.2) * Math.PI * 2) * Math.min(1, lengtes[i] / 1.2)
    d += ` L${(p.x + nx * a).toFixed(2)},${(p.y + ny * a).toFixed(2)}`
  }
  return d
}

function Lijn({ e }: { e: Getekend }) {
  const k = kleurVan(e)
  let pts = lijnPunten(e)
  if (e.groei !== undefined && e.groei < 1) pts = deelBocht(pts, Math.max(0.001, e.groei))
  const [, c, b] = pts
  const lengte = Math.hypot(b.x - pts[0].x, b.y - pts[0].y)
  if (lengte < 0.05) return null
  const def = ELEMENTEN[e.t]
  const dik = e.s ?? 1
  const breed = (e.t === 'schot' ? 0.75 : e.t === 'pass' ? 0.5 : 0.42) * dik
  const punt = (e.t === 'schot' ? 2.2 : 1.6) * Math.sqrt(dik)
  // richting aan het einde
  let [dx, dy] = [b.x - c.x, b.y - c.y]
  if (Math.hypot(dx, dy) < 0.01) [dx, dy] = [b.x - pts[0].x, b.y - pts[0].y]
  const n = Math.hypot(dx, dy) || 1
  ;[dx, dy] = [dx / n, dy / n]
  const metPijl = def.pijl && lengte > punt
  // lijn stopt waar de pijlpunt begint
  const eind = metPijl ? { x: b.x - dx * punt * 0.8, y: b.y - dy * punt * 0.8 } : b
  const lijn: [Punt, Punt, Punt] = [pts[0], c, eind]
  const streep = e.t === 'loop' ? '1.6 1' : e.t === 'stippel' ? '0.9 0.8' : undefined
  const d = e.t === 'dribbel' ? golf(lijn, 1.2) : pad(lijn)
  return (
    <g>
      <path d={d} fill="none" stroke="#000" strokeOpacity={0.18} strokeWidth={breed + 0.35} strokeDasharray={streep} strokeLinecap="round" strokeLinejoin="round" transform="translate(0.2,0.25)" />
      <path d={d} fill="none" stroke={k} strokeWidth={breed} strokeDasharray={streep} strokeLinecap="round" strokeLinejoin="round" />
      {e.t === 'schot' && <path d={pad(lijn)} fill="none" stroke={donker(k, 0.5)} strokeWidth={0.18} strokeLinecap="round" />}
      {metPijl && (
        <path
          d={`M${b.x},${b.y} L${b.x - dx * punt - dy * punt * 0.5},${b.y - dy * punt + dx * punt * 0.5} L${b.x - dx * punt * 0.7},${b.y - dy * punt * 0.7} L${b.x - dx * punt + dy * punt * 0.5},${b.y - dy * punt - dx * punt * 0.5} Z`}
          fill={k}
          stroke={k}
          strokeWidth={0.1}
          strokeLinejoin="round"
        />
      )}
    </g>
  )
}

function Vlak({ e }: { e: Getekend }) {
  const k = kleurVan(e)
  const poly = vlakPunten(e)
  const punten = poly.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ')
  const vulling = e.f ?? 'vlak'
  const dekking = e.o ?? 0.22
  const dik = e.s ?? 1
  const rand = e.rs ?? 'stippel'
  const arcering =
    vulling === 'arcering' || vulling === 'kruis'
      ? [...arceerLijnen(poly, -Math.PI / 4, 1.6), ...(vulling === 'kruis' ? arceerLijnen(poly, Math.PI / 4, 1.6) : [])]
      : []
  const [x0, y0] = [Math.min(e.x, e.x2!), Math.min(e.y, e.y2!)]
  const [w, h] = [Math.abs(e.x2! - e.x), Math.abs(e.y2! - e.y)]
  return (
    <>
      <polygon points={punten} fill={vulling === 'leeg' ? 'none' : k} fillOpacity={vulling === 'vlak' ? dekking : dekking * 0.35} stroke="none" />
      {arcering.length > 0 && (
        <path
          d={arcering.map(([p, q]) => `M${p.x.toFixed(2)},${p.y.toFixed(2)} L${q.x.toFixed(2)},${q.y.toFixed(2)}`).join(' ')}
          stroke={k}
          strokeOpacity={Math.min(1, dekking * 3)}
          strokeWidth={0.22 * dik}
          strokeLinecap="round"
        />
      )}
      {rand !== 'geen' && (
        <polygon points={punten} fill="none" stroke={k} strokeWidth={0.35 * dik} strokeDasharray={rand === 'stippel' ? `${1.2 * dik} ${0.7 * dik}` : undefined} strokeLinejoin="round" />
      )}
      {e.l && (
        <text
          x={e.t === 'zone' ? x0 + 1 : x0 + w / 2}
          y={e.t === 'zone' ? y0 + 2.6 : e.t === 'driehoek' ? y0 + h * 0.7 : y0 + h / 2 + 0.8}
          textAnchor={e.t === 'zone' ? 'start' : 'middle'}
          fontFamily={LETTER}
          fontWeight={700}
          fontSize={2.1}
          fill="#fff"
          stroke="rgba(0,0,0,.45)"
          strokeWidth={0.35}
          paintOrder="stroke"
        >
          {e.l}
        </text>
      )}
    </>
  )
}

/** Getekende grootte: eigen grootte maal de schaal van het veld */
const groot = (e: Getekend) => Math.round((e.s ?? 1) * (e.m ?? 1) * 1000) / 1000

export function Deel({ e }: { e: Getekend }) {
  const v = vorm(e.t)
  const inhoud =
    v === 'lijn' ? <Lijn e={e} /> : v === 'vlak' ? <Vlak e={e} /> : (
      <g transform={`translate(${e.x},${e.y})${e.r ? ` rotate(${e.r})` : ''}${groot(e) !== 1 ? ` scale(${groot(e)})` : ''}`}>
        <Punt e={e} />
      </g>
    )
  return e.zicht < 1 ? <g opacity={e.zicht}>{inhoud}</g> : inhoud
}

/** Laag: zones onderaan, dan lijnen, dan materiaal en spelers, tekst bovenaan */
export const laag = (e: Element) => (vorm(e.t) === 'vlak' ? 0 : vorm(e.t) === 'lijn' ? 1 : e.t === 'tekst' ? 3 : 2)
export const opLaag = <T extends Element>(lijst: T[]) =>
  lijst.map((e, i) => [e, i] as const).sort((a, b) => laag(a[0]) - laag(b[0]) || a[1] - b[1]).map(([e]) => e)

function Sporen({ schets }: { schets: Schets }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {sporenVan(schets).map((s) => (
        <g key={s.id}>
          <polyline points={s.punten.map((p) => `${p.x},${p.y}`).join(' ')} stroke={s.kleur} strokeWidth={0.3} strokeDasharray="0.5 0.7" opacity={0.85} />
          {s.punten.slice(1).map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={0.9} fill={s.kleur} fillOpacity={0.25} stroke={s.kleur} strokeWidth={0.15} />
          ))}
        </g>
      ))}
    </g>
  )
}

type Props = {
  schets: Schets
  stap?: number
  t?: number
  /** Looplijnen van de hele animatie tonen */
  metSporen?: boolean
  /** Breedte in pixels (voor afbeeldingen) */
  breedte?: number
  label?: string
  children?: ReactNode
} & Omit<SVGProps<SVGSVGElement>, 'children'>

export function SchetsSvg({ schets, stap = 0, t = 0, metSporen, breedte, label = 'Schets van de oefening', children, ...rest }: Props) {
  const beeld = opLaag(beeldOp(schets, stap, t))
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${SCHETS_B} ${SCHETS_H}`}
      width={breedte}
      height={breedte ? (breedte * SCHETS_H) / SCHETS_B : undefined}
      role="img"
      aria-label={label}
      {...rest}
    >
      <Veld type={schets.veld} vak={schets.vak} />
      {metSporen && <Sporen schets={schets} />}
      {beeld.map((e) => (
        <Deel key={e.id} e={e} />
      ))}
      {schets.schaal && <SchaalBalk schets={schets} />}
      {children}
    </svg>
  )
}

/**
 * Icoon van een element (knoppen van de tekentool): zo groot mogelijk in het vakje,
 * met een dun donker randje zodat ook witte onderdelen op een lichte achtergrond opvallen.
 */
export function Icoon({ t, k, className = 'h-6 w-6' }: { t: Element['t']; k?: Element['k']; className?: string }) {
  const v = vorm(t)
  // witte lijnen en zones tonen we donker in het icoon
  const kl = k ?? ((v !== 'punt' || t === 'tekst') && ELEMENTEN[t].kleur === 'wit' ? 'zwart' : undefined)
  const e: Getekend =
    v === 'lijn'
      ? { id: 'i', t, k: kl, x: -3.2, y: 2.6, x2: 3.2, y2: -2.6, zicht: 1, s: 1.3 }
      : v === 'vlak'
        ? { id: 'i', t, k: kl, x: -3.4, y: -2.8, x2: 3.4, y2: 2.8, zicht: 1, o: 0.35 }
        : { id: 'i', t, k: kl, x: 0, y: 0, zicht: 1, l: t === 'tekst' ? 'Aa' : undefined }
  const [hx, hy] = t === 'tekst' ? [1.6, 1.6] : (MAAT[t] ?? [1.5, 1.5])
  const schaal = v === 'punt' ? Math.min(3.6 / Math.max(hx, hy), 2.3) : 1
  return (
    <svg viewBox="-4.2 -4.2 8.4 8.4" className={`${className} shrink-0 overflow-visible`} style={{ filter: 'drop-shadow(0 0 0.5px rgba(0,0,0,.75)) drop-shadow(0 1px 1px rgba(0,0,0,.18))' }} aria-hidden="true">
      <g transform={`scale(${schaal})`}>
        <Deel e={e} />
      </g>
    </svg>
  )
}
