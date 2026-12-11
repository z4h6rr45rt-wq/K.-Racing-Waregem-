import { hoofdletter } from '../../data/tekst'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map, volledigeNaam, type Persoon } from '../../data/repo'
import { plusDagen } from '../../data/planning'
import {
  CATEGORIEEN,
  SPRONG,
  laatsteScores,
  maandag,
  percentiel,
  score,
  standaardTests,
  verhouding,
  verloop,
  vooruitgang,
  weekbelasting,
  type Belasting,
  type Test,
  type Testmoment,
} from '../../data/performance'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'

const zonderFictief = (t: string) => t.replace(/\s*\(fictief\)/, '')
const toon = (t: Pick<Test, 'decimalen' | 'eenheid'>, x: number | null) => (x === null ? '–' : `${x.toFixed(t.decimalen).replace('.', ',')} ${t.eenheid}`.trim())

export function usePerfRecht() {
  const s = useSessie()
  return (teamId: string) => ({
    zien: s.heeft('performance', 'B', teamId),
    invoeren: s.heeft('performance', 'A', teamId) || s.heeft('performance', 'W', teamId),
    /** Verwijderen: met het recht V, of wat je zelf invoerde */
    verwijderen: (door: string) =>
      s.heeft('performance', 'V', teamId) || (door.toLowerCase() === s.email.toLowerCase() && (s.heeft('performance', 'A', teamId) || s.heeft('performance', 'W', teamId))),
  })
}

type Data = Awaited<ReturnType<typeof laad>>
async function laad(s: ReturnType<typeof useSessie>) {
  const [tests, momenten, belasting, st, ps, act] = await Promise.all([
    s.repo.lijst('tests', map.test),
    s.repo.lijst('testmomenten', map.testmoment),
    s.repo.lijst('belasting', map.belasting),
    s.repo.lijst('spelerTeams', map.spelerTeam),
    s.repo.lijst('personen', map.persoon),
    s.repo.lijst('activiteiten', map.activiteit).catch(() => []),
  ])
  return { tests, momenten, belasting, st, personen: new Map(ps.map((p) => [p.id, p])), activiteiten: act }
}

/** Huidige spelers van een team, op naam */
function spelersVan(d: Data, teamIds: string[], datum = vandaag()): Persoon[] {
  return [...new Set(d.st.filter((x) => teamIds.includes(x.teamId) && x.van <= datum && (!x.tot || x.tot >= datum)).map((x) => x.persoonId))]
    .map((id) => d.personen.get(id))
    .filter((p): p is Persoon => !!p && !p.gearchiveerd)
    .sort((a, b) => a.achternaam.localeCompare(b.achternaam))
}

/** Percentiel binnen alle spelers van dezelfde leeftijd (actief seizoen), op de laatste score per speler */
function percentielIn(s: ReturnType<typeof useSessie>, d: Pick<Data, 'st' | 'momenten'>, t: Test, teamId: string, waarde: number | null) {
  if (waarde === null) return null
  const leeftijd = s.teams.find((x) => x.id === teamId)?.leeftijdId
  const teams = s.teams.filter((x) => x.leeftijdId === leeftijd && x.seizoenId === s.actiefSeizoen?.id).map((x) => x.id)
  const groep = new Set(d.st.filter((x) => teams.includes(x.teamId)).map((x) => x.persoonId))
  return percentiel(t, waarde, [...laatsteScores(t, d.momenten, groep).values()])
}
function usePercentiel(d: Data | null | undefined) {
  const s = useSessie()
  return (t: Test, teamId: string, waarde: number | null) => (d ? percentielIn(s, d, t, teamId, waarde) : null)
}

function PercentielBadge({ p }: { p: number | null }) {
  if (p === null) return null
  const kleur = p >= 75 ? 'bg-emerald-600 text-white' : p >= 25 ? 'bg-papier text-tekst' : 'bg-[#fff4c2] text-[#5c4300]'
  return <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', kleur)} title="Percentiel binnen de leeftijdscategorie (clubgegevens)">P{p}</span>
}

function Trend({ t, nu, vorige }: { t: Test; nu: number | null; vorige: number | null }) {
  const v = vooruitgang(t, nu, vorige)
  if (v === null || v === 0) return null
  return <span className={cn('text-xs font-semibold', v > 0 ? 'text-emerald-700' : 'text-rood')}>{v > 0 ? '▲' : '▼'}</span>
}

// ---------------------------------------------------------- overzicht

