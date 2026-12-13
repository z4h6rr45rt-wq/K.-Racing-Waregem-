import { hoofdletter } from '../../data/tekst'
import { useState } from 'react'
import { ficheNaarVelden, ficheUitScouting } from '../../data/spelersfiche'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map } from '../../data/repo'
import { splitsNaam } from '../../data/rekrutering'
import {
  ADVIEZEN,
  BEWAARTERMIJN_MAANDEN,
  FASE_NAAM,
  FASES,
  GEBEURTENIS_SOORTEN,
  LEGE_FICHE,
  LEEG_PARCOURS,
  leesParcours,
  seizoenNaam,
  LIJN,
  POSITIES,
  RUBRIEKEN,
  RUBRIEK_NAAM,
  SCHAAL,
  SCHAAL_NAAM,
  SPELER_STATUSSEN,
  actiesNodig,
  categorie,
  faseWissel,
  isCoordinator,
  magOpdrachtZien,
  magSpelerWijzigen,
  magSpelerZien,
  magVerslagWijzigen,
  magVerslagZien,
  metGebeurtenis,
  mogelijkDubbel,
  overBewaartermijn,
  samenvatting,
  shortlist,
  type Advies,
  type ExterneSpeler,
  type Fase,
  type GebeurtenisSoort,
  type Opdracht,
  type Rubriek,
  type ScoutRecht,
  type SpelerStatus,
  type Verslag,
} from '../../data/scouting'
import {
  FEEDBACK_ADVIEZEN,
  GRATIS_TESTS,
  TEST_SOORTEN,
  TEST_SOORT_NAAM,
  TEST_STATUSSEN,
  feedbackSamen,
  feedbackTegen,
  isKeeper,
  magFeedbackZien,
  magPlannen,
  nogTeDoen,
  nummer,
  nuLokaal,
  standTest,
  standaardTrainers,
  telt,
  testPlan,
  testsVan,
  type Feedback,
  type FeedbackAdvies,
  type FeedbackStand,
  type TestSoort,
  type TestStatus,
  type Testtraining,
} from '../../data/testtraining'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'
import { laadStaf } from '../communicatie/staf'
import type { LijstSleutel } from '../../data/schema'
import { ExterneContacten } from './Contacten'
import { SCOUT_VELDEN, dubbels, leesScoutLijst, raadKoppeling, zoekKolommen, type Koppeling, type ScoutRij } from '../../data/scoutingImport'

export const zonderFictief = (t: string) => t.replace(/\s*\(fictief\)/, '')
const getal = (x: number | null | undefined) => (x === null || x === undefined ? '–' : x.toFixed(1).replace('.', ','))
const appLink = (pad: string) => `${location.origin}${location.pathname}#${pad}`

function useScoutRecht(): ScoutRecht {
  const s = useSessie()
  return { heeft: (h) => s.heeftErgens('scouting', h), email: s.email }
}

type Sessie = ReturnType<typeof useSessie>
type Data = Awaited<ReturnType<typeof laad>>
async function laad(s: Sessie, r: ScoutRecht) {
  const lijst = <T,>(p: Promise<T[]>) => p.catch(() => [] as T[])
  const [spelers, opdrachten, verslagen, tests, feedback, activiteiten, scoutStaf, trainerStaf] = await Promise.all([
    s.repo.lijst('scoutspelers', map.scoutspeler),
    s.repo.lijst('scoutopdrachten', map.scoutopdracht),
    s.repo.lijst('scoutverslagen', map.scoutverslag),
    lijst(s.repo.lijst('testtrainingen', map.testtraining)),
    lijst(s.repo.lijst('testfeedback', map.testfeedback)),
    lijst(s.repo.lijst('activiteiten', map.activiteit)),
    laadStaf(s, 'scouting').catch(() => null),
    laadStaf(s, 'training').catch(() => null),
  ])
  // Wat deze gebruiker mag zien (scout: enkel de eigen fiches)
  const mijnVerslagen = verslagen.filter((v) => magVerslagZien(v, r))
  const mijnOpdrachten = opdrachten.filter((o) => magOpdrachtZien(o, r))
  const mijnSpelers = spelers.filter((sp) => magSpelerZien(sp, r, verslagen, opdrachten)).sort((a, b) => a.naam.localeCompare(b.naam))
  const zichtbaar = new Set(mijnSpelers.map((x) => x.id))
  const coordinator = isCoordinator(r)
  const rolMet = (recht: string) => new Set(s.rollen.filter((x) => x.rechten.has(recht)).map((x) => x.code))
  const scoutCodes = rolMet('scouting:A')
  const coordCodes = rolMet('scouting:G')
  const metRol = (codes: Set<string>) => (scoutStaf?.staf ?? []).filter((x) => [...x.profiel.rolCodes].some((c) => codes.has(c))).map((x) => ({ email: x.email, naam: scoutStaf!.naamVan(x.email) }))
  const trainers = (trainerStaf?.staf ?? []).map((x) => ({ email: x.email, naam: trainerStaf!.naamVan(x.email), rolCodes: x.profiel.rolCodes, teamIds: x.profiel.teamIds }))
  const naamVan = (email: string) => scoutStaf?.naamVan(email) ?? trainerStaf?.naamVan(email) ?? email
  return {
    alleSpelers: spelers,
    alleVerslagen: verslagen,
    alleTests: tests,
    alleFeedback: feedback,
    spelers: mijnSpelers,
    opdrachten: mijnOpdrachten,
    verslagen: mijnVerslagen,
    tests: tests.filter((t) => zichtbaar.has(t.spelerId)),
    feedback: feedback.filter((f) => zichtbaar.has(f.spelerId) && magFeedbackZien(f, { email: s.email, coordinator })),
    activiteiten,
    scouts: metRol(scoutCodes),
    coordinatoren: metRol(coordCodes),
    trainers,
    naamVan,
  }
}

const STATUS_KLEUR: Record<SpelerStatus, 'grijs' | 'rood' | 'geel' | 'groen'> = { volgen: 'grijs', interessant: 'geel', prioriteit: 'groen', 'niet weerhouden': 'rood' }
const ADVIES_KLEUR: Record<Advies, 'grijs' | 'rood' | 'geel' | 'groen'> = { 'opnieuw bekijken': 'grijs', opvolgen: 'geel', 'uitnodigen voor testtraining': 'groen', 'niet weerhouden': 'rood' }
export const FEEDBACK_KLEUR: Record<FeedbackAdvies, 'groen' | 'geel' | 'rood'> = { aanraden: 'groen', twijfel: 'geel', 'niet aanraden': 'rood' }
export const STAND_KLEUR: Record<FeedbackStand, 'grijs' | 'rood' | 'geel' | 'groen'> = { 'niet nodig': 'grijs', 'nog niet': 'grijs', open: 'geel', 'te laat': 'rood', gegeven: 'groen' }
export const STAND_TEKST: Record<FeedbackStand, string> = { 'niet nodig': 'geen feedback nodig', 'nog niet': 'gepland', open: 'feedback verwacht', 'te laat': 'feedback te laat', gegeven: 'feedback gegeven' }
const startjaar = (s: Sessie) => Number((s.actiefSeizoen?.start || vandaag()).slice(0, 4))
const naamScout = (d: Data, email: string) => d.naamVan(email)
const BRONNEN = ['scout', 'trainer', 'speler of ouder van de club', 'zelf aangemeld', 'tornooi', 'andere'] as const

/** Knoppen 1..n of opties als keuzegroep: groot genoeg voor de gsm langs het veld */
export function Keuze<T extends string | number>({ label, opties, waarde, kies, naam, uit }: { label: string; opties: readonly T[]; waarde: T | undefined; kies: (v: T) => void; naam?: (v: T) => string; uit?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {opties.map((o) => (
        <button
          key={String(o)}
          type="button"
          role="radio"
          aria-checked={waarde === o}
          disabled={uit}
          onClick={() => kies(o)}
          className={cn('min-w-11 rounded-xl border px-3 py-2 text-sm font-semibold disabled:cursor-default disabled:opacity-60', waarde === o ? 'border-inkt bg-inkt text-white' : 'border-rand bg-kaart hover:border-inkt')}
        >
          {naam ? naam(o) : hoofdletter(String(o))}
        </button>
      ))}
    </div>
  )
}

export function Profiel({ per }: { per: Partial<Record<Rubriek, number>> }) {
  return (
    <div className="space-y-1.5">
      {RUBRIEKEN.map((r) => (
        <div key={r} className="flex items-center gap-2 text-sm">
          <span className="w-24 shrink-0 text-gedempt">{RUBRIEK_NAAM[r]}</span>
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-papier">
            <span className="block h-full rounded-full bg-inkt" style={{ width: `${((per[r] ?? 0) / SCHAAL) * 100}%` }} />
          </span>
          <span className="w-8 text-right font-semibold">{getal(per[r])}</span>
        </div>
      ))}
    </div>
  )
}

/** Fase als lijn met blokjes: in één oogopslag waar de speler staat */
function FaseLijn({ fase }: { fase: Fase }) {
  if (fase === 'gestopt') return <Badge kleur="rood">gestopt</Badge>
  const i = LIJN.indexOf(fase)
  return (
    <div aria-label={`Fase: ${FASE_NAAM[fase]}`} className="min-w-40">
      <div className="flex gap-0.5" aria-hidden="true">
        {LIJN.map((f, k) => <span key={f} title={FASE_NAAM[f]} className={cn('h-2 flex-1 rounded-full', k < i ? 'bg-inkt/50' : k === i ? 'bg-rood' : 'bg-rand')} />)}
      </div>
      <span className="mt-1 block text-xs font-semibold">{FASE_NAAM[fase]}</span>
    </div>
  )
}

