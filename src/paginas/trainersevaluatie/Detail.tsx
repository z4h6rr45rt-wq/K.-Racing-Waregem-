import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map } from '../../data/repo'
import {
  MAX_WERKPUNTEN,
  MOMENT_NAAM,
  STAPPEN,
  STATUSSEN,
  STATUS_NAAM,
  VOLGENDE,
  deadlineZelf,
  evaluatorScoresZichtbaar,
  gespreksvolgorde,
  isVergrendeld,
  naarVolgende,
  observatieWaarschuwing,
  rolVoor,
  stapVan,
  tekstBewerkbaar,
  tekstZichtbaar,
  vorige,
  zelfTerugneembaar,
  type Competentie,
  type Logregel,
  type Niveau,
  type Observatie,
  type Opvolging,
  type Score,
  type ScoreRij,
  type Status,
  type TrainerEvaluatie,
  type Werkpunt,
} from '../../data/trainersevaluatie'
import { Badge, Kaart, Knop, Laden, Melding, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'
import { laad, teamNaam } from './gedeeld'
import { WordKnoppen } from '../Sjablonen'
import { trainersWaarden } from '../../data/sjabloonvelden'

/** Voortgangsbalk met de zeven stappen; de actieve stap is geel */
export function StapBalk({ status }: { status: Status }) {
  const actief = stapVan(status)
  return (
    <ol aria-label="Voortgang" className="grid grid-cols-7 gap-1 text-[11px] sm:text-xs">
      {STAPPEN.map((naam, i) => (
        <li key={naam} aria-current={i === actief ? 'step' : undefined}
          className={cn('rounded-lg px-1 py-2 text-center font-semibold', i === actief ? 'bg-geel text-inkt' : i < actief ? 'bg-inkt text-white' : 'bg-papier text-gedempt')}>
          <span className="block font-kop text-base leading-none">{i + 1}</span>
          <span className="hidden truncate sm:block">{naam}</span>
        </li>
      ))}
    </ol>
  )
}

const scoreTekst = (s: Score | undefined, schaal: Niveau[]) => (s === undefined ? '–' : s === 'nvt' ? 'n.v.t.' : `${s} ${schaal[s - 1]?.naam ?? ''}`.trim())
const nieuwId = () => Math.random().toString(36).slice(2, 9)

type Concept = Pick<TrainerEvaluatie, 'scores' | 'observaties' | 'sterktes' | 'werkpunten' | 'opvolging' | 'behaaldDiploma' | 'gespreksdatum' | 'teksten'>

function ScoreKeuze({ label, waarde, schaal, kies, uit }: { label: string; waarde: Score | undefined; schaal: Niveau[]; kies: (s: Score | undefined) => void; uit: boolean }) {
  const opties: Score[] = [1, 2, 3, 4, 'nvt']
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1">
      {opties.map((o) => {
        const gekozen = waarde === o
        return (
          <button key={o} type="button" role="radio" aria-checked={gekozen} disabled={uit} aria-label={o === 'nvt' ? 'n.v.t.' : `${o}: ${schaal[o - 1]?.naam}`}
            onClick={() => kies(gekozen ? undefined : o)}
            className={cn('min-h-11 min-w-12 rounded-xl border px-2 py-1 text-xs disabled:cursor-default', gekozen ? 'border-rood bg-rood text-white' : 'border-rand bg-kaart enabled:hover:border-inkt')}>
            <span className="block font-kop text-lg leading-none font-bold">{o === 'nvt' ? '–' : o}</span>
            <span className="block max-w-24 truncate">{o === 'nvt' ? 'n.v.t.' : schaal[o - 1]?.naam}</span>
          </button>
        )
      })}
    </div>
  )
}

