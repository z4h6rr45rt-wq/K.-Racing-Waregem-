import { hoofdletter } from '../../data/tekst'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map, volledigeNaam, type Persoon } from '../../data/repo'
import { dagNaam, type Activiteit } from '../../data/planning'
import {
  AFWEZIG,
  FORMATIES,
  controleer,
  doelpunten,
  gespeeld,
  plaatsen,
  seizoensoverzicht,
  speelminuten,
  spelersOpVeld,
  standaardDuur,
  uitslag,
  type Afwezig,
  type Fiche,
  type Gebeurtenis,
  type SoortGebeurtenis,
} from '../../data/wedstrijden'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'
import { StafAanwezigheid } from '../training/StafAanwezigheid'
import { Icoon } from '../../iconen'

const kort = (d: string) => `${dagNaam(d).slice(0, 2)} ${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}`

/** Recht op de wedstrijden van een team: bekijken, of de fiche invullen (aanmaken of wijzigen) */
function useWedstrijdRecht() {
  const s = useSessie()
  return {
    zien: (a: Activiteit) => a.teamIds.length > 0 && a.teamIds.some((t) => s.heeft('wedstrijden', 'B', t)),
    invullen: (a: Activiteit) =>
      a.teamIds.length > 0 && a.teamIds.every((t) => s.heeft('wedstrijden', 'A', t) || s.heeft('wedstrijden', 'W', t)),
  }
}

const UITSLAG_KLEUR = { gewonnen: 'groen', gelijk: 'geel', verloren: 'rood' } as const

function Score({ a, f }: { a: Activiteit; f?: Fiche }) {
  const u = f ? uitslag(f) : null
  if (!f || !u) return <span className="text-gedempt">–</span>
  const tekst = a.thuisUit === 'uit' ? `${f.scoreTegen} – ${f.scoreVoor}` : `${f.scoreVoor} – ${f.scoreTegen}`
  return (
    <span className="inline-flex items-center gap-2">
      <span className="font-semibold tabular-nums">{tekst}</span>
      <Badge kleur={UITSLAG_KLEUR[u]}>{u}</Badge>
    </span>
  )
}

// ---------------------------------------------------------------- overzicht