/** De 3 gratis testtrainingen als blokjes */
function TestBlokjes({ sp, tests, feedback, nu }: { sp: ExterneSpeler; tests: Testtraining[]; feedback: Feedback[]; nu: string }) {
  const tellen = testsVan(sp.id, tests).filter(telt)
  const plan = testPlan(isKeeper(sp.positie))
  return (
    <div className="flex gap-1" aria-label={`Testtrainingen: ${tellen.length} van ${GRATIS_TESTS}`}>
      {plan.map((soort, i) => {
        const t = tellen[i]
        if (!t) return <span key={i} title={`Testtraining ${i + 1} (${TEST_SOORT_NAAM[soort]}): nog niet gepland`} className="grid h-7 min-w-9 place-items-center rounded-lg border border-dashed border-rand px-1 text-xs text-gedempt">{i + 1}{soort === 'keepers' ? 'K' : ''}</span>
        const stand = t.status === 'niet gekomen' ? 'te laat' : standTest(t, feedback, nu)
        const kleur = t.status === 'niet gekomen' ? 'bg-zinc-500/15 text-gedempt line-through' : { gegeven: 'bg-emerald-600 text-white', 'te laat': 'bg-rood text-white', open: 'bg-geel text-inkt', 'nog niet': 'bg-papier text-inkt border border-inkt/30', 'niet nodig': 'bg-papier text-gedempt' }[stand]
        return (
          <span key={t.id} title={`Testtraining ${i + 1} op ${datumNl(t.datum)} (${TEST_SOORT_NAAM[t.soort]}): ${t.status === 'niet gekomen' ? 'niet gekomen' : STAND_TEKST[stand]}`} className={cn('grid h-7 min-w-9 place-items-center rounded-lg px-1.5 text-xs font-semibold', kleur)}>
            {datumNl(t.datum).slice(0, 5)}
          </span>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------- overzicht

type Tab = 'overzicht' | 'tests' | 'opdrachten' | 'shortlist' | 'contacten' | 'opschonen'

export function Scouting() {
  const s = useSessie()
  const r = useScoutRecht()
  const nav = useNavigate()
  const coord = isCoordinator(r)
  const [zoek, setZoek] = useSearchParams()
  const tab = (zoek.get('tab') as Tab | null) ?? 'overzicht'
  const setTab = (t: Tab) => setZoek(t === 'overzicht' ? {} : { tab: t }, { replace: true })
  const { data, fout, herlaad } = useLaden(() => laad(s, r), [s])
  const melding = (useLocation().state as { melding?: string } | null)?.melding
  const knop = (v: Tab, label: string) => (
    <button key={v} onClick={() => setTab(v)} aria-pressed={tab === v} className={cn('px-3 py-2 whitespace-nowrap', tab === v ? 'bg-inkt font-semibold text-white' : 'hover:bg-papier')}>{label}</button>
  )
  // wie enkel vertrekkende spelers opvolgt, gaat meteen daarheen
  if (!r.heeft('B') && s.heeftErgens('rekrutering')) {
    nav('/rekrutering', { replace: true })
    return null
  }
  return (
    <Vereist ok={r.heeft('B')}>
      <PaginaKop
        titel="Scouting en rekrutering"
        uitleg={coord ? 'Alle spelers van gespot tot aangesloten: waar staan ze, wat moet er gebeuren, hoe liepen de testtrainingen.' : 'Uw spelers, uw opdrachten en uw verslagen. Fiches en verslagen van andere scouts ziet u niet.'}
      >
        {r.heeft('A') && <Link to="/scouting/nieuw" className="rounded-xl bg-rood px-4 py-2.5 text-sm font-semibold text-white hover:bg-rood-donker">Nieuwe spelerfiche</Link>}
        {r.heeft('A') && <Link to="/scouting/import" className="rounded-xl border border-rand bg-kaart px-4 py-2.5 text-sm font-semibold hover:border-inkt">Importeren (Excel)</Link>}
        {r.heeft('A') && <Link to="/scouting/verslag" className="rounded-xl border border-rand bg-kaart px-4 py-2.5 text-sm font-semibold hover:border-inkt">Snelverslag</Link>}
      </PaginaKop>
      <Melding ok={melding} />
      <div className="mb-4 flex overflow-x-auto rounded-xl border border-rand bg-kaart text-sm">
        {knop('overzicht', 'Overzicht')}
        {knop('tests', 'Testtrainingen')}
        {knop('opdrachten', coord ? 'Opdrachten' : 'Mijn opdrachten')}
        {knop('shortlist', 'Shortlist')}
        {knop('contacten', 'Externe contacten')}
        {s.heeftErgens('rekrutering') && <Link to="/rekrutering" className="px-3 py-2 whitespace-nowrap hover:bg-papier">Vertrekkende spelers</Link>}
        {r.heeft('V') && knop('opschonen', 'Opschonen')}
      </div>
      {fout ? <p className="text-sm text-rood">{fout}</p> : !data ? <Laden /> : tab === 'tests' ? (
        <TesttrainingenTab data={data} />
      ) : tab === 'opdrachten' ? (
        <Opdrachten data={data} herlaad={herlaad} />
      ) : tab === 'shortlist' ? (
        <Shortlist data={data} />
      ) : tab === 'contacten' ? (
        <ExterneContacten magAanmaken={r.heeft('A')} magVerwijderen={r.heeft('V')} />
      ) : tab === 'opschonen' ? (
        <Opschonen data={data} herlaad={herlaad} magAllesWissen={isCoordinator(r)} />
      ) : (
        <Overzicht data={data} />
      )}
    </Vereist>
  )
}

const ACTIE_TEKST: Record<string, string> = { bellen: 'bellen', 'actie te laat': 'actie te laat', 'feedback te laat': 'feedback te laat', beslissen: 'beslissing nemen', aansluiten: 'aansluiten' }

function Overzicht({ data }: { data: Data }) {
  const s = useSessie()
  const [zoek, setZoek] = useState('')
  const [fase, setFase] = useState<'' | 'alle' | Fase>('')
  const [enkelActie, setEnkelActie] = useState(false)
  const nu = nuLokaal()
  const dag = vandaag()
  const k = zoek.toLowerCase()
  const rijen = data.spelers
    .map((sp) => {
      const tests = testsVan(sp.id, data.alleTests)
      const teLaat = tests.filter((t) => standTest(t, data.alleFeedback, nu) === 'te laat').length
      const testsKlaar = tests.length > 0 && nogTeDoen(tests, isKeeper(sp.positie)).length === 0 && !tests.some((t) => t.status === 'gepland')
      return { sp, acties: actiesNodig(sp, dag, { feedbackTeLaat: teLaat, testsKlaar }) }
    })
    .filter(({ sp, acties }) =>
      (fase === 'alle' || (fase === '' ? sp.fase !== 'gestopt' && !(sp.fase === 'akkoord' && sp.persoonId) : sp.fase === fase)) &&
      (!enkelActie || acties.length > 0) &&
      (!k || `${sp.naam} ${sp.club} ${sp.positie} ${sp.stand}`.toLowerCase().includes(k)))
    .sort((a, b) => Number(b.acties.length > 0) - Number(a.acties.length > 0) || (a.sp.volgendeDatum || '9').localeCompare(b.sp.volgendeDatum || '9') || a.sp.naam.localeCompare(b.sp.naam))
  const perFase = Object.fromEntries(FASES.map((f) => [f, data.spelers.filter((x) => x.fase === f).length])) as Record<Fase, number>
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-1.5" aria-label="Aantal per fase">
        {LIJN.map((f) => (
          <button key={f} type="button" onClick={() => setFase(fase === f ? '' : f)} aria-pressed={fase === f}
            className={cn('rounded-xl border px-3 py-1.5 text-xs font-semibold', fase === f ? 'border-inkt bg-inkt text-white' : 'border-rand bg-kaart hover:border-inkt')}>
            {FASE_NAAM[f]} <span className="ml-1 opacity-70">{perFase[f]}</span>
          </button>
        ))}
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input aria-label="Zoeken" placeholder="Zoek op naam, club, positie of tekst" className="veld" style={{ maxWidth: 320 }} value={zoek} onChange={(e) => setZoek(e.target.value)} />
        <select aria-label="Fase" className="veld" style={{ width: 200 }} value={fase} onChange={(e) => setFase(e.target.value as Fase | '' | 'alle')}>
          <option value="">Lopende opvolging</option>
          <option value="alle">Alle fiches</option>
          {FASES.map((f) => <option key={f} value={f}>{hoofdletter(String(FASE_NAAM[f]))}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={enkelActie} onChange={(e) => setEnkelActie(e.target.checked)} /> enkel waar iets moet gebeuren</label>
      </div>
      <Kaart className="overflow-x-auto p-0">
        {rijen.length === 0 ? <p className="p-5 text-sm text-gedempt">Geen spelers gevonden.</p> : (
          <table className="tabel" aria-label="Overzicht spelers">
            <thead><tr><th>Speler</th><th>Tijdlijn</th><th>Testtrainingen</th><th>Stand van zaken</th><th>Volgende actie</th></tr></thead>
            <tbody>
              {rijen.map(({ sp, acties }) => (
                <tr key={sp.id}>
                  <td className="min-w-44">
                    <Link to={`/scouting/speler/${sp.id}`} className="font-semibold hover:text-rood">{zonderFictief(sp.naam)}</Link>
                    <span className="block text-xs text-gedempt">{[categorie(sp.geboortejaar, startjaar(s)), sp.positie, sp.nooitAangesloten ? 'Nog nooit aangesloten' : sp.club].filter(Boolean).join(' · ')}</span>
                    {acties.length > 0 && <span className="mt-1 flex flex-wrap gap-1">{acties.map((a) => <Badge key={a} kleur={a === 'beslissen' || a === 'aansluiten' ? 'geel' : 'rood'}>{ACTIE_TEKST[a] ?? a}</Badge>)}</span>}
                  </td>
                  <td><FaseLijn fase={sp.fase} /></td>
                  <td><TestBlokjes sp={sp} tests={data.alleTests} feedback={data.alleFeedback} nu={nu} /></td>
                  <td className="max-w-72 text-sm"><span className="line-clamp-3 whitespace-pre-line">{sp.stand || <span className="text-gedempt">–</span>}</span></td>
                  <td className="min-w-36 text-sm">
                    {sp.volgendeActie ? (
                      <span className={cn(sp.volgendeDatum && sp.volgendeDatum < dag && 'font-semibold text-rood')}>
                        {sp.volgendeActie}{sp.volgendeDatum && <span className="block text-xs">{datumNl(sp.volgendeDatum)}{sp.verantwoordelijke && ` · ${data.naamVan(sp.verantwoordelijke)}`}</span>}
                      </span>
                    ) : <span className="text-gedempt">–</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Kaart>
      <p className="mt-2 text-xs text-gedempt">Testtrainingen: groen = feedback binnen, geel = feedback verwacht, rood = feedback te laat, omlijnd = gepland, stippellijn = nog niet gepland (K = bij de keeperstrainers).</p>
    </>
  )
}

function TesttrainingenTab({ data }: { data: Data }) {
  const s = useSessie()
  const nu = nuLokaal()
  const dag = vandaag()
  const [toon, setToon] = useState<'komend' | 'voorbij'>('komend')
  const lijst = data.tests
    .filter((t) => (toon === 'komend' ? t.datum >= dag && t.status === 'gepland' : t.datum < dag || t.status !== 'gepland'))
    .sort((a, b) => (toon === 'komend' ? 1 : -1) * (a.datum + a.start).localeCompare(b.datum + b.start))
  const team = (id: string) => s.teams.find((t) => t.id === id)?.naam ?? ''
  return (
    <>
      <div className="mb-3"><Keuze label="Welke testtrainingen" opties={['komend', 'voorbij'] as const} waarde={toon} kies={setToon} /></div>
      <Kaart className="overflow-x-auto p-0">
        {lijst.length === 0 ? <p className="p-5 text-sm text-gedempt">{toon === 'komend' ? 'Geen testtrainingen gepland.' : 'Nog geen testtrainingen.'}</p> : (
          <table className="tabel" aria-label="Testtrainingen">
            <thead><tr><th>Datum</th><th>Speler</th><th>Waar</th><th>Trainers</th><th>Feedback</th></tr></thead>
            <tbody>
              {lijst.map((t) => {
                const stand = standTest(t, data.alleFeedback, nu)
                const n = nummer(t, data.alleTests)
                return (
                  <tr key={t.id}>
                    <td className="whitespace-nowrap">{datumNl(t.datum)}{t.start && <span className="block text-xs text-gedempt">{t.start}</span>}</td>
                    <td><Link to={`/scouting/speler/${t.spelerId}`} className="font-semibold hover:text-rood">{zonderFictief(t.spelerNaam)}</Link><span className="block text-xs text-gedempt">{n ? `${n}e testtraining` : t.status} · {t.positie}</span></td>
                    <td className="text-sm">{TEST_SOORT_NAAM[t.soort]}{team(t.teamId) && ` · ${team(t.teamId)}`}</td>
                    <td className="text-sm">{t.trainers.map((x) => data.naamVan(x)).join(', ') || '–'}</td>
                    <td><Link to={`/testtraining/${t.id}`}><Badge kleur={STAND_KLEUR[stand]}>{t.status === 'gepland' || t.status === 'gedaan' ? STAND_TEKST[stand] : t.status}</Badge></Link></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Kaart>
    </>
  )
}

function Opdrachten({ data, herlaad }: { data: Data; herlaad: () => void }) {
  const s = useSessie()
  const r = useScoutRecht()
  const coord = isCoordinator(r)
  const actie = useActie()
  const [toon, setToon] = useState<'open' | 'alle'>('open')
  const leeg = { titel: '', datum: vandaag(), plaats: '', leeftijd: '', scout: '', spelerIds: [] as string[], uitleg: '' }
  const [nieuw, setNieuw] = useState<(typeof leeg & { id?: string }) | null>(null)
  const lijst = data.opdrachten
    .filter((o) => toon === 'alle' || o.status === 'open')
    .sort((a, b) => (toon === 'open' ? a.datum.localeCompare(b.datum) : b.datum.localeCompare(a.datum)))

  function bewaar() {
    void actie.voer(async () => {
      if (!nieuw?.titel.trim()) throw new Error('Geef de opdracht een titel (bv. de wedstrijd).')
      if (!nieuw.scout) throw new Error('Kies een scout.')
      const velden = { Title: nieuw.titel.trim(), Datum: nieuw.datum, Plaats: nieuw.plaats, Leeftijd: nieuw.leeftijd, Scout: nieuw.scout, SpelerIds: nieuw.spelerIds.join(','), Uitleg: nieuw.uitleg }
      if (nieuw.id) await s.repo.wijzig('scoutopdrachten', nieuw.id, velden)
      else await s.repo.maak('scoutopdrachten', { ...velden, Status: 'open', Door: s.email })
      const melding = nieuw.id ? 'Opdracht aangepast.' : 'Opdracht toegewezen.'
      setNieuw(null)
      herlaad()
      return melding
    })
  }
  function weg(o: Opdracht) {
    const n = data.verslagen.filter((v) => v.opdrachtId === o.id).length
    if (!window.confirm(`De opdracht ${o.titel} verwijderen?${n ? ` De ${n} verslag(en) blijven bewaard in de dossiers.` : ''}`)) return
    void actie.voer(async () => {
      await s.repo.verwijder('scoutopdrachten', o.id)
      herlaad()
      return 'Opdracht verwijderd.'
    })
  }
  function zetStatus(o: Opdracht, status: Opdracht['status']) {
    void actie.voer(async () => {
      await s.repo.wijzig('scoutopdrachten', o.id, { Status: status })
      herlaad()
      return `Opdracht ${status}.`
    })
  }

  return (
    <>
      <Melding ok={actie.ok} fout={actie.fout} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Keuze label="Welke opdrachten" opties={['open', 'alle'] as const} waarde={toon} kies={setToon} />
        {coord && !nieuw && <Knop className="ml-auto" onClick={() => setNieuw(leeg)}>Nieuwe opdracht</Knop>}
      </div>
      {nieuw && (
        <Kaart className="mb-4 space-y-3" aria-label={nieuw.id ? 'Opdracht aanpassen' : 'Nieuwe opdracht'}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="o-titel">Wedstrijd of tornooi</label><input id="o-titel" className="veld" value={nieuw.titel} onChange={(e) => setNieuw({ ...nieuw, titel: e.target.value })} /></div>
            <div><label className="label" htmlFor="o-scout">Scout</label>
              <select id="o-scout" className="veld" value={nieuw.scout} onChange={(e) => setNieuw({ ...nieuw, scout: e.target.value })}>
                <option value="">Kies...</option>
                {data.scouts.map((x) => <option key={x.email} value={x.email}>{hoofdletter(String(x.naam))}</option>)}
              </select>
            </div>
            <div><label className="label" htmlFor="o-datum">Datum</label><input id="o-datum" type="date" className="veld" value={nieuw.datum} onChange={(e) => setNieuw({ ...nieuw, datum: e.target.value })} /></div>
            <div><label className="label" htmlFor="o-plaats">Plaats</label><input id="o-plaats" className="veld" value={nieuw.plaats} onChange={(e) => setNieuw({ ...nieuw, plaats: e.target.value })} /></div>
            <div><label className="label" htmlFor="o-leeftijd">Leeftijd</label>
              <select id="o-leeftijd" className="veld" value={nieuw.leeftijd} onChange={(e) => setNieuw({ ...nieuw, leeftijd: e.target.value })}>
                <option value="">–</option>
                {s.leeftijden.map((l) => <option key={l.id} value={l.code}>{hoofdletter(String(l.code))}</option>)}
              </select>
            </div>
            <div><label className="label" htmlFor="o-uitleg">Waar letten</label><input id="o-uitleg" className="veld" value={nieuw.uitleg} onChange={(e) => setNieuw({ ...nieuw, uitleg: e.target.value })} /></div>
          </div>
          {data.spelers.length > 0 && (
            <fieldset>
              <legend className="label">Spelers om te bekijken (optioneel)</legend>
              <div className="flex flex-wrap gap-1.5">
                {data.spelers
                  .filter((sp) => sp.status !== 'niet weerhouden' && (!nieuw.leeftijd || categorie(sp.geboortejaar, startjaar(s)) === nieuw.leeftijd))
                  .map((sp) => {
                    const aan = nieuw.spelerIds.includes(sp.id)
                    return (
                      <button key={sp.id} type="button" aria-pressed={aan} onClick={() => setNieuw({ ...nieuw, spelerIds: aan ? nieuw.spelerIds.filter((x) => x !== sp.id) : [...nieuw.spelerIds, sp.id] })}
                        className={cn('rounded-full border px-3 py-1 text-xs font-semibold', aan ? 'border-inkt bg-inkt text-white' : 'border-rand')}>
                        {zonderFictief(sp.naam)} · {sp.club}
                      </button>
                    )
                  })}
              </div>
            </fieldset>
          )}
          <div className="flex gap-2"><Knop onClick={bewaar} disabled={actie.bezig}>{nieuw.id ? 'Opdracht opslaan' : 'Opdracht toewijzen'}</Knop><Knop variant="secundair" onClick={() => setNieuw(null)}>Annuleren</Knop></div>
        </Kaart>
      )}
      {lijst.length === 0 ? (
        <Kaart><p className="text-sm text-gedempt">{toon === 'open' ? 'Geen open opdrachten.' : 'Nog geen opdrachten.'}</p></Kaart>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2" aria-label="Opdrachten">
          {lijst.map((o) => {
            const verslagen = data.verslagen.filter((v) => v.opdrachtId === o.id).length
            const eigen = o.scout.toLowerCase() === s.email.toLowerCase()
            return (
              <li key={o.id}>
                <Kaart className="h-full">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold tracking-wide text-gedempt uppercase">{datumNl(o.datum)}{o.leeftijd && ` · ${o.leeftijd}`}{o.plaats && ` · ${o.plaats}`}</p>
                      <h3 className="mt-1 font-semibold">{o.titel}</h3>
                    </div>
                    <Badge kleur={o.status === 'open' ? 'geel' : o.status === 'uitgevoerd' ? 'groen' : 'grijs'}>{o.status}</Badge>
                  </div>
                  {o.uitleg && <p className="mt-2 text-sm">{o.uitleg}</p>}
                  {o.spelerIds.length > 0 && (
                    <p className="mt-2 text-sm text-gedempt">
                      Bekijken: {o.spelerIds.map((id) => data.spelers.find((x) => x.id === id)).filter(Boolean).map((x) => zonderFictief(x!.naam)).join(', ')}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-gedempt">{coord && `Scout: ${naamScout(data, o.scout)} · `}{verslagen} verslag{verslagen === 1 ? '' : 'en'}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {o.status === 'open' && (eigen || coord) && r.heeft('A') && (
                      <Link to={`/scouting/verslag?opdracht=${o.id}`} className="rounded-xl bg-rood px-3 py-2 text-sm font-semibold text-white hover:bg-rood-donker" aria-label={`Verslag schrijven voor ${o.titel}`}>Verslag schrijven</Link>
                    )}
                    {coord && o.status === 'open' && <Knop variant="secundair" onClick={() => zetStatus(o, 'geannuleerd')}>Annuleren</Knop>}
                    {coord && o.status !== 'open' && <Knop variant="stil" onClick={() => zetStatus(o, 'open')}>Heropenen</Knop>}
                    {coord && r.heeft('W') && (
                      <Knop variant="stil" aria-label={`Aanpassen: ${o.titel}`} onClick={() => setNieuw({ id: o.id, titel: o.titel, datum: o.datum, plaats: o.plaats, leeftijd: o.leeftijd, scout: o.scout, spelerIds: [...o.spelerIds], uitleg: o.uitleg })}>
                        Aanpassen
                      </Knop>
                    )}
                    {coord && r.heeft('V') && <Knop variant="stil" className="text-rood" aria-label={`Verwijderen: ${o.titel}`} onClick={() => weg(o)}>Verwijderen</Knop>}
                  </div>
                </Kaart>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

function Shortlist({ data }: { data: Data }) {
  const s = useSessie()
  const [leeftijd, setLeeftijd] = useState('')
  const groepen = shortlist(data.spelers, data.verslagen, leeftijd, startjaar(s))
  return (
    <>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor="sl-leeftijd">Leeftijd (seizoen {s.actiefSeizoen?.naam ?? startjaar(s)})</label>
          <select id="sl-leeftijd" className="veld" style={{ width: 160 }} value={leeftijd} onChange={(e) => setLeeftijd(e.target.value)}>
            <option value="">Alle</option>
            {s.leeftijden.map((l) => <option key={l.id} value={l.code}>{hoofdletter(String(l.code))}</option>)}
          </select>
        </div>
        <p className="text-sm text-gedempt">Spelers met status <b>prioriteit</b> of <b>interessant</b>, per positie.</p>
      </div>
      {groepen.length === 0 ? <Kaart><p className="text-sm text-gedempt">Nog niemand op de shortlist.</p></Kaart> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Shortlist per positie">
          {groepen.map((g) => (
            <Kaart key={g.positie} className="p-4 md:p-4" aria-label={g.positie}>
              <h3 className="mb-2 text-xs font-semibold tracking-wide text-gedempt uppercase">{g.positie}</h3>
              <ul className="space-y-2">
                {g.spelers.map((k) => (
                  <li key={k.speler.id} className="flex items-center justify-between gap-2">
                    <Link to={`/scouting/speler/${k.speler.id}`} className="min-w-0 hover:text-rood">
                      <span className="block truncate text-sm font-semibold">{zonderFictief(k.speler.naam)}</span>
                      <span className="block truncate text-xs text-gedempt">{k.speler.club} · {categorie(k.speler.geboortejaar, startjaar(s))}</span>
                    </Link>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <span className="text-sm font-semibold">{getal(k.totaal)}</span>
                      {k.speler.status === 'prioriteit' && <Badge kleur="groen">prioriteit</Badge>}
                    </span>
                  </li>
                ))}
              </ul>
            </Kaart>
          ))}
        </div>
      )}
    </>
  )
}

/** Fiche met verslagen, testtrainingen en feedback verwijderen */
async function verwijderFiche(s: Sessie, data: Data, sp: ExterneSpeler) {
  for (const f of data.alleFeedback.filter((x) => x.spelerId === sp.id)) await s.repo.verwijder('testfeedback', f.id, sp.naam)
  for (const t of data.alleTests.filter((x) => x.spelerId === sp.id)) await s.repo.verwijder('testtrainingen', t.id, sp.naam)
  for (const v of data.alleVerslagen.filter((x) => x.spelerId === sp.id)) await s.repo.verwijder('scoutverslagen', v.id, sp.naam)
  await s.repo.verwijder('scoutspelers', sp.id, sp.naam)
}

const LEEGMAKEN: { lijsten: LijstSleutel[]; naam: string }[] = [
  { lijsten: ['scoutspelers', 'scoutverslagen', 'testtrainingen', 'testfeedback'], naam: 'Spelerfiches, met verslagen, testtrainingen en feedback' },
  { lijsten: ['scoutopdrachten'], naam: 'Scoutingopdrachten' },
  { lijsten: ['rekrutering'], naam: 'Vertrekkende spelers (rekruteringsdossiers)' },
  { lijsten: ['scoutcontacten'], naam: 'Externe contacten' },
]

/** Scouting en rekrutering in één keer leegmaken (bv. na een proefimport). Enkel TVJO of hoofdscout, met bevestiging. */
function AllesLeegmaken({ klaar }: { klaar: () => void }) {
  const s = useSessie()
  const actie = useActie()
  const [open, setOpen] = useState(false)
  const [keuze, setKeuze] = useState<Set<number>>(() => new Set(LEEGMAKEN.map((_, i) => i)))
  const [bevestig, setBevestig] = useState('')
  const { data: aantallen, herlaad } = useLaden(async () => {
    const uit: Record<string, number> = {}
    for (const g of LEEGMAKEN) for (const l of g.lijsten) uit[l] = (await s.repo.lijst(l, (i) => i.id).catch(() => [])).length
    return uit
  }, [s])
  const aantal = (i: number) => LEEGMAKEN[i].lijsten.reduce((n, l) => n + (aantallen?.[l] ?? 0), 0)

  function wis() {
    void actie.voer(async () => {
      if (bevestig.trim().toUpperCase() !== 'LEEGMAKEN') throw new Error('Typ LEEGMAKEN om te bevestigen.')
      let n = 0
      for (const i of keuze)
        for (const l of LEEGMAKEN[i].lijsten)
          for (const id of await s.repo.lijst(l, (x) => x.id)) {
            await s.repo.verwijder(l, id, 'scouting leeggemaakt')
            n++
          }
      setBevestig('')
      setOpen(false)
      herlaad()
      klaar()
      return `Scouting en rekrutering leeggemaakt: ${n} item(s) verwijderd.`
    })
  }

  return (
    <Kaart className="mb-4 border-rood/40" aria-label="Alles leegmaken">
      <Melding ok={actie.ok} fout={actie.fout} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Alles leegmaken</h2>
          <p className="text-sm text-gedempt">Bv. na een proefimport. Verwijdert de gekozen gegevens van scouting en rekrutering voor iedereen; dit kan niet ongedaan gemaakt worden (enkel via een back-up). Spelers die al aangesloten zijn, blijven in Spelersbeheer.</p>
        </div>
        {!open && <Knop variant="gevaar" onClick={() => setOpen(true)}>Alles leegmaken …</Knop>}
      </div>
      {open && (
        <div className="mt-3 space-y-3">
          <fieldset className="space-y-1">
            <legend className="label">Wat leegmaken</legend>
            {LEEGMAKEN.map((g, i) => (
              <label key={g.naam} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={keuze.has(i)} onChange={(e) => setKeuze((k) => { const n = new Set(k); if (e.target.checked) n.add(i); else n.delete(i); return n })} />
                {g.naam} <span className="text-gedempt">({aantallen ? aantal(i) : '…'})</span>
              </label>
            ))}
          </fieldset>
          <div className="max-w-xs">
            <label className="label" htmlFor="leeg-bevestig">Typ LEEGMAKEN om te bevestigen</label>
            <input id="leeg-bevestig" className="veld" autoComplete="off" value={bevestig} onChange={(e) => setBevestig(e.target.value)} />
          </div>
          <div className="flex gap-2">
            <Knop variant="gevaar" disabled={actie.bezig || !keuze.size || bevestig.trim().toUpperCase() !== 'LEEGMAKEN'} onClick={wis}>
              {actie.bezig ? 'Bezig met leegmaken …' : 'Definitief leegmaken'}
            </Knop>
            <Knop variant="secundair" onClick={() => { setOpen(false); setBevestig('') }}>Annuleren</Knop>
          </div>
        </div>
      )}
    </Kaart>
  )
}

function Opschonen({ data, herlaad, magAllesWissen }: { data: Data; herlaad: () => void; magAllesWissen: boolean }) {
  const s = useSessie()
  const actie = useActie()
  const lijst = data.alleSpelers.filter((sp) => overBewaartermijn(sp, data.alleVerslagen, vandaag()) && !(sp.fase === 'akkoord' && !sp.persoonId))
  function verwijder(sp: ExterneSpeler) {
    if (!window.confirm(`De fiche van ${zonderFictief(sp.naam)} met alle verslagen, testtrainingen en feedback verwijderen?`)) return
    void actie.voer(async () => {
      await verwijderFiche(s, data, sp)
      herlaad()
      return 'Fiche verwijderd.'
    })
  }
  return (
    <>
      <Melding ok={actie.ok} fout={actie.fout} />
      <Kaart className="mb-4">
        <p className="text-sm">
          Gegevens van spelers van andere clubs bewaren we niet langer dan nodig. Voorstel (te bevestigen in de DPIA): een fiche zonder nieuw verslag
          in {BEWAARTERMIJN_MAANDEN} maanden, of met status <i>niet weerhouden</i> en 6 maanden zonder verslag, wordt verwijderd, met de contactgegevens, testtrainingen en feedback.
          Wie aansloot, staat vanaf dan in Spelersbeheer.
        </p>
      </Kaart>
      {magAllesWissen && <AllesLeegmaken klaar={herlaad} />}
      <Kaart className="overflow-x-auto p-0">
        {lijst.length === 0 ? <p className="p-5 text-sm text-gedempt">Geen fiches over de bewaartermijn.</p> : (
          <table className="tabel" aria-label="Dossiers over de bewaartermijn">
            <thead><tr><th>Speler</th><th>Club</th><th>Fase</th><th>Laatste verslag</th><th /></tr></thead>
            <tbody>
              {lijst.map((sp) => (
                <tr key={sp.id}>
                  <td className="font-semibold">{zonderFictief(sp.naam)}</td>
                  <td>{sp.nooitAangesloten ? 'Nog nooit aangesloten' : sp.club}</td>
                  <td><Badge kleur={sp.fase === 'gestopt' ? 'rood' : 'grijs'}>{FASE_NAAM[sp.fase]}</Badge></td>
                  <td>{datumNl(samenvatting(sp.id, data.alleVerslagen).laatsteDatum) || `geen (aangemaakt ${datumNl(sp.aangemaakt)})`}</td>
                  <td className="text-right"><Knop variant="gevaar" disabled={actie.bezig} onClick={() => verwijder(sp)} aria-label={`Dossier ${zonderFictief(sp.naam)} verwijderen`}>Verwijderen</Knop></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Kaart>
    </>
  )
}

// ---------------------------------------------------------- snelverslag

// ---------------------------------------------------------- snelverslag

export function Snelverslag() {
  const s = useSessie()
  const r = useScoutRecht()
  const nav = useNavigate()
  const [zoek] = useSearchParams()
  const { data } = useLaden(() => laad(s, r), [s])
  const actie = useActie()
  const opdracht = data?.opdrachten.find((o) => o.id === zoek.get('opdracht'))
  const [keuze, setKeuze] = useState<string | null>(null) // speler-id, 'nieuw' of null = nog niet gekozen
  const [nieuweSpeler, setNieuweSpeler] = useState({ naam: '', geboortejaar: '', club: '', positie: '', voet: '' })
  const [v, setV] = useState<{ datum: string; context: string; scores: Partial<Record<Rubriek, number>>; advies?: Advies; sterktes: string; werkpunten: string }>({ datum: '', context: '', scores: {}, sterktes: '', werkpunten: '' })
  const [afvinken, setAfvinken] = useState(true)

  if (!data) return <Vereist ok={r.heeft('A')}><Laden /></Vereist>
  const kandidaten = opdracht?.spelerIds.length ? data.spelers.filter((sp) => opdracht.spelerIds.includes(sp.id)) : []
  const gekozen = keuze ?? zoek.get('speler') ?? (kandidaten.length === 1 ? kandidaten[0].id : '')
  const datum = v.datum || opdracht?.datum || vandaag()
  const context = v.context || opdracht?.titel || ''
  const jaar = Number(nieuweSpeler.geboortejaar) || null
  const dubbel = gekozen === 'nieuw' && nieuweSpeler.naam.trim() ? mogelijkDubbel({ naam: nieuweSpeler.naam, geboortejaar: jaar }, data.alleSpelers.filter((x) => data.spelers.some((m) => m.id === x.id))) : []

  function bewaar() {
    void actie.voer(async () => {
      if (!gekozen) throw new Error('Kies een speler of maak een nieuwe aan.')
      if (gekozen === 'nieuw' && !nieuweSpeler.naam.trim()) throw new Error('Geef de naam van de speler.')
      if (!Object.keys(v.scores).length) throw new Error('Geef minstens één rubriek een score.')
      if (!v.advies) throw new Error('Kies een advies.')
      let spelerId = gekozen
      if (gekozen === 'nieuw') {
        const sp = await s.repo.maak('scoutspelers', {
          Title: nieuweSpeler.naam.trim(), Geboortejaar: jaar ?? '', Club: nieuweSpeler.club.trim(), Positie: nieuweSpeler.positie, Voet: nieuweSpeler.voet,
          Status: 'volgen', Notitie: '', Door: s.email, Aangemaakt: vandaag(), Fase: 'gespot', Verantwoordelijke: s.email, Gewijzigd: vandaag(),
        })
        spelerId = sp.id
      }
      await s.repo.maak('scoutverslagen', {
        Title: context || 'Scoutingverslag', SpelerId: spelerId, OpdrachtId: opdracht?.id ?? '', Datum: datum, Context: context,
        Scores: JSON.stringify(v.scores), Sterktes: v.sterktes, Werkpunten: v.werkpunten, Advies: v.advies, Door: s.email,
      })
      if (opdracht && afvinken && opdracht.status === 'open') await s.repo.wijzig('scoutopdrachten', opdracht.id, { Status: 'uitgevoerd' })
      nav(`/scouting/speler/${spelerId}`, { state: { melding: 'Verslag opgeslagen.' } })
    })
  }

  return (
    <Vereist ok={r.heeft('A')}>
      <Link to="/scouting" className="text-sm text-gedempt hover:text-rood">← Scouting en rekrutering</Link>
      <h1 className="mt-1 mb-1 font-kop text-4xl leading-none font-extrabold md:text-[44px]">Snelverslag</h1>
      <p className="mb-4 text-sm text-gedempt">{opdracht ? `Opdracht: ${opdracht.titel}` : 'Vul in langs het veld; tekst kan later.'}</p>
      <Melding ok={actie.ok} fout={actie.fout} />
      <div className="max-w-2xl space-y-4">
        <Kaart className="space-y-3">
          <label className="label" htmlFor="v-speler">Speler</label>
          <select id="v-speler" className="veld" value={gekozen} onChange={(e) => setKeuze(e.target.value)}>
            <option value="">Kies...</option>
            {(kandidaten.length ? kandidaten : []).map((sp) => <option key={sp.id} value={sp.id}>{zonderFictief(sp.naam)} · {sp.club} (opdracht)</option>)}
            {data.spelers.filter((sp) => !kandidaten.includes(sp)).map((sp) => <option key={sp.id} value={sp.id}>{zonderFictief(sp.naam)} · {sp.club}</option>)}
            <option value="nieuw">+ nieuwe speler</option>
          </select>
          {gekozen === 'nieuw' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label" htmlFor="n-naam">Naam</label><input id="n-naam" className="veld" value={nieuweSpeler.naam} onChange={(e) => setNieuweSpeler({ ...nieuweSpeler, naam: e.target.value })} /></div>
              <div><label className="label" htmlFor="n-jaar">Geboortejaar</label><input id="n-jaar" inputMode="numeric" className="veld" value={nieuweSpeler.geboortejaar} onChange={(e) => setNieuweSpeler({ ...nieuweSpeler, geboortejaar: e.target.value.replace(/\D/g, '').slice(0, 4) })} /></div>
              <div><label className="label" htmlFor="n-club">Club</label><input id="n-club" className="veld" value={nieuweSpeler.club} onChange={(e) => setNieuweSpeler({ ...nieuweSpeler, club: e.target.value })} /></div>
              <div><label className="label" htmlFor="n-positie">Positie</label>
                <select id="n-positie" className="veld" value={nieuweSpeler.positie} onChange={(e) => setNieuweSpeler({ ...nieuweSpeler, positie: e.target.value })}>
                  <option value="">–</option>
                  {POSITIES.map((p) => <option key={p} value={p}>{hoofdletter(p)}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2"><span className="label">Voet</span><Keuze label="Voet" opties={['links', 'rechts', 'beide'] as const} waarde={nieuweSpeler.voet as 'links'} kies={(x) => setNieuweSpeler({ ...nieuweSpeler, voet: x })} /></div>
              <p className="text-xs text-gedempt sm:col-span-2">Snel aanmaken langs het veld. Contactgegevens en de rest van de spelerfiche vult u later aan in de fiche.</p>
              {dubbel.length > 0 && (
                <p role="alert" className="rounded-xl bg-geel/25 px-3 py-2 text-sm sm:col-span-2">
                  Bestaat al: {dubbel.map((d) => `${zonderFictief(d.naam)} (${d.club})`).join(', ')}.{' '}
                  <button type="button" className="font-semibold underline" onClick={() => setKeuze(dubbel[0].id)}>Die speler kiezen</button>
                </p>
              )}
            </div>
          )}
        </Kaart>
        <Kaart className="space-y-3" aria-label="Beoordeling">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="v-datum">Datum</label><input id="v-datum" type="date" className="veld" value={datum} onChange={(e) => setV({ ...v, datum: e.target.value })} /></div>
            <div><label className="label" htmlFor="v-context">Wedstrijd of tornooi</label><input id="v-context" className="veld" value={context} onChange={(e) => setV({ ...v, context: e.target.value })} /></div>
          </div>
          <p className="text-xs text-gedempt">Tegenover het niveau van de leeftijd: 1 = {SCHAAL_NAAM[1]}, 2 = {SCHAAL_NAAM[2]}, 3 = {SCHAAL_NAAM[3]}, 4 = {SCHAAL_NAAM[4]}.</p>
          {RUBRIEKEN.map((rb) => (
            <div key={rb} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold">{RUBRIEK_NAAM[rb]}</span>
              <Keuze label={RUBRIEK_NAAM[rb]} opties={[1, 2, 3, 4] as const} waarde={v.scores[rb] as 1} kies={(x) => setV({ ...v, scores: { ...v.scores, [rb]: x } })} />
            </div>
          ))}
          <div>
            <span className="label">Advies</span>
            <Keuze label="Advies" opties={ADVIEZEN} waarde={v.advies} kies={(x) => setV({ ...v, advies: x })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="v-sterk">Sterktes</label><textarea id="v-sterk" rows={2} className="veld" value={v.sterktes} onChange={(e) => setV({ ...v, sterktes: e.target.value })} /></div>
            <div><label className="label" htmlFor="v-werk">Werkpunten</label><textarea id="v-werk" rows={2} className="veld" value={v.werkpunten} onChange={(e) => setV({ ...v, werkpunten: e.target.value })} /></div>
          </div>
          {opdracht?.status === 'open' && (
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={afvinken} onChange={(e) => setAfvinken(e.target.checked)} /> Opdracht als uitgevoerd markeren</label>
          )}
        </Kaart>
        <Knop onClick={bewaar} disabled={actie.bezig} className="w-full py-3 sm:w-auto">Verslag opslaan</Knop>
      </div>
    </Vereist>
  )
}

// ---------------------------------------------------------- spelerfiche (sjabloon)

type FicheWaarden = Omit<ExterneSpeler, 'id' | 'door' | 'aangemaakt'>

function nieuweFiche(s: Sessie): FicheWaarden {
  return { ...LEGE_FICHE, naam: '', geboortejaar: null, club: '', positie: '', voet: '', status: 'volgen', notitie: '', verantwoordelijke: s.email }
}

/** Controle voor het bewaren; geeft de foutmelding of null */
function ficheFout(f: FicheWaarden): string | null {
  if (!f.naam.trim()) return 'Geef de naam van de speler.'
  if (f.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.contactEmail)) return 'Het e-mailadres van het contact klopt niet.'
  if (f.geboortedatum && f.geboortejaar && Number(f.geboortedatum.slice(0, 4)) !== f.geboortejaar) return 'Geboortedatum en geboortejaar komen niet overeen.'
  return null
}

/** Kolommen van de fiche; het parcours van dit seizoen neemt de huidige club en het niveau over */
const ficheVelden = (f: FicheWaarden, sj: number) => {
  const huidig = seizoenNaam(sj)
  const parcours = [...f.parcours.filter((p) => p.seizoen !== huidig), { ...LEEG_PARCOURS, ...f.parcours.find((p) => p.seizoen === huidig), seizoen: huidig, club: f.club.trim(), competitie: f.niveau.trim() }]
  const t = (x: string) => x.trim()
  return {
    Title: f.naam.trim(), Geboortejaar: f.geboortejaar ?? '', Club: f.nooitAangesloten ? '' : f.club.trim(), Positie: f.positie, Voet: f.voet, Notitie: f.notitie,
    Geslacht: f.geslacht, Geboortedatum: f.geboortedatum, Woonplaats: f.woonplaats.trim(), Niveau: f.niveau.trim(), Positie2: f.positie2, ClubContact: f.nooitAangesloten ? '' : f.clubContact.trim(), NooitAangesloten: f.nooitAangesloten, Bron: f.bron, BronInfo: f.bron === 'andere' ? f.bronInfo.trim() : '', DoelTeamId: f.doelTeamId,
    ContactNaam: f.contactNaam.trim(), ContactRelatie: f.contactRelatie, ContactTelefoon: f.contactTelefoon.trim(), ContactEmail: f.contactEmail.trim(), Toestemming: f.toestemming,
    Nationaliteit: t(f.nationaliteit), Adres: t(f.adres), Postcode: t(f.postcode),
    Parcours: JSON.stringify(leesParcours(parcours.map((p) => ({ ...p, club: t(p.club), competitie: t(p.competitie), trainer: t(p.trainer), coordinator: t(p.coordinator) }))).sort((a, b) => b.seizoen.localeCompare(a.seizoen))),
    WedstrijdenElite: f.wedstrijdenElite ?? '', WedstrijdenInterprov: f.wedstrijdenInterprov ?? '', SelectiesNationaal: f.selectiesNationaal ?? '', SelectiesProvinciaal: f.selectiesProvinciaal ?? '',
    Positie3: f.positie3, SchoolNaam: t(f.schoolNaam), SchoolGemeente: t(f.schoolGemeente), Onderwijsvorm: t(f.onderwijsvorm), Leerjaar: t(f.leerjaar), Richting: t(f.richting),
    Lengte: f.lengte ?? '', Gewicht: f.gewicht ?? '', Vma: f.vma ?? '',
  }
}


function FicheVelden({ f, zet, uit, dubbel }: { f: FicheWaarden; zet: (x: Partial<FicheWaarden>) => void; uit: boolean; dubbel?: ExterneSpeler[] }) {
  const s = useSessie()
  const teams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && t.actief)
  const sectie = 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3'
  const tekst = (id: string, label: string, k: keyof FicheWaarden, extra: Record<string, unknown> = {}) => (
    <div><label className="label" htmlFor={id}>{label}</label><input id={id} className="veld" disabled={uit} value={String(f[k] ?? '')} onChange={(e) => zet({ [k]: e.target.value } as Partial<FicheWaarden>)} {...extra} /></div>
  )
  const keuzeLijst = (id: string, label: string, k: 'positie' | 'positie2' | 'positie3') => (
    <div><label className="label" htmlFor={id}>{label}</label>
      <select id={id} className="veld" disabled={uit} value={f[k]} onChange={(e) => zet({ [k]: e.target.value })}>
        <option value="">–</option>
        {[...new Set([...POSITIES, f[k]].filter(Boolean))].map((p) => <option key={p} value={p}>{hoofdletter(p)}</option>)}
      </select>
    </div>
  )
  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="mb-2 font-semibold">Speler</legend>
        <div className={sectie}>
          {tekst('f-naam', 'Naam', 'naam')}
          <div><label className="label" htmlFor="f-geslacht">Man of Vrouw</label>
            <select id="f-geslacht" className="veld" disabled={uit} value={f.geslacht} onChange={(e) => zet({ geslacht: e.target.value as FicheWaarden['geslacht'] })}>
              <option value="">–</option><option value="jongen">Man</option><option value="meisje">Vrouw</option>
            </select>
          </div>
          <div><label className="label" htmlFor="f-jaar">Geboortejaar</label><input id="f-jaar" inputMode="numeric" className="veld" disabled={uit} value={f.geboortejaar ?? ''} onChange={(e) => zet({ geboortejaar: Number(e.target.value.replace(/\D/g, '').slice(0, 4)) || null })} /></div>
          <div><label className="label" htmlFor="f-gebdatum">Geboortedatum (optioneel)</label><input id="f-gebdatum" type="date" className="veld" disabled={uit} value={f.geboortedatum} onChange={(e) => zet({ geboortedatum: e.target.value, geboortejaar: f.geboortejaar ?? (Number(e.target.value.slice(0, 4)) || null) })} /></div>
          {tekst('f-nationaliteit', 'Nationaliteit', 'nationaliteit')}
          {tekst('f-woonplaats', 'Woonplaats (gemeente)', 'woonplaats')}
        </div>
        {dubbel && dubbel.length > 0 && (
          <p role="alert" className="mt-2 rounded-xl bg-geel/25 px-3 py-2 text-sm">
            Bestaat al: {dubbel.map((d) => <Link key={d.id} to={`/scouting/speler/${d.id}`} className="font-semibold underline">{zonderFictief(d.naam)} ({d.club})</Link>)}
          </p>
        )}
      </fieldset>
      <fieldset>
        <legend className="mb-2 font-semibold">Sportief</legend>
        <div className={sectie}>
          {keuzeLijst('f-positie', 'Positie', 'positie')}
          {keuzeLijst('f-positie2', 'Tweede positie', 'positie2')}
          {keuzeLijst('f-positie3', 'Derde positie', 'positie3')}
          <div><span className="label">Voet</span><Keuze label="Voet" opties={['links', 'rechts', 'beide'] as const} waarde={f.voet || undefined} kies={(x) => zet({ voet: x })} uit={uit} /></div>
          <div><label className="label" htmlFor="f-bron">Hoe bij ons terechtgekomen</label>
            <select id="f-bron" className="veld" disabled={uit} value={f.bron} onChange={(e) => zet({ bron: e.target.value })}>
              <option value="">–</option>
              {[...new Set([...BRONNEN, f.bron].filter(Boolean))].map((b) => <option key={b} value={b}>{hoofdletter(b)}</option>)}
            </select>
          </div>
          <div><label className="label" htmlFor="f-team">Testen of spelen bij</label>
            <select id="f-team" className="veld" disabled={uit} value={f.doelTeamId} onChange={(e) => zet({ doelTeamId: e.target.value })}>
              <option value="">–</option>
              {teams.map((t) => <option key={t.id} value={t.id}>{hoofdletter(String(t.naam))}</option>)}
            </select>
          </div>
          {f.bron === 'andere' && (
            <div className="sm:col-span-full"><label className="label" htmlFor="f-bron-info">Hoe precies? (toelichting bij Andere)</label>
              <textarea id="f-bron-info" rows={2} className="veld" disabled={uit} placeholder="bv. gezien op een jeugdtornooi in Kortrijk, via een kennis van de club, ..." value={f.bronInfo} onChange={(e) => zet({ bronInfo: e.target.value })} />
            </div>
          )}
        </div>
      </fieldset>
      <fieldset aria-label="Huidige club">
        <legend className="mb-2 font-semibold">Huidige club</legend>
        <label className="mb-3 flex items-center gap-2 text-sm">
          <input type="checkbox" disabled={uit} checked={f.nooitAangesloten} onChange={(e) => zet({ nooitAangesloten: e.target.checked, ...(e.target.checked ? { club: '', clubContact: '' } : {}) })} />
          Nog nooit aangesloten in clubverband
        </label>
        {!f.nooitAangesloten && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="f-club">Huidige club</label><input id="f-club" className="veld" disabled={uit} value={f.club} onChange={(e) => zet({ club: e.target.value })} /></div>
            <div><label className="label" htmlFor="f-clubcontact">Contact huidige club</label><input id="f-clubcontact" className="veld" disabled={uit} placeholder="bv. naam en telefoon van de jeugdcoördinator" value={f.clubContact} onChange={(e) => zet({ clubContact: e.target.value })} /></div>
          </div>
        )}
      </fieldset>
      <fieldset aria-label="Contactgegevens">
        <legend className="mb-2 font-semibold">Contactgegevens</legend>
        <div className={sectie}>
          {tekst('f-contact', 'Naam en voornaam mama of papa', 'contactNaam')}
          {tekst('f-telefoon', 'GSM mama of papa', 'contactTelefoon', { inputMode: 'tel' })}
          {tekst('f-email', 'E-mailadres mama of papa', 'contactEmail', { inputMode: 'email', type: 'email' })}
        </div>
      </fieldset>
      <div><label className="label" htmlFor="f-notitie">Notitie</label><textarea id="f-notitie" rows={2} className="veld" disabled={uit} value={f.notitie} onChange={(e) => zet({ notitie: e.target.value })} /></div>
      <p className="text-xs text-gedempt">Geen blessures of andere medische info in de spelerfiche: die horen pas na de aansluiting in Medisch, bij het medisch team.</p>
    </div>
  )
}

export function NieuweFiche() {
  const s = useSessie()
  const r = useScoutRecht()
  const nav = useNavigate()
  const actie = useActie()
  const { data } = useLaden(() => laad(s, r), [s])
  const [f, setF] = useState<FicheWaarden>(() => nieuweFiche(s))
  const zet = (x: Partial<FicheWaarden>) => setF({ ...f, ...x })
  if (!data) return <Vereist ok={r.heeft('A')}><Laden /></Vereist>
  const dubbel = f.naam.trim() ? mogelijkDubbel({ naam: f.naam, geboortejaar: f.geboortejaar }, data.spelers) : []
  const mensen = [...new Map([...data.scouts, ...data.coordinatoren, { email: s.email, naam: data.naamVan(s.email) }].map((x) => [x.email.toLowerCase(), x])).values()]

  function bewaar() {
    void actie.voer(async () => {
      const fout = ficheFout(f)
      if (fout) throw new Error(fout)
      const nu = vandaag()
      const lijn = metGebeurtenis([], { datum: nu, soort: 'fase', tekst: `Fiche aangemaakt in fase "${FASE_NAAM[f.fase]}".`, door: s.email })
      const sp = await s.repo.maak('scoutspelers', {
        ...ficheVelden(f, startjaar(s)), Status: isCoordinator(r) ? f.status : 'volgen', Door: s.email, Aangemaakt: nu,
        Fase: f.fase, Stand: f.stand, VolgendeActie: f.volgendeActie, VolgendeDatum: f.volgendeDatum, Verantwoordelijke: f.verantwoordelijke, Tijdlijn: JSON.stringify(lijn), Reden: '', PersoonId: '', Gewijzigd: nu,
      })
      nav(`/scouting/speler/${sp.id}`, { state: { melding: 'Spelerfiche aangemaakt.' } })
    })
  }

  return (
    <Vereist ok={r.heeft('A')}>
      <Link to="/scouting" className="text-sm text-gedempt hover:text-rood">← Scouting en rekrutering</Link>
      <h1 className="mt-1 mb-1 font-kop text-4xl leading-none font-extrabold md:text-[44px]">Nieuwe spelerfiche</h1>
      <p className="mb-4 text-sm text-gedempt">Alles in één keer: speler, sportief, contact en de eerste stap in de opvolging. Wat u nog niet weet, vult u later aan.</p>
      <Melding fout={actie.fout} />
      <div className="max-w-5xl space-y-4">
        <Kaart aria-label="Spelerfiche"><FicheVelden f={f} zet={zet} uit={false} dubbel={dubbel} /></Kaart>
        <Kaart aria-label="Opvolging" className="space-y-3">
          <h2 className="font-semibold">Opvolging</h2>
          <div><span className="label">Waar staan we</span>
            <Keuze label="Fase" opties={LIJN.filter((x) => isCoordinator(r) || !['aanbod', 'akkoord'].includes(x))} waarde={f.fase} kies={(x) => zet({ fase: x })} naam={(x) => FASE_NAAM[x]} />
          </div>
          {isCoordinator(r) && <div><span className="label">Interesse</span><Keuze label="Status speler" opties={SPELER_STATUSSEN} waarde={f.status} kies={(x) => zet({ status: x })} /></div>}
          <div className="grid gap-3 sm:grid-cols-[1fr_170px_220px]">
            <div><label className="label" htmlFor="o-actie">Volgende actie</label><input id="o-actie" className="veld" placeholder="bv. ouders bellen voor een testtraining" value={f.volgendeActie} onChange={(e) => zet({ volgendeActie: e.target.value })} /></div>
            <div><label className="label" htmlFor="o-datum">Tegen</label><input id="o-datum" type="date" className="veld" value={f.volgendeDatum} onChange={(e) => zet({ volgendeDatum: e.target.value })} /></div>
            <div><label className="label" htmlFor="o-wie">Wie</label>
              <select id="o-wie" className="veld" value={f.verantwoordelijke} onChange={(e) => zet({ verantwoordelijke: e.target.value })}>
                {mensen.map((x) => <option key={x.email} value={x.email}>{hoofdletter(String(x.naam))}</option>)}
              </select>
            </div>
          </div>
          <div><label className="label" htmlFor="o-stand">Stand van zaken</label><textarea id="o-stand" rows={3} className="veld" value={f.stand} onChange={(e) => zet({ stand: e.target.value })} /></div>
        </Kaart>
        <Knop onClick={bewaar} disabled={actie.bezig} className="w-full py-3 sm:w-auto">Fiche aanmaken</Knop>
      </div>
    </Vereist>
  )
}

// ---------------------------------------------------------- fiche van een speler

export function ScoutingImport() {
  const s = useSessie()
  const r = useScoutRecht()
  const nav = useNavigate()
  const actie = useActie()
  const { data } = useLaden(() => laad(s, r), [s])
  const [bestand, setBestand] = useState<{ naam: string; bladen: { naam: string; data: unknown[][] }[] } | null>(null)
  const [blad, setBlad] = useState(0)
  const [koppeling, setKoppeling] = useState<Koppeling | null>(null)
  const [koppelOpen, setKoppelOpen] = useState(false)
  const [groep, setGroep] = useState('')
  const [uit, setUit] = useState<Set<number>>(new Set())

  async function lees(f: File | undefined) {
    if (!f) return
    actie.setFout(null)
    setBestand(null)
    try {
      let bladen: { naam: string; data: unknown[][] }[]
      if (/\.xlsx$/i.test(f.name)) {
        const { default: leesXlsx } = await import('read-excel-file/browser')
        bladen = (await leesXlsx(f)).map((b) => ({ naam: b.sheet, data: b.data as unknown[][] }))
      } else if (/\.(csv|txt)$/i.test(f.name)) {
        const { default: Papa } = await import('papaparse')
        const bytes = new Uint8Array(await f.arrayBuffer())
        const utf = new TextDecoder('utf-8').decode(bytes)
        bladen = [{ naam: f.name, data: Papa.parse<string[]>(utf.includes('\uFFFD') ? new TextDecoder('windows-1252').decode(bytes) : utf, { skipEmptyLines: true }).data }]
      } else throw new Error('Kies een Excel- (.xlsx) of CSV-bestand.')
      bladen = bladen.filter((b) => b.data.some((r) => r.some((c) => String(c ?? '').trim())))
      if (!bladen.length) throw new Error('Het bestand is leeg.')
      const i = Math.max(0, bladen.findIndex((b) => raadKoppeling(b.data)))
      setBestand({ naam: f.name, bladen })
      setBlad(i)
      setKoppeling(raadKoppeling(bladen[i].data))
      setKoppelOpen(!raadKoppeling(bladen[i].data))
      setGroep('')
      setUit(new Set())
    } catch (e) {
      actie.setFout(`Bestand kon niet gelezen worden: ${(e as Error).message}`)
    }
  }

  function kiesBlad(i: number) {
    setBlad(i)
    setKoppeling(raadKoppeling(bestand!.bladen[i].data))
    setUit(new Set())
  }
  function kiesKop(kop: number) {
    const rij = bestand!.bladen[blad].data[kop] ?? []
    setKoppeling({ kop, kolommen: zoekKolommen(rij.map((c) => String(c ?? ''))) })
    setUit(new Set())
  }
  function kiesKolom(veld: string, i: number) {
    const k = { ...(koppeling?.kolommen ?? {}) }
    for (const [v, j] of Object.entries(k)) if (j === i) delete k[v]
    if (i >= 0) k[veld] = i
    else delete k[veld]
    setKoppeling({ kop: koppeling?.kop ?? 0, kolommen: k })
    setUit(new Set())
  }

  if (!data) return <Vereist ok={r.heeft('A')}><Laden /></Vereist>
  const tabel = bestand?.bladen[blad]?.data ?? []
  const lezing = bestand ? leesScoutLijst(tabel, koppeling ?? { kop: 0, kolommen: {} }) : null
  const groepen = [...new Set((lezing?.rijen ?? []).map((x) => x.groep).filter(Boolean))]
  const gelezen = bestand && lezing?.rijen.length ? { bestand: bestand.naam, rijen: lezing.rijen.filter((x) => !groep || x.groep === groep), herkend: lezing.herkend } : null
  const kopRij = (tabel[koppeling?.kop ?? 0] ?? []).map((c) => String(c ?? '').trim())
  const kolomNaam = (i: number) => kopRij[i] || `Kolom ${i + 1}`
  const breedte = Math.max(0, ...tabel.slice(0, 30).map((r) => r.length))
  const dubbel = gelezen ? dubbels(gelezen.rijen, data.spelers) : new Map<number, string>()
  const kiesbaar = (x: ScoutRij) => !x.fout && !dubbel.has(x.rij)
  const gekozen = (gelezen?.rijen ?? []).filter((x) => kiesbaar(x) && !uit.has(x.rij))

  function importeer() {
    void actie.voer(async () => {
      if (!r.heeft('A')) throw new Error('U mag geen spelerfiches aanmaken.')
      const nu = vandaag()
      for (const x of gekozen) {
        const f: FicheWaarden = {
          ...nieuweFiche(s),
          naam: x.naam, geboortejaar: x.geboortejaar, geboortedatum: x.geboortedatum, geslacht: x.geslacht, club: x.club, niveau: x.niveau,
          positie: x.positie, positie2: x.positie2, voet: x.voet, woonplaats: x.woonplaats, nationaliteit: x.nationaliteit, lengte: x.lengte, gewicht: x.gewicht,
          contactNaam: x.contactNaam, contactTelefoon: x.contactTelefoon, contactEmail: x.contactEmail, notitie: x.notitie,
        }
        const lijn = metGebeurtenis([], { datum: nu, soort: 'fase', tekst: `Fiche aangemaakt via import (${gelezen!.bestand}, regel ${x.rij}).`, door: s.email })
        await s.repo.maak('scoutspelers', {
          ...ficheVelden(f, startjaar(s)), Status: 'volgen', Door: s.email, Aangemaakt: nu,
          Fase: 'gespot', Stand: '', VolgendeActie: '', VolgendeDatum: '', Verantwoordelijke: s.email, Tijdlijn: JSON.stringify(lijn), Reden: '', PersoonId: '', Gewijzigd: nu,
        })
      }
      nav('/scouting', { state: { melding: `${gekozen.length} spelerfiche(s) aangemaakt via import.` } })
    })
  }

  return (
    <Vereist ok={r.heeft('A')}>
      <Link to="/scouting" className="text-sm text-gedempt hover:text-rood">← Scouting en rekrutering</Link>
      <h1 className="mt-1 mb-1 font-kop text-4xl leading-none font-extrabold md:text-[44px]">Spelers importeren</h1>
      <p className="mb-4 max-w-3xl text-sm text-gedempt">
        Maak spelerfiches aan vanuit een Excel- of CSV-lijst: één speler per regel, met bovenaan een kopregel. Herkende kolommen: naam (of voornaam en achternaam),
        geboortedatum of geboortejaar, geslacht, club, niveau, positie, positie 2, voet, woonplaats, nationaliteit, lengte, gewicht, contact (naam, gsm en e-mail van mama of papa) en opmerkingen.
        U ziet eerst een voorbeeld; spelers die al in scouting staan (zelfde naam en geboortejaar) worden overgeslagen. Nieuwe fiches starten in de fase <em>Gespot</em> met status <em>volgen</em>.
      </p>
      <Melding fout={actie.fout} />
      <Kaart className="max-w-5xl space-y-3">
        <div className="max-w-md">
          <label className="label" htmlFor="si-bestand">Bestand (.xlsx of .csv)</label>
          <input id="si-bestand" type="file" accept=".xlsx,.csv,.txt" className="veld" onChange={(e) => void lees(e.target.files?.[0])} />
        </div>
        <p className="text-xs text-gedempt">Geen blessures of andere medische info importeren. Persoonsgegevens van echte spelers en ouders pas na de DPIA en met de nodige toestemming.</p>
        {bestand && (
          <details open={koppelOpen || !gelezen} onToggle={(e) => setKoppelOpen(e.currentTarget.open)} className="rounded-xl border border-rand p-3">
            <summary className="cursor-pointer text-sm font-semibold">Kolommen koppelen {gelezen ? <span className="font-normal text-gedempt">(automatisch herkend, hier aan te passen)</span> : <span className="font-normal text-rood">(kies zelf de kopregel en minstens de kolom met de naam)</span>}</summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {bestand.bladen.length > 1 && (
                <div>
                  <label className="label" htmlFor="si-blad">Werkblad</label>
                  <select id="si-blad" className="veld" value={blad} onChange={(e) => kiesBlad(Number(e.target.value))}>
                    {bestand.bladen.map((b, i) => <option key={i} value={i}>{b.naam}</option>)}
                  </select>
                </div>
              )}
              <div className="sm:col-span-2">
                <label className="label" htmlFor="si-kop">Regel met de kolomnamen</label>
                <select id="si-kop" className="veld" value={koppeling?.kop ?? 0} onChange={(e) => kiesKop(Number(e.target.value))}>
                  {tabel.slice(0, 30).map((r, i) => (
                    <option key={i} value={i}>Regel {i + 1}: {r.map((c) => String(c ?? '').trim()).filter(Boolean).slice(0, 6).join(' | ').slice(0, 90) || '(leeg)'}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="mt-3 grid gap-x-3 gap-y-2 sm:grid-cols-2 lg:grid-cols-4">
              {Object.entries(SCOUT_VELDEN).map(([veld, label]) => (
                <div key={veld}>
                  <label className="label" htmlFor={`si-${veld}`}>{label}</label>
                  <select id={`si-${veld}`} className="veld" value={koppeling?.kolommen[veld] ?? -1} onChange={(e) => kiesKolom(veld, Number(e.target.value))}>
                    <option value={-1}>niet inlezen</option>
                    {Array.from({ length: breedte }, (_, i) => <option key={i} value={i}>{kolomNaam(i)}</option>)}
                  </select>
                </div>
              ))}
            </div>
          </details>
        )}
        {bestand && !gelezen && lezing?.fouten[0] && <p className="text-sm text-rood">{lezing.fouten[0]}</p>}
        {gelezen && (
          <>
            <p className="text-sm text-gedempt">
              Gelezen: {gelezen.bestand} · {lezing?.rijen.length} spelers · herkende kolommen: {Object.values(gelezen.herkend).join(', ')}. Straat en huisnummer worden niet ingelezen; van de postcode en gemeente enkel de gemeente.
            </p>
            {groepen.length > 1 && (
              <div className="max-w-sm">
                <label className="label" htmlFor="si-groep">Groep in de lijst</label>
                <select id="si-groep" className="veld" value={groep} onChange={(e) => { setGroep(e.target.value); setUit(new Set()) }}>
                  <option value="">Alle groepen</option>
                  {groepen.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm" aria-label="Voorbeeld import">
                <thead className="text-xs text-gedempt">
                  <tr><th className="p-2">Aanmaken</th><th className="p-2">Regel</th><th className="p-2">Naam</th><th className="p-2">Geboren</th><th className="p-2">Club</th><th className="p-2">Positie</th><th className="p-2">Groep</th><th className="p-2">Opmerking</th></tr>
                </thead>
                <tbody>
                  {gelezen.rijen.map((x) => (
                    <tr key={x.rij} className={cn('border-t border-rand', !kiesbaar(x) && 'text-gedempt')}>
                      <td className="p-2">
                        <input
                          type="checkbox"
                          aria-label={`${x.naam || `Regel ${x.rij}`} aanmaken`}
                          disabled={!kiesbaar(x)}
                          checked={kiesbaar(x) && !uit.has(x.rij)}
                          onChange={(e) => setUit((u) => { const n = new Set(u); if (e.target.checked) n.delete(x.rij); else n.add(x.rij); return n })}
                        />
                      </td>
                      <td className="p-2">{x.rij}</td>
                      <td className="p-2 font-medium">{x.naam || '-'}</td>
                      <td className="p-2 whitespace-nowrap">{x.geboortedatum ? datumNl(x.geboortedatum) : x.geboortejaar ?? ''}</td>
                      <td className="p-2">{x.club}</td>
                      <td className="p-2">{x.positie}</td>
                      <td className="p-2 text-xs">{x.groep}</td>
                      <td className="p-2">
                        {x.fout ? <Badge kleur="rood">{x.fout}</Badge> : dubbel.has(x.rij) ? <Badge kleur="geel">{dubbel.get(x.rij)}</Badge> : <Badge kleur="groen">nieuw</Badge>}
                        {!x.fout && x.letOp.map((l) => <div key={l} className="mt-1 text-xs text-yellow-800 dark:text-geel">{l}</div>)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Knop disabled={!gekozen.length || actie.bezig} onClick={importeer}>{gekozen.length} spelerfiche(s) aanmaken</Knop>
          </>
        )}
      </Kaart>
    </Vereist>
  )
}

export function ScoutDossier() {
  const { id } = useParams()
  const s = useSessie()
  const r = useScoutRecht()
  const nav = useNavigate()
  const { data, fout, herlaad } = useLaden(() => laad(s, r), [s])
  const actie = useActie()
  const melding = (useLocation().state as { melding?: string } | null)?.melding
  const [concept, setConcept] = useState<ExterneSpeler | null>(null)
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const origineel = data.spelers.find((x) => x.id === id)
  if (!origineel) return <p className="text-sm text-rood">Fiche niet gevonden of geen toegang.</p>
  const sp = concept ?? origineel
  const coord = isCoordinator(r)
  const magWijzigen = magSpelerWijzigen(origineel, r) || coord

  function opslaan() {
    void actie.voer(async () => {
      const f = ficheFout(sp)
      if (f) throw new Error(f)
      const velden: Record<string, unknown> = ficheVelden(sp, startjaar(s))
      if (coord) velden.Status = sp.status
      await s.repo.wijzig('scoutspelers', sp.id, velden)
      // de testtrainingen die nog komen, tonen de nieuwe gegevens aan de trainers
      for (const t of data!.alleTests.filter((x) => x.spelerId === sp.id && x.status === 'gepland'))
        await s.repo.wijzig('testtrainingen', t.id, { Title: sp.naam.trim(), Geboortejaar: sp.geboortejaar ?? '', Positie: sp.positie, Club: sp.club })
      setConcept(null)
      herlaad()
      return 'Fiche opgeslagen.'
    })
  }
  function verwijderDossier() {
    if (!window.confirm(`De fiche van ${zonderFictief(sp.naam)} met alle verslagen, testtrainingen en feedback verwijderen?`)) return
    void actie.voer(async () => {
      await verwijderFiche(s, data!, sp)
      nav('/scouting')
    })
  }

  return (
    <Vereist ok={r.heeft('B')}>
      <Link to="/scouting" className="niet-afdrukken text-sm text-gedempt hover:text-rood">← Scouting en rekrutering</Link>
      <div className="mt-1 mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-kop text-4xl leading-none font-extrabold md:text-[44px]">{zonderFictief(origineel.naam)}</h1>
          <p className="mt-1.5 text-sm text-gedempt">
            {[origineel.club, origineel.niveau, categorie(origineel.geboortejaar, startjaar(s)), origineel.positie, origineel.voet && `${origineel.voet} voet`].filter(Boolean).join(' · ')}
          </p>
        </div>
        <span className="niet-afdrukken flex flex-wrap items-center gap-2">
          <Badge kleur={STATUS_KLEUR[origineel.status]}>{origineel.status}</Badge>
          <Knop variant="secundair" onClick={() => window.print()}>Fiche afdrukken</Knop>
          {r.heeft('A') && <Link to={`/scouting/verslag?speler=${sp.id}`} className="rounded-xl bg-rood px-3 py-2 text-sm font-semibold text-white hover:bg-rood-donker">Verslag toevoegen</Link>}
        </span>
      </div>
      <Melding ok={actie.ok ?? (actie.fout ? null : melding)} fout={actie.fout} />
      <Opvolging data={data} sp={origineel} herlaad={herlaad} />
      <Testtrainingen data={data} sp={origineel} herlaad={herlaad} />
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Kaart className="space-y-4" aria-label="Gegevens">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Spelerfiche</h2>
            {coord && <Keuze label="Status speler" opties={SPELER_STATUSSEN} waarde={sp.status} kies={(x) => setConcept({ ...sp, status: x })} />}
          </div>
          <FicheVelden f={sp} zet={(x) => setConcept({ ...sp, ...x })} uit={!magWijzigen} />
          {magWijzigen && (
            <div className="niet-afdrukken flex flex-wrap gap-2">
              <Knop onClick={opslaan} disabled={actie.bezig || !concept}>Fiche opslaan</Knop>
              {r.heeft('V') && <Knop variant="gevaar" onClick={verwijderDossier} disabled={actie.bezig}>Dossier verwijderen</Knop>}
            </div>
          )}
          <p className="text-xs text-gedempt">Aangemaakt op {datumNl(origineel.aangemaakt)} door {data.naamVan(origineel.door)}.</p>
        </Kaart>
        <Verslagen data={data} sp={origineel} herlaad={herlaad} />
      </div>
    </Vereist>
  )
}

function Opvolging({ data, sp, herlaad }: { data: Data; sp: ExterneSpeler; herlaad: () => void }) {
  const s = useSessie()
  const r = useScoutRecht()
  const actie = useActie()
  const coord = isCoordinator(r)
  const mag = magSpelerWijzigen(sp, r) || coord
  const [o, setO] = useState<{ stand: string; volgendeActie: string; volgendeDatum: string; verantwoordelijke: string } | null>(null)
  const [stoppen, setStoppen] = useState<string | null>(null)
  const [g, setG] = useState<{ soort: GebeurtenisSoort; tekst: string }>({ soort: 'telefoon', tekst: '' })
  const w = o ?? { stand: sp.stand, volgendeActie: sp.volgendeActie, volgendeDatum: sp.volgendeDatum, verantwoordelijke: sp.verantwoordelijke || sp.door }
  const mensen = [...new Map([...data.scouts, ...data.coordinatoren, { email: w.verantwoordelijke, naam: data.naamVan(w.verantwoordelijke) }].filter((x) => x.email).map((x) => [x.email.toLowerCase(), x])).values()]
  const persoon = sp.persoonId
  const dag = vandaag()
  const bewaar = (velden: Record<string, unknown>, ok: string) =>
    actie.voer(async () => {
      await s.repo.wijzig('scoutspelers', sp.id, velden)
      herlaad()
      return ok
    })

  function naarFase(f: Fase, reden = '') {
    const fout = faseWissel(sp, f, r, reden)
    if (fout) return actie.setFout(fout)
    const tekst = `Naar fase "${FASE_NAAM[f]}".${reden ? ` Reden: ${reden.trim()}` : ''}`
    const velden: Record<string, unknown> = { Fase: f, Gewijzigd: dag, Tijdlijn: JSON.stringify(metGebeurtenis(sp.tijdlijn, { datum: dag, soort: 'fase', tekst, door: s.email })) }
    if (f === 'gestopt') Object.assign(velden, { Reden: reden.trim(), Status: 'niet weerhouden' })
    void bewaar(velden, `Fase: ${FASE_NAAM[f]}.`).then(() => setStoppen(null))
  }
  function opgebeld() {
    const tekst = g.tekst.trim() ? `Opgebeld: ${g.tekst.trim()}` : 'Opgebeld.'
    const velden: Record<string, unknown> = { Tijdlijn: JSON.stringify(metGebeurtenis(sp.tijdlijn, { datum: dag, soort: 'telefoon', tekst, door: s.email })) }
    if (sp.fase === 'gespot' || sp.fase === 'op te bellen') Object.assign(velden, { Fase: 'opgebeld', Gewijzigd: dag })
    void bewaar(velden, 'Telefoontje genoteerd.').then(() => setG({ ...g, tekst: '' }))
  }
  function gebeurtenis() {
    if (!g.tekst.trim()) return actie.setFout('Schrijf kort wat er gebeurde.')
    void bewaar({ Tijdlijn: JSON.stringify(metGebeurtenis(sp.tijdlijn, { datum: dag, soort: g.soort, tekst: g.tekst.trim(), door: s.email })) }, 'Toegevoegd aan de tijdlijn.').then(() => setG({ ...g, tekst: '' }))
  }
  function opvolgingOpslaan() {
    void bewaar({ Stand: w.stand, VolgendeActie: w.volgendeActie.trim(), VolgendeDatum: w.volgendeDatum, Verantwoordelijke: w.verantwoordelijke }, 'Opvolging opgeslagen.').then(() => setO(null))
  }
  function aansluiten() {
    void actie.voer(async () => {
      const { voornaam, achternaam } = splitsNaam(zonderFictief(sp.naam))
      const p = await s.repo.maak('personen', { Title: `${voornaam} ${achternaam}`, Voornaam: voornaam, Achternaam: achternaam, Geboortedatum: sp.geboortedatum, Email: '', Telefoon: '', Gearchiveerd: false, ...ficheNaarVelden(ficheUitScouting(sp)) })
      await s.repo.wijzig('scoutspelers', sp.id, { PersoonId: p.id, Tijdlijn: JSON.stringify(metGebeurtenis(sp.tijdlijn, { datum: dag, soort: 'fase', tekst: 'Aangesloten in Spelersbeheer.', door: s.email })) })
      herlaad()
      return 'Speler aangemaakt in Spelersbeheer, met de gegevens van de spelerfiche. Zet de speler daar in een team (lijst Zonder team).'
    })
  }

  return (
    <Kaart className="mb-4 space-y-4" aria-label="Tijdlijn">
      <Melding ok={actie.ok} fout={actie.fout} />
      <div>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold">Tijdlijn</h2>
          {sp.fase === 'gestopt' && <span className="text-sm text-rood">Gestopt{sp.reden && `: ${sp.reden}`}</span>}
        </div>
        <div role="radiogroup" aria-label="Fase" className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 xl:grid-cols-8">
          {FASES.map((f, i) => {
            const huidig = sp.fase === f
            const voorbij = sp.fase !== 'gestopt' && LIJN.indexOf(sp.fase) > i
            return (
              <button key={f} type="button" role="radio" aria-checked={huidig} disabled={!mag || actie.bezig || huidig}
                onClick={() => (f === 'gestopt' ? setStoppen('') : naarFase(f))}
                className={cn('rounded-xl border px-2 py-2 text-left text-xs font-semibold disabled:cursor-default',
                  huidig ? (f === 'gestopt' ? 'border-rood bg-rood text-white' : 'border-inkt bg-inkt text-white') : voorbij ? 'border-inkt/30 bg-inkt/5' : 'border-rand bg-kaart hover:border-inkt',
                  f === 'gestopt' && !huidig && 'text-rood')}>
                <span className="block text-[10px] font-normal opacity-70">{f === 'gestopt' ? '×' : `${i + 1}`}{(f === 'aanbod' || f === 'akkoord') && ' · TVJO/hoofdscout'}</span>
                {FASE_NAAM[f]}
              </button>
            )
          })}
        </div>
        {stoppen !== null && (
          <div className="mt-3 flex flex-wrap items-end gap-2 rounded-xl border border-rood/40 p-3">
            <div className="min-w-60 flex-1"><label className="label" htmlFor="o-reden">Waarom stopt de opvolging?</label><input id="o-reden" className="veld" value={stoppen} onChange={(e) => setStoppen(e.target.value)} /></div>
            <Knop variant="gevaar" onClick={() => naarFase('gestopt', stoppen)} disabled={actie.bezig}>Opvolging stoppen</Knop>
            <Knop variant="secundair" onClick={() => setStoppen(null)}>Annuleren</Knop>
          </div>
        )}
        {sp.fase === 'akkoord' && (
          <div className="mt-3 rounded-xl bg-emerald-500/10 p-3 text-sm">
            {persoon ? (
              <span>Aangesloten: <Link to={`/spelers/${persoon}`} className="font-semibold text-rood">{zonderFictief(sp.naam)} in Spelersbeheer</Link></span>
            ) : s.heeftErgens('spelers', 'A') ? (
              <Knop onClick={aansluiten} disabled={actie.bezig}>Aansluiten in Spelersbeheer</Knop>
            ) : <span>Akkoord. De clubadministratie maakt de speler aan in Spelersbeheer.</span>}
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <div><label className="label" htmlFor="o-stand">Stand van zaken</label><textarea id="o-stand" rows={4} className="veld" disabled={!mag} placeholder="Vrij in te vullen: wat is er afgesproken, waar wachten we op?" value={w.stand} onChange={(e) => setO({ ...w, stand: e.target.value })} /></div>
          <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
            <div><label className="label" htmlFor="o-actie">Volgende actie</label><input id="o-actie" className="veld" disabled={!mag} value={w.volgendeActie} onChange={(e) => setO({ ...w, volgendeActie: e.target.value })} /></div>
            <div><label className="label" htmlFor="o-datum">Tegen</label><input id="o-datum" type="date" className="veld" disabled={!mag} value={w.volgendeDatum} onChange={(e) => setO({ ...w, volgendeDatum: e.target.value })} /></div>
          </div>
          {sp.volgendeDatum && sp.volgendeDatum < dag && sp.fase !== 'gestopt' && <p className="text-sm font-semibold text-rood">De volgende actie is te laat.</p>}
          <div><label className="label" htmlFor="o-wie">Wie</label>
            <select id="o-wie" className="veld" disabled={!mag} value={w.verantwoordelijke} onChange={(e) => setO({ ...w, verantwoordelijke: e.target.value })}>
              {mensen.map((x) => <option key={x.email} value={x.email}>{hoofdletter(String(x.naam))}</option>)}
            </select>
          </div>
          {mag && <Knop variant="secundair" onClick={opvolgingOpslaan} disabled={actie.bezig || !o}>Opvolging opslaan</Knop>}
        </div>
        <div>
          {mag && (
            <div className="mb-3 space-y-2 rounded-xl border border-rand p-3">
              <div className="flex flex-wrap gap-2">
                <select aria-label="Soort" className="veld w-auto!" value={g.soort} onChange={(e) => setG({ ...g, soort: e.target.value as GebeurtenisSoort })}>
                  {GEBEURTENIS_SOORTEN.filter((x) => x !== 'fase' && x !== 'testtraining').map((x) => <option key={x} value={x}>{hoofdletter(x)}</option>)}
                </select>
                <input aria-label="Wat gebeurde er" placeholder="Wat gebeurde er?" className="veld min-w-48 flex-1" value={g.tekst} onChange={(e) => setG({ ...g, tekst: e.target.value })} />
              </div>
              <div className="flex flex-wrap gap-2">
                <Knop onClick={opgebeld} disabled={actie.bezig}>Opgebeld</Knop>
                <Knop variant="secundair" onClick={gebeurtenis} disabled={actie.bezig}>Toevoegen</Knop>
                {sp.contactTelefoon && <a href={`tel:${sp.contactTelefoon.replace(/\s/g, '')}`} className="rounded-xl border border-rand px-3 py-2 text-sm font-semibold hover:border-inkt">Bel {sp.contactNaam || sp.contactTelefoon}</a>}
              </div>
            </div>
          )}
          {sp.tijdlijn.length === 0 ? <p className="text-sm text-gedempt">Nog niets in de tijdlijn.</p> : (
            <ol className="max-h-80 space-y-2 overflow-y-auto border-l-2 border-rand pl-4" aria-label="Gebeurtenissen">
              {sp.tijdlijn.map((x) => (
                <li key={x.id} className="relative text-sm">
                  <span className={cn('absolute top-1.5 -left-[21px] size-2.5 rounded-full', x.soort === 'fase' ? 'bg-rood' : x.soort === 'testtraining' ? 'bg-inkt' : 'bg-gedempt')} />
                  <span className="text-xs text-gedempt">{datumNl(x.datum)} · {x.soort} · {data.naamVan(x.door)}</span>
                  <span className="block">{x.tekst}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </Kaart>
  )
}

function mailTrainers(t: Testtraining, team: string, naamVan: (e: string) => string) {
  const wie = t.trainers.filter((e) => /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(e))
  if (!wie.length) return null
  const onderwerp = `Testtraining ${zonderFictief(t.spelerNaam)} op ${datumNl(t.datum)}`
  const tekst = `Hallo ${wie.map((e) => naamVan(e).split(' ')[0]).join(', ')},\n\nOp ${datumNl(t.datum)}${t.start ? ` om ${t.start}` : ''} komt ${zonderFictief(t.spelerNaam)}${t.geboortejaar ? ` (${t.geboortejaar})` : ''}${t.positie ? `, ${t.positie}` : ''}${t.club ? `, van ${t.club}` : ''} testen ${TEST_SOORT_NAAM[t.soort]}${team ? ` (${team})` : ''}.\n\nGeef na de training binnen 24 uur je feedback in de app:\n${appLink(`/testtraining/${t.id}`)}\n\nSportieve groeten`
  return `mailto:${wie.join(',')}?subject=${encodeURIComponent(onderwerp)}&body=${encodeURIComponent(tekst)}`
}

function Testtrainingen({ data, sp, herlaad }: { data: Data; sp: ExterneSpeler; herlaad: () => void }) {
  const s = useSessie()
  const r = useScoutRecht()
  const actie = useActie()
  const coord = isCoordinator(r)
  const mag = (magSpelerWijzigen(sp, r) || coord) && sp.fase !== 'gestopt'
  const keeper = isKeeper(sp.positie)
  const tests = testsVan(sp.id, data.alleTests)
  const rest = nogTeDoen(tests, keeper)
  const nu = nuLokaal()
  const dag = vandaag()
  const teams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && t.actief)
  const team = (id: string) => s.teams.find((t) => t.id === id)?.naam ?? ''
  const leeg = { soort: (rest[0] ?? 'groep') as TestSoort, teamId: sp.doelTeamId, activiteitId: '', datum: '', start: '', plaats: '', trainers: null as string[] | null }
  const [p, setP] = useState<typeof leeg | null>(null)
  const feedback = data.feedback.filter((f) => f.spelerId === sp.id)
  const samen = feedbackSamen(feedback)

  const trainingen = p
    ? data.activiteiten.filter((a) => a.soort === 'training' && a.status !== 'afgelast' && a.datum >= dag && (!p.teamId || a.teamIds.includes(p.teamId))).sort((a, b) => (a.datum + a.start).localeCompare(b.datum + b.start)).slice(0, 12)
    : []
  const voorstel = p ? standaardTrainers(p.soort, p.teamId, data.trainers) : []
  const gekozen = p?.trainers ?? voorstel
  const kandidaten = p ? data.trainers.filter((x) => (p.soort === 'keepers' ? x.rolCodes.has('keeperstrainer') : !p.teamId || x.teamIds.has(p.teamId)) || gekozen.includes(x.email)) : []

  function plan() {
    if (!p) return
    const fout = magPlannen(tests, keeper, p.soort)
    if (fout) return actie.setFout(fout)
    if (!p.datum) return actie.setFout('Kies een training uit de planning of vul een datum in.')
    if (p.soort === 'groep' && !p.teamId) return actie.setFout('Kies het team waar de speler komt testen.')
    if (!gekozen.length) return actie.setFout('Duid minstens één trainer aan die feedback geeft.')
    void actie.voer(async () => {
      const t = await s.repo.maak('testtrainingen', {
        Title: sp.naam, SpelerId: sp.id, Geboortejaar: sp.geboortejaar ?? '', Positie: sp.positie, Club: sp.club, Soort: p.soort, Datum: p.datum, Start: p.start,
        TeamId: p.teamId, ActiviteitId: p.activiteitId, Plaats: p.plaats, Trainers: gekozen.join(','), Status: 'gepland', Notitie: '', Door: s.email,
      })
      const n = tests.filter(telt).length + 1
      const velden: Record<string, unknown> = {
        Tijdlijn: JSON.stringify(metGebeurtenis(sp.tijdlijn, { datum: dag, soort: 'testtraining', tekst: `${n}e testtraining gepland op ${datumNl(p.datum)} ${TEST_SOORT_NAAM[p.soort]}${team(p.teamId) ? ` (${team(p.teamId)})` : ''}.`, door: s.email })),
      }
      if (['gespot', 'op te bellen', 'opgebeld'].includes(sp.fase)) Object.assign(velden, { Fase: 'testtraining', Gewijzigd: dag })
      await s.repo.wijzig('scoutspelers', sp.id, velden)
      void t
      setP(null)
      herlaad()
      return `${n}e testtraining gepland. Verwittig de trainers met de knop bij de testtraining.`
    })
  }
  function zetStatus(t: Testtraining, status: TestStatus) {
    void actie.voer(async () => {
      await s.repo.wijzig('testtrainingen', t.id, { Status: status })
      await s.repo.wijzig('scoutspelers', sp.id, { Tijdlijn: JSON.stringify(metGebeurtenis(sp.tijdlijn, { datum: dag, soort: 'testtraining', tekst: `Testtraining van ${datumNl(t.datum)}: ${status}.`, door: s.email })) })
      herlaad()
      return `Testtraining: ${status}.`
    })
  }
  function weg(t: Testtraining) {
    if (!window.confirm(`De testtraining van ${datumNl(t.datum)} verwijderen?`)) return
    void actie.voer(async () => {
      for (const f of data.alleFeedback.filter((x) => x.testId === t.id)) await s.repo.verwijder('testfeedback', f.id, sp.naam)
      await s.repo.verwijder('testtrainingen', t.id, sp.naam)
      herlaad()
      return 'Testtraining verwijderd.'
    })
  }

  return (
    <Kaart className="mb-4 space-y-3" aria-label="Testtrainingen">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">Testtrainingen</h2>
        <p className="text-sm text-gedempt">
          {GRATIS_TESTS} gratis: {keeper ? '2 keer bij de keeperstrainers en 1 keer bij de groep' : 'altijd bij de groep'}.{' '}
          {rest.length ? <>Nog <b>{rest.length}</b> over.</> : <b>Allemaal gebruikt.</b>}
        </p>
      </div>
      <Melding ok={actie.ok} fout={actie.fout} />
      {tests.length > 0 && (
        <ul className="divide-y divide-rand" aria-label="Geplande testtrainingen">
          {tests.map((t) => {
            const n = nummer(t, data.alleTests)
            const stand = standTest(t, data.alleFeedback, nu)
            const fb = feedback.filter((f) => f.testId === t.id)
            const mail = t.status === 'gepland' ? mailTrainers(t, team(t.teamId), data.naamVan) : null
            return (
              <li key={t.id} className="py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{n ? `${n}e testtraining` : 'Testtraining (telt niet mee)'} · {datumNl(t.datum)}{t.start && ` om ${t.start}`}</p>
                    <p className="text-sm text-gedempt">{TEST_SOORT_NAAM[t.soort]}{team(t.teamId) && ` · ${team(t.teamId)}`}{t.plaats && ` · ${t.plaats}`} · feedback: {t.trainers.map((x) => data.naamVan(x)).join(', ') || '–'}</p>
                    {(stand === 'open' || stand === 'te laat') && <p className={cn('text-xs', stand === 'te laat' && 'font-semibold text-rood')}>Feedback tegen {datumNl(feedbackTegen(t).slice(0, 10))} om {feedbackTegen(t).slice(11)}</p>}
                  </div>
                  <span className="flex flex-wrap items-center gap-2">
                    <Badge kleur={STAND_KLEUR[stand]}>{t.status === 'afgezegd' || t.status === 'niet gekomen' ? t.status : STAND_TEKST[stand]}</Badge>
                    {mail && <a href={mail} className="rounded-xl border border-rand px-3 py-1.5 text-xs font-semibold hover:border-inkt">Trainers verwittigen</a>}
                    <Link to={`/testtraining/${t.id}`} className="rounded-xl border border-rand px-3 py-1.5 text-xs font-semibold hover:border-inkt">Openen</Link>
                    {mag && (
                      <select aria-label={`Status testtraining ${datumNl(t.datum)}`} className="veld w-auto! py-1 text-xs" value={t.status} onChange={(e) => zetStatus(t, e.target.value as TestStatus)}>
                        {TEST_STATUSSEN.map((x) => <option key={x} value={x}>{hoofdletter(x)}</option>)}
                      </select>
                    )}
                    {mag && r.heeft('V') && <Knop variant="stil" className="px-2 py-1 text-xs text-rood" aria-label={`Testtraining ${datumNl(t.datum)} verwijderen`} onClick={() => weg(t)}>Verwijderen</Knop>}
                  </span>
                </div>
                {fb.length > 0 && (
                  <ul className="mt-2 space-y-2" aria-label={`Feedback ${datumNl(t.datum)}`}>
                    {fb.map((f) => <FeedbackKaart key={f.id} f={f} naam={data.naamVan(f.door)} test={t} />)}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {feedback.length > 1 && (
        <section className="rounded-xl bg-papier p-3" aria-label="Feedback samen">
          <p className="mb-2 text-sm font-semibold">Samen ({samen.aantal} keer feedback): {FEEDBACK_ADVIEZEN.map((a) => `${samen.adviezen[a]} × ${a}`).join(' · ')}</p>
          <Profiel per={samen.per} />
        </section>
      )}
      {mag && !p && rest.length > 0 && <Knop variant="secundair" onClick={() => setP(leeg)}>Testtraining plannen</Knop>}
      {p && (
        <div className="space-y-3 rounded-xl border border-rand p-3" aria-label="Testtraining plannen">
          <div><span className="label">Waar</span><Keuze label="Soort testtraining" opties={TEST_SOORTEN} waarde={p.soort} kies={(x) => setP({ ...p, soort: x, trainers: null })} naam={(x) => TEST_SOORT_NAAM[x]} /></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div><label className="label" htmlFor="t-team">Team</label>
              <select id="t-team" className="veld" value={p.teamId} onChange={(e) => setP({ ...p, teamId: e.target.value, activiteitId: '', trainers: null })}>
                <option value="">–</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{hoofdletter(String(t.naam))}</option>)}
              </select>
            </div>
            <div className="lg:col-span-3"><label className="label" htmlFor="t-training">Training uit de planning</label>
              <select id="t-training" className="veld" value={p.activiteitId} onChange={(e) => {
                const a = data.activiteiten.find((x) => x.id === e.target.value)
                setP(a ? { ...p, activiteitId: a.id, datum: a.datum, start: a.start, plaats: a.locatie } : { ...p, activiteitId: '' })
              }}>
                <option value="">{hoofdletter(String(trainingen.length ? 'kies een training of vul de datum zelf in' : 'geen trainingen in de planning: vul de datum zelf in'))}</option>
                {trainingen.map((a) => <option key={a.id} value={a.id}>{datumNl(a.datum)} {a.start} · {a.titel}{a.locatie && ` · ${a.locatie}`}</option>)}
              </select>
            </div>
            <div><label className="label" htmlFor="t-datum">Datum</label><input id="t-datum" type="date" className="veld" value={p.datum} onChange={(e) => setP({ ...p, datum: e.target.value, activiteitId: '' })} /></div>
            <div><label className="label" htmlFor="t-start">Uur</label><input id="t-start" type="time" className="veld" value={p.start} onChange={(e) => setP({ ...p, start: e.target.value })} /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="t-plaats">Plaats</label><input id="t-plaats" className="veld" value={p.plaats} onChange={(e) => setP({ ...p, plaats: e.target.value })} /></div>
          </div>
          <fieldset>
            <legend className="label">Wie geeft feedback (binnen 24 uur)</legend>
            {kandidaten.length === 0 ? <p className="text-sm text-gedempt">{p.soort === 'keepers' ? 'Geen keeperstrainers gevonden.' : 'Kies eerst een team.'}</p> : (
              <div className="flex flex-wrap gap-1.5">
                {kandidaten.map((x) => {
                  const aan = gekozen.includes(x.email)
                  return (
                    <button key={x.email} type="button" aria-pressed={aan} onClick={() => setP({ ...p, trainers: aan ? gekozen.filter((e) => e !== x.email) : [...gekozen, x.email] })}
                      className={cn('rounded-full border px-3 py-1 text-xs font-semibold', aan ? 'border-inkt bg-inkt text-white' : 'border-rand')}>{x.naam}</button>
                  )
                })}
              </div>
            )}
          </fieldset>
          <div className="flex gap-2"><Knop onClick={plan} disabled={actie.bezig}>Testtraining opslaan</Knop><Knop variant="secundair" onClick={() => setP(null)}>Annuleren</Knop></div>
        </div>
      )}
    </Kaart>
  )
}

export function FeedbackKaart({ f, naam, test }: { f: Feedback; naam: string; test: Testtraining }) {
  const laat = f.op > feedbackTegen(test)
  return (
    <li className="rounded-xl border border-rand p-3 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-semibold">{naam}</span>
        <span className="flex items-center gap-2"><span className={cn('text-xs', laat ? 'text-rood' : 'text-gedempt')}>{datumNl(f.op.slice(0, 10))} {f.op.slice(11, 16)}{laat && ' (te laat)'}</span><Badge kleur={FEEDBACK_KLEUR[f.advies]}>{f.advies}</Badge></span>
      </div>
      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1">{RUBRIEKEN.filter((rb) => f.scores[rb]).map((rb) => <span key={rb}>{RUBRIEK_NAAM[rb]} <b>{f.scores[rb]}</b></span>)}</p>
      {f.sterktes && <p className="mt-1"><span className="text-gedempt">Sterk: </span>{f.sterktes}</p>}
      {f.werkpunten && <p><span className="text-gedempt">Werkpunt: </span>{f.werkpunten}</p>}
      {f.opmerking && <p><span className="text-gedempt">Opmerking: </span>{f.opmerking}</p>}
    </li>
  )
}

function Verslagen({ data, sp, herlaad }: { data: Data; sp: ExterneSpeler; herlaad: () => void }) {
  const r = useScoutRecht()
  const s = useSessie()
  const actie = useActie()
  const [verslag, setVerslag] = useState<Verslag | null>(null)
  const verslagen = data.verslagen.filter((v) => v.spelerId === sp.id).sort((a, b) => b.datum.localeCompare(a.datum))
  const sam = samenvatting(sp.id, data.verslagen)
  function bewaarVerslag() {
    void actie.voer(async () => {
      const v = verslag!
      if (!Object.keys(v.scores).length) throw new Error('Geef minstens één rubriek een score.')
      await s.repo.wijzig('scoutverslagen', v.id, { Title: v.context || 'Scoutingverslag', Datum: v.datum, Context: v.context, Scores: JSON.stringify(v.scores), Sterktes: v.sterktes, Werkpunten: v.werkpunten, Advies: v.advies })
      setVerslag(null)
      herlaad()
      return 'Verslag aangepast.'
    })
  }
  function verwijderVerslag(v: Verslag) {
    if (!window.confirm('Dit verslag verwijderen?')) return
    void actie.voer(async () => {
      await s.repo.verwijder('scoutverslagen', v.id, sp.naam)
      herlaad()
      return 'Verslag verwijderd.'
    })
  }
  return (
    <div className="space-y-4">
      <Kaart aria-label="Profiel">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-semibold">Scoutingprofiel</h2>
          <span className="text-sm text-gedempt">{sam.aantal} verslag{sam.aantal === 1 ? '' : 'en'}{sam.scouts > 1 && `, ${sam.scouts} scouts`}</span>
        </div>
        <Profiel per={sam.per} />
        <p className="mt-3 text-sm">Gemiddeld <b>{getal(sam.totaal)}</b> op {SCHAAL}{sam.laatsteAdvies && <> · laatste advies <Badge kleur={ADVIES_KLEUR[sam.laatsteAdvies]}>{sam.laatsteAdvies}</Badge></>}</p>
      </Kaart>
      <Kaart className="p-0 md:p-0" aria-label="Verslagen">
        <h2 className="px-5 pt-5 font-semibold md:px-6">Scoutingverslagen</h2>
        <Melding ok={actie.ok} fout={actie.fout} />
        {verslagen.length === 0 ? <p className="p-5 text-sm text-gedempt">Nog geen verslagen.</p> : (
          <ul className="divide-y divide-rand" aria-label="Verslagen">
            {verslagen.map((v) => (
              <li key={v.id} className="px-5 py-4 md:px-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold">{datumNl(v.datum)} · {v.context || 'zonder context'}</p>
                  <Badge kleur={ADVIES_KLEUR[v.advies]}>{v.advies}</Badge>
                </div>
                <p className="mt-1 text-xs text-gedempt">{naamScout(data, v.door)}</p>
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {RUBRIEKEN.filter((rb) => v.scores[rb]).map((rb) => <span key={rb}>{RUBRIEK_NAAM[rb]} <b>{v.scores[rb]}</b></span>)}
                </p>
                {v.sterktes && <p className="mt-2 text-sm"><span className="text-gedempt">Sterk: </span>{v.sterktes}</p>}
                {v.werkpunten && <p className="text-sm"><span className="text-gedempt">Werkpunt: </span>{v.werkpunten}</p>}
                {verslag?.id === v.id ? (
                  <div className="mt-3 space-y-3 rounded-xl border border-rand p-3" aria-label="Verslag aanpassen">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div><label className="label" htmlFor="vb-datum">Datum</label><input id="vb-datum" type="date" className="veld" value={verslag.datum} onChange={(e) => setVerslag({ ...verslag, datum: e.target.value })} /></div>
                      <div><label className="label" htmlFor="vb-context">Wedstrijd of tornooi</label><input id="vb-context" className="veld" value={verslag.context} onChange={(e) => setVerslag({ ...verslag, context: e.target.value })} /></div>
                    </div>
                    {RUBRIEKEN.map((rb) => (
                      <div key={rb} className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold">{RUBRIEK_NAAM[rb]}</span>
                        <Keuze label={RUBRIEK_NAAM[rb]} opties={[1, 2, 3, 4] as const} waarde={verslag.scores[rb] as 1} kies={(x) => setVerslag({ ...verslag, scores: { ...verslag.scores, [rb]: x } })} />
                      </div>
                    ))}
                    <div><span className="label">Advies</span><Keuze label="Advies" opties={ADVIEZEN} waarde={verslag.advies} kies={(x) => setVerslag({ ...verslag, advies: x })} /></div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div><label className="label" htmlFor="vb-sterk">Sterktes</label><textarea id="vb-sterk" rows={2} className="veld" value={verslag.sterktes} onChange={(e) => setVerslag({ ...verslag, sterktes: e.target.value })} /></div>
                      <div><label className="label" htmlFor="vb-werk">Werkpunten</label><textarea id="vb-werk" rows={2} className="veld" value={verslag.werkpunten} onChange={(e) => setVerslag({ ...verslag, werkpunten: e.target.value })} /></div>
                    </div>
                    <div className="flex gap-2"><Knop onClick={bewaarVerslag} disabled={actie.bezig}>Verslag opslaan</Knop><Knop variant="secundair" onClick={() => setVerslag(null)}>Annuleren</Knop></div>
                  </div>
                ) : magVerslagWijzigen(v, r) && (
                  <div className="mt-1 flex gap-4">
                    <Knop variant="stil" className="px-0!" onClick={() => setVerslag({ ...v, scores: { ...v.scores } })}>Verslag aanpassen</Knop>
                    <Knop variant="stil" className="px-0!" onClick={() => verwijderVerslag(v)}>Verslag verwijderen</Knop>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Kaart>
    </div>
  )
}