export function TrainersevaluatieDetail() {
  const { id = '' } = useParams()
  const s = useSessie()
  const nav = useNavigate()
  const location = useLocation()
  const actie = useActie()
  const { data, fout, herlaad } = useLaden(() => laad(s), [s, id])
  const [concept, setConcept] = useState<Concept | null>(null)
  const gelogd = useRef('')
  const e = data?.evaluaties.find((x) => x.id === id)
  const rol = e && data ? rolVoor(e, data.r) : null
  // Elke inzage door de beheerder (niet als trainer of evaluator) komt in de auditlog
  useEffect(() => {
    if (e && rol === 'beheerder' && gelogd.current !== e.id) {
      gelogd.current = e.id
      void s.repo.logLezing('trainerEvaluaties', e.id, 'Trainersevaluatie bekeken door de beheerder').catch(() => {})
    }
  }, [e, rol, s])

  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  if (!e || !rol) return <p className="text-sm text-rood">Evaluatie niet gevonden of geen toegang.</p>
  const h: Concept = concept ?? e
  const zet = (v: Partial<Concept>) => setConcept({ ...h, ...v })
  const ev: TrainerEvaluatie = { ...e, ...h }
  const slot = isVergrendeld(e)
  const trainer = rol === 'trainer'
  const evaluator = rol === 'evaluator' || (rol === 'beheerder' && e.evaluatorId === data.r.ikId)
  const beheerder = data.r.beheerder
  const idx = STATUSSEN.indexOf(e.status)
  const zelfBewerkbaar = trainer && e.status === 'zelfevaluatie'
  // Voor het gesprek kan de evaluator de gespreksdatum nog (her)plannen
  const datumBewerkbaar = evaluator && idx <= STATUSSEN.indexOf('observatie')
  const evalBewerkbaar = evaluator && idx <= STATUSSEN.indexOf('observatie')
  const afsprakenBewerkbaar = evaluator && e.status === 'afspraken'
  const zieEval = evaluatorScoresZichtbaar(e.status, rol)
  const zieZelf = trainer || idx >= STATUSSEN.indexOf('observatie')
  const vor = vorige(data.evaluaties, e)
  const schaal = e.schaal
  const waarschuwing = observatieWaarschuwing(h.observaties)
  const comps = e.competenties.filter((c) => c.actief)
  const blokken = (e.tekstblokken ?? []).filter((b) => b.actief).sort((a, b) => a.nummer - b.nummer)
  const wie = { trainer, evaluator }
  const tekstMag = blokken.some((b) => tekstBewerkbaar(b, e.status, wie))

  /** Bewaren: lees de laatste versie en neem enkel de eigen kant over (trainer en evaluator kunnen tegelijk werken) */
  async function bewaar(extra: Record<string, unknown> = {}, logActie = '') {
    const vers = (await s.repo.lijst('trainerEvaluaties', map.trainerEvaluatie)).find((x) => x.id === e!.id) ?? e!
    const scores: Record<string, ScoreRij> = { ...vers.scores }
    for (const c of e!.competenties) {
      const eigen = h.scores[c.id] ?? {}
      const basis = { ...(scores[c.id] ?? {}) }
      if (zelfBewerkbaar) { basis.zelf = eigen.zelf; basis.zelfToelichting = eigen.zelfToelichting }
      if (evalBewerkbaar) { basis.evaluator = eigen.evaluator; basis.evaluatorToelichting = eigen.evaluatorToelichting }
      scores[c.id] = Object.fromEntries(Object.entries(basis).filter(([, v]) => v !== undefined && v !== '')) as ScoreRij
    }
    const log: Logregel[] = logActie ? [...vers.log, { door: s.email, actie: logActie, op: new Date().toISOString() }] : vers.log
    const velden: Record<string, unknown> = { Scores: JSON.stringify(scores), Log: JSON.stringify(log), ...extra }
    if (datumBewerkbaar) velden.Gespreksdatum = h.gespreksdatum
    if (tekstMag) {
      const teksten = { ...(vers.teksten ?? {}) }
      for (const b of blokken) if (tekstBewerkbaar(b, e!.status, wie)) teksten[b.id] = (h.teksten ?? {})[b.id]?.trim() ?? ''
      velden.Teksten = JSON.stringify(Object.fromEntries(Object.entries(teksten).filter(([, v]) => v)))
    }
    if (evalBewerkbaar) Object.assign(velden, { Observaties: JSON.stringify(h.observaties), BehaaldDiploma: h.behaaldDiploma.trim() })
    if (afsprakenBewerkbaar) Object.assign(velden, { Sterktes: h.sterktes.trim(), Werkpunten: JSON.stringify(h.werkpunten.slice(0, MAX_WERKPUNTEN)), Opvolging: JSON.stringify(h.opvolging) })
    await s.repo.wijzig('trainerEvaluaties', e!.id, velden)
    setConcept(null)
    herlaad()
  }
  const voer = (fn: () => Promise<unknown>, ok: string) => void actie.voer(async () => { await fn(); return ok })
  function verder() {
    const doel = VOLGENDE[e!.status]
    if (!doel) return
    const reden = naarVolgende(ev)
    if (reden) return actie.setFout(reden)
    if (e!.status === 'observatie' && waarschuwing && !window.confirm(`${waarschuwing} Toch naar het gesprek?`)) return
    voer(() => bewaar({ Status: doel }, `naar ${STATUS_NAAM[doel]}`), doel === 'observatie' ? 'Zelfevaluatie ingediend. De evaluator kan nu verder.' : `Evaluatie staat nu op ${STATUS_NAAM[doel]}.`)
  }
  function vraagZelf() {
    const datum = h.gespreksdatum
    if (!window.confirm(`De trainer ${data!.naam(e!.trainerId)} krijgt de opdracht om de zelfevaluatie in te vullen${datum ? ` vóór ${datumNl(deadlineZelf(datum))} (een week voor het gesprek)` : ''}. Je scores en observaties blijven verborgen tot het gesprek. Doorgaan?`)) return
    voer(() => bewaar({ Status: 'zelfevaluatie', ZonderZelf: false }, 'zelfevaluatie gevraagd aan de trainer'), 'Zelfevaluatie gevraagd. De trainer ziet de opdracht op de startpagina.')
  }
  function zonderZelf() {
    if (!window.confirm('Verder zonder zelfevaluatie? De trainer krijgt geen opdracht en ziet de evaluatie pas bij het gesprek.')) return
    voer(() => bewaar({ Status: 'observatie', ZonderZelf: true }, 'verder zonder zelfevaluatie'), 'De evaluatie gaat verder zonder zelfevaluatie.')
  }
  function terugnemen() {
    if (!window.confirm('De vraag om de zelfevaluatie terugnemen? De trainer ziet de evaluatie dan niet meer tot je ze opnieuw vraagt.')) return
    voer(() => bewaar({ Status: 'aangemaakt' }, 'vraag om zelfevaluatie teruggenomen'), 'Teruggezet naar Aangemaakt: de trainer ziet de evaluatie niet meer.')
  }
  const trainerMail = data.personen.get(e.trainerId)?.email ?? ''
  const mailto = trainerMail
    ? `mailto:${trainerMail}?subject=${encodeURIComponent('Zelfevaluatie invullen')}&body=${encodeURIComponent(`Dag ${data.naam(e.trainerId)},\n\nWil je in de app je zelfevaluatie invullen${e.gespreksdatum ? ` vóór ${datumNl(deadlineZelf(e.gespreksdatum))}` : ''}, als voorbereiding op ons gesprek${e.gespreksdatum ? ` van ${datumNl(e.gespreksdatum)}` : ''}?\n${window.location.origin}${window.location.pathname}#/trainersevaluatie/${e.id}\n\nAlvast bedankt.`)}`
    : ''
  function akkoord() {
    voer(async () => {
      const vers = (await s.repo.lijst('trainerEvaluaties', map.trainerEvaluatie)).find((x) => x.id === e!.id) ?? e!
      const nu = vandaag()
      const at = trainer ? nu : vers.akkoordTrainer
      const ae = evaluator ? nu : vers.akkoordEvaluator
      const log = [...vers.log, { door: s.email, actie: `akkoord ${trainer ? 'trainer' : 'evaluator'}`, op: new Date().toISOString() }]
      await s.repo.wijzig('trainerEvaluaties', e!.id, { AkkoordTrainer: at, AkkoordEvaluator: ae, Status: at && ae ? 'afgesloten' : 'akkoord', Log: JSON.stringify(log) })
      herlaad()
    }, 'Akkoord bevestigd.')
  }
  function heropenen() {
    const reden = window.prompt('Waarom heropen je deze evaluatie? (komt in het logboek)')
    if (!reden?.trim()) return
    voer(async () => {
      const log = [...e!.log, { door: s.email, actie: `heropend door de beheerder: ${reden.trim()}`, op: new Date().toISOString() }]
      await s.repo.wijzig('trainerEvaluaties', e!.id, { Status: 'afspraken', AkkoordTrainer: '', AkkoordEvaluator: '', Log: JSON.stringify(log) })
      herlaad()
    }, 'Evaluatie heropend (stap Afspraken).')
  }

  const zetScore = (c: Competentie, v: Partial<ScoreRij>) => zet({ scores: { ...h.scores, [c.id]: { ...(h.scores[c.id] ?? {}), ...v } } })
  const zetWerkpunt = (i: number, v: Partial<Werkpunt>) => zet({ werkpunten: h.werkpunten.map((w, k) => (k === i ? { ...w, ...v } : w)) })
  const zetOpvolging = (wid: string, v: Partial<Opvolging>) => zet({ opvolging: { ...h.opvolging, [wid]: { ...({ gehaald: '', opmerking: '' } as Opvolging), ...h.opvolging[wid], ...v } } })
  const wijzigingen = concept !== null

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link to="/trainersevaluatie" className="niet-afdrukken text-sm text-gedempt hover:text-rood">← Trainersevaluatie</Link>
          <h1 className="mt-1 font-kop text-4xl leading-none font-extrabold uppercase md:text-[44px]">{data.naam(e.trainerId)}</h1>
          <p className="mt-1.5 text-sm text-gedempt">
            {teamNaam(s, e.teamId)} · {MOMENT_NAAM[e.moment]} · gesprek {e.gespreksdatum ? datumNl(e.gespreksdatum) : 'nog te plannen'} · evaluator {data.naam(e.evaluatorId)}
          </p>
          <p className="mt-1 text-sm">
            {e.spelvorm ? <>Spelvorm <b>{e.spelvorm.naam}</b> · vereist diploma: {e.spelvorm.diploma || '–'}</> : 'Geen spelvorm gekoppeld aan deze ploeg.'}
            {' '}· behaald diploma: {evalBewerkbaar ? (
              <input aria-label="Behaald diploma" className="veld inline-block w-40 py-1" value={h.behaaldDiploma} onChange={(x) => zet({ behaaldDiploma: x.target.value })} />
            ) : (e.behaaldDiploma || '–')}
          </p>
        </div>
        <div className="niet-afdrukken flex flex-wrap items-start gap-2">
          <Knop variant="secundair" onClick={() => window.print()}>Afdrukken / PDF</Knop>
          <WordKnoppen sjablonen={data.sjablonen} naam={`Evaluatie ${data.naam(e.trainerId)} ${e.gespreksdatum}`} waarden={() => trainersWaarden(ev, {
            trainer: data.naam(e.trainerId), evaluator: data.naam(e.evaluatorId), ploeg: teamNaam(s, e.teamId),
            seizoen: data.seizoenen.find((x) => x.id === e.seizoenId)?.naam ?? '', vorige: vor, evaluatorZichtbaar: zieEval, zelfZichtbaar: zieZelf, datum: datumNl, vandaag: vandaag(),
          })} />
        </div>
      </div>
      <div className="mb-4"><StapBalk status={e.status} /></div>
      <Melding ok={actie.ok ?? (actie.fout ? null : (location.state as { melding?: string } | null)?.melding)} fout={actie.fout} />
      {slot && (
        <div className="mb-4 rounded-xl border border-rand bg-papier px-4 py-3 text-sm">
          {e.status === 'afgesloten' ? `Afgesloten: akkoord trainer ${datumNl(e.akkoordTrainer)}, evaluator ${datumNl(e.akkoordEvaluator)}. De evaluatie is vergrendeld.` : 'Akkoord gevraagd: de inhoud ligt vast.'}
        </div>
      )}

      {/* Stap 7 van de vorige evaluatie: opvolging van de vorige werkpunten (eerste blok) */}
      {vor && vor.werkpunten.length > 0 && (evaluator || beheerder || idx >= STATUSSEN.indexOf('gesprek')) && (
        <Kaart className="mb-4" aria-label="Opvolging vorige werkpunten">
          <h2 className="mb-2 text-lg font-bold">Opvolging vorige werkpunten</h2>
          <p className="mb-2 text-xs text-gedempt">Uit de evaluatie van {datumNl(vor.gespreksdatum)} ({MOMENT_NAAM[vor.moment]}).</p>
          <ul className="space-y-3">
            {vor.werkpunten.map((w) => {
              const o = h.opvolging[w.id] ?? { gehaald: '', opmerking: '' }
              return (
                <li key={w.id} className="rounded-xl border border-rand p-3 text-sm">
                  <p className="font-semibold">{w.werkpunt}</p>
                  {w.actie && <p className="text-gedempt">Actie: {w.actie}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <span>Gehaald?</span>
                    {(['ja', 'nee'] as const).map((g) => (
                      <label key={g} className="flex items-center gap-1">
                        <input type="radio" name={`gehaald-${w.id}`} disabled={!afsprakenBewerkbaar} checked={o.gehaald === g} onChange={() => zetOpvolging(w.id, { gehaald: g })} /> {g}
                      </label>
                    ))}
                    <input aria-label={`Opmerking opvolging ${w.werkpunt}`} className="veld min-w-48 flex-1 py-1.5" disabled={!afsprakenBewerkbaar} placeholder="opmerking"
                      value={o.opmerking} onChange={(x) => zetOpvolging(w.id, { opmerking: x.target.value })} />
                  </div>
                </li>
              )
            })}
          </ul>
        </Kaart>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          {/* Gesprekweergave */}
          {idx >= STATUSSEN.indexOf('gesprek') && (
            <Kaart className="overflow-x-auto p-0" aria-label="Gesprek">
              <h2 className="px-5 pt-5 pb-2 text-lg font-bold">Gesprek: zelfscore en score evaluator</h2>
              <p className="px-5 pb-3 text-xs text-gedempt">Competenties met een verschil van twee niveaus of meer staan bovenaan: eerste gespreksonderwerp.</p>
              <table className="tabel" aria-label="Zelfscore en score evaluator">
                <thead><tr><th>Competentie</th><th>Zelfscore</th><th>Score evaluator</th></tr></thead>
                <tbody>
                  {gespreksvolgorde(ev).map(({ c, r, signaal }) => (
                    <tr key={c.id} className={cn(signaal && 'bg-geel/40')}>
                      <td className="font-semibold">{c.nummer}. {c.titel} {signaal && <Badge kleur="geel">eerst bespreken</Badge>}</td>
                      <td>{scoreTekst(r.zelf, schaal)}{r.zelfToelichting && <span className="block text-xs text-gedempt">{r.zelfToelichting}</span>}</td>
                      <td>{scoreTekst(r.evaluator, schaal)}{r.evaluatorToelichting && <span className="block text-xs text-gedempt">{r.evaluatorToelichting}</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Kaart>
          )}

          {/* Scoreformulier per competentie */}
          {idx < STATUSSEN.indexOf('gesprek') && comps.map((c) => {
            const r = h.scores[c.id] ?? {}
            const accent = c.nummer === 3 ? e.spelvorm?.accentInhoud : c.nummer === 4 ? e.spelvorm?.accentWedstrijd : ''
            return (
              <Kaart key={c.id} aria-label={`${c.nummer}. ${c.titel}`}>
                <h2 className="text-lg font-bold">{c.nummer}. {c.titel}</h2>
                {c.criteria && (
                  <details className="mt-1 text-sm">
                    <summary className="cursor-pointer text-gedempt">Criteria</summary>
                    <p className="mt-1 whitespace-pre-line">{c.criteria}</p>
                  </details>
                )}
                {accent && <p className="mt-2 rounded-lg bg-papier px-3 py-2 text-sm"><b>Accent {e.spelvorm?.naam}:</b> <span className="whitespace-pre-line">{accent}</span></p>}
                {c.niveaus.some(Boolean) && (
                  <details className="mt-1 text-sm">
                    <summary className="cursor-pointer text-gedempt">Wat je ziet per niveau</summary>
                    <ol className="mt-1 space-y-1">
                      {c.niveaus.map((n, i) => n && <li key={i}><b>{i + 1} {schaal[i]?.naam}:</b> {n}</li>)}
                    </ol>
                  </details>
                )}
                {zieZelf && (
                  <div className="mt-3">
                    <p className="mb-1 text-xs font-semibold text-gedempt uppercase">Zelfscore trainer</p>
                    <ScoreKeuze label={`Zelfscore ${c.titel}`} waarde={r.zelf} schaal={schaal} uit={!zelfBewerkbaar} kies={(v) => zetScore(c, { zelf: v })} />
                    {(zelfBewerkbaar || r.zelfToelichting) && (
                      <textarea aria-label={`Toelichting trainer ${c.titel}`} rows={2} className="veld mt-2" disabled={!zelfBewerkbaar} placeholder="toelichting" value={r.zelfToelichting ?? ''} onChange={(x) => zetScore(c, { zelfToelichting: x.target.value })} />
                    )}
                  </div>
                )}
                {zieEval && !trainer && (
                  <div className="mt-3">
                    <p className="mb-1 text-xs font-semibold text-gedempt uppercase">Score evaluator</p>
                    <ScoreKeuze label={`Score evaluator ${c.titel}`} waarde={r.evaluator} schaal={schaal} uit={!evalBewerkbaar} kies={(v) => zetScore(c, { evaluator: v })} />
                    {(evalBewerkbaar || r.evaluatorToelichting) && (
                      <textarea aria-label={`Toelichting evaluator ${c.titel}`} rows={2} className="veld mt-2" disabled={!evalBewerkbaar} placeholder="toelichting" value={r.evaluatorToelichting ?? ''} onChange={(x) => zetScore(c, { evaluatorToelichting: x.target.value })} />
                    )}
                  </div>
                )}
              </Kaart>
            )
          })}

          {/* Tekstblokken (na de competenties) */}
          {blokken.filter((b) => tekstZichtbaar(b, e.status, rol)).map((b) => {
            const mag = tekstBewerkbaar(b, e.status, wie)
            const tekst = (h.teksten ?? {})[b.id] ?? ''
            return (
              <Kaart key={b.id} aria-label={`${b.nummer}. ${b.titel}`}>
                <h2 className="text-lg font-bold">{b.nummer}. {b.titel}</h2>
                <p className="mb-2 text-xs text-gedempt">In te vullen door {b.invuller === 'trainer' ? 'de trainer' : 'de evaluator'}</p>
                {b.uitleg && <p className="mb-2 text-sm whitespace-pre-line text-gedempt">{b.uitleg}</p>}
                {mag ? (
                  <textarea aria-label={b.titel} rows={4} className="veld" value={tekst} onChange={(x) => zet({ teksten: { ...(h.teksten ?? {}), [b.id]: x.target.value } })} />
                ) : (
                  <p className="text-sm whitespace-pre-line">{tekst || <span className="text-gedempt">Nog niet ingevuld.</span>}</p>
                )}
              </Kaart>
            )
          })}

          {/* Afspraken */}
          {idx >= STATUSSEN.indexOf('afspraken') && (
            <Kaart aria-label="Afspraken">
              <h2 className="mb-2 text-lg font-bold">Afspraken</h2>
              <label className="label" htmlFor="te-sterk">Sterke punten</label>
              <textarea id="te-sterk" rows={3} className="veld" disabled={!afsprakenBewerkbaar} value={h.sterktes} onChange={(x) => zet({ sterktes: x.target.value })} />
              <h3 className="mt-4 mb-2 font-semibold">Werkpunten ({h.werkpunten.length}/{MAX_WERKPUNTEN})</h3>
              <ol className="space-y-3">
                {h.werkpunten.map((w, i) => (
                  <li key={w.id} className="grid gap-2 rounded-xl border border-rand p-3 sm:grid-cols-2" aria-label={`Werkpunt ${i + 1}`}>
                    <div className="sm:col-span-2">
                      <label className="label" htmlFor={`wp-${w.id}`}>Werkpunt {i + 1}</label>
                      <input id={`wp-${w.id}`} className="veld" disabled={!afsprakenBewerkbaar} value={w.werkpunt} onChange={(x) => zetWerkpunt(i, { werkpunt: x.target.value })} />
                    </div>
                    <div>
                      <label className="label" htmlFor={`wa-${w.id}`}>Concrete actie</label>
                      <textarea id={`wa-${w.id}`} rows={2} className="veld" disabled={!afsprakenBewerkbaar} value={w.actie} onChange={(x) => zetWerkpunt(i, { actie: x.target.value })} />
                    </div>
                    <div>
                      <label className="label" htmlFor={`wo-${w.id}`}>Ondersteuning door de club</label>
                      <textarea id={`wo-${w.id}`} rows={2} className="veld" disabled={!afsprakenBewerkbaar} value={w.ondersteuning} onChange={(x) => zetWerkpunt(i, { ondersteuning: x.target.value })} />
                    </div>
                    <div>
                      <label className="label" htmlFor={`wd-${w.id}`}>Deadline</label>
                      <input id={`wd-${w.id}`} type="date" className="veld" disabled={!afsprakenBewerkbaar} value={w.deadline} onChange={(x) => zetWerkpunt(i, { deadline: x.target.value })} />
                    </div>
                    {afsprakenBewerkbaar && (
                      <div className="flex items-end"><Knop variant="stil" className="text-rood" onClick={() => zet({ werkpunten: h.werkpunten.filter((_, k) => k !== i) })}>Werkpunt weghalen</Knop></div>
                    )}
                  </li>
                ))}
              </ol>
              {afsprakenBewerkbaar && h.werkpunten.length < MAX_WERKPUNTEN && (
                <Knop variant="secundair" className="mt-3" onClick={() => zet({ werkpunten: [...h.werkpunten, { id: nieuwId(), werkpunt: '', actie: '', ondersteuning: '', deadline: '' }] })}>Werkpunt toevoegen</Knop>
              )}
            </Kaart>
          )}
        </div>

        <div className="niet-afdrukken space-y-4">
          <Kaart>
            <h2 className="mb-1 text-lg font-bold">Stap {stapVan(e.status) + 1}: {STAPPEN[stapVan(e.status)]}</h2>
            <p className="mb-3 text-xs text-gedempt">
              {e.status === 'aangemaakt' && 'Enkel jij ziet deze evaluatie. Registreer observaties en scores. Wil je dat de trainer zich voorbereidt, vraag dan de zelfevaluatie; je kan ook verder zonder.'}
              {e.status === 'zelfevaluatie' && (trainer ? `Vul per competentie je zelfscore en een toelichting in. Deadline: ${datumNl(deadlineZelf(e.gespreksdatum))}.` : `De trainer vult de zelfevaluatie in (deadline ${e.gespreksdatum ? datumNl(deadlineZelf(e.gespreksdatum)) : '–'}). Je kan al observaties en scores registreren; de trainer ziet ze pas bij het gesprek.`)}
              {e.status === 'observatie' && (trainer ? (e.zonderZelf ? 'De evaluator observeert en scoort. Er werd geen zelfevaluatie gevraagd.' : 'Je zelfevaluatie is ingediend. De evaluator observeert en scoort.') : 'Registreer minstens twee trainingen en één wedstrijd en vul per competentie de score evaluator in.')}
              {e.status === 'gesprek' && 'Bespreek de scores, eerst de gemarkeerde competenties.'}
              {e.status === 'afspraken' && `Leg de sterke punten en maximaal ${MAX_WERKPUNTEN} werkpunten vast.`}
              {e.status === 'akkoord' && 'Trainer en evaluator bevestigen elk hun akkoord. Daarna is de evaluatie vergrendeld.'}
              {e.status === 'afgesloten' && 'De werkpunten worden opgevolgd bij de volgende evaluatie van deze trainer.'}
            </p>
            <div className="flex flex-col gap-2">
              {(zelfBewerkbaar || evalBewerkbaar || afsprakenBewerkbaar || tekstMag) && (
                <Knop variant="secundair" disabled={actie.bezig || !wijzigingen} onClick={() => voer(() => bewaar(), 'Opgeslagen.')}>Opslaan</Knop>
              )}
              {zelfBewerkbaar && <Knop disabled={actie.bezig} onClick={verder}>Zelfevaluatie indienen</Knop>}
              {datumBewerkbaar && (
                <div>
                  <label className="label" htmlFor="te-gesprek">Gespreksdatum</label>
                  <input id="te-gesprek" type="date" className="veld" value={h.gespreksdatum} onChange={(x) => zet({ gespreksdatum: x.target.value })} />
                </div>
              )}
              {evaluator && e.status === 'aangemaakt' && <Knop disabled={actie.bezig} onClick={vraagZelf}>Zelfevaluatie vragen aan de trainer</Knop>}
              {evaluator && e.status === 'aangemaakt' && <Knop variant="secundair" disabled={actie.bezig} onClick={zonderZelf}>Verder zonder zelfevaluatie</Knop>}
              {evaluator && e.status === 'zelfevaluatie' && mailto && (
                <a href={mailto} className="text-sm font-semibold hover:text-rood">E-mail naar de trainer (herinnering)</a>
              )}
              {evaluator && zelfTerugneembaar(e) && <Knop variant="stil" disabled={actie.bezig} onClick={terugnemen}>Vraag om zelfevaluatie terugnemen</Knop>}
              {evaluator && e.status === 'observatie' && <Knop disabled={actie.bezig} onClick={verder}>Naar het gesprek</Knop>}
              {evaluator && e.status === 'gesprek' && <Knop disabled={actie.bezig} onClick={verder}>Naar de afspraken</Knop>}
              {evaluator && e.status === 'afspraken' && <Knop disabled={actie.bezig} onClick={verder}>Akkoord vragen</Knop>}
              {e.status === 'akkoord' && ((trainer && !e.akkoordTrainer) || (evaluator && !e.akkoordEvaluator)) && (
                <Knop disabled={actie.bezig} onClick={akkoord}>Akkoord bevestigen</Knop>
              )}
              {e.status === 'akkoord' && (
                <p className="text-xs text-gedempt">Akkoord trainer: {e.akkoordTrainer ? datumNl(e.akkoordTrainer) : 'nog niet'} · evaluator: {e.akkoordEvaluator ? datumNl(e.akkoordEvaluator) : 'nog niet'}</p>
              )}
              {beheerder && slot && <Knop variant="secundair" disabled={actie.bezig} onClick={heropenen}>Heropenen (beheerder)</Knop>}
            </div>
          </Kaart>
          {!trainer && idx <= STATUSSEN.indexOf('observatie') && (
            <Kaart aria-label="Observaties">
              <h2 className="mb-2 text-lg font-bold">Observaties</h2>
              {waarschuwing && <p className="mb-2 rounded-lg bg-geel/40 px-3 py-2 text-xs">{waarschuwing}</p>}
              <ul className="mb-2 space-y-2 text-sm">
                {h.observaties.map((o, i) => (
                  <li key={o.id} className="rounded-lg border border-rand p-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{o.type === 'training' ? 'Training' : 'Wedstrijd'} · {o.datum ? datumNl(o.datum) : 'geen datum'}</span>
                      {evalBewerkbaar && <button type="button" className="text-xs text-rood" onClick={() => zet({ observaties: h.observaties.filter((_, k) => k !== i) })}>weg</button>}
                    </div>
                    {o.notitie && <p className="text-gedempt">{o.notitie}</p>}
                  </li>
                ))}
              </ul>
              {evalBewerkbaar && <NieuweObservatie voeg={(o) => zet({ observaties: [...h.observaties, o] })} />}
            </Kaart>
          )}
          {(beheerder || evaluator) && e.log.length > 0 && (
            <Kaart>
              <details>
                <summary className="cursor-pointer text-sm font-semibold">Logboek ({e.log.length})</summary>
                <ul className="mt-2 space-y-1 text-xs text-gedempt">
                  {e.log.map((l, i) => <li key={i}>{new Date(l.op).toLocaleString('nl-BE', { dateStyle: 'short', timeStyle: 'short' })}: {l.actie} ({l.door})</li>)}
                </ul>
              </details>
            </Kaart>
          )}
          {beheerder && (
            <Kaart>
              <Link to={`/trainersevaluatie/trainer/${e.trainerId}`} className="text-sm font-semibold hover:text-rood">Trainersdossier van {data.naam(e.trainerId)}</Link>
              {e.status !== 'afgesloten' && (
                <Knop variant="stil" className="mt-2 text-rood" onClick={() => {
                  if (!window.confirm('Deze evaluatie verwijderen?')) return
                  voer(async () => { await s.repo.verwijder('trainerEvaluaties', e.id, `Trainersevaluatie ${data.naam(e.trainerId)}`); nav('/trainersevaluatie') }, 'Verwijderd.')
                }}>Evaluatie verwijderen</Knop>
              )}
            </Kaart>
          )}
        </div>
      </div>
    </div>
  )
}

function NieuweObservatie({ voeg }: { voeg: (o: Observatie) => void }) {
  const [o, setO] = useState<Observatie>({ id: '', type: 'training', datum: vandaag(), notitie: '' })
  return (
    <div className="space-y-2 border-t border-rand pt-2 text-sm">
      <div className="flex gap-2">
        <select aria-label="Soort observatie" className="veld" value={o.type} onChange={(x) => setO({ ...o, type: x.target.value as Observatie['type'] })}>
          <option value="training">Training</option>
          <option value="wedstrijd">Wedstrijd</option>
        </select>
        <input aria-label="Datum observatie" type="date" className="veld" value={o.datum} onChange={(x) => setO({ ...o, datum: x.target.value })} />
      </div>
      <textarea aria-label="Notitie observatie" rows={2} className="veld" placeholder="korte notitie" value={o.notitie} onChange={(x) => setO({ ...o, notitie: x.target.value })} />
      <Knop variant="secundair" onClick={() => { voeg({ ...o, id: nieuwId(), notitie: o.notitie.trim() }); setO({ ...o, notitie: '' }) }}>Observatie toevoegen</Knop>
    </div>
  )
}