export function Wedstrijden() {
  const s = useSessie()
  const recht = useWedstrijdRecht()
  const [zoek, setZoek] = useSearchParams()
  const weergave = (zoek.get('toon') ?? 'komend') as 'komend' | 'gespeeld' | 'minuten'
  const zetWeergave = (w: string) => setZoek(w === 'komend' ? {} : { toon: w }, { replace: true })
  const [team, setTeam] = useState('')
  const { data, fout } = useLaden(async () => {
    const [act, fiches, st, ps] = await Promise.all([
      s.repo.lijst('activiteiten', map.activiteit),
      s.repo.lijst('wedstrijdfiches', map.wedstrijdfiche),
      s.repo.lijst('spelerTeams', map.spelerTeam),
      s.repo.lijst('personen', map.persoon),
    ])
    return { wedstrijden: act.filter((a) => a.soort === 'wedstrijd' && recht.zien(a)), fiches, st, ps }
  }, [s])

  const nu = vandaag()
  const teamNaam = new Map(s.teams.map((t) => [t.id, t.naam]))
  const teams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && s.heeft('wedstrijden', 'B', t.id))
  const ficheVan = new Map((data?.fiches ?? []).map((f) => [f.activiteitId, f]))
  const lijst = (data?.wedstrijden ?? [])
    .filter((a) => (!team || a.teamIds.includes(team)) && (weergave === 'komend' ? a.datum >= nu : a.datum < nu))
    .sort((a, b) => (weergave === 'komend' ? 1 : -1) * (a.datum + a.start).localeCompare(b.datum + b.start))
  const minutenTeam = team || teams[0]?.id || ''

  return (
    <Vereist ok={s.heeftErgens('wedstrijden')}>
      <PaginaKop titel="Wedstrijdmanagement" uitleg="Selectie, opstelling, uitslag en speelminuten van de wedstrijden uit de planning." />
      <Kaart className="mb-4 flex flex-wrap items-end gap-3">
        <div role="group" aria-label="Weergave" className="flex rounded-xl bg-zinc-500/10 p-0.5 text-sm">
          {(
            [
              ['komend', 'Komende wedstrijden'],
              ['gespeeld', 'Gespeeld'],
              ['minuten', 'Speelminuten'],
            ] as const
          ).map(([w, naam]) => (
            <button
              key={w}
              aria-pressed={weergave === w}
              onClick={() => zetWeergave(w)}
              className={cn('rounded-[10px] px-3 py-1.5 font-semibold', weergave === w ? 'bg-kaart shadow-sm' : 'text-gedempt hover:text-tekst')}
            >
              {naam}
            </button>
          ))}
        </div>
        <div className="ml-auto">
          <label className="label" htmlFor="w-team">Team</label>
          <select id="w-team" value={weergave === 'minuten' ? minutenTeam : team} onChange={(e) => setTeam(e.target.value)} className="veld min-w-36">
            {weergave !== 'minuten' && <option value="">Alle teams</option>}
            {teams.map((t) => <option key={t.id} value={t.id}>{hoofdletter(String(t.naam))}</option>)}
          </select>
        </div>
      </Kaart>

      {fout ? (
        <p className="text-sm text-rood">{fout}</p>
      ) : !data ? (
        <Laden />
      ) : weergave === 'minuten' ? (
        <Speelminuten teamId={minutenTeam} data={data} />
      ) : (
        <Kaart className="overflow-x-auto p-0!">
          {lijst.length === 0 ? (
            <p className="p-5 text-sm text-gedempt">
              Geen wedstrijden. Wedstrijden worden ingepland in <Link to="/planning" className="text-rood">Planning en kalender</Link>.
            </p>
          ) : (
            <table className="tabel">
              <thead>
                <tr><th className="pl-5">Datum</th><th>Uur</th><th>Wedstrijd</th><th>Team</th><th>Selectie</th><th>Uitslag</th></tr>
              </thead>
              <tbody>
                {lijst.map((a) => {
                  const f = ficheVan.get(a.id)
                  return (
                    <tr key={a.id} className={a.status === 'afgelast' ? 'opacity-60' : ''}>
                      <td className="pl-5 whitespace-nowrap">{kort(a.datum)}</td>
                      <td className="whitespace-nowrap">{a.start}</td>
                      <td>
                        <Link to={`/wedstrijden/${a.id}`} className="font-semibold hover:text-rood">{a.titel}</Link>
                        {a.thuisUit && <span className="ml-2 text-xs text-gedempt">{a.thuisUit}</span>}
                      </td>
                      <td>{a.teamIds.map((t) => teamNaam.get(t)).join(', ')}</td>
                      <td>
                        {a.status === 'afgelast' ? <Badge kleur="rood">afgelast</Badge> : f?.selectie.length ? `${f.selectie.length} spelers` : <span className="text-gedempt">nog niet</span>}
                      </td>
                      <td><Score a={a} f={f} /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </Kaart>
      )}
    </Vereist>
  )
}

type Gegevens = {
  wedstrijden: Activiteit[]
  fiches: Fiche[]
  st: { persoonId: string; teamId: string; van: string; tot: string }[]
  ps: Persoon[]
}

/** Speelminuten en statistieken per speler over het seizoen */
function Speelminuten({ teamId, data }: { teamId: string; data: Gegevens }) {
  const s = useSessie()
  if (!teamId) return <p className="text-sm text-gedempt">Geen team.</p>
  const sz = s.actiefSeizoen
  const wedstrijden = data.wedstrijden.filter((a) => a.teamIds.includes(teamId) && a.status !== 'afgelast' && (!sz || (a.datum >= sz.start && a.datum <= sz.einde)))
  const ids = new Set(wedstrijden.map((a) => a.id))
  const fiches = data.fiches.filter((f) => ids.has(f.activiteitId))
  const spelers = [...new Set(data.st.filter((x) => x.teamId === teamId && (!x.tot || x.tot >= (sz?.start ?? ''))).map((x) => x.persoonId))]
  const personen = new Map(data.ps.map((p) => [p.id, p]))
  const rijen = seizoensoverzicht(fiches, spelers)
    .map((r) => ({ ...r, p: personen.get(r.persoonId) }))
    .filter((r): r is typeof r & { p: Persoon } => !!r.p)
    .sort((a, b) => a.p.achternaam.localeCompare(b.p.achternaam))
  const aantal = fiches.filter(gespeeld).length
  return (
    <Kaart className="overflow-x-auto p-0!">
      <p className="px-5 pt-4 text-sm text-gedempt">
        {aantal} gespeelde wedstrijd{aantal === 1 ? '' : 'en'} met ingevulde fiche dit seizoen. % speeltijd = minuten op het veld van de wedstrijden waarvoor de speler geselecteerd was.
      </p>
      <table className="tabel mt-2">
        <thead>
          <tr>
            <th className="pl-5">Speler</th><th className="text-right">Wedstr.</th><th className="text-right">Basis</th><th className="text-right">Minuten</th>
            <th>% speeltijd</th><th className="text-right">Goals</th><th className="text-right">Assists</th><th className="text-right">Geel</th><th className="pr-5 text-right">Rood</th>
          </tr>
        </thead>
        <tbody>
          {rijen.map((r) => {
            const pct = r.mogelijk ? Math.round((r.minuten / r.mogelijk) * 100) : null
            return (
              <tr key={r.persoonId}>
                <td className="pl-5 font-medium">{volledigeNaam(r.p)}</td>
                <td className="text-right tabular-nums">{r.wedstrijden}</td>
                <td className="text-right tabular-nums">{r.basis}</td>
                <td className="text-right tabular-nums">{r.minuten}</td>
                <td>
                  {pct === null ? (
                    <span className="text-gedempt">–</span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-24 overflow-hidden rounded-full bg-zinc-500/15">
                        <span className="block h-full rounded-full bg-rood" style={{ width: `${pct}%` }} />
                      </span>
                      <span className="tabular-nums">{pct}%</span>
                    </span>
                  )}
                </td>
                <td className="text-right tabular-nums">{r.doelpunten || ''}</td>
                <td className="text-right tabular-nums">{r.assists || ''}</td>
                <td className="text-right tabular-nums">{r.geel || ''}</td>
                <td className="pr-5 text-right tabular-nums">{r.rood || ''}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </Kaart>
  )
}

// ---------------------------------------------------------------- wedstrijdfiche

type Concept = Omit<Fiche, 'id' | 'activiteitId' | 'door'>
type Speler = Persoon & { rugnummer: number | null }

const GEBEURTENIS_NAAM: Record<SoortGebeurtenis, string> = { doelpunt: 'Doelpunt', wissel: 'Wissel', geel: 'Gele kaart', rood: 'Rode kaart' }

export function WedstrijdDetail() {
  const { id } = useParams()
  const s = useSessie()
  const recht = useWedstrijdRecht()
  const actie = useActie()
  const [tab, setTab] = useState<'selectie' | 'opstelling' | 'wedstrijd'>('selectie')
  const [concept, setConcept] = useState<Concept | null>(null)
  const { data, fout, herlaad } = useLaden(async () => {
    const [act, fiches, st, ps, bs] = await Promise.all([
      s.repo.lijst('activiteiten', map.activiteit),
      s.repo.lijst('wedstrijdfiches', map.wedstrijdfiche),
      s.repo.lijst('spelerTeams', map.spelerTeam),
      s.repo.lijst('personen', map.persoon),
      s.repo.lijst('beschikbaarheid', map.beschikbaarheid),
    ])
    const a = act.find((x) => x.id === id) ?? null
    const personen = new Map(ps.filter((p) => !p.gearchiveerd).map((p) => [p.id, p]))
    const opDatum = (x: (typeof st)[number]) => !!a && x.van <= a.datum && (!x.tot || x.tot >= a.datum)
    // Spelers van het team op de dag van de wedstrijd
    const spelers: Speler[] = a
      ? st
          .filter((x) => a.teamIds.includes(x.teamId) && opDatum(x) && personen.has(x.persoonId))
          .map((x) => ({ ...personen.get(x.persoonId)!, rugnummer: x.rugnummer }))
          .filter((p, i, l) => l.findIndex((q) => q.id === p.id) === i)
          .sort((x, y) => (x.rugnummer ?? 99) - (y.rugnummer ?? 99) || x.achternaam.localeCompare(y.achternaam))
      : []
    // Spelers van andere teams van hetzelfde seizoen (om aan te vullen)
    const seizoen = a ? s.teams.find((t) => a.teamIds.includes(t.id))?.seizoenId : undefined
    const andereTeams = new Map(s.teams.filter((t) => t.seizoenId === seizoen && !a?.teamIds.includes(t.id)).map((t) => [t.id, t.naam]))
    const anderen = st
      .filter((x) => andereTeams.has(x.teamId) && opDatum(x) && personen.has(x.persoonId) && !spelers.some((p) => p.id === x.persoonId))
      .map((x) => ({ ...personen.get(x.persoonId)!, rugnummer: x.rugnummer, team: andereTeams.get(x.teamId)! }))
      .sort((x, y) => x.team.localeCompare(y.team, 'nl', { numeric: true }) || x.achternaam.localeCompare(y.achternaam))
    return {
      a,
      fiche: fiches.find((f) => f.activiteitId === id) ?? null,
      spelers,
      anderen,
      niet: new Set(bs.filter((b) => b.status === 'niet beschikbaar').map((b) => b.persoonId)),
    }
  }, [s, id])

  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const { a, fiche, spelers, anderen, niet } = data
  if (!a || a.soort !== 'wedstrijd' || !recht.zien(a)) return <p className="text-sm text-rood">Wedstrijd niet gevonden of geen toegang.</p>

  const mag = recht.invullen(a)
  const magWissen = a.teamIds.every((t) => s.heeft('wedstrijden', 'V', t))
  const team = s.teams.find((t) => a.teamIds.includes(t.id))
  const code = s.leeftijden.find((l) => l.id === team?.leeftijdId)?.code ?? ''
  const opVeldStandaard = spelersOpVeld(code)
  const basis: Concept = fiche
    ? { ...fiche, duur: fiche.duur || standaardDuur(code) }
    : {
        // Nieuwe fiche: iedereen die beschikbaar is staat in de selectie; medisch niet beschikbaar = geblesseerd
        selectie: spelers.filter((p) => !niet.has(p.id)).map((p) => p.id),
        afwezig: Object.fromEntries(spelers.filter((p) => niet.has(p.id)).map((p) => [p.id, 'geblesseerd' as Afwezig])),
        formatie: FORMATIES[opVeldStandaard][0],
        opstelling: {},
        gebeurtenissen: [],
        scoreVoor: null,
        scoreTegen: null,
        duur: standaardDuur(code),
        verslag: '',
      }
  const f = concept ?? basis
  const zet = (v: Partial<Concept>) => setConcept({ ...f, ...v })
  const opVeld = (([3, 5, 8, 11] as const).find((n) => FORMATIES[n].includes(f.formatie)) ?? opVeldStandaard) as 3 | 5 | 8 | 11
  const alle = new Map<string, Speler & { team?: string }>([...spelers, ...anderen].map((p) => [p.id, p]))
  const naam = (pid: string) => {
    const p = alle.get(pid)
    return p ? `${p.rugnummer ? `${p.rugnummer}. ` : ''}${volledigeNaam(p)}` : 'onbekende speler'
  }
  const waarschuwingen = controleer({ ...f, id: '', activiteitId: a.id, door: '' }, opVeld)
  const gewijzigd = concept !== null

  function bewaar() {
    void actie.voer(async () => {
      const velden = {
        Title: a!.titel,
        ActiviteitId: a!.id,
        Selectie: JSON.stringify(f.selectie),
        Afwezig: JSON.stringify(f.afwezig),
        Formatie: f.formatie,
        Opstelling: JSON.stringify(f.opstelling),
        Gebeurtenissen: JSON.stringify([...f.gebeurtenissen].sort((x, y) => x.minuut - y.minuut)),
        ScoreVoor: f.scoreVoor ?? '',
        ScoreTegen: f.scoreTegen ?? '',
        Duur: f.duur,
        Verslag: f.verslag,
        Door: s.email,
      }
      if (fiche) await s.repo.wijzig('wedstrijdfiches', fiche.id, velden)
      else await s.repo.maak('wedstrijdfiches', velden)
      setConcept(null)
      herlaad()
      return 'Wedstrijdfiche bewaard.'
    })
  }
  function wis() {
    if (!fiche || !window.confirm('De hele wedstrijdfiche wissen (selectie, opstelling, uitslag en verloop)? De wedstrijd zelf blijft in de planning staan.')) return
    void actie.voer(async () => {
      await s.repo.verwijder('wedstrijdfiches', fiche.id)
      setConcept(null)
      herlaad()
      return 'Wedstrijdfiche gewist.'
    })
  }

  const thuisNaam = a.thuisUit === 'uit' ? a.tegenstander || 'Tegenstander' : team?.naam ?? 'Wij'
  const uitNaam = a.thuisUit === 'uit' ? team?.naam ?? 'Wij' : a.tegenstander || 'Tegenstander'
  const tabs = [
    { id: 'selectie' as const, naam: 'Selectie', info: `${f.selectie.length}` },
    { id: 'opstelling' as const, naam: 'Opstelling', info: `${Object.values(f.opstelling).filter(Boolean).length}/${opVeld}` },
    { id: 'wedstrijd' as const, naam: 'Uitslag en verloop', info: f.scoreVoor !== null && f.scoreTegen !== null ? `${a.thuisUit === 'uit' ? `${f.scoreTegen}-${f.scoreVoor}` : `${f.scoreVoor}-${f.scoreTegen}`}` : '' },
  ]

  return (
    <div>
      <Link to="/wedstrijden" className="mb-3 inline-flex items-center gap-1 text-sm text-gedempt hover:text-rood">
        <Icoon naam="terug" grootte={16} /> Alle wedstrijden
      </Link>
      <PaginaKop
        titel={a.titel}
        uitleg={`${dagNaam(a.datum)} ${datumNl(a.datum)} om ${a.start}${a.locatie ? ` · ${a.locatie}` : ''}${a.thuisUit ? ` · ${a.thuisUit}` : ''}${code ? ` · ${code}, ${opVeld === 3 ? '2v2/3v3' : `${opVeld}v${opVeld}`}` : ''}`}
      >
        {mag && (
          <div className="flex items-center gap-3">
            {gewijzigd && <span className="text-sm text-gedempt">Niet bewaarde wijzigingen</span>}
            <Knop onClick={bewaar} disabled={actie.bezig || !gewijzigd}>Wedstrijdfiche bewaren</Knop>
            {fiche && magWissen && <Knop variant="stil" className="text-rood" onClick={wis} disabled={actie.bezig}>Fiche wissen</Knop>}
          </div>
        )}
      </PaginaKop>
      {a.status === 'afgelast' && <p className="mb-4 rounded-xl bg-rood/10 px-4 py-3 text-sm text-rood">Deze wedstrijd is afgelast.</p>}
      <Melding ok={actie.ok} fout={actie.fout} />
      {waarschuwingen.length > 0 && (
        <ul className="mb-4 space-y-1 rounded-xl bg-geel/20 px-4 py-3 text-sm text-yellow-900 dark:text-geel">
          {waarschuwingen.map((w) => <li key={w}>{w}</li>)}
        </ul>
      )}

      <div role="tablist" aria-label="Wedstrijdfiche" className="mb-4 flex flex-wrap gap-1 border-b border-rand">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn('-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium', tab === t.id ? 'border-rood text-rood' : 'border-transparent text-gedempt hover:text-tekst')}
          >
            {t.naam}
            {t.info && <span className="rounded-full bg-zinc-500/10 px-2 text-xs font-semibold text-gedempt">{t.info}</span>}
          </button>
        ))}
      </div>

      {tab === 'selectie' && (
        <Selectie f={f} zet={zet} spelers={spelers} anderen={anderen} niet={niet} mag={mag} />
      )}
      {tab === 'opstelling' && <Opstelling f={f} zet={zet} opVeld={opVeld} naam={naam} mag={mag} />}
      {tab === 'wedstrijd' && (
        <Verloop f={f} zet={zet} naam={naam} mag={mag} thuisNaam={thuisNaam} uitNaam={uitNaam} uit={a.thuisUit === 'uit'} />
      )}
      <StafAanwezigheid activiteit={a} mag={mag} className="mt-4 max-w-xl" />
    </div>
  )
}

function Selectie({
  f,
  zet,
  spelers,
  anderen,
  niet,
  mag,
}: {
  f: Concept
  zet: (v: Partial<Concept>) => void
  spelers: Speler[]
  anderen: (Speler & { team: string })[]
  niet: Set<string>
  mag: boolean
}) {
  const [extra, setExtra] = useState('')
  const status = (pid: string) => (f.selectie.includes(pid) ? 'geselecteerd' : f.afwezig[pid] ?? 'niet geselecteerd')
  function zetStatus(pid: string, w: string) {
    const afwezig = { ...f.afwezig }
    delete afwezig[pid]
    if (w === 'geselecteerd') zet({ selectie: [...new Set([...f.selectie, pid])], afwezig })
    else
      zet({
        selectie: f.selectie.filter((x) => x !== pid),
        afwezig: { ...afwezig, [pid]: w as Afwezig },
        opstelling: Object.fromEntries(Object.entries(f.opstelling).filter(([, p]) => p !== pid)),
      })
  }
  const gasten = f.selectie.filter((pid) => !spelers.some((p) => p.id === pid))
  const tel = AFWEZIG.map((w) => ({ w, n: spelers.filter((p) => status(p.id) === w).length })).filter((x) => x.n)
  return (
    <Kaart className="p-0!">
      <div className="flex flex-wrap items-center gap-2 border-b border-rand px-5 py-3 text-sm">
        <span className="font-semibold">{f.selectie.length} geselecteerd</span>
        {tel.map((x) => <Badge key={x.w}>{x.n} {x.w}</Badge>)}
        {mag && (
          <span className="ml-auto flex gap-2">
            <Knop variant="stil" onClick={() => zet({ selectie: spelers.filter((p) => !niet.has(p.id)).map((p) => p.id).concat(gasten), afwezig: Object.fromEntries(Object.entries(f.afwezig).filter(([p]) => niet.has(p))) })}>
              Iedereen beschikbaar selecteren
            </Knop>
          </span>
        )}
      </div>
      {spelers.length === 0 ? (
        <p className="p-5 text-sm text-gedempt">Er zijn geen spelers in dit team op de dag van de wedstrijd.</p>
      ) : (
        <ul aria-label="Spelers van het team">
          {spelers.map((p) => {
            const w = status(p.id)
            return (
              <li key={p.id} className={cn('flex flex-wrap items-center gap-3 border-b border-rand px-5 py-2', w !== 'geselecteerd' && 'text-gedempt')}>
                <span className="w-6 text-right text-xs tabular-nums">{p.rugnummer ?? ''}</span>
                <span className="min-w-40 flex-1 font-medium">{volledigeNaam(p)}</span>
                {niet.has(p.id) && <Badge kleur="rood">niet beschikbaar (medisch)</Badge>}
                <label className="sr-only" htmlFor={`sel-${p.id}`}>Status van {volledigeNaam(p)}</label>
                <select
                  id={`sel-${p.id}`}
                  value={w}
                  disabled={!mag}
                  onChange={(e) => zetStatus(p.id, e.target.value)}
                  className={cn('veld w-44! py-1.5', w === 'geselecteerd' && 'border-emerald-500/50 bg-emerald-500/5 font-semibold text-tekst')}
                >
                  <option value="geselecteerd">Geselecteerd</option>
                  {AFWEZIG.map((x) => <option key={x} value={x}>{hoofdletter(String(x))}</option>)}
                </select>
              </li>
            )
          })}
        </ul>
      )}
      {(gasten.length > 0 || (mag && anderen.length > 0)) && (
        <div className="px-5 py-4">
          <h3 className="mb-2 text-sm font-semibold">Aangevuld uit andere teams</h3>
          <ul className="mb-3 flex flex-wrap gap-2">
            {gasten.map((pid) => {
              const p = anderen.find((x) => x.id === pid)
              return (
                <li key={pid} className="inline-flex items-center gap-1 rounded-full bg-zinc-500/10 py-1 pr-1 pl-3 text-sm">
                  {p ? `${volledigeNaam(p)} (${p.team})` : 'onbekende speler'}
                  {mag && (
                    <button aria-label={`${p ? volledigeNaam(p) : 'Speler'} uit de selectie halen`} onClick={() => zetStatus(pid, 'niet geselecteerd')} className="grid size-6 place-items-center rounded-full hover:bg-rood hover:text-white">
                      <Icoon naam="sluit" grootte={12} />
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
          {mag && anderen.length > 0 && (
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <label className="label" htmlFor="extra">Speler van een ander team</label>
                <select id="extra" value={extra} onChange={(e) => setExtra(e.target.value)} className="veld min-w-64">
                  <option value="">Kies een speler…</option>
                  {anderen.filter((p) => !f.selectie.includes(p.id)).map((p) => (
                    <option key={p.id} value={p.id}>{p.team} – {volledigeNaam(p)}</option>
                  ))}
                </select>
              </div>
              <Knop variant="secundair" disabled={!extra} onClick={() => { zetStatus(extra, 'geselecteerd'); setExtra('') }}>Toevoegen</Knop>
            </div>
          )}
        </div>
      )}
    </Kaart>
  )
}

function Opstelling({ f, zet, opVeld, naam, mag }: { f: Concept; zet: (v: Partial<Concept>) => void; opVeld: 3 | 5 | 8 | 11; naam: (p: string) => string; mag: boolean }) {
  const pl = plaatsen(f.formatie, opVeld)
  const geplaatst = new Set(Object.values(f.opstelling).filter(Boolean))
  const bank = f.selectie.filter((p) => !geplaatst.has(p))
  const zetPlaats = (plaats: string, pid: string) => {
    const o = Object.fromEntries(Object.entries(f.opstelling).filter(([k, p]) => k !== plaats && p !== pid))
    zet({ opstelling: pid ? { ...o, [plaats]: pid } : o })
  }
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
      <Kaart>
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <div>
            <label className="label" htmlFor="spelvorm">Spelvorm</label>
            <select id="spelvorm" value={opVeld} disabled={!mag} onChange={(e) => { const n = Number(e.target.value) as 3 | 5 | 8 | 11; zet({ formatie: FORMATIES[n][0], opstelling: {} }) }} className="veld w-32">
              {([3, 5, 8, 11] as const).map((n) => <option key={n} value={n}>{n === 3 ? '2v2/3v3' : `${n}v${n}`}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="formatie">Formatie</label>
            <select id="formatie" value={FORMATIES[opVeld].includes(f.formatie) ? f.formatie : FORMATIES[opVeld][0]} disabled={!mag} onChange={(e) => zet({ formatie: e.target.value, opstelling: {} })} className="veld w-32">
              {FORMATIES[opVeld].map((x) => <option key={x} value={x}>{hoofdletter(String(x))}</option>)}
            </select>
          </div>
          {mag && geplaatst.size > 0 && <Knop variant="stil" onClick={() => zet({ opstelling: {} })}>Opstelling wissen</Knop>}
        </div>
        {/* Het veld: aanval boven, eigen doel onder */}
        <div className="relative mx-auto aspect-[3/4] w-full max-w-xl overflow-hidden rounded-2xl bg-emerald-700 text-white">
          <div aria-hidden="true" className="absolute inset-3 rounded-lg border-2 border-white/40" />
          <div aria-hidden="true" className="absolute top-1/2 right-3 left-3 border-t-2 border-white/40" />
          <div aria-hidden="true" className="absolute top-1/2 left-1/2 size-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/40" />
          <div aria-hidden="true" className="absolute bottom-3 left-1/2 h-[14%] w-[44%] -translate-x-1/2 border-2 border-b-0 border-white/40" />
          <div aria-hidden="true" className="absolute top-3 left-1/2 h-[14%] w-[44%] -translate-x-1/2 border-2 border-t-0 border-white/40" />
          {pl.map((p) => {
            const pid = f.opstelling[p.id] ?? ''
            return (
              <div key={p.id} className="absolute flex w-[30%] max-w-40 -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
                <span className={cn('grid size-9 place-items-center rounded-full text-xs font-bold shadow', pid ? 'bg-white text-inkt' : 'border-2 border-dashed border-white/70')}>
                  {pid ? (naam(pid).match(/^\d+/)?.[0] ?? p.label) : p.label}
                </span>
                <label className="sr-only" htmlFor={`pl-${p.id}`}>Plaats {p.label}</label>
                <select
                  id={`pl-${p.id}`}
                  value={pid}
                  disabled={!mag}
                  onChange={(e) => zetPlaats(p.id, e.target.value)}
                  className="w-full truncate rounded-lg bg-black/45 px-1.5 py-1 text-center text-xs text-white outline-none focus:ring-2 focus:ring-white"
                >
                  <option value="">{p.label} – kies…</option>
                  {f.selectie.filter((x) => x === pid || !geplaatst.has(x)).map((x) => <option key={x} value={x}>{hoofdletter(String(naam(x).replace(/ \(fictief\)$/, '')))}</option>)}
                </select>
              </div>
            )
          })}
        </div>
      </Kaart>
      <Kaart className="h-fit">
        <h2 className="mb-2 font-semibold">Bank ({bank.length})</h2>
        {f.selectie.length === 0 ? (
          <p className="text-sm text-gedempt">Kies eerst de selectie.</p>
        ) : bank.length === 0 ? (
          <p className="text-sm text-gedempt">Alle geselecteerde spelers staan op het veld.</p>
        ) : (
          <ul className="space-y-1 text-sm">{bank.map((p) => <li key={p}>{naam(p)}</li>)}</ul>
        )}
      </Kaart>
    </div>
  )
}

function Verloop({
  f,
  zet,
  naam,
  mag,
  thuisNaam,
  uitNaam,
  uit,
}: {
  f: Concept
  zet: (v: Partial<Concept>) => void
  naam: (p: string) => string
  mag: boolean
  thuisNaam: string
  uitNaam: string
  uit: boolean
}) {
  const leeg = { minuut: '', soort: 'doelpunt' as SoortGebeurtenis, persoonId: '', inId: '', assistId: '' }
  const [nieuw, setNieuw] = useState(leeg)
  const geplaatst = new Set(Object.values(f.opstelling).filter(Boolean))
  const minuten = speelminuten(f)
  const score = (v: string) => (v === '' ? null : Math.max(0, Math.min(99, Math.round(Number(v)) || 0)))
  // Score in de volgorde thuis - uit
  const [thuis, uitScore] = uit ? (['scoreTegen', 'scoreVoor'] as const) : (['scoreVoor', 'scoreTegen'] as const)
  const kanToevoegen = nieuw.minuut !== '' && nieuw.persoonId && (nieuw.soort !== 'wissel' || nieuw.inId)
  function voegToe() {
    const g: Gebeurtenis = {
      minuut: Math.max(0, Math.min(200, Math.round(Number(nieuw.minuut)))),
      soort: nieuw.soort,
      persoonId: nieuw.persoonId,
      ...(nieuw.soort === 'wissel' && nieuw.inId ? { inId: nieuw.inId } : {}),
      ...(nieuw.soort === 'doelpunt' && nieuw.assistId ? { assistId: nieuw.assistId } : {}),
    }
    zet({ gebeurtenissen: [...f.gebeurtenissen, g].sort((a, b) => a.minuut - b.minuut) })
    setNieuw({ ...leeg, soort: nieuw.soort })
  }
  const kies = (id: string, label: string, waarde: string, zetW: (v: string) => void, lijst: string[], leegTekst = 'Kies…') => (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <select id={id} value={waarde} onChange={(e) => zetW(e.target.value)} className="veld min-w-48">
        <option value="">{hoofdletter(String(leegTekst))}</option>
        {lijst.map((p) => <option key={p} value={p}>{hoofdletter(String(naam(p)))}</option>)}
      </select>
    </div>
  )
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Kaart>
        <h2 className="mb-3 font-semibold">Uitslag</h2>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="label" htmlFor="score-thuis">{thuisNaam}</label>
            <input id="score-thuis" type="number" min={0} max={99} inputMode="numeric" disabled={!mag} value={f[thuis] ?? ''} onChange={(e) => zet({ [thuis]: score(e.target.value) })} className="veld w-24 text-center text-lg font-bold" />
          </div>
          <span className="pb-2 text-lg font-bold">–</span>
          <div>
            <label className="label" htmlFor="score-uit">{uitNaam}</label>
            <input id="score-uit" type="number" min={0} max={99} inputMode="numeric" disabled={!mag} value={f[uitScore] ?? ''} onChange={(e) => zet({ [uitScore]: score(e.target.value) })} className="veld w-24 text-center text-lg font-bold" />
          </div>
          <div className="ml-auto">
            <label className="label" htmlFor="duur">Duur (minuten)</label>
            <input id="duur" type="number" min={10} max={200} disabled={!mag} value={f.duur} onChange={(e) => zet({ duur: Math.max(1, Math.min(200, Math.round(Number(e.target.value)) || 0)) })} className="veld w-28" />
          </div>
        </div>
        <p className="mt-2 text-xs text-gedempt">Onze doelpunten volgens het verloop: {doelpunten(f)}</p>

        <h2 className="mt-6 mb-3 font-semibold">Verloop</h2>
        {f.gebeurtenissen.length === 0 ? (
          <p className="text-sm text-gedempt">Nog geen doelpunten, wissels of kaarten.</p>
        ) : (
          <ol aria-label="Verloop" className="mb-4 space-y-1 text-sm">
            {f.gebeurtenissen.map((g, i) => (
              <li key={i} className="flex items-center gap-3 rounded-lg px-2 py-1.5 odd:bg-zinc-500/5">
                <span className="w-10 text-right font-semibold tabular-nums">{g.minuut}'</span>
                <Badge kleur={g.soort === 'doelpunt' ? 'groen' : g.soort === 'geel' ? 'geel' : g.soort === 'rood' ? 'rood' : 'grijs'}>{GEBEURTENIS_NAAM[g.soort]}</Badge>
                <span className="min-w-0 flex-1">
                  {g.soort === 'wissel' ? (
                    <>{naam(g.inId ?? '')} <span className="text-gedempt">voor</span> {naam(g.persoonId)}</>
                  ) : (
                    <>{naam(g.persoonId)}{g.assistId && <span className="text-gedempt"> (assist {naam(g.assistId)})</span>}</>
                  )}
                </span>
                {mag && (
                  <button aria-label={`${GEBEURTENIS_NAAM[g.soort]} minuut ${g.minuut} verwijderen`} onClick={() => zet({ gebeurtenissen: f.gebeurtenissen.filter((_, k) => k !== i) })} className="grid size-8 place-items-center rounded-lg text-gedempt hover:bg-rood hover:text-white">
                    <Icoon naam="sluit" grootte={14} />
                  </button>
                )}
              </li>
            ))}
          </ol>
        )}
        {mag && (
          <div className="flex flex-wrap items-end gap-3 rounded-xl border border-rand p-3">
            <div>
              <label className="label" htmlFor="g-minuut">Minuut</label>
              <input id="g-minuut" type="number" min={0} max={200} value={nieuw.minuut} onChange={(e) => setNieuw({ ...nieuw, minuut: e.target.value })} className="veld w-20" />
            </div>
            <div>
              <label className="label" htmlFor="g-soort">Wat</label>
              <select id="g-soort" value={nieuw.soort} onChange={(e) => setNieuw({ ...nieuw, soort: e.target.value as SoortGebeurtenis, inId: '', assistId: '' })} className="veld w-36">
                {(Object.keys(GEBEURTENIS_NAAM) as SoortGebeurtenis[]).map((x) => <option key={x} value={x}>{hoofdletter(String(GEBEURTENIS_NAAM[x]))}</option>)}
              </select>
            </div>
            {kies('g-speler', nieuw.soort === 'wissel' ? 'Eruit' : 'Speler', nieuw.persoonId, (v) => setNieuw({ ...nieuw, persoonId: v }), f.selectie)}
            {nieuw.soort === 'wissel' && kies('g-in', 'Erin', nieuw.inId, (v) => setNieuw({ ...nieuw, inId: v }), f.selectie.filter((p) => p !== nieuw.persoonId))}
            {nieuw.soort === 'doelpunt' && kies('g-assist', 'Assist', nieuw.assistId, (v) => setNieuw({ ...nieuw, assistId: v }), f.selectie.filter((p) => p !== nieuw.persoonId), 'Geen')}
            <Knop variant="secundair" disabled={!kanToevoegen} onClick={voegToe}>Toevoegen</Knop>
          </div>
        )}
      </Kaart>

      <div className="space-y-4">
        <Kaart className="p-0!">
          <h2 className="px-5 pt-4 font-semibold">Speelminuten deze wedstrijd</h2>
          {f.selectie.length === 0 ? (
            <p className="p-5 text-sm text-gedempt">Kies eerst de selectie.</p>
          ) : (
            <table className="tabel mt-2">
              <thead><tr><th className="pl-5">Speler</th><th>Start</th><th className="pr-5 text-right">Minuten</th></tr></thead>
              <tbody>
                {[...f.selectie]
                  .sort((x, y) => (minuten.get(y) ?? 0) - (minuten.get(x) ?? 0))
                  .map((p) => (
                    <tr key={p}>
                      <td className="pl-5">{naam(p)}</td>
                      <td>{geplaatst.has(p) ? 'basis' : <span className="text-gedempt">bank</span>}</td>
                      <td className="pr-5 text-right tabular-nums">{minuten.get(p) ?? 0}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </Kaart>
        <Kaart>
          <label className="label" htmlFor="verslag">Verslag van de trainer</label>
          <textarea id="verslag" rows={6} disabled={!mag} value={f.verslag} onChange={(e) => zet({ verslag: e.target.value })} placeholder="Wat ging goed, wat kan beter, aandachtspunten voor de training…" className="veld" />
        </Kaart>
      </div>
    </div>
  )
}