export function Performance() {
  const s = useSessie()
  const recht = usePerfRecht()
  const teams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && s.heeft('performance', 'B', t.id))
  const magCatalogus = s.heeft('performance', 'W')
  const [tab, setTab] = useState<'testen' | 'spelers' | 'belasting' | 'catalogus'>('testen')
  const [team, setTeam] = useState('')
  const teamId = team || teams[0]?.id || ''
  const { data, fout, herlaad } = useLaden(() => laad(s), [s])
  const r = recht(teamId)
  const knop = (v: typeof tab, label: string) => (
    <button key={v} onClick={() => setTab(v)} aria-pressed={tab === v} className={cn('px-3 py-2', tab === v ? 'bg-inkt font-semibold text-white' : 'hover:bg-papier')}>{label}</button>
  )
  return (
    <Vereist ok={s.heeftErgens('performance')}>
      <PaginaKop titel="Performance en fysieke testing" uitleg="Testresultaten per team en per speler, en de trainingsbelasting via de inspanning die spelers zelf aangeven (RPE)." />
      <Kaart className="mb-4 flex flex-wrap items-end gap-3">
        <div className="flex overflow-hidden rounded-xl border border-rand text-sm">
          {knop('testen', 'Testmomenten')}
          {knop('spelers', 'Spelers')}
          {knop('belasting', 'Belasting')}
          {magCatalogus && knop('catalogus', 'Testcatalogus')}
        </div>
        {tab !== 'catalogus' && (
          <div className="ml-auto">
            <label className="label" htmlFor="p-team">Team</label>
            <select id="p-team" value={teamId} onChange={(e) => setTeam(e.target.value)} className="veld min-w-36">
              {teams.map((t) => <option key={t.id} value={t.id}>{hoofdletter(String(t.naam))}</option>)}
            </select>
          </div>
        )}
      </Kaart>
      {fout ? (
        <p className="text-sm text-rood">{fout}</p>
      ) : !data ? (
        <Laden />
      ) : tab === 'catalogus' ? (
        <Catalogus tests={data.tests} gebruikt={new Set(data.momenten.flatMap((m) => m.testIds))} herlaad={herlaad} />
      ) : !teamId ? (
        <p className="text-sm text-gedempt">Geen team.</p>
      ) : tab === 'testen' ? (
        <Momenten data={data} teamId={teamId} magInvoeren={r.invoeren} />
      ) : tab === 'spelers' ? (
        <SpelersTabel data={data} teamId={teamId} />
      ) : (
        <BelastingOverzicht data={data} teamId={teamId} magInvoeren={r.invoeren} magWeg={r.verwijderen} herlaad={herlaad} />
      )}
    </Vereist>
  )
}

