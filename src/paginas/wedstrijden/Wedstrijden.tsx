import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map, volledigeNaam, type Persoon } from '../../data/repo'
import { plusDagen, type Activiteit } from '../../data/planning'
import { procent, score, speeltijdOverzicht, uitslag, type Wedstrijd } from '../../data/wedstrijd'
import { Badge, Kaart, Laden, PaginaKop, Vereist, cn, datumNl, useLaden, vandaag } from '../../ui'

/** Recht voor alle teams van de wedstrijd (bekijken of de fiche invullen) */
export function useWedstrijdRecht() {
  const s = useSessie()
  return {
    zien: (a: Activiteit) => a.teamIds.length > 0 && a.teamIds.some((t) => s.heeft('wedstrijden', 'B', t)),
    invullen: (a: Activiteit) =>
      a.teamIds.length > 0 && a.teamIds.every((t) => s.heeft('wedstrijden', 'A', t) || s.heeft('wedstrijden', 'W', t)),
  }
}

export const isWedstrijd = (a: Activiteit) => a.soort === 'wedstrijd' || a.soort === 'tornooi'

/** Uitslag als tekst en kleur, of null zolang de wedstrijd niet gespeeld is */
export function UitslagBadge({ w }: { w?: Wedstrijd }) {
  if (!w) return <Badge>geen fiche</Badge>
  if (w.status !== 'gespeeld') return <Badge kleur="geel">voorbereiding</Badge>
  const [v, t] = score(w.gebeurtenissen)
  const u = uitslag(w.gebeurtenissen)
  return <Badge kleur={u === 'winst' ? 'groen' : u === 'verlies' ? 'rood' : 'grijs'}>{v}-{t} {u}</Badge>
}

/** Spelers van een team op een datum, met rugnummer */
export function teamSpelers(teamIds: string[], datum: string, st: { persoonId: string; teamId: string; van: string; tot: string; rugnummer: number | null }[], personen: Persoon[]) {
  const per = new Map(personen.map((p) => [p.id, p]))
  const rug = new Map<string, number | null>()
  for (const x of st) if (teamIds.includes(x.teamId) && x.van <= datum && (!x.tot || x.tot >= datum)) rug.set(x.persoonId, x.rugnummer)
  return [...rug.keys()]
    .map((id) => per.get(id))
    .filter((p): p is Persoon => !!p && !p.gearchiveerd)
    .map((p) => ({ ...p, rugnummer: rug.get(p.id) ?? null }))
    .sort((a, b) => (a.rugnummer ?? 99) - (b.rugnummer ?? 99) || a.achternaam.localeCompare(b.achternaam))
}

