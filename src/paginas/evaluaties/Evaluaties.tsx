import { hoofdletter } from '../../data/tekst'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map, volledigeNaam, type Persoon } from '../../data/repo'
import {
  RUBRIEK_NAAM,
  STATUS_NAAM,
  formulierenVoor,
  lopendeMomenten,
  voortgang,
  type Moment,
  gemiddelden,
  ingevuld,
  mag,
  magZien,
  standaardFormulieren,
  rubriekenVoor,
  trend,
  verschilSpelerCoach,
  vorigeEvaluatie,
  INVULVELDEN,
  groepen,
  groepGemiddelde,
  heeftScore,
  heeftTekst,
  kopie,
  ontbrekendVerplicht,
  verschuif,
  type Invulveld,
  type EvalActie,
  type EvalRecht,
  type Evaluatie,
  type Formulier,
  type Status,
} from '../../data/evaluaties'
import { SjablonenBeheer, WordKnoppen } from '../Sjablonen'
import { SPELERS_VELDEN, spelersVeldnamen, spelersWaarden } from '../../data/sjabloonvelden'
import { sjablonenVoor } from '../../data/wordsjabloon'
import { geenSpelersUitleg } from '../../data/teamleden'
import { MijnEvaluaties, TrainersEvalueren } from './Staf'
import { codesBehouden, leesSpelersprofiel, type Profiel } from '../../data/spelersprofiel'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'

// ------------------------------------------------------------ gedeeld

/** Formulier zonder criteria: voor een sjabloon dat voor alle formulieren geldt */
const LEEG_FORMULIER: Formulier = { id: '', naam: '', leeftijden: [], doelgroep: 'alle', schaal: { max: 4, labels: [] }, criteria: [], actief: true, door: '' }

/** Rechten van de gebruiker voor evaluaties van een team */
export function useEvalRecht() {
  const s = useSessie()
  return (teamId: string): EvalRecht => ({ heeft: (h) => s.heeft('evaluaties', h, teamId), email: s.email })
}

/** Toegang tot de module: bekijken of (als assistent) enkel aanmaken */
export function useEvalToegang() {
  const s = useSessie()
  return s.heeftErgens('evaluaties', 'B') || s.heeftErgens('evaluaties', 'A')
}

export function StatusBadge({ status }: { status: Status }) {
  const kleur = status === 'gepubliceerd' ? 'groen' : status === 'ingediend' ? 'geel' : status === 'goedgekeurd' ? 'groen' : 'grijs'
  return <Badge kleur={kleur}>{STATUS_NAAM[status]}</Badge>
}

const zonderFictief = (t: string) => t.replace(/\s*\(fictief\)/, '')

async function laadAlles(s: ReturnType<typeof useSessie>) {
  const [formulieren, evaluaties, st, ps, momenten, staf, sjablonen, seizoenen] = await Promise.all([
    s.repo.lijst('evaluatieformulieren', map.evaluatieformulier),
    s.repo.lijst('evaluaties', map.evaluatie),
    s.repo.lijst('spelerTeams', map.spelerTeam),
    s.repo.lijst('personen', map.persoon),
    s.repo.lijst('evaluatiemomenten', map.evaluatiemoment).catch(() => []),
    s.repo.lijst('stafEvaluaties', map.stafEvaluatie).catch(() => []),
    s.repo.lijst('sjablonen', map.sjabloon).catch(() => []),
    s.repo.lijst('seizoenen', map.seizoen).catch(() => []),
  ])
  return { formulieren, evaluaties, st, personen: new Map(ps.map((p) => [p.id, p])), momenten, stafAantal: staf.length, sjablonen, seizoenen }
}

/** Huidige spelers van een team (niet gearchiveerd), op achternaam */
function spelersVan(data: Pick<Awaited<ReturnType<typeof laadAlles>>, 'st' | 'personen'>, teamId: string, nu: string): Persoon[] {
  return [...new Set(data.st.filter((x) => x.teamId === teamId && x.van <= nu && (!x.tot || x.tot >= nu)).map((x) => x.persoonId))]
    .map((id) => data.personen.get(id))
    .filter((p): p is Persoon => !!p && !p.gearchiveerd)
    .sort((a, b) => a.achternaam.localeCompare(b.achternaam))
}

// ---------------------------------------------------------- overzicht

