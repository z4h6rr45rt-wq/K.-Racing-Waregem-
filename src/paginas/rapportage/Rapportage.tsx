import { hoofdletter } from '../../data/tekst'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useSessie, type Sessie } from '../../sessie'
import { map, volledigeNaam } from '../../data/repo'
import {
  PERIODES,
  SORTERINGEN,
  clubTotalen,
  csv,
  periodeVan,
  sorteer,
  spelerCijfers,
  teamCijfers,
  type Bron,
  type Periode,
  type PeriodeKeuze,
  type Sortering,
} from '../../data/rapportage'
import { Kaart, Knop, Laden, PaginaKop, Vereist, cn, datumNl, useLaden, vandaag } from '../../ui'

const M = 'rapportage'

async function laad(s: Sessie) {
  const [activiteiten, aanwezigheden, fiches, spelerTeams, evaluaties, personen] = await Promise.all([
    s.repo.lijst('activiteiten', map.activiteit),
    s.repo.lijst('aanwezigheden', map.aanwezigheden),
    s.repo.lijst('wedstrijdfiches', map.wedstrijdfiche),
    s.repo.lijst('spelerTeams', map.spelerTeam),
    s.heeftErgens('evaluaties') || s.heeftErgens(M) ? s.repo.lijst('evaluaties', map.evaluatie).catch(() => []) : Promise.resolve([]),
    s.repo.lijst('personen', map.persoon),
  ])
  const bron: Bron = { activiteiten, aanwezigheden, fiches, spelerTeams, evaluaties }
  return { bron, personen: new Map(personen.map((p) => [p.id, p])) }
}

/** Teams van het actieve seizoen waarvoor de gebruiker de rapportage mag zien */
const zichtbareTeams = (s: Sessie) => s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && s.heeft(M, 'B', t.id)).sort((a, b) => (a.volgorde ?? 99) - (b.volgorde ?? 99) || a.naam.localeCompare(b.naam))
/** Cijfers per speler enkel voor wie het team en de spelers mag zien */
const magSpelers = (s: Sessie, teamId: string) => s.heeft(M, 'B', teamId) && s.heeft('spelers', 'B', teamId)