export function Wedstrijden() {
  const s = useSessie()
  const recht = useWedstrijdRecht()
  const [tab, setTab] = useState<'wedstrijden' | 'speeltijd'>('wedstrijden')
  const [periode, setPeriode] = useState<'komend' | 'afgelopen'>('komend')
  const teams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && s.heeft('wedstrijden', 'B', t.id))
  const [team, setTeam] = useState('')
  const { data, fout } = useLaden(async () => {
    const [act, fiches, st, ps] = await Promise.all([
      s.repo.lijst('activiteiten', map.activiteit),
      s.repo.lijst('wedstrijden', map.wedstrijd),
      s.repo.lijst('spelerTeams', map.spelerTeam),
      s.repo.lijst('personen', map.persoon),
    ])
    return { wedstrijden: act.filter((a) => isWedstrijd(a) && recht.zien(a)), fiches, st, ps }
  }, [s])

  const nu = vandaag()
  const teamNaam = new Map(s.teams.map((t) => [t.id, t.naam]))
  const lijst = (data?.wedstrijden ?? [])
    .filter((a) => (!team || a.teamIds.includes(team)) && (periode === 'komend' ? a.datum >= nu && a.datum <= plusDagen(nu, 42) : a.datum < nu))
    .sort((a, b) => (periode === 'komend' ? 1 : -1) * (a.datum + a.start).localeCompare(b.datum + b.start))

  const knoppen = <T extends string>(waarden: [T, string][], huidig: T, zet: (v: T) => void) => (
    <div className="flex overflow-hidden rounded-xl border border-rand text-sm">
      {waarden.map(([v, label]) => (
        <button key={v} onClick={() => zet(v)} aria-pressed={huidig === v} className={cn('px-3 py-2', huidig === v ? 'bg-inkt font-semibold text-white' : 'hover:bg-papier')}>
          {label}
        </button>
      ))}
    </div>
  )

  return (
    <Vereist ok={s.heeftErgens('wedstrijden')}>
      <PaginaKop titel="Wedstrijdmanagement" uitleg="Selectie, opstelling, verloop en verslag van de wedstrijden uit de planning, en de speeltijd per speler." />
      <Kaart className="mb-4 flex flex-wrap items-end gap-3">
        {knoppen([['wedstrijden', 'Wedstrijden'], ['speeltijd', 'Speeltijd']], tab, setTab)}
        {tab === 'wedstrijden' && knoppen([['komend', 'Komend'], ['afgelopen', 'Gespeeld']], periode, setPeriode)}
        <div className="ml-auto">
          <label className="label" htmlFor="w-team">Team</label>
          <select id="w-team" value={tab === 'speeltijd' ? team || teams[0]?.id || '' : team} onChange={(e) => setTeam(e.target.value)} className="veld min-w-36">
            {tab === 'wedstrijden' && <option value="">Alle teams</option>}
            {teams.map((t) => <option key={t.id} value={t.id}>{t.naam}</option>)}
          </select>
        </div>
      </Kaart>
      {fout ? (
        <p className="text-sm text-rood">{fout}</p>
      ) : !data ? (
        <Laden />
      ) : tab === 'speeltijd' ? (
        <Speeltijd teamId={team || teams[0]?.id || ''} data={data} />
      ) : (
        <Kaart className="overflow-x-auto p-0">
          {lijst.length === 0 ? (
            <p className="p-5 text-sm text-gedempt">
              Geen wedstrijden. Wedstrijden worden ingepland in <Link to="/planning" className="text-rood">Planning en kalender</Link>.
            </p>
          ) : (
            <table className="tabel">
              <thead>
                <tr><th>Datum</th><th>Uur</th><th>Wedstrijd</th><th>Team</th><th>Fiche</th></tr>
              </thead>
              <tbody>
                {lijst.map((a) => (
                  <tr key={a.id} className={cn(a.status === 'afgelast' && 'text-gedempt line-through')}>
                    <td className="whitespace-nowrap">{datumNl(a.datum)}</td>
                    <td>{a.start}</td>
                    <td>
                      <Link to={`/wedstrijden/${a.id}`} className="font-semibold hover:text-rood" aria-label={`Wedstrijdfiche ${a.titel}`}>{a.titel}</Link>
                      {a.thuisUit && <span className="ml-2 text-xs text-gedempt">{a.thuisUit}</span>}
                    </td>
                    <td>{a.teamIds.map((t) => teamNaam.get(t)).join(', ')}</td>
                    <td><UitslagBadge w={data.fiches.find((f) => f.activiteitId === a.id)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Kaart>
      )}
    </Vereist>
  )
}

function Speeltijd({ teamId, data }: { teamId: string; data: { wedstrijden: Activiteit[]; fiches: Wedstrijd[]; st: Parameters<typeof teamSpelers>[2]; ps: Persoon[] } }) {
  const s = useSessie()
  if (!teamId) return <p className="text-sm text-gedempt">Geen team.</p>
  const team = s.teams.find((t) => t.id === teamId)
  const seizoen = s.actiefSeizoen?.id === team?.seizoenId ? s.actiefSeizoen : null
  const acts = data.wedstrijden.filter((a) => a.teamIds.includes(teamId) && a.status !== 'afgelast' && (!seizoen || (a.datum >= seizoen.start && a.datum <= seizoen.einde)))
  const fiches = data.fiches.filter((f) => acts.some((a) => a.id === f.activiteitId))
  const spelers = teamSpelers([teamId], vandaag(), data.st, data.ps)
  const rijen = speeltijdOverzicht(fiches, spelers.map((p) => p.id))
  const gespeeld = fiches.filter((f) => f.status === 'gespeeld').length
  return (
    <Kaart className="overflow-x-auto p-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-5">
        <h2 className="text-lg font-bold">Speeltijd {team?.naam} {seizoen ? `· ${seizoen.naam}` : ''}</h2>
        <span className="text-sm text-gedempt">{gespeeld} gespeelde wedstrijd{gespeeld === 1 ? '' : 'en'} met fiche</span>
      </div>
      <p className="px-5 pt-1 pb-3 text-xs text-gedempt">Percentage van de minuten die een speler kon spelen. Onder de helft krijgt een gele markering, zodat iedereen voldoende speelt.</p>
      <table className="tabel" aria-label="Speeltijd per speler">
        <thead>
          <tr><th>Speler</th><th>Selecties</th><th>Basis</th><th>Minuten</th><th className="min-w-40">Speeltijd</th><th>Goals</th><th>Assists</th><th>Kaarten</th></tr>
        </thead>
        <tbody>
          {spelers.map((p) => {
            const r = rijen.find((x) => x.persoonId === p.id)!
            const pct = procent(r.minuten, r.mogelijk)
            return (
              <tr key={p.id}>
                <td className="whitespace-nowrap">{p.rugnummer ? <span className="mr-2 text-xs text-gedempt">{p.rugnummer}</span> : null}{volledigeNaam(p)}</td>
                <td>{r.selecties}</td>
                <td>{r.basis}</td>
                <td>{r.minuten}</td>
                <td>
                  <div className="flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-papier"><div className={cn('h-full rounded-full', pct < 50 ? 'bg-geel' : 'bg-emerald-600')} style={{ width: `${pct}%` }} /></div>
                    <span className={cn('w-10 text-right text-xs font-semibold', pct < 50 && gespeeld > 0 && 'text-[#8a6400]')}>{pct}%</span>
                  </div>
                </td>
                <td>{r.doelpunten || ''}</td>
                <td>{r.assists || ''}</td>
                <td>{r.geel ? `${r.geel} geel` : ''}{r.rood ? ` ${r.rood} rood` : ''}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </Kaart>
  )
}