function Momenten({ data, teamId, magInvoeren }: { data: Data; teamId: string; magInvoeren: boolean }) {
  const s = useSessie()
  const nav = useNavigate()
  const actie = useActie()
  const actief = data.tests.filter((t) => t.actief)
  const [nieuw, setNieuw] = useState<{ titel: string; datum: string; tests: string[] } | null>(null)
  const lijst = data.momenten.filter((m) => m.teamId === teamId).sort((a, b) => b.datum.localeCompare(a.datum))
  function maak() {
    void actie.voer(async () => {
      if (!nieuw?.titel.trim() || !nieuw.tests.length) throw new Error('Geef een titel en kies minstens één test.')
      const item = await s.repo.maak('testmomenten', { Title: nieuw.titel.trim(), Datum: nieuw.datum, TeamId: teamId, TestIds: nieuw.tests.join(','), Resultaten: '{}', Notitie: '', Door: s.email })
      nav(`/performance/test/${item.id}`)
      return 'Testmoment aangemaakt.'
    })
  }
  return (
    <>
      <Melding ok={actie.ok} fout={actie.fout} />
      {magInvoeren && (
        nieuw ? (
          <Kaart className="mb-4 space-y-3" aria-label="Nieuw testmoment">
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label" htmlFor="m-titel">Titel</label><input id="m-titel" className="veld" placeholder="bv. Testbatterij januari" value={nieuw.titel} onChange={(e) => setNieuw({ ...nieuw, titel: e.target.value })} /></div>
              <div><label className="label" htmlFor="m-datum">Datum</label><input id="m-datum" type="date" className="veld" value={nieuw.datum} onChange={(e) => setNieuw({ ...nieuw, datum: e.target.value })} /></div>
            </div>
            <fieldset>
              <legend className="label">Tests</legend>
              <div className="flex flex-wrap gap-1.5">
                {actief.map((t) => {
                  const aan = nieuw.tests.includes(t.id)
                  return (
                    <button key={t.id} type="button" aria-pressed={aan} onClick={() => setNieuw({ ...nieuw, tests: aan ? nieuw.tests.filter((x) => x !== t.id) : [...nieuw.tests, t.id] })}
                      className={cn('rounded-full border px-3 py-1 text-xs', aan ? 'border-inkt bg-inkt text-white' : 'border-rand')}>{t.naam}</button>
                  )
                })}
              </div>
              {actief.length === 0 && <p className="text-sm text-gedempt">Nog geen tests in de catalogus.</p>}
            </fieldset>
            <div className="flex gap-2"><Knop onClick={maak} disabled={actie.bezig}>Testmoment aanmaken</Knop><Knop variant="secundair" onClick={() => setNieuw(null)}>Annuleren</Knop></div>
          </Kaart>
        ) : (
          <Knop className="mb-4" onClick={() => setNieuw({ titel: '', datum: vandaag(), tests: actief.map((t) => t.id) })}>Nieuw testmoment</Knop>
        )
      )}
      <Kaart className="overflow-x-auto p-0">
        {lijst.length === 0 ? (
          <p className="p-5 text-sm text-gedempt">Nog geen testmomenten voor dit team.</p>
        ) : (
          <table className="tabel">
            <thead><tr><th>Datum</th><th>Testmoment</th><th>Tests</th><th>Spelers getest</th></tr></thead>
            <tbody>
              {lijst.map((m) => (
                <tr key={m.id}>
                  <td className="whitespace-nowrap">{datumNl(m.datum)}</td>
                  <td><Link to={`/performance/test/${m.id}`} className="font-semibold hover:text-rood">{m.titel}</Link></td>
                  <td>{m.testIds.map((id) => data.tests.find((t) => t.id === id)?.naam).filter(Boolean).join(', ')}</td>
                  <td>{Object.keys(m.resultaten).length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Kaart>
    </>
  )
}

function SpelersTabel({ data, teamId }: { data: Data; teamId: string }) {
  const pct = usePercentiel(data)
  const momenten = data.momenten.filter((m) => m.teamId === teamId)
  const tests = data.tests.filter((t) => momenten.some((m) => m.testIds.includes(t.id)))
  const spelers = spelersVan(data, [teamId])
  if (!tests.length) return <Kaart><p className="text-sm text-gedempt">Nog geen testresultaten voor dit team.</p></Kaart>
  return (
    <Kaart className="overflow-x-auto p-0">
      <p className="px-5 pt-4 pb-2 text-xs text-gedempt">Laatste score per test, met ▲▼ tegenover de vorige test en het percentiel (P) binnen de leeftijdscategorie in de club.</p>
      <table className="tabel" aria-label="Testresultaten per speler">
        <thead><tr><th>Speler</th>{tests.map((t) => <th key={t.id} className="whitespace-nowrap">{t.naam}</th>)}</tr></thead>
        <tbody>
          {spelers.map((p) => (
            <tr key={p.id}>
              <td className="font-semibold whitespace-nowrap"><Link to={`/performance/speler/${teamId}/${p.id}`} className="hover:text-rood">{zonderFictief(volledigeNaam(p))}</Link></td>
              {tests.map((t) => {
                const v = verloop(t, momenten, p.id)
                const nu = v.at(-1)?.score ?? null
                return (
                  <td key={t.id} className="whitespace-nowrap">
                    <span className="mr-1">{toon(t, nu)}</span>
                    <Trend t={t} nu={nu} vorige={v.at(-2)?.score ?? null} /> <PercentielBadge p={pct(t, teamId, nu)} />
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </Kaart>
  )
}

function BelastingOverzicht({ data, teamId, magInvoeren, magWeg, herlaad }: { data: Data; teamId: string; magInvoeren: boolean; magWeg: (door: string) => boolean; herlaad: () => void }) {
  const s = useSessie()
  const actie = useActie()
  const spelers = spelersVan(data, [teamId])
  const lijst = data.belasting.filter((b) => b.teamId === teamId)
  const per = weekbelasting(lijst)
  const deze = maandag(vandaag())
  const weken = [5, 4, 3, 2, 1, 0].map((i) => plusDagen(deze, -7 * i))
  const recent = data.activiteiten
    .filter((a) => a.teamIds.includes(teamId) && (a.soort === 'training' || a.soort === 'wedstrijd') && a.status !== 'afgelast' && a.datum <= vandaag() && a.datum >= plusDagen(vandaag(), -14) && !lijst.some((b) => b.activiteitId === a.id))
    .sort((a, b) => b.datum.localeCompare(a.datum))
  const [invoer, setInvoer] = useState<{ id?: string; activiteitId: string; titel: string; datum: string; duur: number; waarden: Record<string, number> } | null>(null)

  function start(activiteitId: string) {
    const a = recent.find((x) => x.id === activiteitId)
    const [uh, um] = (a?.start ?? '00:00').split(':').map(Number)
    const [eh, em] = (a?.einde ?? '00:00').split(':').map(Number)
    setInvoer({ activiteitId, titel: a?.titel ?? 'Training', datum: a?.datum ?? vandaag(), duur: a ? Math.max(0, eh * 60 + em - uh * 60 - um) : 90, waarden: {} })
  }
  function bewaar() {
    void actie.voer(async () => {
      if (!invoer || !Object.keys(invoer.waarden).length) throw new Error('Vul minstens één RPE in.')
      const velden = { Title: invoer.titel.trim() || 'Sessie', Datum: invoer.datum, Duur: invoer.duur, Waarden: JSON.stringify(invoer.waarden) }
      if (invoer.id) await s.repo.wijzig('belasting', invoer.id, velden)
      else await s.repo.maak('belasting', { ...velden, TeamId: teamId, ActiviteitId: invoer.activiteitId, Door: s.email })
      setInvoer(null)
      herlaad()
      return 'Belasting opgeslagen.'
    })
  }
  function weg(b: Belasting) {
    if (!window.confirm(`De belasting van ${b.titel} (${datumNl(b.datum)}) verwijderen?`)) return
    void actie.voer(async () => {
      await s.repo.verwijder('belasting', b.id)
      if (invoer?.id === b.id) setInvoer(null)
      herlaad()
      return 'Belasting verwijderd.'
    })
  }

  return (
    <div className="space-y-4">
      <Melding ok={actie.ok} fout={actie.fout} />
      {magInvoeren && (
        invoer ? (
          <Kaart aria-label={invoer.id ? 'RPE aanpassen' : 'RPE invoeren'}>
            <div className="mb-3 grid gap-3 sm:grid-cols-3">
              <div><label className="label" htmlFor="b-titel">Sessie</label><input id="b-titel" className="veld" value={invoer.titel} onChange={(e) => setInvoer({ ...invoer, titel: e.target.value })} /></div>
              <div><label className="label" htmlFor="b-datum">Datum</label><input id="b-datum" type="date" className="veld" value={invoer.datum} onChange={(e) => setInvoer({ ...invoer, datum: e.target.value })} /></div>
              <div><label className="label" htmlFor="b-duur">Duur (min)</label><input id="b-duur" type="number" min={0} className="veld" value={invoer.duur} onChange={(e) => setInvoer({ ...invoer, duur: Math.max(0, Number(e.target.value) || 0) })} /></div>
            </div>
            <p className="mb-2 text-xs text-gedempt">Vraag elke speler na de sessie: hoe zwaar was het? 0 = rust, 10 = maximaal.</p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {spelers.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 rounded-xl border border-rand px-3 py-1.5">
                  <span className="truncate text-sm font-semibold">{zonderFictief(volledigeNaam(p))}</span>
                  <select aria-label={`RPE ${volledigeNaam(p)}`} className="veld" style={{ width: 84 }} value={invoer.waarden[p.id] ?? ''} onChange={(e) => {
                    const w = { ...invoer.waarden }
                    if (e.target.value === '') delete w[p.id]
                    else w[p.id] = Number(e.target.value)
                    setInvoer({ ...invoer, waarden: w })
                  }}>
                    <option value="">–</option>
                    {Array.from({ length: 11 }, (_, i) => <option key={i} value={i}>{hoofdletter(String(i))}</option>)}
                  </select>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex gap-2"><Knop onClick={bewaar} disabled={actie.bezig}>Belasting opslaan</Knop><Knop variant="secundair" onClick={() => setInvoer(null)}>Annuleren</Knop></div>
          </Kaart>
        ) : (
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label className="label" htmlFor="b-sessie">RPE invoeren voor</label>
              <select id="b-sessie" className="veld min-w-64" value="" onChange={(e) => e.target.value && start(e.target.value === 'vrij' ? '' : e.target.value)}>
                <option value="">Kies een sessie...</option>
                {recent.map((a) => <option key={a.id} value={a.id}>{datumNl(a.datum)} · {a.titel}</option>)}
                <option value="vrij">Andere sessie</option>
              </select>
            </div>
          </div>
        )
      )}
      <Kaart className="overflow-x-auto p-0">
        <p className="px-5 pt-4 pb-2 text-xs text-gedempt">
          Weekbelasting = som van RPE × minuten. Rood: deze week meer dan {String(SPRONG).replace('.', ',')} keer het gemiddelde van de 4 weken ervoor. Dat is een signaal om het gesprek aan te gaan, geen diagnose.
        </p>
        <table className="tabel" aria-label="Weekbelasting per speler">
          <thead><tr><th>Speler</th>{weken.map((w) => <th key={w} className="whitespace-nowrap">{w === deze ? 'Deze week' : `wk ${datumNl(w).slice(0, 5)}`}</th>)}<th>Verhouding</th></tr></thead>
          <tbody>
            {spelers.map((p) => {
              const v = verhouding(per.get(p.id), deze)
              return (
                <tr key={p.id}>
                  <td className="font-semibold whitespace-nowrap">{zonderFictief(volledigeNaam(p))}</td>
                  {weken.map((w) => <td key={w}>{per.get(p.id)?.get(w) || ''}</td>)}
                  <td>{v === null ? '' : v > SPRONG ? <Badge kleur="rood">{String(v).replace('.', ',')} sprong</Badge> : <span className="text-sm">{String(v).replace('.', ',')}</span>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </Kaart>
      <Kaart className="p-0">
        <h2 className="px-5 pt-5 pb-2 text-lg font-bold">Laatste sessies</h2>
        <ul className="divide-y divide-rand px-5 pb-3 text-sm">
          {[...lijst].sort((a, b) => b.datum.localeCompare(a.datum)).slice(0, 8).map((b: Belasting) => {
            const w = Object.values(b.waarden)
            return (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>{datumNl(b.datum)} · {b.titel} · {b.duur} min</span>
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-gedempt">gem. RPE {w.length ? (w.reduce((x, y) => x + y, 0) / w.length).toFixed(1).replace('.', ',') : '–'} ({w.length} spelers)</span>
                  {magInvoeren && (
                    <Knop variant="secundair" className="px-2 py-1 text-xs" aria-label={`Aanpassen: ${b.titel} ${datumNl(b.datum)}`} onClick={() => setInvoer({ id: b.id, activiteitId: b.activiteitId, titel: b.titel, datum: b.datum, duur: b.duur, waarden: { ...b.waarden } })}>
                      Aanpassen
                    </Knop>
                  )}
                  {magWeg(b.door) && (
                    <Knop variant="gevaar" className="px-2 py-1 text-xs" aria-label={`Verwijderen: ${b.titel} ${datumNl(b.datum)}`} onClick={() => weg(b)}>
                      Verwijderen
                    </Knop>
                  )}
                </span>
              </li>
            )
          })}
          {lijst.length === 0 && <li className="py-2 text-gedempt">Nog niets ingevoerd.</li>}
        </ul>
      </Kaart>
    </div>
  )
}

function Catalogus({ tests, gebruikt, herlaad }: { tests: Test[]; gebruikt: Set<string>; herlaad: () => void }) {
  const s = useSessie()
  const actie = useActie()
  const leeg: Omit<Test, 'id'> = { naam: '', categorie: 'snelheid', eenheid: 's', hogerBeter: false, pogingen: 2, telt: 'beste', decimalen: 2, uitleg: '', actief: true }
  const [bewerk, setBewerk] = useState<(Omit<Test, 'id'> & { id?: string }) | null>(null)
  const velden = (t: Omit<Test, 'id'>) => ({ Title: t.naam.trim(), Categorie: t.categorie, Eenheid: t.eenheid.trim(), HogerBeter: t.hogerBeter, Pogingen: t.pogingen, Telt: t.telt, Decimalen: t.decimalen, Uitleg: t.uitleg.trim(), Actief: t.actief })
  function opslaan() {
    void actie.voer(async () => {
      if (!bewerk?.naam.trim()) throw new Error('Geef de test een naam.')
      if (bewerk.id) await s.repo.wijzig('tests', bewerk.id, velden(bewerk))
      else await s.repo.maak('tests', velden(bewerk))
      setBewerk(null)
      herlaad()
      return 'Test opgeslagen.'
    })
  }
  function weg(t: Test) {
    if (!window.confirm(`De test ${t.naam} verwijderen?`)) return
    void actie.voer(async () => {
      await s.repo.verwijder('tests', t.id)
      setBewerk(null)
      herlaad()
      return 'Test verwijderd.'
    })
  }
  function standaard() {
    void actie.voer(async () => {
      for (const t of standaardTests()) await s.repo.maak('tests', velden(t))
      herlaad()
      return 'Standaardtests toegevoegd.'
    })
  }
  return (
    <div className="space-y-4">
      <Melding ok={actie.ok} fout={actie.fout} />
      {bewerk && (
        <Kaart className="grid gap-3 sm:grid-cols-3" aria-label="Test bewerken">
          <div><label className="label" htmlFor="t-naam">Naam</label><input id="t-naam" className="veld" value={bewerk.naam} onChange={(e) => setBewerk({ ...bewerk, naam: e.target.value })} /></div>
          <div><label className="label" htmlFor="t-cat">Categorie</label>
            <select id="t-cat" className="veld" value={bewerk.categorie} onChange={(e) => setBewerk({ ...bewerk, categorie: e.target.value as Test['categorie'] })}>{CATEGORIEEN.map((c) => <option key={c} value={c}>{hoofdletter(String(c))}</option>)}</select></div>
          <div><label className="label" htmlFor="t-eenheid">Eenheid</label><input id="t-eenheid" className="veld" value={bewerk.eenheid} onChange={(e) => setBewerk({ ...bewerk, eenheid: e.target.value })} /></div>
          <div><label className="label" htmlFor="t-richting">Beter is</label>
            <select id="t-richting" className="veld" value={bewerk.hogerBeter ? 'hoger' : 'lager'} onChange={(e) => setBewerk({ ...bewerk, hogerBeter: e.target.value === 'hoger' })}><option value="lager">Lager (tijd)</option><option value="hoger">Hoger (afstand, aantal)</option></select></div>
          <div><label className="label" htmlFor="t-pog">Pogingen</label>
            <select id="t-pog" className="veld" value={bewerk.pogingen} onChange={(e) => setBewerk({ ...bewerk, pogingen: Number(e.target.value) })}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{hoofdletter(String(n))}</option>)}</select></div>
          <div><label className="label" htmlFor="t-telt">Telt</label>
            <select id="t-telt" className="veld" value={bewerk.telt} onChange={(e) => setBewerk({ ...bewerk, telt: e.target.value as Test['telt'] })}><option value="beste">Beste poging</option><option value="gemiddelde">Gemiddelde</option></select></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="t-uitleg">Uitleg (protocol)</label><input id="t-uitleg" className="veld" value={bewerk.uitleg} onChange={(e) => setBewerk({ ...bewerk, uitleg: e.target.value })} /></div>
          <div><label className="label" htmlFor="t-dec">Decimalen</label>
            <select id="t-dec" className="veld" value={bewerk.decimalen} onChange={(e) => setBewerk({ ...bewerk, decimalen: Number(e.target.value) })}>{[0, 1, 2, 3].map((n) => <option key={n} value={n}>{hoofdletter(String(n))}</option>)}</select></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={bewerk.actief} onChange={(e) => setBewerk({ ...bewerk, actief: e.target.checked })} /> Actief</label>
          <div className="flex flex-wrap gap-2 sm:col-span-2 sm:justify-end">
            {bewerk.id && (gebruikt.has(bewerk.id) ? (
              <p className="mr-auto self-center text-xs text-gedempt">Deze test is al gebruikt in een testmoment: zet hem op uit in plaats van te verwijderen.</p>
            ) : (
              <Knop variant="gevaar" className="mr-auto" onClick={() => weg(bewerk as Test)} disabled={actie.bezig}>Test verwijderen</Knop>
            ))}
            <Knop onClick={opslaan} disabled={actie.bezig}>Test opslaan</Knop><Knop variant="secundair" onClick={() => setBewerk(null)}>Annuleren</Knop>
          </div>
        </Kaart>
      )}
      <Kaart className="overflow-x-auto p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5 pb-3">
          <h2 className="text-lg font-bold">Testcatalogus</h2>
          <div className="flex gap-2">
            {tests.length === 0 && <Knop variant="secundair" onClick={standaard} disabled={actie.bezig}>Standaardtests toevoegen</Knop>}
            <Knop onClick={() => setBewerk({ ...leeg })}>Nieuwe test</Knop>
          </div>
        </div>
        <table className="tabel">
          <thead><tr><th>Test</th><th>Categorie</th><th>Eenheid</th><th>Beter</th><th>Pogingen</th><th>Status</th></tr></thead>
          <tbody>
            {tests.map((t) => (
              <tr key={t.id}>
                <td><button className="font-semibold hover:text-rood" onClick={() => setBewerk(t)}>{t.naam}</button>{t.uitleg && <div className="text-xs text-gedempt">{t.uitleg}</div>}</td>
                <td>{t.categorie}</td><td>{t.eenheid}</td><td>{t.hogerBeter ? 'hoger' : 'lager'}</td><td>{t.pogingen} ({t.telt})</td>
                <td>{t.actief ? <Badge kleur="groen">actief</Badge> : <Badge>uit</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Kaart>
    </div>
  )
}

// ------------------------------------------------------- testmoment

export function TestmomentDetail() {
  const { id = '' } = useParams()
  const s = useSessie()
  const recht = usePerfRecht()
  const actie = useActie()
  const { data, fout, herlaad } = useLaden(() => laad(s), [s, id])
  const [concept, setConcept] = useState<Testmoment['resultaten'] | null>(null)
  // wat de gebruiker letterlijk typt (zodat "2," niet meteen "2" wordt)
  const [getypt, setGetypt] = useState<Record<string, string>>({})
  const [actieveTest, setActieveTest] = useState('')
  const [gegevens, setGegevens] = useState<{ titel: string; datum: string; tests: string[] } | null>(null)
  const nav = useNavigate()
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const m = data.momenten.find((x) => x.id === id)
  if (!m || !recht(m.teamId).zien) return <p className="text-sm text-rood">Testmoment niet gevonden of geen toegang.</p>
  const mag = recht(m.teamId).invoeren
  const tests = m.testIds.map((t) => data.tests.find((x) => x.id === t)).filter((t): t is Test => !!t)
  const t = tests.find((x) => x.id === actieveTest) ?? tests[0]
  const res = concept ?? m.resultaten
  const spelers = spelersVan(data, [m.teamId], m.datum)
  const team = s.teams.find((x) => x.id === m.teamId)
  const eerdere = data.momenten.filter((x) => x.teamId === m.teamId && x.datum < m.datum)
  // Voor het percentiel tellen de ingevoerde (nog niet bewaarde) waarden mee
  const metConcept = { ...data, momenten: data.momenten.map((x) => (x.id === m.id ? { ...x, resultaten: res } : x)) }
  const pctNu = (x: Test, team: string, w: number | null) => percentielIn(s, metConcept, x, team, w)

  function zetPoging(pid: string, i: number, waarde: string) {
    const per = { ...(res[pid] ?? {}) }
    const lijst = [...(per[t.id] ?? [])]
    while (lijst.length < t.pogingen) lijst.push(0)
    lijst[i] = Number(waarde.replace(',', '.')) || 0
    per[t.id] = lijst
    setConcept({ ...res, [pid]: per })
    setGetypt({ ...getypt, [`${pid}|${t.id}|${i}`]: waarde })
  }
  function gegevensOpslaan() {
    void actie.voer(async () => {
      if (!gegevens?.titel.trim() || !gegevens.tests.length) throw new Error('Geef een titel en kies minstens één test.')
      await s.repo.wijzig('testmomenten', m!.id, { Title: gegevens.titel.trim(), Datum: gegevens.datum, TestIds: gegevens.tests.join(',') })
      setGegevens(null)
      herlaad()
      return 'Testmoment aangepast.'
    })
  }
  function weg() {
    if (!window.confirm(`Het testmoment ${m!.titel} met alle resultaten verwijderen?`)) return
    void actie.voer(async () => {
      await s.repo.verwijder('testmomenten', m!.id)
      nav('/performance')
      return 'Testmoment verwijderd.'
    })
  }
  function opslaan() {
    void actie.voer(async () => {
      // lege pogingen (0) niet bewaren
      const schoon: Testmoment['resultaten'] = {}
      for (const [p, per] of Object.entries(res))
        for (const [tid, lijst] of Object.entries(per)) {
          const l = lijst.filter((x) => x > 0)
          if (l.length) (schoon[p] ??= {})[tid] = l
        }
      await s.repo.wijzig('testmomenten', m!.id, { Resultaten: JSON.stringify(schoon) })
      setConcept(null)
      setGetypt({})
      herlaad()
      return 'Resultaten opgeslagen.'
    })
  }

  return (
    <Vereist ok={s.heeftErgens('performance')}>
      <Link to="/performance" className="text-sm text-gedempt hover:text-rood">← Performance</Link>
      <h1 className="mt-1 font-kop text-4xl leading-none font-extrabold md:text-[44px]">{m.titel}</h1>
      <p className="mt-1.5 mb-4 text-sm text-gedempt">{team?.naam} · {datumNl(m.datum)}</p>
      <Melding ok={actie.ok} fout={actie.fout} />
      {(mag || recht(m.teamId).verwijderen(m.door)) && !gegevens && (
        <div className="mb-3 flex flex-wrap gap-2">
          {mag && <Knop variant="secundair" onClick={() => setGegevens({ titel: m.titel, datum: m.datum, tests: [...m.testIds] })}>Testmoment aanpassen</Knop>}
          {recht(m.teamId).verwijderen(m.door) && <Knop variant="gevaar" onClick={weg} disabled={actie.bezig}>Testmoment verwijderen</Knop>}
        </div>
      )}
      {gegevens && (
        <Kaart className="mb-4 space-y-3" aria-label="Testmoment aanpassen">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="tm-titel">Titel</label><input id="tm-titel" className="veld" value={gegevens.titel} onChange={(e) => setGegevens({ ...gegevens, titel: e.target.value })} /></div>
            <div><label className="label" htmlFor="tm-datum">Datum</label><input id="tm-datum" type="date" className="veld" value={gegevens.datum} onChange={(e) => setGegevens({ ...gegevens, datum: e.target.value })} /></div>
          </div>
          <fieldset>
            <legend className="label">Tests</legend>
            <div className="flex flex-wrap gap-1.5">
              {data.tests.filter((x) => x.actief || m.testIds.includes(x.id)).map((x) => {
                const aan = gegevens.tests.includes(x.id)
                return (
                  <button key={x.id} type="button" aria-pressed={aan} onClick={() => setGegevens({ ...gegevens, tests: aan ? gegevens.tests.filter((y) => y !== x.id) : [...gegevens.tests, x.id] })}
                    className={cn('rounded-full border px-3 py-1 text-xs', aan ? 'border-inkt bg-inkt text-white' : 'border-rand')}>{x.naam}</button>
                )
              })}
            </div>
            <p className="mt-1 text-xs text-gedempt">Haal je een test weg, dan blijven de ingevoerde resultaten bewaard maar worden ze niet meer getoond.</p>
          </fieldset>
          <div className="flex gap-2"><Knop onClick={gegevensOpslaan} disabled={actie.bezig}>Opslaan</Knop><Knop variant="secundair" onClick={() => setGegevens(null)}>Annuleren</Knop></div>
        </Kaart>
      )}
      {!t ? (
        <Kaart><p className="text-sm text-gedempt">Geen tests in dit testmoment.</p></Kaart>
      ) : (
        <>
          <div role="tablist" aria-label="Tests" className="mb-3 flex flex-wrap gap-1.5">
            {tests.map((x) => (
              <button key={x.id} role="tab" aria-selected={x.id === t.id} onClick={() => setActieveTest(x.id)} className={cn('rounded-full border px-3 py-1.5 text-sm', x.id === t.id ? 'border-inkt bg-inkt font-semibold text-white' : 'border-rand bg-kaart')}>
                {x.naam}
              </button>
            ))}
          </div>
          <Kaart className="p-0">
            <div className="px-5 pt-5 pb-2">
              <h2 className="text-lg font-bold">{t.naam}</h2>
              <p className="text-xs text-gedempt">{t.uitleg} {t.pogingen > 1 ? `${t.pogingen} pogingen, ${t.telt === 'beste' ? 'de beste telt' : 'het gemiddelde telt'}.` : ''} Eenheid: {t.eenheid}, {t.hogerBeter ? 'hoger' : 'lager'} is beter.</p>
            </div>
            <ul className="divide-y divide-rand px-5 pb-3" aria-label={`Resultaten ${t.naam}`}>
              {spelers.map((p) => {
                const nu = score(t, res[p.id]?.[t.id])
                const vorige = verloop(t, eerdere, p.id).at(-1)?.score ?? null
                return (
                  <li key={p.id} className="flex flex-wrap items-center gap-2 py-2">
                    <span className="w-40 truncate text-sm font-semibold">{zonderFictief(volledigeNaam(p))}</span>
                    <span className="flex gap-1.5">
                      {Array.from({ length: t.pogingen }, (_, i) => (
                        <input
                          key={i}
                          inputMode="decimal"
                          aria-label={`${volledigeNaam(p)} poging ${i + 1}`}
                          disabled={!mag}
                          className="veld text-right"
                          style={{ width: 76 }}
                          value={getypt[`${p.id}|${t.id}|${i}`] ?? (res[p.id]?.[t.id]?.[i] ? String(res[p.id][t.id][i]).replace('.', ',') : '')}
                          onChange={(e) => zetPoging(p.id, i, e.target.value)}
                        />
                      ))}
                    </span>
                    <span className="ml-auto flex items-center gap-2 text-sm">
                      <span className="font-semibold">{toon(t, nu)}</span>
                      <Trend t={t} nu={nu} vorige={vorige} />
                      <PercentielBadge p={pctNu(t, m.teamId, nu)} />
                    </span>
                  </li>
                )
              })}
            </ul>
          </Kaart>
          {mag && <Knop className="mt-4" onClick={opslaan} disabled={actie.bezig || !concept}>Resultaten opslaan</Knop>}
        </>
      )}
    </Vereist>
  )
}

// ------------------------------------------------------------ speler

export function SpelerPerformance() {
  const { teamId = '', persoonId = '' } = useParams()
  const s = useSessie()
  const recht = usePerfRecht()
  const { data, fout } = useLaden(() => laad(s), [s])
  const pct = usePercentiel(data)
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const p = data.personen.get(persoonId)
  if (!p || !recht(teamId).zien) return <p className="text-sm text-rood">Speler niet gevonden of geen toegang.</p>
  const momenten = data.momenten.filter((m) => m.resultaten[persoonId])
  const tests = data.tests.filter((t) => verloop(t, momenten, persoonId).length)
  const per = weekbelasting(data.belasting.filter((b) => b.teamId === teamId)).get(persoonId)
  const deze = maandag(vandaag())
  const weken = [5, 4, 3, 2, 1, 0].map((i) => plusDagen(deze, -7 * i))
  const max = Math.max(1, ...weken.map((w) => per?.get(w) ?? 0))
  const v = verhouding(per, deze)
  return (
    <Vereist ok={s.heeftErgens('performance')}>
      <Link to="/performance" className="text-sm text-gedempt hover:text-rood">← Performance</Link>
      <h1 className="mt-1 mb-4 font-kop text-4xl leading-none font-extrabold md:text-[44px]">{zonderFictief(volledigeNaam(p))}</h1>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-4 md:grid-cols-2">
          {tests.length === 0 && <Kaart><p className="text-sm text-gedempt">Nog geen testresultaten.</p></Kaart>}
          {tests.map((t) => {
            const vl = verloop(t, momenten, persoonId)
            const laatste = vl.at(-1)!
            return (
              <Kaart key={t.id} aria-label={t.naam}>
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-bold">{t.naam}</h2>
                    <div className="text-xs text-gedempt">{t.categorie} · {t.hogerBeter ? 'hoger' : 'lager'} is beter</div>
                  </div>
                  <PercentielBadge p={pct(t, teamId, laatste.score)} />
                </div>
                <ol className="space-y-1 text-sm">
                  {vl.map((x, i) => (
                    <li key={x.momentId} className="flex items-center justify-between gap-2">
                      <span className="text-gedempt">{datumNl(x.datum)} · {x.titel}</span>
                      <span className="flex items-center gap-1 font-semibold">{toon(t, x.score)} <Trend t={t} nu={x.score} vorige={i ? vl[i - 1].score : null} /></span>
                    </li>
                  ))}
                </ol>
              </Kaart>
            )
          })}
        </div>
        <Kaart>
          <h2 className="mb-1 text-lg font-bold">Belasting</h2>
          <p className="mb-3 text-xs text-gedempt">RPE × minuten per week</p>
          <div className="flex h-32 items-end gap-2" aria-label="Weekbelasting laatste 6 weken">
            {weken.map((w) => {
              const x = per?.get(w) ?? 0
              return (
                <div key={w} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-[10px] text-gedempt">{x || ''}</span>
                  <div className={cn('w-full rounded-t-md', w === deze && v !== null && v > SPRONG ? 'bg-rood' : 'bg-inkt')} style={{ height: `${(x / max) * 90}px` }} />
                  <span className="text-[10px] text-gedempt">{w === deze ? 'nu' : datumNl(w).slice(0, 5)}</span>
                </div>
              )
            })}
          </div>
          {v !== null && <p className="mt-3 text-sm">Deze week: {String(v).replace('.', ',')} × het gemiddelde van de 4 weken ervoor{v > SPRONG ? ' (sprong)' : ''}.</p>}
        </Kaart>
      </div>
    </Vereist>
  )
}
