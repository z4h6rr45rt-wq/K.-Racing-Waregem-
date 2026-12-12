// Verloop van de evaluaties van een speler: per rubriek een kleine grafiek met de score van de coach
// en (bij formulieren met zelfscore) die van de speler zelf, als percentage van de schaal.
import { Link } from 'react-router-dom'
import { RUBRIEKEN, RUBRIEK_NAAM, procentVanSchaal, type Rubriek, type VerloopPunt } from '../../data/evaluaties'
import { datumNl } from '../../ui'

// Gevalideerd met de dataviz-validator (lichte achtergrond): CVD en normale zichtbaarheid geslaagd.
// Speler zelf heeft daarnaast een stippellijn, zodat het nooit enkel op kleur aankomt.
const KLEUR = { coach: '#257de0', zelf: '#eb6834' }
const B = 300
const H = 120
const M = { l: 34, r: 12, t: 10, b: 22 }
const getal = (v: number) => v.toFixed(1).replace('.', ',')

function Mini({ rubriek, punten }: { rubriek: Rubriek; punten: VerloopPunt[] }) {
  const reeks = punten.filter((p) => p.per[rubriek])
  if (!reeks.length) return null
  const x = (i: number) => (reeks.length === 1 ? (M.l + B - M.r) / 2 : M.l + (i * (B - M.l - M.r)) / (reeks.length - 1))
  const y = (pct: number) => M.t + ((100 - pct) * (H - M.t - M.b)) / 100
  const lijn = (soort: 'coach' | 'zelf') => {
    const pts = reeks.map((p, i) => ({ p, i, v: p.per[rubriek]![soort] })).filter((d): d is typeof d & { v: number } => d.v != null)
    return pts
  }
  const coach = lijn('coach')
  const zelf = lijn('zelf')
  const pad = (pts: { i: number; v: number; p: VerloopPunt }[]) => pts.map((d, k) => `${k ? 'L' : 'M'}${x(d.i).toFixed(1)},${y(procentVanSchaal(d.v, d.p.max)).toFixed(1)}`).join(' ')
  const laatste = coach[coach.length - 1]
  return (
    <figure className="rounded-xl border border-rand p-3" aria-label={`Verloop ${RUBRIEK_NAAM[rubriek]}`}>
      <figcaption className="mb-1 flex items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold">{RUBRIEK_NAAM[rubriek]}</span>
        {laatste && <span className="text-xs text-gedempt">laatst {getal(laatste.v)}/{laatste.p.max}</span>}
      </figcaption>
      <svg viewBox={`0 0 ${B} ${H}`} className="h-auto w-full" role="img" aria-label={`${RUBRIEK_NAAM[rubriek]}: ${reeks.map((p) => `${p.periode} coach ${p.per[rubriek]!.coach ?? '-'}/${p.max}`).join(', ')}`}>
        {[0, 50, 100].map((g) => (
          <g key={g}>
            <line x1={M.l} x2={B - M.r} y1={y(g)} y2={y(g)} stroke="var(--rand)" strokeWidth={1} />
            <text x={M.l - 6} y={y(g) + 3} textAnchor="end" fontSize={9} fill="var(--gedempt)">{g}%</text>
          </g>
        ))}
        {reeks.map((p, i) => (
          <text key={p.id} x={x(i)} y={H - 6} textAnchor="middle" fontSize={9} fill="var(--gedempt)">
            {(reeks.length <= 6 || i === 0 || i === reeks.length - 1) ? `${p.datum.slice(5, 7)}/${p.datum.slice(2, 4)}` : ''}
          </text>
        ))}
        {coach.length > 1 && <path d={pad(coach)} fill="none" stroke={KLEUR.coach} strokeWidth={2} strokeLinejoin="round" />}
        {zelf.length > 1 && <path d={pad(zelf)} fill="none" stroke={KLEUR.zelf} strokeWidth={2} strokeDasharray="5 4" strokeLinejoin="round" />}
        {(['coach', 'zelf'] as const).map((soort) =>
          (soort === 'coach' ? coach : zelf).map((d) => {
            const cx = x(d.i)
            const cy = y(procentVanSchaal(d.v, d.p.max))
            return (
              <g key={soort + d.p.id}>
                <circle cx={cx} cy={cy} r={4} fill={KLEUR[soort]} stroke="var(--kaart)" strokeWidth={2} />
                {/* groter raakvlak dan het punt, met de waarde als tooltip */}
                <circle cx={cx} cy={cy} r={10} fill="transparent" className="cursor-help">
                  <title>{`${d.p.periode} (${datumNl(d.p.datum)}) · ${soort === 'coach' ? 'coach' : 'speler zelf'} ${getal(d.v)}/${d.p.max} · ${d.p.formulier}`}</title>
                </circle>
              </g>
            )
          }),
        )}
      </svg>
    </figure>
  )
}

export function EvaluatieVerloop({ punten }: { punten: VerloopPunt[] }) {
  if (!punten.length) return null
  const rubrieken = RUBRIEKEN.filter((r) => punten.some((p) => p.per[r]))
  const metZelf = punten.some((p) => Object.values(p.per).some((v) => v?.zelf != null))
  return (
    <section aria-label="Verloop van de evaluaties" className="mt-6">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Verloop van de evaluaties</h2>
        <div className="flex items-center gap-3 text-xs text-gedempt" aria-label="Legende">
          <span className="flex items-center gap-1"><svg width="22" height="8" aria-hidden><line x1="1" x2="21" y1="4" y2="4" stroke={KLEUR.coach} strokeWidth={2} /></svg>Coach</span>
          {metZelf && <span className="flex items-center gap-1"><svg width="22" height="8" aria-hidden><line x1="1" x2="21" y1="4" y2="4" stroke={KLEUR.zelf} strokeWidth={2} strokeDasharray="5 4" /></svg>Speler zelf</span>}
        </div>
      </div>
      <p className="mb-2 text-xs text-gedempt">Gemiddelde per rubriek van de goedgekeurde en gepubliceerde evaluaties, als percentage van de schaal van het formulier (1 = 0 %, hoogste score = 100 %), zodat formulieren met een andere schaal naast elkaar passen. Beweeg over een punt voor de score.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {rubrieken.map((r) => <Mini key={r} rubriek={r} punten={punten} />)}
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-gedempt">Als tabel</summary>
        <div className="overflow-x-auto">
          <table className="tabel mt-2" aria-label="Verloop als tabel">
            <thead><tr><th>Evaluatie</th>{rubrieken.map((r) => <th key={r}>{RUBRIEK_NAAM[r]}</th>)}</tr></thead>
            <tbody>
              {punten.map((p) => (
                <tr key={p.id}>
                  <td><Link to={`/evaluaties/${p.id}`} className="hover:text-rood">{p.periode}</Link> <span className="text-xs text-gedempt">{datumNl(p.datum)} · {p.formulier}</span></td>
                  {rubrieken.map((r) => {
                    const v = p.per[r]
                    return <td key={r}>{v?.coach != null ? `${getal(v.coach)}/${p.max}` : ''}{v?.zelf != null ? <span className="text-xs text-gedempt"> (zelf {getal(v.zelf)})</span> : ''}</td>
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  )
}
