// Gedeelde onderdelen van Huiswerk: sterren, filmpje en avatar (eigen eenvoudig ontwerp).
import { useEffect, useState } from 'react'
import { haalVideo, isLokaleVideo } from '../../data/media'
import type { AvatarKeuze } from '../../data/huiswerk'
import { cn } from '../../ui'

export function Sterren({ aantal, max = 5, klein = false }: { aantal: number | null; max?: number; klein?: boolean }) {
  return (
    <span role="img" aria-label={aantal ? `${aantal} van ${max} sterren` : 'nog geen sterren'} className={cn('whitespace-nowrap tracking-tight', klein ? 'text-sm' : 'text-lg')}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={i < (aantal ?? 0) ? 'text-[#e0a100]' : 'text-[#cfcfd4]'}>★</span>
      ))}
    </span>
  )
}

/** 1 tot 5 sterren kiezen */
export function SterrenKiezen({ waarde, kies, label }: { waarde: number | null; kies: (n: number) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={waarde === n}
          aria-label={`${n} ${n === 1 ? 'ster' : 'sterren'}`}
          onClick={() => kies(n)}
          className={cn('rounded px-0.5 text-2xl leading-none', n <= (waarde ?? 0) ? 'text-[#e0a100]' : 'text-[#cfcfd4] hover:text-[#e8c35a]')}
        >
          ★
        </button>
      ))}
    </div>
  )
}

/** Filmpje van een inzending (in de proefomgeving enkel op het toestel waar het opgeladen werd) */
export function Filmpje({ sleutel, titel }: { sleutel: string; titel: string }) {
  const [url, setUrl] = useState('')
  const [weg, setWeg] = useState(false)
  useEffect(() => {
    if (!isLokaleVideo(sleutel)) return
    let u = ''
    let actief = true
    haalVideo(sleutel)
      .then((b) => {
        if (!actief) return
        if (b) setUrl((u = URL.createObjectURL(b)))
        else setWeg(true)
      })
      .catch(() => actief && setWeg(true))
    return () => {
      actief = false
      if (u) URL.revokeObjectURL(u)
    }
  }, [sleutel])
  if (!isLokaleVideo(sleutel)) return <p className="text-xs text-gedempt">Dit filmpje kan hier niet getoond worden.</p>
  if (weg) return <p className="rounded bg-zinc-500/10 p-2 text-xs text-gedempt">🎥 Het filmpje staat op het toestel waarmee het opgeladen werd. In de proefomgeving worden filmpjes niet gedeeld tussen toestellen.</p>
  if (!url) return <p className="text-xs text-gedempt">Filmpje laden...</p>
  return <video src={url} controls playsInline aria-label={`Filmpje: ${titel}`} className="block max-h-[60vh] w-full rounded bg-black" />
}

// ------------------------------------------------------------------ avatar

const HUID: Record<string, string> = { h1: '#f6d5b8', h2: '#dcab82', h3: '#a86e48', h4: '#6a432b' }
const HAAR: Record<string, string> = { zwart: '#1f1d1d', bruin: '#6b3f1f', blond: '#e2bf62', rood: '#b5471d', blauw: '#2f6fd6', goud: '#d4a514' }
const BROEK: Record<string, string> = { zwart: '#23232a', wit: '#f4f4f4', rood: '#c8102e' }