function download(naam: string, inhoud: string) {
  const url = URL.createObjectURL(new Blob(['﻿' + inhoud], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = naam
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const pct = (v: number | null) => (v === null ? '–' : `${v}%`)

/** Horizontale balk met het percentage als tekst ernaast */
function Balk({ waarde, label }: { waarde: number | null; label: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className="h-2 w-16 overflow-hidden rounded-full bg-papier" aria-hidden="true">
        {waarde !== null && <span className="block h-full rounded-full bg-inkt" style={{ width: `${Math.max(2, waarde)}%` }} />}
      </span>
      <span className="w-10 text-right tabular-nums" aria-label={`${label}: ${pct(waarde)}`}>{pct(waarde)}</span>
    </span>
  )
}

function Tegel({ titel, waarde, extra }: { titel: string; waarde: string; extra?: string }) {
  return (
    <Kaart className="p-4" aria-label={titel}>
      <p className="text-xs font-semibold tracking-wide text-gedempt uppercase">{titel}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{waarde}</p>
      {extra && <p className="text-xs text-gedempt">{extra}</p>}
    </Kaart>
  )
}

/** Keuze van de periode, bewaard in de link zodat het teamrapport dezelfde periode toont */
function usePeriode(s: Sessie) {
  const [params, setParams] = useSearchParams()
  const keuze = (params.get('periode') ?? 'seizoen') as PeriodeKeuze
  const eigen = { van: params.get('van') ?? '', tot: params.get('tot') ?? '' }
  const geldig = keuze in PERIODES ? keuze : 'seizoen'
  const periode = periodeVan(geldig, s.actiefSeizoen ? { start: s.actiefSeizoen.start, einde: s.actiefSeizoen.einde } : null, vandaag(), eigen)
  const zet = (v: Record<string, string>) => setParams({ periode: geldig, ...(geldig === 'eigen' ? eigen : {}), ...v }, { replace: true })
  const kiezer = (
    <Kaart className="mb-4 flex flex-wrap items-end gap-3">
      <div role="radiogroup" aria-label="Periode" className="flex overflow-hidden rounded-xl border border-rand text-sm">
        {(Object.entries(PERIODES) as [PeriodeKeuze, string][]).map(([v, n]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={geldig === v}
            onClick={() => zet(v === 'eigen' ? { periode: v, van: periode.van, tot: periode.tot } : { periode: v })}
            className={cn('px-3 py-2', geldig === v ? 'bg-inkt font-semibold text-white' : 'bg-kaart hover:bg-papier')}
          >
            {hoofdletter(n)}
          </button>
        ))}
      </div>
      {geldig === 'eigen' && (
        <>
          <div><label className="label" htmlFor="r-van">Van</label><input id="r-van" type="date" className="veld" value={eigen.van} onChange={(e) => zet({ van: e.target.value })} /></div>
          <div><label className="label" htmlFor="r-tot">Tot</label><input id="r-tot" type="date" className="veld" value={eigen.tot} onChange={(e) => zet({ tot: e.target.value })} /></div>
        </>
      )}
      <p className="pb-2 text-sm text-gedempt">{datumNl(periode.van)} tot {datumNl(periode.tot)}</p>
    </Kaart>
  )
  return { periode, kiezer, query: params.toString() }
}

// ------------------------------------------------------------ clubdashboard

export function Rapportage() {
  const s = useSessie()
  const { data, fout } = useLaden(() => laad(s), [s])
  const { periode, kiezer, query } = usePeriode(s)
  const teams = zichtbareTeams(s)
  return (
    <Vereist ok={s.heeftErgens(M)}>
      <PaginaKop
        titel="Rapportage"
        uitleg={`Cijfers per team uit de planning, de aanwezigheden en de wedstrijdfiches${s.actiefSeizoen ? ` · seizoen ${s.actiefSeizoen.naam}` : ''}. ${teams.length > 1 ? 'U ziet de teams waarvoor u bevoegd bent.' : ''}`}
      />
      {kiezer}
      {fout ? <p className="text-sm text-rood">{fout}</p> : !data ? <Laden /> : <Dashboard data={data.bron} teams={teams} periode={periode} query={query} />}
    </Vereist>
  )
}

function Dashboard({ data, teams, periode, query }: { data: Bron; teams: { id: string; naam: string }[]; periode: Periode; query: string }) {
  const s = useSessie()
  const rijen = teams.map((t) => ({ team: t, c: teamCijfers(t.id, data, periode) }))
  const club = clubTotalen(rijen.map((r) => r.c), data, periode)
  if (!teams.length) return <Kaart><p className="text-sm text-gedempt">Er zijn geen teams in het actieve seizoen waarvoor u rapporten mag zien.</p></Kaart>

  function exporteer() {
    download(
      `rapportage-teams-${periode.van}-${periode.tot}.csv`,
      csv(
        ['Team', 'Spelers', 'Trainingen', 'Met aanwezigheden', 'Aanwezigheid %', 'Wedstrijden', 'Zonder fiche', 'Gewonnen', 'Gelijk', 'Verloren', 'Doelpunten voor', 'Doelpunten tegen', 'Speeltijd min %', 'Speeltijd max %', 'Evaluaties open'],
        rijen.map(({ team, c }) => [team.naam, c.spelers, c.trainingen, c.geregistreerd, c.aanwezigheid, c.wedstrijden, c.zonderFiche, c.gewonnen, c.gelijk, c.verloren, c.voor, c.tegen, c.speeltijdMin, c.speeltijdMax, c.evaluatiesOpen]),
      ),
    )
  }

  return (
    <>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Tegel titel="Spelers" waarde={String(club.spelers)} extra={`${teams.length} team(s)`} />
        <Tegel titel="Trainingen" waarde={String(club.trainingen)} extra={`${club.geregistreerd} met aanwezigheden`} />
        <Tegel titel="Aanwezigheid" waarde={pct(club.aanwezigheid)} extra="gemiddeld, blessures tellen niet mee" />
        <Tegel titel="Wedstrijden" waarde={String(club.wedstrijden)} extra={`${club.gewonnen} gewonnen · ${club.gelijk} gelijk · ${club.verloren} verloren${club.zonderFiche ? ` · ${club.zonderFiche} zonder fiche` : ''}`} />
        <Tegel titel="Evaluaties open" waarde={String(club.evaluatiesOpen)} extra="concept of nog niet goedgekeurd" />
      </div>
      <Kaart className="overflow-x-auto p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4 md:px-6">
          <h2 className="font-semibold">Per team</h2>
          {s.heeftErgens(M, 'E') && <Knop variant="secundair" onClick={exporteer}>Exporteren (CSV)</Knop>}
        </div>
        <table className="tabel mt-2" aria-label="Teams">
          <thead>
            <tr>
              <th>Team</th><th>Spelers</th><th>Trainingen</th><th>Aanwezigheid</th><th>Wedstrijden</th><th className="hidden md:table-cell">W-G-V</th><th className="hidden md:table-cell">Doelsaldo</th><th>Speeltijd</th><th className="hidden sm:table-cell">Evaluaties open</th>
            </tr>
          </thead>
          <tbody>
            {rijen.map(({ team, c }) => (
              <tr key={team.id}>
                <td className="whitespace-nowrap">
                  {magSpelers(s, team.id) ? <Link to={`/rapportage/team/${team.id}?${query}`} className="font-medium hover:text-rood">{team.naam}</Link> : <span className="font-medium">{team.naam}</span>}
                </td>
                <td>{c.spelers}</td>
                <td className="whitespace-nowrap">{c.trainingen}{c.trainingen > c.geregistreerd && <span className="block text-xs text-gedempt">{c.trainingen - c.geregistreerd} zonder aanwezigheden</span>}</td>
                <td><Balk waarde={c.aanwezigheid} label={`Aanwezigheid ${team.naam}`} /></td>
                <td className="whitespace-nowrap">{c.wedstrijden}{c.zonderFiche > 0 && <span className="block text-xs text-gedempt">{c.zonderFiche} zonder fiche</span>}</td>
                <td className="hidden whitespace-nowrap md:table-cell">{c.wedstrijden ? `${c.gewonnen}-${c.gelijk}-${c.verloren}` : '–'}</td>
                <td className="hidden md:table-cell">{c.wedstrijden ? `${c.voor}-${c.tegen}` : '–'}</td>
                <td className="whitespace-nowrap text-sm">{c.speeltijdMin === null ? '–' : `${c.speeltijdMin}% tot ${c.speeltijdMax}%`}</td>
                <td className="hidden sm:table-cell">{c.evaluatiesOpen || ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="px-5 pt-2 pb-4 text-xs text-gedempt md:px-6">
          Aanwezigheid: aanwezig gedeeld door aanwezig, afwezig en verontschuldigd. Speeltijd: de laagste en de hoogste speeltijd van een geselecteerde speler, in % van de minuten van de wedstrijden waarvoor de speler geselecteerd was. Klik op een team voor de cijfers per speler.
        </p>
      </Kaart>
    </>
  )
}

// ------------------------------------------------------------ per speler

export function TeamRapport() {
  const { id = '' } = useParams()
  const s = useSessie()
  const nav = useNavigate()
  const { data, fout } = useLaden(() => laad(s), [s])
  const { periode, kiezer, query } = usePeriode(s)
  const [op, setOp] = useState<Sortering>('naam')
  const team = s.teams.find((t) => t.id === id)
  const teams = zichtbareTeams(s).filter((t) => magSpelers(s, t.id))
  if (!team || !magSpelers(s, id)) return <p className="text-sm text-rood">Team niet gevonden of u mag de cijfers per speler van dit team niet zien.</p>
  return (
    <>
      <Link to={`/rapportage?${query}`} className="text-sm text-gedempt hover:text-rood">← Rapportage</Link>
      <PaginaKop titel={`Aanwezigheid en speelminuten ${team.naam}`} uitleg="Per speler, voor de gekozen periode.">
        {teams.length > 1 && (
          <div>
            <label className="label" htmlFor="r-team">Team</label>
            <select id="r-team" className="veld" value={id} onChange={(e) => nav(`/rapportage/team/${e.target.value}?${query}`)}>
              {teams.map((t) => <option key={t.id} value={t.id}>{hoofdletter(String(t.naam))}</option>)}
            </select>
          </div>
        )}
      </PaginaKop>
      {kiezer}
      {fout ? <p className="text-sm text-rood">{fout}</p> : !data ? <Laden /> : (() => {
        const naam = (pid: string) => {
          const p = data.personen.get(pid)
          return p ? `${p.achternaam}, ${p.voornaam}` : 'Onbekend'
        }
        const c = teamCijfers(id, data.bron, periode)
        const lijst = sorteer(spelerCijfers(id, data.bron, periode), op, naam)
        const exporteer = () =>
          download(
            `${team.naam.replace(/[^\w-]+/g, '-')}-${periode.van}-${periode.tot}.csv`,
            csv(
              ['Speler', 'Trainingen', 'Aanwezig', 'Afwezig', 'Verontschuldigd', 'Geblesseerd', 'Aanwezigheid %', 'Wedstrijden', 'Basis', 'Minuten', 'Speeltijd %', 'Doelpunten', 'Assists'],
              lijst.map((x) => [volledigeNaam(data.personen.get(x.persoonId) ?? { voornaam: '', achternaam: naam(x.persoonId) }), x.trainingen, x.aanwezig, x.afwezig, x.verontschuldigd, x.geblesseerd, x.aanwezigheid, x.wedstrijden, x.basis, x.minuten, x.speeltijd, x.doelpunten, x.assists]),
            ),
          )
        return (
          <>
            <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Tegel titel="Spelers" waarde={String(c.spelers)} />
              <Tegel titel="Trainingen" waarde={String(c.trainingen)} extra={`${c.geregistreerd} met aanwezigheden`} />
              <Tegel titel="Aanwezigheid" waarde={pct(c.aanwezigheid)} extra="blessures tellen niet mee" />
              <Tegel titel="Wedstrijden" waarde={String(c.wedstrijden)} extra={c.wedstrijden ? `${c.gewonnen}-${c.gelijk}-${c.verloren} · doelsaldo ${c.voor}-${c.tegen}` : undefined} />
            </div>
            <Kaart className="overflow-x-auto p-0">
              <div className="flex flex-wrap items-end justify-between gap-2 px-5 pt-4 md:px-6">
                <div>
                  <label className="label" htmlFor="r-sorteer">Sorteren op</label>
                  <select id="r-sorteer" className="veld" value={op} onChange={(e) => setOp(e.target.value as Sortering)}>
                    {(Object.entries(SORTERINGEN) as [Sortering, string][]).map(([v, n]) => <option key={v} value={v}>{hoofdletter(String(n))}</option>)}
                  </select>
                </div>
                {s.heeft(M, 'E', id) && <Knop variant="secundair" onClick={exporteer}>Exporteren (CSV)</Knop>}
              </div>
              <table className="tabel mt-2" aria-label="Spelers">
                <thead>
                  <tr>
                    <th>Speler</th><th>Aanwezigheid</th><th className="hidden xl:table-cell">Aanw./afw./verontsch./blessure</th><th>Wedstr.</th><th className="hidden sm:table-cell">Basis</th><th>Minuten</th><th>Speeltijd</th><th className="hidden sm:table-cell">Goals</th><th className="hidden sm:table-cell">Assists</th>
                  </tr>
                </thead>
                <tbody>
                  {lijst.map((x) => (
                    <tr key={x.persoonId}>
                      <td className="whitespace-nowrap"><Link to={`/spelers/${x.persoonId}`} className="font-medium hover:text-rood">{naam(x.persoonId)}</Link></td>
                      <td><Balk waarde={x.aanwezigheid} label={`Aanwezigheid ${naam(x.persoonId)}`} /></td>
                      <td className="hidden text-sm tabular-nums xl:table-cell">{x.aanwezig} / {x.afwezig} / {x.verontschuldigd} / {x.geblesseerd}</td>
                      <td>{x.wedstrijden}</td>
                      <td className="hidden sm:table-cell">{x.basis}</td>
                      <td className="tabular-nums">{x.minuten}</td>
                      <td><Balk waarde={x.speeltijd} label={`Speeltijd ${naam(x.persoonId)}`} /></td>
                      <td className="hidden sm:table-cell">{x.doelpunten || ''}</td>
                      <td className="hidden sm:table-cell">{x.assists || ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="px-5 pt-2 pb-4 text-xs text-gedempt md:px-6">
                Enkel trainingen waarvoor de aanwezigheden ingevuld zijn en wedstrijden met een ingevulde fiche tellen mee. Speeltijd = gespeelde minuten in % van de minuten van de wedstrijden waarvoor de speler geselecteerd was.
              </p>
            </Kaart>
          </>
        )
      })()}
    </>
  )
}
