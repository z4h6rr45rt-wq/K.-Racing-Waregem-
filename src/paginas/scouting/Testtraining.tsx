// Testtrainingen voor de trainers: de pop-up op de dag zelf, de feedback binnen 24 uur,
// en de meldingen op het startscherm (trainers, TVJO en hoofdscout).
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useSessie, type Sessie } from '../../sessie'
import { map } from '../../data/repo'
import { RUBRIEKEN, RUBRIEK_NAAM, SCHAAL_NAAM, actiesNodig, type Rubriek } from '../../data/scouting'
import {
  FEEDBACK_ADVIEZEN,
  TEST_SOORT_NAAM,
  begonnen,
  feedbackStand,
  feedbackTegen,
  isKeeper,
  magFeedbackZien,
  mijnKomende,
  mijnOpenFeedback,
  nogTeDoen,
  nummer,
  nuLokaal,
  standTest,
  testsVan,
  type FeedbackAdvies,
  type Testtraining,
} from '../../data/testtraining'
import { Badge, Kaart, Knop, Laden, Melding, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'
import { laadStaf } from '../communicatie/staf'
import { FeedbackKaart, Keuze, STAND_KLEUR, STAND_TEKST, zonderFictief } from './Scouting'

const zelfde = (a: string, b: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase()
const scoutingAan = (s: Sessie) => s.modules.some((m) => m.code === 'scouting' && m.actief)
const teamNaam = (s: Sessie, id: string) => s.teams.find((t) => t.id === id)?.naam ?? ''

/** Testtrainingen en feedback (map Gegevens), mijn teams en de namen van de staf */
async function laadTests(s: Sessie) {
  const lijst = <T,>(p: Promise<T[]>) => p.catch(() => [] as T[])
  const [tests, feedback, staf, scouting] = await Promise.all([
    lijst(s.repo.lijst('testtrainingen', map.testtraining)),
    lijst(s.repo.lijst('testfeedback', map.testfeedback)),
    laadStaf(s, 'training').catch(() => null),
    laadStaf(s, 'scouting').catch(() => null),
  ])
  const coordCodes = new Set(s.rollen.filter((r) => r.rechten.has('scouting:G') && !r.isSuper).map((r) => r.code))
  const coordinatoren = (scouting?.staf ?? []).filter((x) => [...x.profiel.rolCodes].some((c) => coordCodes.has(c))).map((x) => x.email)
  return {
    tests,
    feedback,
    teamIds: [...(staf?.ik.teamIds ?? [])],
    naamVan: (e: string) => staf?.naamVan(e) ?? scouting?.naamVan(e) ?? e,
    coordinatoren,
  }
}

const isCoord = (s: Sessie) => s.heeftErgens('scouting', 'G')
/** Mag deze gebruiker de testtraining zien: wie feedback geeft, de trainers van het team, of scouting */
const magTestZien = (s: Sessie, t: Testtraining, teamIds: string[]) => t.trainers.some((x) => zelfde(x, s.email)) || teamIds.includes(t.teamId) || s.heeftErgens('scouting')

// ---------------------------------------------------------- feedback geven

export function TesttrainingPagina() {
  const { id } = useParams()
  const s = useSessie()
  const actie = useActie()
  const { data, fout, herlaad } = useLaden(() => laadTests(s), [s])
  const [v, setV] = useState<{ scores: Partial<Record<Rubriek, number>>; advies?: FeedbackAdvies; sterktes: string; werkpunten: string; opmerking: string } | null>(null)
  const [klaar, setKlaar] = useState(false)
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const t = data.tests.find((x) => x.id === id)
  if (!t || !magTestZien(s, t, data.teamIds)) return <p className="text-sm text-rood">Testtraining niet gevonden of geen toegang.</p>
  const nu = nuLokaal()
  const coord = isCoord(s)
  const ikGeef = t.trainers.some((x) => zelfde(x, s.email))
  const mijn = data.feedback.find((f) => f.testId === t.id && zelfde(f.door, s.email))
  const zichtbaar = data.feedback.filter((f) => f.testId === t.id && magFeedbackZien(f, { email: s.email, coordinator: coord }))
  const stand = feedbackStand(t, s.email, data.feedback, nu)
  const n = nummer(t, data.tests)
  const w = v ?? (mijn ? { scores: { ...mijn.scores }, advies: mijn.advies, sterktes: mijn.sterktes, werkpunten: mijn.werkpunten, opmerking: mijn.opmerking } : { scores: {}, sterktes: '', werkpunten: '', opmerking: '' })
  const mail = data.coordinatoren.length
    ? `mailto:${data.coordinatoren.join(',')}?subject=${encodeURIComponent(`Feedback testtraining ${zonderFictief(t.spelerNaam)}`)}&body=${encodeURIComponent(`Mijn feedback over ${zonderFictief(t.spelerNaam)} (testtraining van ${datumNl(t.datum)}) staat in de app:\n${location.origin}${location.pathname}#/testtraining/${t.id}`)}`
    : null

  function bewaar() {
    void actie.voer(async () => {
      if (!w.advies) throw new Error('Kies een advies: aanraden, twijfel of niet aanraden.')
      if (!Object.keys(w.scores).length) throw new Error('Geef minstens één rubriek een score.')
      const velden = { Title: t!.spelerNaam, TestId: t!.id, SpelerId: t!.spelerId, Door: s.email, Op: nuLokaal(), Scores: JSON.stringify(w.scores), Advies: w.advies, Sterktes: w.sterktes.trim(), Werkpunten: w.werkpunten.trim(), Opmerking: w.opmerking.trim() }
      if (mijn) await s.repo.wijzig('testfeedback', mijn.id, { ...velden, Op: mijn.op })
      else await s.repo.maak('testfeedback', velden)
      if (t!.status === 'gepland') await s.repo.wijzig('testtrainingen', t!.id, { Status: 'gedaan' })
      setV(null)
      setKlaar(true)
      herlaad()
      return mijn ? 'Feedback aangepast.' : 'Feedback opgeslagen. De TVJO en de hoofdscout zien ze meteen in de app.'
    })
  }

  return (
    <>
      <Link to="/" className="text-sm text-gedempt hover:text-rood">← Start</Link>
      <h1 className="mt-1 font-kop text-4xl leading-none font-extrabold md:text-[44px]">{zonderFictief(t.spelerNaam)}</h1>
      <p className="mt-1.5 mb-4 text-sm text-gedempt">
        {n ? `${n}e testtraining` : 'Testtraining'} · {datumNl(t.datum)}{t.start && ` om ${t.start}`} · {TEST_SOORT_NAAM[t.soort]}{teamNaam(s, t.teamId) && ` · ${teamNaam(s, t.teamId)}`}
      </p>
      <Melding ok={actie.ok} fout={actie.fout} />
      {klaar && mail && <p className="mb-4 text-sm"><a href={mail} className="font-semibold text-rood hover:underline">Ook laten weten via Outlook</a></p>}
      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <Kaart aria-label="Speler">
          <h2 className="mb-2 font-semibold">Speler</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-gedempt">Geboortejaar</dt><dd>{t.geboortejaar ?? '–'}</dd>
            <dt className="text-gedempt">Positie</dt><dd>{t.positie || '–'}</dd>
            <dt className="text-gedempt">Club</dt><dd>{t.club || '–'}</dd>
            {t.plaats && <><dt className="text-gedempt">Plaats</dt><dd>{t.plaats}</dd></>}
            <dt className="text-gedempt">Feedback van</dt><dd>{t.trainers.map((x) => data.naamVan(x)).join(', ') || '–'}</dd>
          </dl>
          {t.status !== 'gepland' && t.status !== 'gedaan' && <p className="mt-3"><Badge kleur="grijs">{t.status}</Badge></p>}
          {s.heeftErgens('scouting') && <Link to={`/scouting/speler/${t.spelerId}`} className="mt-3 inline-block text-sm font-semibold text-rood hover:underline">Naar de spelerfiche</Link>}
        </Kaart>
        <div className="space-y-4">
          {ikGeef && (stand !== 'niet nodig') && (
            <Kaart className="space-y-3" aria-label="Mijn feedback">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-semibold">Mijn feedback</h2>
                <Badge kleur={STAND_KLEUR[stand]}>{STAND_TEKST[stand]}</Badge>
              </div>
              {!begonnen(t, nu) && !mijn ? (
                <p className="text-sm text-gedempt">De feedback kan vanaf de start van de training. Geef ze ten laatste op {datumNl(feedbackTegen(t).slice(0, 10))} om {feedbackTegen(t).slice(11)}.</p>
              ) : (
                <>
                  <p className="text-sm text-gedempt">Binnen 24 uur na de training, voor de TVJO en de hoofdscout. Tegenover het niveau van de leeftijd: 1 = {SCHAAL_NAAM[1]}, 2 = {SCHAAL_NAAM[2]}, 3 = {SCHAAL_NAAM[3]}, 4 = {SCHAAL_NAAM[4]}.</p>
                  {RUBRIEKEN.map((rb) => (
                    <div key={rb} className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{RUBRIEK_NAAM[rb]}</span>
                      <Keuze label={RUBRIEK_NAAM[rb]} opties={[1, 2, 3, 4] as const} waarde={w.scores[rb] as 1} kies={(x) => setV({ ...w, scores: { ...w.scores, [rb]: x } })} />
                    </div>
                  ))}
                  <div><span className="label">Advies</span><Keuze label="Advies" opties={FEEDBACK_ADVIEZEN} waarde={w.advies} kies={(x) => setV({ ...w, advies: x })} /></div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div><label className="label" htmlFor="fb-sterk">Sterktes</label><textarea id="fb-sterk" rows={2} className="veld" value={w.sterktes} onChange={(e) => setV({ ...w, sterktes: e.target.value })} /></div>
                    <div><label className="label" htmlFor="fb-werk">Werkpunten</label><textarea id="fb-werk" rows={2} className="veld" value={w.werkpunten} onChange={(e) => setV({ ...w, werkpunten: e.target.value })} /></div>
                  </div>
                  <div><label className="label" htmlFor="fb-opm">Opmerking (houding, inzet, aansluiting bij de groep)</label><textarea id="fb-opm" rows={2} className="veld" value={w.opmerking} onChange={(e) => setV({ ...w, opmerking: e.target.value })} /></div>
                  <Knop onClick={bewaar} disabled={actie.bezig}>{mijn ? 'Feedback aanpassen' : 'Feedback versturen'}</Knop>
                </>
              )}
            </Kaart>
          )}
          {(coord || !ikGeef) && (
            <Kaart aria-label="Feedback">
              <h2 className="mb-2 font-semibold">Feedback</h2>
              {zichtbaar.length === 0 ? <p className="text-sm text-gedempt">{coord ? 'Nog geen feedback.' : 'Enkel de TVJO en de hoofdscout lezen de feedback.'}</p> : (
                <ul className="space-y-2">{zichtbaar.map((f) => <FeedbackKaart key={f.id} f={f} naam={data.naamVan(f.door)} test={t} />)}</ul>
              )}
              {coord && t.trainers.filter((x) => !data.feedback.some((f) => f.testId === t.id && zelfde(f.door, x))).length > 0 && (
                <p className="mt-2 text-sm text-gedempt">Nog geen feedback van {t.trainers.filter((x) => !data.feedback.some((f) => f.testId === t.id && zelfde(f.door, x))).map((x) => data.naamVan(x)).join(', ')}.</p>
              )}
            </Kaart>
          )}
        </div>
      </div>
    </>
  )
}

// ---------------------------------------------------------- pop-up op de dag zelf

const POPUP_SLEUTEL = (email: string, dag: string) => `racone-testpopup-${email.toLowerCase()}-${dag}`

/** Op de dag van een testtraining krijgen de trainers bij het openen van de app een pop-up */
export function TestVandaag() {
  const s = useSessie()
  const aan = scoutingAan(s)
  const { data } = useLaden(async () => (aan ? laadTests(s) : null), [s, aan])
  const [weg, setWeg] = useState<string[]>([])
  const dag = vandaag()
  const vandaagTests = (data?.tests ?? []).filter((t) => t.datum === dag && t.status === 'gepland' && (t.trainers.some((x) => zelfde(x, s.email)) || data!.teamIds.includes(t.teamId)))
  const gezien = (() => {
    try {
      return JSON.parse(localStorage.getItem(POPUP_SLEUTEL(s.email, dag)) ?? '[]') as string[]
    } catch {
      return []
    }
  })()
  const toon = vandaagTests.filter((t) => !gezien.includes(t.id) && !weg.includes(t.id)).sort((a, b) => a.start.localeCompare(b.start))
  useEffect(() => {
    if (!toon.length) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && sluit()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  })
  if (!toon.length) return null
  function sluit() {
    const ids = [...gezien, ...toon.map((t) => t.id)]
    try {
      localStorage.setItem(POPUP_SLEUTEL(s.email, dag), JSON.stringify(ids))
    } catch {
      /* privévenster: dan enkel voor deze keer */
    }
    setWeg(ids)
  }
  return (
    <div className="niet-afdrukken fixed inset-0 z-50 grid place-items-center bg-inkt/50 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="test-vandaag" className="w-full max-w-lg rounded-3xl bg-kaart p-6 shadow-xl">
        <p className="text-xs font-semibold tracking-wide text-rood uppercase">Vandaag</p>
        <h2 id="test-vandaag" className="mb-3 font-kop text-3xl font-extrabold">Testtraining vandaag</h2>
        <ul className="space-y-3">
          {toon.map((t) => {
            const n = nummer(t, data!.tests)
            return (
              <li key={t.id} className="rounded-2xl bg-papier p-3 text-sm">
                <p>
                  <b>{zonderFictief(t.spelerNaam)}</b>{t.geboortejaar && ` (${t.geboortejaar})`}{t.positie && `, ${t.positie}`}{t.club && `, van ${t.club}`} komt {t.start ? `om ${t.start} ` : ''}testen {TEST_SOORT_NAAM[t.soort]}{teamNaam(s, t.teamId) && ` bij ${teamNaam(s, t.teamId)}`}.
                </p>
                <p className="mt-1 text-gedempt">{n ? `${n}e van de 3 gratis testtrainingen. ` : ''}{t.trainers.some((x) => zelfde(x, s.email)) ? 'Geef na de training binnen 24 uur je feedback.' : 'Vang de speler mee op.'}</p>
                <Link to={`/testtraining/${t.id}`} onClick={sluit} className="mt-1 inline-block font-semibold text-rood hover:underline">Meer info</Link>
              </li>
            )
          })}
        </ul>
        <Knop className="mt-4 w-full" onClick={sluit} autoFocus>Begrepen</Knop>
      </div>
    </div>
  )
}

// ---------------------------------------------------------- startscherm

/** Trainers: komende testtrainingen en feedback die nog moet gebeuren */
export function MijnTesttrainingen() {
  const s = useSessie()
  const aan = scoutingAan(s)
  const { data } = useLaden(async () => (aan ? laadTests(s) : null), [s, aan])
  if (!data) return null
  const nu = nuLokaal()
  const open = mijnOpenFeedback(data.tests, s.email, data.feedback, nu)
  const komend = mijnKomende(data.tests, s.email, data.teamIds, vandaag()).filter((t) => !open.some((o) => o.test.id === t.id))
  if (!open.length && !komend.length) return null
  return (
    <Kaart aria-label="Testtrainingen" className={cn(open.some((o) => o.stand === 'te laat') && 'border-rood')}>
      <h2 className="mb-2 font-semibold">Testtrainingen</h2>
      <ul className="space-y-2 text-sm">
        {open.map(({ test: t, stand }) => (
          <li key={t.id} className="flex flex-wrap items-center justify-between gap-2">
            <Link to={`/testtraining/${t.id}`} className="font-semibold hover:text-rood">Feedback over {zonderFictief(t.spelerNaam)} ({datumNl(t.datum)})</Link>
            <Badge kleur={STAND_KLEUR[stand]}>{stand === 'te laat' ? 'te laat' : `tegen ${datumNl(feedbackTegen(t).slice(0, 10)).slice(0, 5)} ${feedbackTegen(t).slice(11)}`}</Badge>
          </li>
        ))}
        {komend.map((t) => (
          <li key={t.id}>
            <Link to={`/testtraining/${t.id}`} className="hover:text-rood">
              {t.datum === vandaag() ? <b>Vandaag</b> : datumNl(t.datum)}{t.start && ` ${t.start}`} · {zonderFictief(t.spelerNaam)} ({t.positie || 'positie onbekend'}) {TEST_SOORT_NAAM[t.soort]}{teamNaam(s, t.teamId) && ` · ${teamNaam(s, t.teamId)}`}
            </Link>
          </li>
        ))}
      </ul>
    </Kaart>
  )
}

/** TVJO en hoofdscout: wat er in scouting en rekrutering moet gebeuren */
export function ScoutingOpvolging() {
  const s = useSessie()
  const aan = scoutingAan(s) && isCoord(s)
  const { data } = useLaden(async () => {
    if (!aan) return null
    const [spelers, t] = await Promise.all([s.repo.lijst('scoutspelers', map.scoutspeler).catch(() => []), laadTests(s)])
    return { spelers, ...t }
  }, [s, aan])
  if (!data) return null
  const nu = nuLokaal()
  const dag = vandaag()
  const teLaat = data.tests.filter((t) => standTest(t, data.feedback, nu) === 'te laat')
  const sinds = nuLokaal(new Date(Date.now() - 2 * 864e5))
  const nieuw = data.feedback.filter((f) => f.op >= sinds)
  const acties = data.spelers.map((sp) => {
    const tests = testsVan(sp.id, data.tests)
    const klaar = tests.length > 0 && nogTeDoen(tests, isKeeper(sp.positie)).length === 0 && !tests.some((t) => t.status === 'gepland')
    return actiesNodig(sp, dag, { testsKlaar: klaar })
  })
  const tel = (a: string) => acties.filter((x) => x.includes(a)).length
  const vandaagTests = data.tests.filter((t) => t.datum === dag && t.status === 'gepland')
  const regels = [
    vandaagTests.length && `${vandaagTests.length} testtraining(en) vandaag`,
    tel('bellen') && `${tel('bellen')} speler(s) op te bellen`,
    tel('actie te laat') && `${tel('actie te laat')} actie(s) te laat`,
    teLaat.length && `${teLaat.length} testtraining(en) zonder feedback na 24 uur`,
    nieuw.length && `${nieuw.length} keer nieuwe feedback (laatste 2 dagen)`,
    tel('beslissen') && `${tel('beslissen')} beslissing(en) na de testtrainingen`,
    tel('aansluiten') && `${tel('aansluiten')} speler(s) aan te sluiten`,
  ].filter(Boolean) as string[]
  if (!regels.length) return null
  return (
    <Kaart aria-label="Scouting en rekrutering" className={cn(teLaat.length && 'border-rood')}>
      <h2 className="mb-2 font-semibold">Scouting en rekrutering</h2>
      <ul className="space-y-1 text-sm">{regels.map((x) => <li key={x}>{x}</li>)}</ul>
      <div className="mt-2 flex flex-wrap gap-3 text-sm font-semibold">
        <Link to="/scouting" className="text-rood hover:underline">Naar het overzicht</Link>
        {teLaat.length > 0 && <Link to="/scouting?tab=tests" className="text-rood hover:underline">Testtrainingen</Link>}
      </div>
    </Kaart>
  )
}