export function Evaluaties() {
  const s = useSessie()
  const toegang = useEvalToegang()
  const recht = useEvalRecht()
  const nav = useNavigate()
  const teams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && (s.heeft('evaluaties', 'B', t.id) || s.heeft('evaluaties', 'A', t.id)))
  const magKeuren = s.heeftErgens('evaluaties', 'G')
  const magFormulieren = s.heeft('evaluaties', 'W') && magKeuren
  const [tab, setTab] = useState<'spelers' | 'keuren' | 'trainers' | 'mijn' | 'momenten' | 'formulieren' | 'sjablonen'>('spelers')
  const coordinator = s.heeft('evaluaties', 'G')
  const [team, setTeam] = useState('')
  const teamId = team || teams[0]?.id || ''
  const { data, fout, herlaad } = useLaden(() => laadAlles(s), [s])

  const knop = (v: typeof tab, label: string) => (
    <button key={v} onClick={() => setTab(v)} aria-pressed={tab === v} className={cn('px-3 py-2', tab === v ? 'bg-inkt font-semibold text-white' : 'hover:bg-papier')}>
      {label}
    </button>
  )
  const teKeuren = (data?.evaluaties ?? []).filter((e) => e.status === 'ingediend' && recht(e.teamId).heeft('G'))
  // Teams waarvoor de gebruiker een evaluatie mag aanmaken
  const aanmaakTeams = teams.filter((t) => recht(t.id).heeft('A') || recht(t.id).heeft('W'))
  const [kiezen, setKiezen] = useState(false)

  return (
    <Vereist ok={toegang}>
      <PaginaKop titel="Evaluaties" uitleg="Spelers evalueren met de formulieren van de club. Een evaluatie gaat van concept naar goedkeuring en daarna naar publicatie. Trainers evalueren gebeurt in de module Trainersevaluatie." />
      <Kaart className="mb-4 flex flex-wrap items-end gap-3">
        <div className="flex overflow-hidden rounded-xl border border-rand text-sm">
          {knop('spelers', 'Spelers')}
          {magKeuren && knop('keuren', `Te keuren${teKeuren.length ? ` (${teKeuren.length})` : ''}`)}
          {/* Vervangen door de module Trainersevaluatie: enkel nog zichtbaar als er al zulke evaluaties bestaan */}
          {coordinator && !!data?.stafAantal && knop('trainers', 'Trainers (oud)')}
          {!!data?.stafAantal && knop('mijn', 'Mijn evaluaties (oud)')}
          {magFormulieren && knop('momenten', 'Momenten')}
          {magFormulieren && knop('formulieren', 'Formulieren')}
          {magFormulieren && knop('sjablonen', 'Word-sjablonen')}
        </div>
        {aanmaakTeams.length > 0 && (
          <Knop onClick={() => { setTab('spelers'); setKiezen(!kiezen) }} aria-expanded={kiezen}>+ Evaluatie aanmaken</Knop>
        )}
        {tab === 'spelers' && (
          <div className="ml-auto">
            <label className="label" htmlFor="e-team">Team</label>
            <select id="e-team" value={teamId} onChange={(e) => setTeam(e.target.value)} className="veld min-w-36">
              {teams.map((t) => <option key={t.id} value={t.id}>{hoofdletter(String(t.naam))}</option>)}
            </select>
          </div>
        )}
      </Kaart>
      {kiezen && data && tab === 'spelers' && (
        <SpelerKiezen
          data={data}
          teams={aanmaakTeams}
          teamId={aanmaakTeams.some((t) => t.id === teamId) ? teamId : aanmaakTeams[0].id}
          kiesTeam={setTeam}
          sluit={() => setKiezen(false)}
          open={(pad) => nav(pad)}
        />
      )}
      {fout ? (
        <p className="text-sm text-rood">{fout}</p>
      ) : !data ? (
        <Laden />
      ) : tab === 'trainers' ? (
        <TrainersEvalueren formulieren={data.formulieren} />
      ) : tab === 'mijn' ? (
        <MijnEvaluaties formulieren={data.formulieren} />
      ) : tab === 'sjablonen' ? (
        <SjablonenBeheer doel="spelersevaluatie" velden={SPELERS_VELDEN} formulieren={data.formulieren.filter((f) => f.voor !== 'trainers').map((f) => ({ id: f.id, naam: f.naam }))}
          veldnamen={(fid) => spelersVeldnamen(data.formulieren.find((f) => f.id === fid) ?? LEEG_FORMULIER)}
          leeg={(fid) => spelersWaarden(null, data.formulieren.find((f) => f.id === fid) ?? LEEG_FORMULIER, { speler: '', team: '', seizoen: s.actiefSeizoen?.naam ?? '', door: '', goedgekeurdDoor: '', datum: datumNl, vandaag: vandaag() })} />
      ) : tab === 'formulieren' ? (
        <FormulierLijst formulieren={data.formulieren} herlaad={herlaad} />
      ) : tab === 'momenten' ? (
        <MomentenBeheer data={data} herlaad={herlaad} />
      ) : tab === 'keuren' ? (
        <Kaart className="overflow-x-auto p-0">
          {teKeuren.length === 0 ? (
            <p className="p-5 text-sm text-gedempt">Geen evaluaties die op goedkeuring wachten.</p>
          ) : (
            <table className="tabel">
              <thead><tr><th>Speler</th><th>Team</th><th>Periode</th><th>Door</th><th>Datum</th></tr></thead>
              <tbody>
                {teKeuren.map((e) => (
                  <tr key={e.id}>
                    <td><Link className="font-semibold hover:text-rood" to={`/evaluaties/${e.id}`}>{volledigeNaam(data.personen.get(e.persoonId) ?? { voornaam: '?', achternaam: '' })}</Link></td>
                    <td>{s.teams.find((t) => t.id === e.teamId)?.naam}</td>
                    <td>{e.periode}</td>
                    <td className="text-gedempt">{e.door}</td>
                    <td>{datumNl(e.datum)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Kaart>
      ) : !teamId ? (
        <p className="text-sm text-gedempt">Geen team.</p>
      ) : (
        <SpelersVanTeam teamId={teamId} data={data} open={(pad) => nav(pad)} />
      )}
    </Vereist>
  )
}

function SpelersVanTeam({ teamId, data, open }: { teamId: string; data: Awaited<ReturnType<typeof laadAlles>>; open: (pad: string) => void }) {
  const recht = useEvalRecht()(teamId)
  const s = useSessie()
  const nu = vandaag()
  const spelers = spelersVan(data, teamId, nu)
  const magNieuw = recht.heeft('A') || recht.heeft('W')
  const formMap = new Map(data.formulieren.map((f) => [f.id, f]))
  const team = s.teams.find((t) => t.id === teamId)
  const code = s.leeftijden.find((l) => l.id === team?.leeftijdId)?.code ?? ''
  const lopend = lopendeMomenten(data.momenten.filter((m) => m.seizoenId === team?.seizoenId), code, nu)
  const moment = lopend[0]
  const zichtbaar = data.evaluaties.filter((e) => magZien(e, recht))
  const vg = moment ? voortgang(moment, spelers.map((p) => p.id), zichtbaar) : null
  return (
    <>
    {lopend.map((m) => {
      const v = voortgang(m, spelers.map((p) => p.id), zichtbaar)
      return (
        <Kaart key={m.id} aria-label={`Evaluatiemoment ${m.naam}`} className={cn('mb-4 text-sm', m.tot < nu && v.ontbreekt.length > 0 && 'border-rood')}>
          <b>Evaluatiemoment {m.naam}</b> · deadline {datumNl(m.tot)}{m.tot < nu ? ' (voorbij)' : ''} · <b>{v.gestart} van {v.totaal}</b> spelers geëvalueerd, {v.ingediend} ingediend
        </Kaart>
      )
    })}
    <Kaart className="overflow-x-auto p-0">
      <table className="tabel" aria-label="Evaluaties per speler">
        <thead><tr><th>Speler</th><th>Laatste evaluatie</th><th>Status</th><th>Gemiddelde</th>{moment && <th>{moment.naam}</th>}<th /></tr></thead>
        <tbody>
          {spelers.length === 0 && <tr><td colSpan={6} className="text-sm text-gedempt">{geenSpelersUitleg(data.st, teamId, nu)}</td></tr>}
          {spelers.map((p) => {
            const lijst = data.evaluaties.filter((e) => e.persoonId === p.id && magZien(e, recht)).sort((a, b) => b.datum.localeCompare(a.datum))
            const laatste = lijst[0]
            const f = laatste && formMap.get(laatste.formulierId)
            const g = f ? gemiddelden(f, laatste.scores).totaal : null
            return (
              <tr key={p.id}>
                <td className="font-semibold">{zonderFictief(volledigeNaam(p))}</td>
                <td>
                  {laatste ? (
                    <Link to={`/evaluaties/${laatste.id}`} className="hover:text-rood" aria-label={`Evaluatie ${laatste.periode} van ${volledigeNaam(p)}`}>
                      {laatste.periode} <span className="text-xs text-gedempt">· {datumNl(laatste.datum)}</span>
                    </Link>
                  ) : <span className="text-gedempt">nog geen</span>}
                  {lijst.length > 1 && <span className="ml-1 text-xs text-gedempt">(+{lijst.length - 1})</span>}
                </td>
                <td>{laatste && <StatusBadge status={laatste.status} />}</td>
                <td>{g !== null && f ? <span className="font-semibold">{g.toFixed(1)}<span className="text-xs font-normal text-gedempt"> / {f.schaal.max}</span></span> : ''}</td>
                {moment && <td>{vg!.ontbreekt.includes(p.id) ? <Badge kleur="rood">nog te doen</Badge> : <Badge kleur="groen">gedaan</Badge>}</td>}
                <td className="text-right">
                  {magNieuw && (
                    <Knop variant="secundair" onClick={() => open(`/evaluaties/nieuw/${teamId}/${p.id}`)} aria-label={`Evalueren: ${volledigeNaam(p)}`}>Evalueren</Knop>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </Kaart>
    </>
  )
}

/** Na "Evaluatie aanmaken": alle huidige spelers van het team; een klik op een naam start de evaluatiefiche */
function SpelerKiezen({ data, teams, teamId, kiesTeam, sluit, open }: {
  data: Awaited<ReturnType<typeof laadAlles>>
  teams: { id: string; naam: string; seizoenId: string; leeftijdId: string | null }[]
  teamId: string
  kiesTeam: (id: string) => void
  sluit: () => void
  open: (pad: string) => void
}) {
  const s = useSessie()
  const recht = useEvalRecht()(teamId)
  const nu = vandaag()
  const spelers = spelersVan(data, teamId, nu)
  const team = teams.find((t) => t.id === teamId)
  const code = s.leeftijden.find((l) => l.id === team?.leeftijdId)?.code ?? ''
  const moment = lopendeMomenten(data.momenten.filter((m) => m.seizoenId === team?.seizoenId), code, nu)[0]
  const zichtbaar = data.evaluaties.filter((e) => magZien(e, recht))
  const ontbreekt = moment ? voortgang(moment, spelers.map((p) => p.id), zichtbaar).ontbreekt : null
  return (
    <Kaart className="mb-4" aria-label="Kies een speler om te evalueren">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Wie wil je evalueren?</h2>
          <p className="text-sm text-gedempt">Klik op een naam om de evaluatiefiche in te vullen.{moment ? ` Evaluatiemoment: ${moment.naam} (deadline ${datumNl(moment.tot)}).` : ''}</p>
        </div>
        <div className="flex items-end gap-2">
          {teams.length > 1 && (
            <div>
              <label className="label" htmlFor="k-team">Team</label>
              <select id="k-team" className="veld min-w-36" value={teamId} onChange={(e) => kiesTeam(e.target.value)}>
                {teams.map((t) => <option key={t.id} value={t.id}>{hoofdletter(String(t.naam))}</option>)}
              </select>
            </div>
          )}
          <Knop variant="secundair" onClick={sluit}>Sluiten</Knop>
        </div>
      </div>
      {spelers.length === 0 ? (
        <p className="text-sm text-gedempt" role="status">{geenSpelersUitleg(data.st, teamId, nu)}</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" aria-label="Spelers van het team">
          {spelers.map((p) => {
            const laatste = zichtbaar.filter((e) => e.persoonId === p.id).sort((a, b) => b.datum.localeCompare(a.datum))[0]
            return (
              <li key={p.id}>
                <button type="button" onClick={() => open(`/evaluaties/nieuw/${teamId}/${p.id}`)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-rand bg-kaart px-3 py-2.5 text-left hover:border-inkt">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{zonderFictief(volledigeNaam(p))}</span>
                    <span className="block truncate text-xs text-gedempt">{laatste ? `laatste: ${laatste.periode} · ${datumNl(laatste.datum)}` : 'nog geen evaluatie'}</span>
                  </span>
                  {ontbreekt && (ontbreekt.includes(p.id) ? <Badge kleur="rood">nog te doen</Badge> : <Badge kleur="groen">gedaan</Badge>)}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Kaart>
  )
}

/** Evaluatierondes plannen (TVJO) en de voortgang per team volgen */
function MomentenBeheer({ data, herlaad }: { data: Awaited<ReturnType<typeof laadAlles>>; herlaad: () => void }) {
  const s = useSessie()
  const actie = useActie()
  const leeg = { id: '', naam: '', seizoenId: s.actiefSeizoen?.id ?? '', van: vandaag(), tot: '', leeftijden: [] as string[], door: s.email }
  const [bewerk, setBewerk] = useState<Moment | null>(null)
  const nu = vandaag()
  const momenten = data.momenten.filter((m) => m.seizoenId === s.actiefSeizoen?.id).sort((a, b) => a.van.localeCompare(b.van))
  const teams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && t.actief)
  const codeVan = (t: { leeftijdId: string | null }) => s.leeftijden.find((l) => l.id === t.leeftijdId)?.code ?? ''

  function opslaan(m: Moment) {
    void actie.voer(async () => {
      if (!m.naam.trim()) throw new Error('Geef het evaluatiemoment een naam.')
      if (!m.van || !m.tot || m.tot < m.van) throw new Error('Kies een start en een deadline (de deadline na de start).')
      const velden = { Title: m.naam.trim(), SeizoenId: m.seizoenId, Van: m.van, Tot: m.tot, Leeftijden: m.leeftijden.join(',') }
      if (m.id) await s.repo.wijzig('evaluatiemomenten', m.id, velden)
      else await s.repo.maak('evaluatiemomenten', { ...velden, Door: s.email })
      setBewerk(null)
      herlaad()
      return `Evaluatiemoment "${m.naam.trim()}" opgeslagen.`
    })
  }
  function verwijderen(m: Moment) {
    if (!window.confirm(`Evaluatiemoment "${m.naam}" verwijderen? De evaluaties zelf blijven bestaan.`)) return
    void actie.voer(async () => {
      await s.repo.verwijder('evaluatiemomenten', m.id)
      herlaad()
      return `Evaluatiemoment "${m.naam}" verwijderd.`
    })
  }

  return (
    <>
      <Melding ok={actie.ok} fout={actie.fout} />
      {bewerk ? (
        <Kaart className="mb-4" aria-label="Evaluatiemoment bewerken">
          <h2 className="mb-3 text-lg font-bold">{bewerk.id ? 'Evaluatiemoment wijzigen' : 'Nieuw evaluatiemoment'}</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="m-naam">Naam</label>
              <input id="m-naam" className="veld" placeholder="bv. Winterevaluatie" value={bewerk.naam} onChange={(e) => setBewerk({ ...bewerk, naam: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="m-van">Start</label>
              <input id="m-van" type="date" className="veld" value={bewerk.van} onChange={(e) => setBewerk({ ...bewerk, van: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="m-tot">Deadline</label>
              <input id="m-tot" type="date" className="veld" value={bewerk.tot} onChange={(e) => setBewerk({ ...bewerk, tot: e.target.value })} />
            </div>
          </div>
          <fieldset className="mt-3">
            <legend className="label">Leeftijden (geen = alle)</legend>
            <div className="flex flex-wrap gap-1.5">
              {s.leeftijden.map((l) => {
                const aan = bewerk.leeftijden.includes(l.code)
                return (
                  <button key={l.id} type="button" aria-pressed={aan} onClick={() => setBewerk({ ...bewerk, leeftijden: aan ? bewerk.leeftijden.filter((x) => x !== l.code) : [...bewerk.leeftijden, l.code] })}
                    className={cn('rounded-full border px-2.5 py-1 text-xs', aan ? 'border-inkt bg-inkt text-white' : 'border-rand')}>
                    {l.code}
                  </button>
                )
              })}
            </div>
          </fieldset>
          <div className="mt-4 flex gap-2">
            <Knop disabled={actie.bezig} onClick={() => opslaan(bewerk)}>Evaluatiemoment opslaan</Knop>
            <Knop variant="secundair" onClick={() => setBewerk(null)}>Annuleren</Knop>
          </div>
        </Kaart>
      ) : (
        <div className="mb-4"><Knop onClick={() => setBewerk(leeg)}>Nieuw evaluatiemoment</Knop></div>
      )}
      {momenten.length === 0 ? (
        <Kaart className="text-sm text-gedempt">Nog geen evaluatiemomenten dit seizoen. Plan er bv. één in het najaar en één in de lente: de trainers zien dan op hun startpagina hoeveel spelers ze nog moeten evalueren.</Kaart>
      ) : (
        <div className="space-y-4">
          {momenten.map((m) => (
            <Kaart key={m.id} aria-label={`Moment ${m.naam}`} className="overflow-x-auto">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold">{m.naam}</h2>
                <span className="text-sm text-gedempt">{datumNl(m.van)} – {datumNl(m.tot)} · {m.leeftijden.length ? m.leeftijden.join(', ') : 'alle leeftijden'}</span>
                {m.tot < nu ? <Badge>afgelopen</Badge> : m.van <= nu ? <Badge kleur="groen">loopt</Badge> : <Badge>gepland</Badge>}
                <span className="ml-auto flex gap-2">
                  <Knop variant="secundair" aria-label={`${m.naam} wijzigen`} onClick={() => setBewerk(m)}>Wijzigen</Knop>
                  <Knop variant="stil" aria-label={`${m.naam} verwijderen`} onClick={() => verwijderen(m)}>Verwijderen</Knop>
                </span>
              </div>
              <table className="tabel" aria-label={`Voortgang ${m.naam}`}>
                <thead><tr><th>Team</th><th>Geëvalueerd</th><th>Ingediend</th><th>Nog te doen</th></tr></thead>
                <tbody>
                  {teams.filter((t) => !m.leeftijden.length || m.leeftijden.includes(codeVan(t))).map((t) => {
                    const sp = spelersVan(data, t.id, nu)
                    const v = voortgang(m, sp.map((p) => p.id), data.evaluaties)
                    return (
                      <tr key={t.id}>
                        <td className="font-semibold">{t.naam}</td>
                        <td>{v.gestart}/{v.totaal}</td>
                        <td>{v.ingediend}/{v.totaal}</td>
                        <td className="text-xs text-gedempt">{v.ontbreekt.length ? v.ontbreekt.map((id) => zonderFictief(volledigeNaam(data.personen.get(id)!))).join(', ') : <Badge kleur="groen">volledig</Badge>}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </Kaart>
          ))}
        </div>
      )}
    </>
  )
}

/** Startpagina: hoeveel spelers de trainer nog moet evalueren in een lopend evaluatiemoment */
export function EvaluatieHerinnering() {
  const s = useSessie()
  const teams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && t.actief && !s.heeft('evaluaties', 'W') && (s.heeft('evaluaties', 'A', t.id) || s.heeft('evaluaties', 'W', t.id)))
  const { data } = useLaden(async () => (teams.length ? laadAlles(s).catch(() => null) : null), [s, teams.length])
  if (!data) return null
  const nu = vandaag()
  const regels = teams.flatMap((t) => {
    const code = s.leeftijden.find((l) => l.id === t.leeftijdId)?.code ?? ''
    const sp = spelersVan(data, t.id, nu).map((p) => p.id)
    const zichtbaar = data.evaluaties.filter((e) => magZien(e, { heeft: (h) => s.heeft('evaluaties', h, e.teamId), email: s.email }))
    return lopendeMomenten(data.momenten.filter((m) => m.seizoenId === t.seizoenId), code, nu)
      .map((m) => ({ t, m, v: voortgang(m, sp, zichtbaar) }))
      .filter((x) => x.v.ontbreekt.length > 0)
  })
  if (!regels.length) return null
  return (
    <section aria-label="Te evalueren">
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="font-kop text-2xl font-bold">Te evalueren</h2>
        <Link to="/evaluaties" className="text-sm text-gedempt hover:text-rood">evaluaties</Link>
      </div>
      <ul className="space-y-2">
        {regels.map(({ t, m, v }) => (
          <li key={t.id + m.id}>
            <Link to="/evaluaties" className="flex items-center gap-3 rounded-2xl border border-rand bg-kaart px-3 py-2.5 hover:border-inkt">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{m.naam} · {t.naam}</span>
                <span className="block truncate text-xs text-gedempt">nog {v.ontbreekt.length} van {v.totaal} spelers · deadline {datumNl(m.tot)}</span>
              </span>
              <Badge kleur={m.tot < nu ? 'rood' : 'geel'}>{m.tot < nu ? 'deadline voorbij' : 'loopt'}</Badge>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

// ------------------------------------------------------------ detail

type Concept = Pick<Evaluatie, 'formulierId' | 'periode' | 'datum' | 'scores' | 'zelfscores' | 'opmerkingen' | 'sterktes' | 'werkpunten' | 'momentId' | 'nvt'>

export function EvaluatieDetail() {
  const { id = '', teamId: nieuwTeam = '', persoonId: nieuwSpeler = '' } = useParams()
  const s = useSessie()
  const toegang = useEvalToegang()
  const rechtVan = useEvalRecht()
  const nav = useNavigate()
  const actie = useActie()
  const { data, fout, herlaad } = useLaden(() => laadAlles(s), [s, id])
  const [concept, setConcept] = useState<Concept | null>(null)
  const [feedback, setFeedback] = useState('')

  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const bestaand = id ? data.evaluaties.find((e) => e.id === id) : undefined
  const teamId = bestaand?.teamId ?? nieuwTeam
  const persoonId = bestaand?.persoonId ?? nieuwSpeler
  const recht = rechtVan(teamId)
  const speler = data.personen.get(persoonId)
  const team = s.teams.find((t) => t.id === teamId)
  const leeftijd = s.leeftijden.find((l) => l.id === team?.leeftijdId)?.code ?? ''
  const momenten = data.momenten.filter((m) => m.seizoenId === team?.seizoenId && (!m.leeftijden.length || m.leeftijden.includes(leeftijd)))
  const lopend = lopendeMomenten(momenten, leeftijd, vandaag())[0]
  const e: Evaluatie = bestaand ?? {
    momentId: lopend?.id ?? '',
    id: '', persoonId, teamId, formulierId: formulierenVoor(data.formulieren, leeftijd)[0]?.id ?? '', periode: lopend?.naam ?? '', datum: vandaag(),
    scores: {}, opmerkingen: {}, sterktes: '', werkpunten: '', status: 'concept', door: s.email, goedgekeurdDoor: '', feedback: '',
  }
  if (!speler || !team || !magZien(e, recht) || (!bestaand && !(recht.heeft('A') || recht.heeft('W'))))
    return <p className="text-sm text-rood">Evaluatie niet gevonden of geen toegang.</p>
  const huidig: Concept = concept ?? e
  const zet = (v: Partial<Concept>) => setConcept({ ...huidig, ...v })
  const kan = (a: EvalActie) => mag(e, a, recht)
  const bewerkbaar = kan('bewerken')
  const keuzes = formulierenVoor(data.formulieren, leeftijd)
  const f: Formulier | undefined = data.formulieren.find((x) => x.id === huidig.formulierId)
  const vorige = vorigeEvaluatie(data.evaluaties.filter((x) => magZien(x, recht)), { id: e.id, persoonId, datum: huidig.datum })
  const verschil = trend(huidig.scores, vorige?.formulierId === huidig.formulierId ? vorige.scores : undefined)
  const gem = f ? gemiddelden(f, huidig.scores) : null
  const zelf = huidig.zelfscores ?? {}
  const nvt = huidig.nvt ?? []
  const kloof = verschilSpelerCoach(huidig.scores, zelf)

  async function bewaar(status?: Status, extra: Record<string, unknown> = {}) {
    const velden: Record<string, unknown> = {
      Title: huidig.periode.trim() || 'Evaluatie',
      MomentId: huidig.momentId ?? '',
      FormulierId: huidig.formulierId,
      Datum: huidig.datum,
      Scores: JSON.stringify(huidig.scores),
      ...(f?.zelfscore || Object.keys(huidig.zelfscores ?? {}).length ? { Zelfscores: JSON.stringify(huidig.zelfscores ?? {}) } : {}),
      Opmerkingen: JSON.stringify(huidig.opmerkingen),
      ...(f?.nvt || (huidig.nvt ?? []).length ? { Nvt: JSON.stringify(huidig.nvt ?? []) } : {}),
      Sterktes: huidig.sterktes.trim(),
      Werkpunten: huidig.werkpunten.trim(),
      ...(status ? { Status: status } : {}),
      ...extra,
    }
    if (bestaand) {
      await s.repo.wijzig('evaluaties', bestaand.id, velden)
      setConcept(null)
      herlaad()
      return bestaand.id
    }
    const item = await s.repo.maak('evaluaties', { ...velden, PersoonId: persoonId, TeamId: teamId, Status: status ?? 'concept', Door: s.email })
    setConcept(null)
    nav(`/evaluaties/${item.id}`, { replace: true })
    return item.id
  }
  const voer = (fn: () => Promise<unknown>, ok: string) => void actie.voer(async () => { await fn(); return ok })
  const statusActie = (status: Status, ok: string, extra: Record<string, unknown> = {}) =>
    voer(async () => {
      if (bewerkbaar && concept) await bewaar(status, extra)
      else {
        await s.repo.wijzig('evaluaties', e.id, { Status: status, ...extra })
        herlaad()
      }
    }, ok)

  return (
    <Vereist ok={toegang}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link to="/evaluaties" className="niet-afdrukken text-sm text-gedempt hover:text-rood">← Evaluaties</Link>
          <h1 className="mt-1 font-kop text-4xl leading-none font-extrabold md:text-[44px]">{zonderFictief(volledigeNaam(speler))}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-gedempt">
            {team.naam} · {huidig.periode || 'nieuwe evaluatie'} · {datumNl(huidig.datum)} <StatusBadge status={e.status} />
          </p>
        </div>
        <div className="flex items-center gap-3">
          {gem?.totaal != null && f && (
            <div className="rounded-2xl bg-inkt px-5 py-2 text-center text-white" aria-label={`Gemiddelde ${gem.totaal}`}>
              <div className="text-[11px] font-semibold tracking-wider text-geel uppercase">Gemiddelde</div>
              <div className="font-kop text-4xl leading-none font-extrabold">{gem.totaal.toFixed(1)}<span className="text-lg text-[#A9A9B2]">/{f.schaal.max}</span></div>
            </div>
          )}
          <Knop variant="secundair" className="niet-afdrukken" onClick={() => window.print()}>Afdrukken</Knop>
          {f && bestaand && (
            <span className="niet-afdrukken flex flex-wrap gap-2">
              <WordKnoppen sjablonen={sjablonenVoor(data.sjablonen, 'spelersevaluatie', f.id)} naam={`Evaluatie ${volledigeNaam(speler)} ${huidig.datum}`} waarden={() => spelersWaarden({ ...e, ...huidig }, f, {
                speler: volledigeNaam(speler), team: hoofdletter(String(team.naam)), seizoen: data.seizoenen.find((x) => x.id === team.seizoenId)?.naam ?? '',
                door: e.door, goedgekeurdDoor: e.goedgekeurdDoor, datum: datumNl, vandaag: vandaag(),
              })} />
            </span>
          )}
        </div>
      </div>
      <Melding ok={actie.ok} fout={actie.fout} />
      {e.feedback && e.status === 'concept' && (
        <div className="mb-4 rounded-xl border border-[#f0d36b] bg-[#fff4c2] px-4 py-3 text-sm text-[#5c4300]"><strong>Teruggestuurd:</strong> {e.feedback}</div>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <Kaart className={cn('grid gap-3', momenten.length ? 'sm:grid-cols-4' : 'sm:grid-cols-3')}>
            {momenten.length > 0 && (
              <div>
                <label className="label" htmlFor="ev-moment">Evaluatiemoment</label>
                <select id="ev-moment" className="veld" disabled={!bewerkbaar} value={huidig.momentId ?? ''} onChange={(x) => {
                  const m = momenten.find((y) => y.id === x.target.value)
                  zet({ momentId: x.target.value, ...(m && !huidig.periode.trim() ? { periode: m.naam } : {}) })
                }}>
                  <option value="">Geen</option>
                  {momenten.map((m) => <option key={m.id} value={m.id}>{m.naam}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="label" htmlFor="ev-periode">Periode</label>
              <input id="ev-periode" className="veld" disabled={!bewerkbaar} placeholder="bv. Winterevaluatie" value={huidig.periode} onChange={(x) => zet({ periode: x.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="ev-datum">Datum</label>
              <input id="ev-datum" type="date" className="veld" disabled={!bewerkbaar} value={huidig.datum} onChange={(x) => zet({ datum: x.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="ev-form">Formulier</label>
              <select id="ev-form" className="veld" disabled={!bewerkbaar || Object.keys(huidig.scores).length > 0} value={huidig.formulierId} onChange={(x) => zet({ formulierId: x.target.value })}>
                {!f && <option value="">Kies...</option>}
                {[...keuzes, ...(f && !keuzes.includes(f) ? [f] : [])].map((x) => <option key={x.id} value={x.id}>{hoofdletter(String(x.naam))}</option>)}
              </select>
            </div>
          </Kaart>

          {!f ? (
            <Kaart><p className="text-sm text-gedempt">Er is geen formulier voor {leeftijd || 'deze leeftijd'}. De TVJO maakt formulieren aan onder Evaluaties → Formulieren.</p></Kaart>
          ) : (
            groepen(f).map((g) => {
              const gg = groepGemiddelde(g, huidig.scores)
              return (
              <Kaart key={g.sleutel} aria-label={g.titel}>
                <div className="mb-3 flex items-baseline justify-between">
                  <h2 className="text-lg font-bold">{g.titel}</h2>
                  {gg != null && <span className="text-sm text-gedempt">gemiddeld {gg.toFixed(1)}</span>}
                </div>
                <ul className="divide-y divide-rand">
                  {g.criteria.map((c) => (
                    <li key={c.id} className="py-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-48 flex-1">
                          <div className="font-semibold">{c.titel}{c.verplicht && <span className="text-rood" title="verplicht"> *</span>}</div>
                          {c.uitleg && <div className="text-xs text-gedempt">{c.uitleg}</div>}
                          {verschil[c.id] !== undefined && verschil[c.id] !== 0 && (
                            <div className={cn('mt-0.5 text-xs font-semibold', verschil[c.id] > 0 ? 'text-emerald-700' : 'text-rood')}>
                              {verschil[c.id] > 0 ? '▲' : '▼'} {Math.abs(verschil[c.id])} t.o.v. {vorige?.periode}
                            </div>
                          )}
                        </div>
                        {heeftScore(c) && <div role="radiogroup" aria-label={c.titel} className="flex flex-wrap gap-1">
                          {f.nvt && (
                            <button type="button" role="radio" aria-checked={nvt.includes(c.id)} aria-label="n.v.t." disabled={!bewerkbaar}
                              onClick={() => {
                                const aan = nvt.includes(c.id)
                                const sc = { ...huidig.scores }
                                delete sc[c.id]
                                zet({ scores: sc, nvt: aan ? nvt.filter((x) => x !== c.id) : [...nvt, c.id] })
                              }}
                              className={cn('flex min-w-11 flex-col items-center justify-center rounded-xl border px-2 py-1.5 text-xs disabled:cursor-default', nvt.includes(c.id) ? 'border-inkt bg-inkt text-white' : 'border-rand bg-kaart text-gedempt enabled:hover:border-inkt')}>
                              n.v.t.
                            </button>
                          )}
                          {f.schaal.labels.map((label, i) => {
                            const waarde = i + 1
                            const gekozen = huidig.scores[c.id] === waarde
                            return (
                              <button
                                key={waarde}
                                type="button"
                                role="radio"
                                aria-checked={gekozen}
                                aria-label={`${waarde}: ${label}`}
                                title={label}
                                disabled={!bewerkbaar}
                                onClick={() => {
                                  const sc = { ...huidig.scores }
                                  if (gekozen) delete sc[c.id]
                                  else sc[c.id] = waarde
                                  zet({ scores: sc, nvt: nvt.filter((x) => x !== c.id) })
                                }}
                                className={cn(
                                  'flex min-w-11 flex-col items-center rounded-xl border px-2 py-1.5 text-xs disabled:cursor-default',
                                  gekozen ? 'border-inkt bg-inkt text-white' : 'border-rand bg-kaart text-gedempt enabled:hover:border-inkt',
                                )}
                              >
                                <span className="font-kop text-lg leading-none font-bold">{waarde}</span>
                                <span className="hidden max-w-24 truncate sm:block">{label}</span>
                              </button>
                            )
                          })}
                        </div>}
                      </div>
                      {f.zelfscore && heeftScore(c) && (bewerkbaar || zelf[c.id]) && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="text-gedempt">Speler zelf:</span>
                          <div role="radiogroup" aria-label={`Speler zelf: ${c.titel}`} className="flex flex-wrap gap-1">
                            {f.schaal.labels.map((label, i) => {
                              const waarde = i + 1
                              const gekozen = zelf[c.id] === waarde
                              return (
                                <button key={waarde} type="button" role="radio" aria-checked={gekozen} aria-label={`speler ${waarde}: ${label}`} title={label} disabled={!bewerkbaar}
                                  onClick={() => {
                                    const z = { ...zelf }
                                    if (gekozen) delete z[c.id]
                                    else z[c.id] = waarde
                                    zet({ zelfscores: z })
                                  }}
                                  className={cn('h-7 min-w-7 rounded-lg border px-1.5 font-semibold disabled:cursor-default', gekozen ? 'border-geel bg-geel text-inkt' : 'border-rand bg-kaart text-gedempt enabled:hover:border-inkt')}>
                                  {waarde}
                                </button>
                              )
                            })}
                          </div>
                          {kloof[c.id] !== undefined && (
                            <Badge kleur="rood">speler ziet het {Math.abs(kloof[c.id])} {kloof[c.id] > 0 ? 'hoger' : 'lager'}: bespreken</Badge>
                          )}
                        </div>
                      )}
                      {heeftTekst(c) && (bewerkbaar || huidig.opmerkingen[c.id]) && (
                        <input
                          className="veld mt-2 py-1.5"
                          aria-label={`Opmerking ${c.titel}`}
                          placeholder={c.invulveld === 'tekst' ? (c.verplicht ? 'antwoord' : 'antwoord (optioneel)') : 'opmerking (optioneel)'}
                          disabled={!bewerkbaar}
                          value={huidig.opmerkingen[c.id] ?? ''}
                          onChange={(x) => {
                            const o = { ...huidig.opmerkingen }
                            if (x.target.value) o[c.id] = x.target.value
                            else delete o[c.id]
                            zet({ opmerkingen: o })
                          }}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              </Kaart>
              )
            })
          )}

          <Kaart className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="label" htmlFor="ev-sterk">Sterktes</label>
              <textarea id="ev-sterk" rows={3} className="veld" disabled={!bewerkbaar} value={huidig.sterktes} onChange={(x) => zet({ sterktes: x.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="ev-werk">Werkpunten</label>
              <textarea id="ev-werk" rows={3} className="veld" disabled={!bewerkbaar} value={huidig.werkpunten} onChange={(x) => zet({ werkpunten: x.target.value })} />
            </div>
          </Kaart>
        </div>

        <div className="niet-afdrukken space-y-4">
          <Kaart>
            <h2 className="mb-2 text-lg font-bold">Verloop</h2>
            <ol className="mb-4 space-y-1.5 text-sm">
              {(['concept', 'ingediend', 'goedgekeurd', 'gepubliceerd'] as Status[]).map((st, i, alle) => {
                const nu = alle.indexOf(e.status)
                return (
                  <li key={st} className={cn('flex items-center gap-2', i > nu && 'text-gedempt')}>
                    <span className={cn('flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold', i < nu ? 'bg-emerald-600 text-white' : i === nu ? 'bg-inkt text-white' : 'bg-papier')}>{i + 1}</span>
                    {STATUS_NAAM[st]}
                  </li>
                )
              })}
            </ol>
            <p className="mb-3 text-xs text-gedempt">
              {f ? `${ingevuld(f, huidig.scores)} van ${f.criteria.length} criteria ingevuld.` : ''} Opgesteld door {e.door || s.email}
              {e.goedgekeurdDoor ? `, goedgekeurd door ${e.goedgekeurdDoor}` : ''}.
            </p>
            <div className="flex flex-col gap-2">
              {bewerkbaar && (
                <Knop variant="secundair" disabled={actie.bezig || (!concept && !!bestaand) || !huidig.formulierId} onClick={() => voer(() => bewaar(), 'Evaluatie opgeslagen.')}>
                  Opslaan
                </Knop>
              )}
              {kan('indienen') && f && (
                <Knop disabled={actie.bezig || (ingevuld(f, huidig.scores) === 0 && !Object.keys(huidig.opmerkingen).length && !nvt.length)} onClick={() => voer(async () => {
                  const mist = ontbrekendVerplicht(f, { scores: huidig.scores, opmerkingen: huidig.opmerkingen, nvt })
                  if (mist.length) throw new Error(`Vul eerst de verplichte vragen in: ${mist.join(', ')}.`)
                  await bewaar('ingediend', { Feedback: '' })
                }, 'Evaluatie ingediend ter goedkeuring.')}>
                  Indienen ter goedkeuring
                </Knop>
              )}
              {kan('goedkeuren') && <Knop disabled={actie.bezig} onClick={() => statusActie('goedgekeurd', 'Evaluatie goedgekeurd.', { GoedgekeurdDoor: s.email })}>Goedkeuren</Knop>}
              {kan('publiceren') && <Knop disabled={actie.bezig} onClick={() => statusActie('gepubliceerd', 'Evaluatie gepubliceerd.')}>Publiceren</Knop>}
              {kan('terugsturen') && (
                <div className="mt-2 border-t border-rand pt-3">
                  <label className="label" htmlFor="ev-feedback">Terugsturen met opmerking</label>
                  <textarea id="ev-feedback" rows={2} className="veld" value={feedback} onChange={(x) => setFeedback(x.target.value)} />
                  <Knop variant="secundair" className="mt-2" disabled={actie.bezig} onClick={() => { statusActie('concept', 'Evaluatie teruggestuurd.', { Feedback: feedback.trim(), GoedgekeurdDoor: '' }); setFeedback('') }}>
                    Terugsturen
                  </Knop>
                </div>
              )}
              {kan('verwijderen') && bestaand && (
                <Knop variant="stil" className="text-rood" disabled={actie.bezig} onClick={() => {
                  if (!window.confirm('Deze evaluatie verwijderen?')) return
                  voer(async () => { await s.repo.verwijder('evaluaties', bestaand.id, `${huidig.periode} ${volledigeNaam(speler)}`); nav('/evaluaties') }, 'Evaluatie verwijderd.')
                }}>
                  Verwijderen
                </Knop>
              )}
            </div>
            <p className="mt-3 text-xs text-gedempt">Gepubliceerd betekent: klaar om met speler en ouders te bespreken. Spelers en ouders hebben nog geen eigen toegang tot de app.</p>
          </Kaart>
          {vorige && (
            <Kaart>
              <h2 className="mb-1 text-lg font-bold">Vorige evaluatie</h2>
              <Link to={`/evaluaties/${vorige.id}`} className="text-sm hover:text-rood">{vorige.periode} · {datumNl(vorige.datum)}</Link>
              {vorige.werkpunten && <p className="mt-2 text-sm"><span className="font-semibold">Werkpunten toen:</span> {vorige.werkpunten}</p>}
            </Kaart>
          )}
        </div>
      </div>
    </Vereist>
  )
}

// -------------------------------------------------------- formulieren

function FormulierLijst({ formulieren, herlaad }: { formulieren: Formulier[]; herlaad: () => void }) {
  const s = useSessie()
  const actie = useActie()
  const nav = useNavigate()
  function standaard() {
    void actie.voer(async () => {
      for (const f of standaardFormulieren())
        await s.repo.maak('evaluatieformulieren', { Title: f.naam, Leeftijden: f.leeftijden.join(','), Doelgroep: f.doelgroep, Schaal: JSON.stringify(f.schaal), Criteria: JSON.stringify(f.criteria), Actief: true, Door: s.email })
      herlaad()
      return 'Standaardformulieren toegevoegd.'
    })
  }
  return (
    <>
      <Melding ok={actie.ok} fout={actie.fout} />
      <ProfielImport formulieren={formulieren} klaar={herlaad} />
      <Kaart className="overflow-x-auto p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5 pb-3">
          <h2 className="text-lg font-bold">Formulieren</h2>
          <div className="flex gap-2">
            {formulieren.length === 0 && <Knop variant="secundair" onClick={standaard} disabled={actie.bezig}>Standaardformulieren toevoegen</Knop>}
            <Knop onClick={() => nav('/evaluaties/formulieren/nieuw')}>Nieuw formulier</Knop>
          </div>
        </div>
        {formulieren.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-gedempt">Nog geen formulieren. Begin met de standaardformulieren en pas ze aan.</p>
        ) : (
          <table className="tabel">
            <thead><tr><th>Naam</th><th>Leeftijden</th><th>Voor</th><th>Criteria</th><th>Schaal</th><th>Status</th></tr></thead>
            <tbody>
              {formulieren.map((f) => (
                <tr key={f.id}>
                  <td><Link to={`/evaluaties/formulieren/${f.id}`} className="font-semibold hover:text-rood">{f.naam}</Link></td>
                  <td>{f.voor === 'trainers' ? '' : f.leeftijden.length ? f.leeftijden.join(', ') : 'alle'}</td>
                  <td>{f.voor === 'trainers' ? 'trainers' : f.doelgroep}</td>
                  <td>{f.criteria.length}{f.categorieen?.length ? ` in ${f.categorieen.length} categorieën` : ''}</td>
                  <td>1 tot {f.schaal.max}</td>
                  <td>{f.actief ? <Badge kleur="groen">actief</Badge> : <Badge>uit</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Kaart>
    </>
  )
}

/** Schalen om uit te kiezen bij het importeren van spelersprofielen */
const PROFIEL_SCHALEN: Record<string, Formulier['schaal']> = {
  '4': { max: 4, labels: ['werkpunt', 'in ontwikkeling', 'goed', 'sterk'] },
  '5': { max: 5, labels: ['1', '2', '3', '4', '5'] },
  '10': { max: 10, labels: Array.from({ length: 10 }, (_, i) => String(i + 1)) },
}

/** Spelersprofielen (Excel van de club) importeren als evaluatieformulieren met zelfscore */
function ProfielImport({ formulieren, klaar }: { formulieren: Formulier[]; klaar: () => void }) {
  const s = useSessie()
  const actie = useActie()
  const [profielen, setProfielen] = useState<(Profiel & { bestand: string })[]>([])
  const standaardLeeftijden = s.leeftijden.map((l) => l.code).filter((c) => /^U1[679]$/i.test(c))
  const [leeftijden, setLeeftijden] = useState<string[] | null>(null)
  const gekozen = leeftijden ?? standaardLeeftijden
  const [schaal, setSchaal] = useState('4')

  async function lees(bestanden: FileList | null) {
    actie.setFout(null)
    setProfielen([])
    if (!bestanden?.length) return
    try {
      const { default: leesXlsx } = await import('read-excel-file/browser')
      const uit: (Profiel & { bestand: string })[] = []
      for (const b of Array.from(bestanden)) {
        const bladen = await leesXlsx(b)
        const p = leesSpelersprofiel(bladen[0].data as unknown[][], bladen[0].sheet)
        if (p.fouten.length) throw new Error(`${b.name}: ${p.fouten[0]}`)
        uit.push({ ...p, bestand: b.name })
      }
      setProfielen(uit)
    } catch (e) {
      actie.setFout(`Bestand kon niet gelezen worden: ${(e as Error).message}`)
    }
  }
  const oudVan = (p: Profiel) => formulieren.find((f) => f.naam.toLowerCase() === p.naam.toLowerCase())

  function importeer() {
    void actie.voer(async () => {
      for (const p of profielen) {
        const oud = oudVan(p)
        const velden = {
          Title: p.naam, Leeftijden: gekozen.join(','), Doelgroep: p.doelgroep, Schaal: JSON.stringify(oud?.schaal ?? PROFIEL_SCHALEN[schaal]),
          Criteria: JSON.stringify(oud ? codesBehouden(p.criteria, oud.criteria) : p.criteria), Actief: true, Zelfscore: true,
        }
        if (oud) await s.repo.wijzig('evaluatieformulieren', oud.id, velden)
        else await s.repo.maak('evaluatieformulieren', { ...velden, Door: s.email })
      }
      const n = profielen.length
      setProfielen([])
      klaar()
      return `${n} spelersprofiel(en) geïmporteerd als evaluatieformulier.`
    })
  }

  return (
    <Kaart className="mb-4" aria-label="Spelersprofielen importeren">
      <h2 className="text-lg font-bold">Spelersprofielen importeren (Excel)</h2>
      <p className="mb-3 text-sm text-gedempt">
        Elk profiel wordt een evaluatieformulier met een score van de coach én van de speler zelf (zelfbeoordeling op papier, overgenomen door de trainer). De blokken worden rubrieken: voetbalintelligentie → spelinzicht, functionele techniek → techniek (doelman: keeper), atletisme → fysiek, voetbalpersoonlijkheid → mentaal. De naam van een speler in het bestand wordt niet ingelezen. Opnieuw importeren werkt het formulier met dezelfde naam bij; uitspraken met dezelfde tekst houden hun code.
      </p>
      <Melding ok={actie.ok} fout={actie.fout} />
      <label className="label" htmlFor="pi-bestand">Spelersprofielen kiezen (één of meer .xlsx)</label>
      <input id="pi-bestand" type="file" multiple accept=".xlsx" className="veld" onChange={(e) => void lees(e.target.files)} />
      {profielen.length > 0 && (
        <div className="mt-3 space-y-3">
          <ul className="space-y-1 text-sm" aria-label="Gelezen profielen">
            {profielen.map((p) => (
              <li key={p.bestand}>
                <b>{hoofdletter(p.naam)}</b> · {p.criteria.length} uitspraken · {p.doelgroep}
                {oudVan(p) && <span className="text-gedempt"> · bestaand formulier wordt bijgewerkt</span>}
              </li>
            ))}
          </ul>
          <fieldset>
            <legend className="label">Voor leeftijden</legend>
            <div className="flex flex-wrap gap-1.5">
              {s.leeftijden.map((l) => {
                const aan = gekozen.includes(l.code)
                return (
                  <button key={l.id} type="button" aria-pressed={aan} onClick={() => setLeeftijden(aan ? gekozen.filter((x) => x !== l.code) : [...gekozen, l.code])}
                    className={cn('rounded-full border px-2.5 py-1 text-xs', aan ? 'border-inkt bg-inkt text-white' : 'border-rand')}>
                    {l.code}
                  </button>
                )
              })}
            </div>
          </fieldset>
          <div className="max-w-60">
            <label className="label" htmlFor="pi-schaal">Schaal voor nieuwe formulieren</label>
            <select id="pi-schaal" className="veld" value={schaal} onChange={(e) => setSchaal(e.target.value)}>
              <option value="4">1 tot 4 (werkpunt … sterk)</option>
              <option value="5">1 tot 5</option>
              <option value="10">1 tot 10</option>
            </select>
          </div>
          <Knop disabled={actie.bezig || !gekozen.length} onClick={importeer}>Importeren</Knop>
          {!gekozen.length && <p className="text-xs text-rood">Kies minstens één leeftijd.</p>}
        </div>
      )}
    </Kaart>
  )
}

export function FormulierDetail() {
  const { id = '' } = useParams()
  const s = useSessie()
  const nav = useNavigate()
  const actie = useActie()
  const { data: geladen, fout } = useLaden(
    async () => {
      const [formulieren, evaluaties, staf] = await Promise.all([
        s.repo.lijst('evaluatieformulieren', map.evaluatieformulier),
        s.repo.lijst('evaluaties', map.evaluatie).catch(() => []),
        s.repo.lijst('stafEvaluaties', map.stafEvaluatie).catch(() => []),
      ])
      return { formulieren, gebruikt: new Set([...evaluaties, ...staf].map((e) => e.formulierId)) }
    },
    [s, id],
  )
  const data = geladen?.formulieren
  const [concept, setConcept] = useState<Omit<Formulier, 'id' | 'door'> | null>(null)
  const [nieuweCat, setNieuweCat] = useState('')
  const magBeheren = s.heeft('evaluaties', 'W') && s.heeftErgens('evaluaties', 'G')
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const bestaand = id === 'nieuw' ? undefined : data.find((f) => f.id === id)
  if (id !== 'nieuw' && !bestaand) return <p className="text-sm text-rood">Formulier niet gevonden.</p>
  const f = concept ?? bestaand ?? { naam: '', leeftijden: [], doelgroep: 'alle' as const, schaal: { max: 4, labels: ['werkpunt', 'in ontwikkeling', 'goed', 'sterk'] }, criteria: [], actief: true }
  const zet = (v: Partial<typeof f>) => setConcept({ ...f, ...v })
  const codes = s.leeftijden.map((l) => l.code)
  const zetCrit = (i: number, v: Partial<Formulier['criteria'][number]>) => zet({ criteria: f.criteria.map((c, k) => (k === i ? { ...c, ...v } : c)) })
  const cats = f.categorieen ?? []
  const hernoemCat = (i: number, naam: string) =>
    zet({ categorieen: cats.map((c, k) => (k === i ? naam : c)), criteria: f.criteria.map((x) => (x.categorie === cats[i] ? { ...x, categorie: naam } : x)) })

  function opslaan() {
    void actie.voer(async () => {
      if (!f.naam.trim()) throw new Error('Geef het formulier een naam.')
      if ((f.categorieen ?? []).some((c) => !c.trim())) throw new Error('Geef elke categorie een naam.')
      if (new Set(f.categorieen ?? []).size !== (f.categorieen ?? []).length) throw new Error('Twee categorieën hebben dezelfde naam.')
      const criteria = f.criteria.filter((c) => c.titel.trim())
      if (!criteria.length) throw new Error('Voeg minstens één criterium toe.')
      const trainers = f.voor === 'trainers'
      if (criteria.some((c) => !rubriekenVoor(f.voor).includes(c.rubriek))) throw new Error('Kies voor elk criterium een rubriek die bij het formulier past.')
      const velden = {
        Title: f.naam.trim(), Leeftijden: trainers ? '' : f.leeftijden.join(','), Doelgroep: trainers ? 'alle' : f.doelgroep, Schaal: JSON.stringify(f.schaal), Criteria: JSON.stringify(criteria),
        Actief: f.actief, Zelfscore: !trainers && !!f.zelfscore, Voor: trainers ? 'trainers' : 'spelers',
        Categorieen: JSON.stringify(f.categorieen ?? []), Nvt: !!f.nvt,
      }
      if (bestaand) await s.repo.wijzig('evaluatieformulieren', bestaand.id, velden)
      else {
        const item = await s.repo.maak('evaluatieformulieren', { ...velden, Door: s.email })
        nav(`/evaluaties/formulieren/${item.id}`, { replace: true })
      }
      setConcept(null)
      return 'Formulier opgeslagen.'
    })
  }
  const nieuwId = () => {
    let n = f.criteria.length + 1
    while (f.criteria.some((c) => c.id === `c${n}`)) n++
    return `c${n}`
  }

  return (
    <Vereist ok={magBeheren}>
      <Link to="/evaluaties" className="text-sm text-gedempt hover:text-rood">← Evaluaties</Link>
      <PaginaKop titel={bestaand ? bestaand.naam : 'Nieuw formulier'} uitleg="Criteria die al gebruikt zijn, houden hun code; zo blijft de vergelijking met vorige evaluaties kloppen." />
      <Melding ok={actie.ok} fout={actie.fout} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Kaart>
          <h2 className="mb-1 text-lg font-bold">Categorieën</h2>
          <p className="mb-2 text-xs text-gedempt">Eigen blokken van de club (bv. per fase of thema), in volgorde. Zonder categorieën groepeert de app per rubriek.</p>
          <ol className="mb-3 space-y-1.5" aria-label="Categorieën">
            {cats.map((c, i) => (
              <li key={i} className="flex items-center gap-1.5">
                <input aria-label={`Categorie ${i + 1}`} className="veld" value={c} onChange={(x) => hernoemCat(i, x.target.value)} />
                <Knop variant="stil" aria-label={`Categorie ${i + 1} omhoog`} disabled={i === 0} onClick={() => zet({ categorieen: verschuif(cats, i, -1) })}>↑</Knop>
                <Knop variant="stil" aria-label={`Categorie ${i + 1} omlaag`} disabled={i === cats.length - 1} onClick={() => zet({ categorieen: verschuif(cats, i, 1) })}>↓</Knop>
                <Knop variant="stil" aria-label={`Categorie ${i + 1} verwijderen`} onClick={() => zet({ categorieen: cats.filter((_, k) => k !== i), criteria: f.criteria.map((x) => (x.categorie === c ? { ...x, categorie: undefined } : x)) })}>×</Knop>
              </li>
            ))}
          </ol>
          <div className="mb-5 flex gap-2">
            <input aria-label="Nieuwe categorie" className="veld" value={nieuweCat} onChange={(x) => setNieuweCat(x.target.value)} placeholder="Nieuwe categorie" />
            <Knop variant="secundair" onClick={() => {
              const n = nieuweCat.trim()
              if (!n) return actie.setFout('Geef de categorie een naam.')
              if (cats.includes(n)) return actie.setFout(`${n} bestaat al.`)
              zet({ categorieen: [...cats, n] })
              setNieuweCat('')
            }}>Categorie toevoegen</Knop>
          </div>
          <h2 className="mb-3 text-lg font-bold">Criteria (vaardigheden)</h2>
          <ol className="space-y-2">
            {f.criteria.map((c, i) => (
              <li key={c.id} className="rounded-xl border border-rand p-2">
                <div className="grid gap-2 sm:grid-cols-[150px_minmax(0,1fr)_minmax(0,1fr)_auto]">
                  <select aria-label={`Criterium ${i + 1} rubriek`} title="Rubriek (voor de gemiddelden en het verloop)" className="veld" value={c.rubriek} onChange={(x) => zetCrit(i, { rubriek: x.target.value as typeof c.rubriek })}>
                    {rubriekenVoor(f.voor).map((r) => <option key={r} value={r}>{hoofdletter(String(RUBRIEK_NAAM[r]))}</option>)}
                    {!rubriekenVoor(f.voor).includes(c.rubriek) && <option value={c.rubriek}>{RUBRIEK_NAAM[c.rubriek]} (past niet)</option>}
                  </select>
                  <input aria-label={`Criterium ${i + 1} titel`} className="veld" value={c.titel} onChange={(x) => zetCrit(i, { titel: x.target.value })} />
                  <input aria-label={`Criterium ${i + 1} uitleg`} className="veld" placeholder="uitleg (optioneel)" value={c.uitleg} onChange={(x) => zetCrit(i, { uitleg: x.target.value })} />
                  <Knop variant="stil" aria-label={`Criterium ${i + 1} verwijderen`} onClick={() => zet({ criteria: f.criteria.filter((_, k) => k !== i) })}>×</Knop>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  {cats.length > 0 && (
                    <select aria-label={`Criterium ${i + 1} categorie`} className="veld w-auto py-1" value={c.categorie && cats.includes(c.categorie) ? c.categorie : ''} onChange={(x) => zetCrit(i, { categorie: x.target.value || undefined })}>
                      <option value="">Geen categorie</option>
                      {cats.map((k) => <option key={k} value={k}>{k}</option>)}
                    </select>
                  )}
                  <select aria-label={`Criterium ${i + 1} invulveld`} className="veld w-auto py-1" value={c.invulveld ?? 'beide'} onChange={(x) => zetCrit(i, { invulveld: x.target.value === 'beide' ? undefined : (x.target.value as Invulveld) })}>
                    {Object.entries(INVULVELDEN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                  <label className="flex items-center gap-1.5"><input type="checkbox" aria-label={`Criterium ${i + 1} verplicht`} checked={!!c.verplicht} onChange={(x) => zetCrit(i, { verplicht: x.target.checked || undefined })} /> verplicht</label>
                  <span className="ml-auto flex gap-1">
                    <Knop variant="stil" className="px-2 py-1" aria-label={`Criterium ${i + 1} omhoog`} disabled={i === 0} onClick={() => zet({ criteria: verschuif(f.criteria, i, -1) })}>↑</Knop>
                    <Knop variant="stil" className="px-2 py-1" aria-label={`Criterium ${i + 1} omlaag`} disabled={i === f.criteria.length - 1} onClick={() => zet({ criteria: verschuif(f.criteria, i, 1) })}>↓</Knop>
                  </span>
                </div>
              </li>
            ))}
          </ol>
          <Knop variant="secundair" className="mt-3" onClick={() => zet({ criteria: [...f.criteria, { id: nieuwId(), rubriek: rubriekenVoor(f.voor)[0], titel: '', uitleg: '', ...(cats.length ? { categorie: cats[cats.length - 1] } : {}) }] })}>
            Criterium toevoegen
          </Knop>
        </Kaart>
        <Kaart className="space-y-3">
          <div>
            <label className="label" htmlFor="f-naam">Naam</label>
            <input id="f-naam" className="veld" value={f.naam} onChange={(x) => zet({ naam: x.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="f-over">Formulier over</label>
            <select id="f-over" className="veld" disabled={!!bestaand && geladen?.gebruikt.has(bestaand.id)} value={f.voor ?? 'spelers'} onChange={(x) => {
              const voor = x.target.value as 'spelers' | 'trainers'
              zet({ voor, criteria: f.criteria.map((c) => (rubriekenVoor(voor).includes(c.rubriek) ? c : { ...c, rubriek: rubriekenVoor(voor)[0] })) })
            }}>
              <option value="spelers">Spelers</option>
              {f.voor === 'trainers' && <option value="trainers">Trainers (oud, nu in de module Trainersevaluatie)</option>}
            </select>
          </div>
          {f.voor !== 'trainers' && <>
          <div>
            <label className="label" htmlFor="f-voor">Voor</label>
            <select id="f-voor" className="veld" value={f.doelgroep} onChange={(x) => zet({ doelgroep: x.target.value as Formulier['doelgroep'] })}>
              <option value="alle">Alle spelers</option>
              <option value="veldspelers">Veldspelers</option>
              <option value="keepers">Keepers</option>
            </select>
          </div>
          <fieldset>
            <legend className="label">Leeftijden (geen = alle)</legend>
            <div className="flex flex-wrap gap-1.5">
              {codes.map((c) => {
                const aan = f.leeftijden.includes(c)
                return (
                  <button key={c} type="button" aria-pressed={aan} onClick={() => zet({ leeftijden: aan ? f.leeftijden.filter((x) => x !== c) : [...f.leeftijden, c] })}
                    className={cn('rounded-full border px-2.5 py-1 text-xs', aan ? 'border-inkt bg-inkt text-white' : 'border-rand')}>
                    {c}
                  </button>
                )
              })}
            </div>
          </fieldset>
          </>}
          <div>
            <label className="label" htmlFor="f-schaal">Schaal: 1 tot</label>
            <select id="f-schaal" className="veld" value={f.schaal.max} onChange={(x) => {
              const max = Number(x.target.value)
              zet({ schaal: { max, labels: Array.from({ length: max }, (_, i) => f.schaal.labels[i] ?? String(i + 1)) } })
            }}>
              {[3, 4, 5, 10].map((n) => <option key={n} value={n}>{hoofdletter(String(n))}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {f.schaal.labels.map((l, i) => (
              <input key={i} aria-label={`Label ${i + 1}`} className="veld" value={l} onChange={(x) => zet({ schaal: { ...f.schaal, labels: f.schaal.labels.map((y, k) => (k === i ? x.target.value : y)) } })} />
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.actief} onChange={(x) => zet({ actief: x.target.checked })} /> Actief (kan gekozen worden)
          </label>
          {f.voor !== 'trainers' && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={!!f.zelfscore} onChange={(x) => zet({ zelfscore: x.target.checked })} /> Zelfevaluatie speler: ook een score van de speler zelf
            </label>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!f.nvt} onChange={(x) => zet({ nvt: x.target.checked })} /> N.v.t. toelaten (in plaats van een score)
          </label>
          <Knop onClick={opslaan} disabled={actie.bezig || !concept}>Formulier opslaan</Knop>
          {bestaand && (
            <Knop variant="secundair" disabled={actie.bezig || !!concept} title={concept ? 'Sla eerst je wijzigingen op' : undefined} onClick={() => void actie.voer(async () => {
              const k = kopie(bestaand, data.map((x) => x.naam))
              const item = await s.repo.maak('evaluatieformulieren', {
                Title: k.naam, Leeftijden: k.leeftijden.join(','), Doelgroep: k.doelgroep, Schaal: JSON.stringify(k.schaal), Criteria: JSON.stringify(k.criteria), Actief: false,
                Zelfscore: !!k.zelfscore, Voor: k.voor === 'trainers' ? 'trainers' : 'spelers', Categorieen: JSON.stringify(k.categorieen ?? []), Nvt: !!k.nvt, Door: s.email,
              })
              nav(`/evaluaties/formulieren/${item.id}`)
              return `Kopie "${k.naam}" gemaakt (nog niet actief).`
            })}>Formulier kopiëren</Knop>
          )}
          {bestaand && s.heeft('evaluaties', 'V') && (
            geladen?.gebruikt.has(bestaand.id) ? (
              <p className="text-xs text-gedempt">Dit formulier is al gebruikt voor evaluaties en kan niet verwijderd worden. Zet het op niet actief.</p>
            ) : (
              <Knop
                variant="gevaar"
                disabled={actie.bezig}
                onClick={() => {
                  if (!window.confirm(`Het formulier ${bestaand.naam} verwijderen?`)) return
                  void actie.voer(async () => {
                    await s.repo.verwijder('evaluatieformulieren', bestaand.id)
                    nav('/evaluaties')
                    return 'Formulier verwijderd.'
                  })
                }}
              >
                Formulier verwijderen
              </Knop>
            )
          )}
        </Kaart>
      </div>
    </Vereist>
  )
}