export function Avatar({ keuze, grootte = 120, titel }: { keuze: AvatarKeuze; grootte?: number; titel?: string }) {
  const huid = HUID[keuze.huid] ?? HUID.h1
  const haar = HAAR[keuze.haarkleur] ?? HAAR.bruin
  const broek = BROEK[keuze.broek] ?? BROEK.zwart
  const shirt = keuze.shirt === 'uit' ? '#ffffff' : keuze.shirt === 'goud' ? '#e0b12a' : keuze.shirt === 'training' ? '#2b2d36' : '#c8102e'
  const rand = keuze.shirt === 'uit' ? '#c8102e' : 'none'
  return (
    <svg viewBox="0 0 100 120" width={grootte} height={grootte * 1.2} role="img" aria-label={titel ?? 'Avatar'}>
      {/* benen en schoenen */}
      <rect x="38" y="92" width="9" height="18" rx="3" fill={huid} />
      <rect x="53" y="92" width="9" height="18" rx="3" fill={huid} />
      <rect x="35" y="107" width="13" height="6" rx="3" fill="#111" />
      <rect x="52" y="107" width="13" height="6" rx="3" fill="#111" />
      {/* broek */}
      <path d="M34 78 h32 l2 18 h-15 l-3 -6 l-3 6 h-15 z" fill={broek} stroke={keuze.broek === 'wit' ? '#bbb' : 'none'} />
      {/* armen */}
      <rect x="18" y="52" width="10" height="26" rx="5" fill={huid} />
      <rect x="72" y="52" width="10" height="26" rx="5" fill={huid} />
      {/* shirt */}
      <path d="M30 48 q20 -8 40 0 l12 10 l-7 8 l-5 -4 v18 h-40 v-18 l-5 4 l-7 -8 z" fill={shirt} stroke={rand} strokeWidth="1.5" />
      {keuze.shirt === 'strepen' && [38, 46, 54, 62].map((x) => <rect key={x} x={x} y="46" width="3.5" height="34" fill="#ffffff" opacity="0.85" />)}
      {keuze.shirt === 'kapitein' && <rect x="72" y="56" width="8" height="5" rx="1" fill="#f2c200" transform="rotate(-40 76 58)" />}
      {/* hals en hoofd */}
      <rect x="45" y="38" width="10" height="10" fill={huid} />
      <circle cx="50" cy="28" r="15" fill={huid} />
      <circle cx="44.5" cy="29" r="1.8" fill="#222" />
      <circle cx="55.5" cy="29" r="1.8" fill="#222" />
      <path d="M45 35 q5 4 10 0" stroke="#222" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      {/* kapsel */}
      {keuze.kapsel === 'kort' && <path d="M35 26 q0 -15 15 -15 q15 0 15 15 q-4 -7 -15 -7 q-11 0 -15 7 z" fill={haar} />}
      {keuze.kapsel === 'lang' && <path d="M34 30 q-1 -19 16 -19 q17 0 16 19 v14 h-5 v-18 q-5 -6 -11 -6 q-6 0 -11 6 v18 h-5 z" fill={haar} />}
      {keuze.kapsel === 'staart' && (
        <>
          <path d="M35 26 q0 -15 15 -15 q15 0 15 15 q-4 -7 -15 -7 q-11 0 -15 7 z" fill={haar} />
          <path d="M63 18 q12 4 8 22 q-4 -10 -10 -14 z" fill={haar} />
        </>
      )}
      {keuze.kapsel === 'krullen' && [36, 42, 48, 54, 60, 64].map((x, i) => <circle key={x} cx={x} cy={i % 2 ? 15 : 18} r="6" fill={haar} />)}
      {keuze.kapsel === 'kuif' && <path d="M35 25 q2 -14 16 -15 q10 -6 16 2 q-6 0 -6 4 q4 2 4 9 q-5 -6 -15 -6 q-10 0 -15 6 z" fill={haar} />}
      {keuze.kapsel === 'hanenkam' && <path d="M45 22 l2 -16 l3 5 l3 -6 l2 17 z" fill={haar} />}
      {/* extra */}
      {keuze.extra === 'zweetband' && <rect x="35" y="20" width="30" height="4" rx="2" fill="#ffffff" stroke="#c8102e" />}
      {keuze.extra === 'bal' && (
        <g>
          <circle cx="86" cy="80" r="9" fill="#fff" stroke="#222" />
          <path d="M86 75 l4 3 l-1.5 4.5 h-5 l-1.5 -4.5 z" fill="#222" />
        </g>
      )}
      {keuze.extra === 'beker' && (
        <g>
          <path d="M8 62 h14 v4 q0 8 -7 8 q-7 0 -7 -8 z" fill="#e0b12a" />
          <rect x="13" y="74" width="4" height="5" fill="#e0b12a" />
          <rect x="10" y="79" width="10" height="3" fill="#8a6d12" />
        </g>
      )}
    </svg>
  )
}
