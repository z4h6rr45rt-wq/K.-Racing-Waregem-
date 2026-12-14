import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import {
  MOMENTEN,
  MOMENT_NAAM,
  STATUSSEN,
  STATUS_NAAM,
  deadlineZelf,
  evolutie,
  herinneringZelf,
  magAanmaken,
  spelvormVoor,
  werkingVoor,
  type Moment,
  type Score,
  type Status,
} from '../../data/trainersevaluatie'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'
import { MODULE, laad, leeftijdVan, teamNaam, type Data } from './gedeeld'
import { TemplateBeheer } from './Template'
import { SjablonenBeheer } from '../Sjablonen'
import { TRAINERS_VELDEN, leegTrainersWaarden, trainersVeldnamen } from '../../data/sjabloonvelden'

const STATUS_KLEUR: Record<Status, 'grijs' | 'geel' | 'groen' | 'rood'> = {
  aangemaakt: 'grijs', zelfevaluatie: 'geel', observatie: 'geel', gesprek: 'geel', afspraken: 'geel', akkoord: 'geel', afgesloten: 'groen',
}

// ------------------------------------------------------------ overzicht

export function Trainersevaluatie() {
  const s = useSessie()
  const location = useLocation()
  const { data, fout, herlaad } = useLaden(() => laad(s), [s])
  const [tab, setTab] = useState<'evaluaties' | 'evaluatoren' | 'template' | 'sjablonen'>('evaluaties')
  const [nieuw, setNieuw] = useState(false)
  const [filter, setFilter] = useState({ seizoen: '', moment: '', werking: '', status: '', archief: false })
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const { r } = data
  const seizoen = filter.seizoen || s.actiefSeizoen?.id || ''
  const lijst = data.evaluaties
    .filter((e) => (!seizoen || e.seizoenId === seizoen) && (!filter.moment || e.moment === filter.moment) && (!filter.status || e.status === filter.status) && e.gearchiveerd === filter.archief)
    .filter((e) => !filter.werking || werkingVoor(data.template.werkingen, leeftijdVan(s, e.teamId))?.id === filter.werking)
    .sort((a, b) => a.gespreksdatum.localeCompare(b.gespreksdatum) || data.naam(a.trainerId).localeCompare(data.naam(b.trainerId)))
  const kanAanmaken = r.beheerder || data.toegewezen.length > 0
  const melding = (location.state as { melding?: string } | null)?.melding
  const knop = (v: typeof tab, label: string) => (
    <button key={v} onClick={() => setTab(v)} aria-pressed={tab === v} className={cn('px-3 py-2', tab === v ? 'bg-inkt font-semibold text-white' : 'hover:bg-papier')}>{label}</button>
  )
  const sel = (id: string, label: string, waarde: string, zet: (v: string) => void, opties: [string, string][]) => (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <select id={id} className="veld" value={waarde} onChange={(x) => zet(x.target.value)}>
        {opties.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
      </select>
    </div>
  )

  return (
    <Vereist ok={s.heeftErgens(MODULE)}>
      <PaginaKop titel="Trainersevaluatie" uitleg="Ontwikkelingsgericht: zelfevaluatie, observatie, gesprek en maximaal drie werkpunten die bij de volgende evaluatie opgevolgd worden. Geen ranglijsten of vergelijkingen tussen trainers.">
        {kanAanmaken && tab === 'evaluaties' && <Knop onClick={() => setNieuw(!nieuw)} aria-expanded={nieuw}>Nieuwe evaluatie</Knop>}
      </PaginaKop>
      <Melding ok={melding} />
      {r.beheerder && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="flex overflow-hidden rounded-xl border border-rand text-sm">
            {knop('evaluaties', 'Evaluaties')}
            {knop('evaluatoren', 'Evaluatoren')}
            {knop('template', 'Template')}
            {knop('sjablonen', 'Word-sjablonen')}
          </div>
          <Link to="/trainersevaluatie/leeg" className="text-sm text-gedempt hover:text-rood">Leeg formulier afdrukken</Link>
        </div>
      )}
      {tab === 'template' && r.beheerder ? (
        <TemplateBeheer data={data} herlaad={herlaad} />
      ) : tab === 'sjablonen' && r.beheerder ? (
        <SjablonenBeheer doel="trainersevaluatie" velden={TRAINERS_VELDEN} veldnamen={trainersVeldnamen}
          leeg={() => leegTrainersWaarden(data.template, s.actiefSeizoen?.naam ?? '', datumNl, vandaag())} />
      ) : tab === 'evaluatoren' && r.beheerder ? (
        <Evaluatoren data={data} herlaad={herlaad} />
      ) : (
        <>
          {nieuw && <NieuweEvaluatie data={data} sluit={() => setNieuw(false)} />}
          <Kaart className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {sel('tf-seizoen', 'Seizoen', seizoen, (v) => setFilter({ ...filter, seizoen: v }), data.seizoenen.map((x) => [x.id, x.naam]))}
            {sel('tf-moment', 'Moment', filter.moment, (v) => setFilter({ ...filter, moment: v }), [['', 'Alle'], ...MOMENTEN.map((m) => [m, MOMENT_NAAM[m]] as [string, string])])}
            {sel('tf-werking', 'Werking', filter.werking, (v) => setFilter({ ...filter, werking: v }), [['', 'Alle'], ...data.template.werkingen.map((w) => [w.id, w.naam] as [string, string])])}
            {sel('tf-status', 'Status', filter.status, (v) => setFilter({ ...filter, status: v }), [['', 'Alle'], ...STATUSSEN.map((x) => [x, STATUS_NAAM[x]] as [string, string])])}
            {r.beheerder && (
              <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" checked={filter.archief} onChange={(x) => setFilter({ ...filter, archief: x.target.checked })} /> Gearchiveerd</label>
            )}
          </Kaart>
          {lijst.length === 0 ? (
            <Kaart className="text-sm text-gedempt">{data.template.competenties.length === 0 && r.beheerder ? 'Vul eerst het template in (tabblad Template): de schaal, de competenties en de spelvormen.' : 'Geen evaluaties.'}</Kaart>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Evaluaties">
              {lijst.map((e) => (
                <li key={e.id}>
                  <Link to={`/trainersevaluatie/${e.id}`} className="block h-full rounded-2xl border border-rand bg-kaart p-4 hover:border-inkt">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold">{data.naam(e.trainerId)}</span>
                      <Badge kleur={STATUS_KLEUR[e.status]}>{STATUS_NAAM[e.status]}</Badge>
                    </div>
                    <div className="mt-1 text-sm text-gedempt">{teamNaam(s, e.teamId)} · {MOMENT_NAAM[e.moment]}</div>
                    <div className="mt-1 text-xs text-gedempt">Gesprek {e.gespreksdatum ? datumNl(e.gespreksdatum) : 'nog te plannen'} · evaluator {data.naam(e.evaluatorId)}</div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Vereist>
  )
}

// ------------------------------------------------------------ nieuwe evaluatie

function NieuweEvaluatie({ data, sluit }: { data: Data; sluit: () => void }) {
  const s = useSessie()
  const nav = useNavigate()
  const actie = useActie()
  const { r } = data
  const trainers = [...data.trainers].filter(([id]) => magAanmaken(id, { ...r, toegewezen: data.toegewezen })).sort((a, b) => a[1].naam.localeCompare(b[1].naam))
  const evaluatoren = [...new Set([r.ikId, ...data.evaluatoren.map((x) => x.evaluatorId)])]
  const [c, setC] = useState({ trainerId: '', teamId: '', moment: (Number(vandaag().slice(5, 7)) >= 3 ? 'eind' : 'tussentijds') as Moment, gespreksdatum: '', evaluatorId: r.ikId })
  const tr = data.trainers.get(c.trainerId)
  const teamId = c.teamId || tr?.teams[0]?.teamId || ''
  const spelvorm = spelvormVoor(data.template.spelvormen, leeftijdVan(s, teamId))
  const geenTemplate = data.template.competenties.filter((x) => x.actief).length === 0

  function maak() {
    void actie.voer(async () => {
      if (!c.trainerId || !teamId) throw new Error('Kies een trainer en een ploeg.')
      if (c.evaluatorId === c.trainerId) throw new Error('De evaluator kan niet de trainer zelf zijn.')
      if (geenTemplate) throw new Error('Het template heeft nog geen competenties.')
      const item = await s.repo.maak('trainerEvaluaties', {
        Title: `${data.naam(c.trainerId)} ${MOMENT_NAAM[c.moment]}`,
        TrainerId: c.trainerId, TeamId: teamId, EvaluatorId: c.evaluatorId, SeizoenId: s.actiefSeizoen?.id ?? '', Moment: c.moment, Gespreksdatum: c.gespreksdatum,
        Status: 'aangemaakt',
        Spelvorm: spelvorm ? JSON.stringify({ naam: spelvorm.naam, diploma: spelvorm.diploma, accentInhoud: spelvorm.accentInhoud, accentWedstrijd: spelvorm.accentWedstrijd }) : '',
        Competenties: JSON.stringify(data.template.competenties.filter((x) => x.actief)),
        Tekstblokken: JSON.stringify(data.template.tekstblokken.filter((x) => x.actief)),
        Teksten: '{}',
        Schaal: JSON.stringify(data.template.schaal),
        Scores: '{}', Observaties: '[]', Werkpunten: '[]', Opvolging: '{}', Sterktes: '', BehaaldDiploma: '',
        Log: JSON.stringify([{ door: s.email, actie: 'aangemaakt', op: new Date().toISOString() }]),
        Door: s.email,
      })
      nav(`/trainersevaluatie/${item.id}`, { state: { melding: 'Evaluatie aangemaakt. De trainer ziet ze nog niet: vul je eigen scores en observaties in en vraag de zelfevaluatie wanneer je wil.' } })
    })
  }

  return (
    <Kaart className="mb-4" aria-label="Nieuwe evaluatie">
      <h2 className="mb-3 text-lg font-bold">Nieuwe evaluatie</h2>
      <Melding fout={actie.fout} />
      {geenTemplate && <p className="mb-3 text-sm text-rood">Het template heeft nog geen competenties. De beheerder vult ze in onder Template.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label className="label" htmlFor="tn-trainer">Trainer</label>
          <select id="tn-trainer" className="veld" value={c.trainerId} onChange={(x) => setC({ ...c, trainerId: x.target.value, teamId: '' })}>
            <option value="">Kies...</option>
            {trainers.map(([id, t]) => <option key={id} value={id}>{t.naam}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="tn-team">Ploeg</label>
          <select id="tn-team" className="veld" value={teamId} onChange={(x) => setC({ ...c, teamId: x.target.value })}>
            {(tr?.teams ?? []).map((t) => <option key={t.teamId} value={t.teamId}>{teamNaam(s, t.teamId)} ({t.functie})</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="tn-moment">Moment</label>
          <select id="tn-moment" className="veld" value={c.moment} onChange={(x) => setC({ ...c, moment: x.target.value as Moment })}>
            {MOMENTEN.map((m) => <option key={m} value={m}>{MOMENT_NAAM[m]}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="tn-datum">Gespreksdatum</label>
          <input id="tn-datum" type="date" className="veld" value={c.gespreksdatum} onChange={(x) => setC({ ...c, gespreksdatum: x.target.value })} />
        </div>
        {r.beheerder && (
          <div>
            <label className="label" htmlFor="tn-evaluator">Evaluator</label>
            <select id="tn-evaluator" className="veld" value={c.evaluatorId} onChange={(x) => setC({ ...c, evaluatorId: x.target.value })}>
              {evaluatoren.map((id) => <option key={id} value={id}>{data.naam(id)}</option>)}
            </select>
          </div>
        )}
      </div>
      <p className="mt-2 text-sm text-gedempt">
        {teamId ? (spelvorm ? `Spelvorm ${spelvorm.naam}, vereist diploma: ${spelvorm.diploma || '–'}.` : 'Geen spelvorm gekoppeld aan de leeftijd van deze ploeg (Template → Spelvormen).') : ''}
        {c.gespreksdatum && ` Deadline zelfevaluatie: ${datumNl(deadlineZelf(c.gespreksdatum))}.`}
      </p>
      {trainers.length === 0 && <p className="mt-2 text-sm text-gedempt">Geen trainers om te evalueren{r.beheerder ? '' : ': de beheerder wijst je trainers toe'}.</p>}
      <div className="mt-3 flex gap-2">
        <Knop onClick={maak} disabled={actie.bezig}>Evaluatie aanmaken</Knop>
        <Knop variant="secundair" onClick={sluit}>Annuleren</Knop>
      </div>
    </Kaart>
  )
}

// ------------------------------------------------------------ evaluatoren toewijzen (beheerder)

function Evaluatoren({ data, herlaad }: { data: Data; herlaad: () => void }) {
  const s = useSessie()
  const actie = useActie()
  const [kies, setKies] = useState('')
  const kandidaten = [...data.personen.values()].filter((p) => !p.gearchiveerd && p.email).sort((a, b) => data.naam(a.id).localeCompare(data.naam(b.id)))
  const trainers = [...data.trainers].sort((a, b) => a[1].naam.localeCompare(b[1].naam))
  function zet(evaluatorId: string, trainerIds: string[]) {
    void actie.voer(async () => {
      const bestaand = data.evaluatoren.find((x) => x.evaluatorId === evaluatorId)
      if (bestaand) await s.repo.wijzig('trainerevalEvaluatoren', bestaand.id, { TrainerIds: trainerIds.join(',') })
      else await s.repo.maak('trainerevalEvaluatoren', { Title: data.naam(evaluatorId), EvaluatorId: evaluatorId, TrainerIds: trainerIds.join(','), Door: s.email })
      herlaad()
      return 'Toewijzing bewaard.'
    })
  }
  return (
    <div className="space-y-4">
      <Melding ok={actie.ok} fout={actie.fout} />
      <Kaart>
        <h2 className="mb-1 text-lg font-bold">Evaluatoren</h2>
        <p className="mb-3 text-sm text-gedempt">Een evaluator (bv. het hoofd trainerskorps of de sportieve coördinatie) maakt evaluaties aan voor de trainers die hier aangevinkt zijn. Hij of zij heeft ook het recht Aanmaken op de module Trainersevaluatie nodig (Administration Center → Rollen).</p>
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="label" htmlFor="te-evaluator">Evaluator toevoegen</label>
            <select id="te-evaluator" className="veld" value={kies} onChange={(x) => setKies(x.target.value)}>
              <option value="">Kies...</option>
              {kandidaten.filter((p) => !data.evaluatoren.some((x) => x.evaluatorId === p.id)).map((p) => <option key={p.id} value={p.id}>{data.naam(p.id)}</option>)}
            </select>
          </div>
          <Knop variant="secundair" disabled={!kies || actie.bezig} onClick={() => { zet(kies, []); setKies('') }}>Toevoegen</Knop>
        </div>
      </Kaart>
      {data.evaluatoren.map((x) => (
        <Kaart key={x.id} aria-label={`Evaluator ${data.naam(x.evaluatorId)}`}>
          <h3 className="mb-2 font-semibold">{data.naam(x.evaluatorId)}</h3>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {trainers.filter(([id]) => id !== x.evaluatorId).map(([id, t]) => (
              <label key={id} className="flex items-center gap-1.5">
                <input type="checkbox" checked={x.trainerIds.includes(id)} disabled={actie.bezig}
                  onChange={(ev) => zet(x.evaluatorId, ev.target.checked ? [...x.trainerIds, id] : x.trainerIds.filter((y) => y !== id))} />
                {t.naam}
              </label>
            ))}
          </div>
        </Kaart>
      ))}
    </div>
  )
}

// ------------------------------------------------------------ trainersdossier

const kort = (x: Score | undefined) => (x === undefined ? '–' : x === 'nvt' ? 'n.v.t.' : String(x))

export function Trainersdossier() {
  const { persoonId = '' } = useParams()
  const s = useSessie()
  const nav = useNavigate()
  const actie = useActie()
  const { data, fout, herlaad } = useLaden(() => laad(s), [s])
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const eigen = data.evaluaties.filter((e) => e.trainerId === persoonId)
  if (!eigen.length && !data.r.beheerder) return <p className="text-sm text-rood">Geen evaluaties of geen toegang.</p>
  const { evaluaties, rijen } = evolutie(eigen)
  const lopend = eigen.filter((e) => e.status !== 'afgesloten')
  const beheer = data.r.beheerder && persoonId !== data.r.ikId
  function archiveer(aan: boolean) {
    void actie.voer(async () => {
      for (const e of eigen) await s.repo.wijzig('trainerEvaluaties', e.id, { Gearchiveerd: aan })
      herlaad()
      return aan ? 'Evaluaties gearchiveerd.' : 'Uit het archief gehaald.'
    })
  }
  function verwijderAlles() {
    if (!window.confirm(`Alle ${eigen.length} evaluaties van ${data!.naam(persoonId)} definitief verwijderen? (bv. omdat de trainer de club verlaten heeft)`)) return
    void actie.voer(async () => {
      for (const e of eigen) await s.repo.verwijder('trainerEvaluaties', e.id, `Trainersevaluatie ${data!.naam(persoonId)}`)
      nav('/trainersevaluatie', { state: { melding: 'Evaluaties verwijderd.' } })
    })
  }
  return (
    <div>
      <Link to="/trainersevaluatie" className="text-sm text-gedempt hover:text-rood">← Trainersevaluatie</Link>
      <PaginaKop titel={`Trainersdossier ${data.naam(persoonId)}`} uitleg="Alle afgesloten evaluaties over de seizoenen heen, met per competentie de zelfscore en de score van de evaluator.">
        <Link to={`/staf/${persoonId}`} className="text-sm text-gedempt hover:text-rood">Trainersfiche</Link>
      </PaginaKop>
      <Melding ok={actie.ok} fout={actie.fout} />
      <Kaart className="mb-4 overflow-x-auto p-0">
        {evaluaties.length === 0 ? (
          <p className="p-5 text-sm text-gedempt">Nog geen afgesloten evaluaties.</p>
        ) : (
          <table className="tabel" aria-label="Evolutie per competentie">
            <thead>
              <tr>
                <th>Competentie</th>
                {evaluaties.map((e) => <th key={e.id}><Link to={`/trainersevaluatie/${e.id}`} className="hover:text-rood">{datumNl(e.gespreksdatum)}</Link><span className="block text-xs font-normal">{MOMENT_NAAM[e.moment]}</span></th>)}
              </tr>
            </thead>
            <tbody>
              {rijen.map((r) => (
                <tr key={r.titel}>
                  <td className="font-semibold">{r.titel}</td>
                  {r.scores.map((x, i) => <td key={i}>zelf {kort(x.zelf)} · evaluator {kort(x.evaluator)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Kaart>
      {lopend.length > 0 && (
        <Kaart className="mb-4">
          <h2 className="mb-2 font-semibold">Lopend</h2>
          <ul className="text-sm">{lopend.map((e) => <li key={e.id}><Link to={`/trainersevaluatie/${e.id}`} className="hover:text-rood">{MOMENT_NAAM[e.moment]} · {STATUS_NAAM[e.status]}</Link></li>)}</ul>
        </Kaart>
      )}
      {beheer && eigen.length > 0 && (
        <Kaart>
          <h2 className="mb-1 font-semibold">Trainer verlaat de club</h2>
          <p className="mb-2 text-sm text-gedempt">Archiveren verbergt de evaluaties uit het overzicht (filter Gearchiveerd). Verwijderen is definitief en komt in de auditlog.</p>
          <div className="flex flex-wrap gap-2">
            <Knop variant="secundair" disabled={actie.bezig} onClick={() => archiveer(!eigen.every((e) => e.gearchiveerd))}>{eigen.every((e) => e.gearchiveerd) ? 'Uit het archief halen' : 'Alles archiveren'}</Knop>
            <Knop variant="gevaar" disabled={actie.bezig} onClick={verwijderAlles}>Alles verwijderen</Knop>
          </div>
        </Kaart>
      )}
    </div>
  )
}

// ------------------------------------------------------------ meldingen op de startpagina

export function TrainersevaluatieMeldingen() {
  const s = useSessie()
  const aan = s.heeftErgens(MODULE)
  const { data } = useLaden(async () => (aan ? laad(s).catch(() => null) : null), [s, aan])
  if (!data) return null
  const nu = vandaag()
  const ik = data.r.ikId
  const regels = data.evaluaties
    .filter((e) => !e.gearchiveerd)
    .flatMap((e) => {
      const trainer = e.trainerId === ik
      const evaluator = e.evaluatorId === ik
      if (trainer && e.status === 'zelfevaluatie')
        return [{ e, tekst: `Zelfevaluatie invullen${e.gespreksdatum ? ` vóór ${datumNl(deadlineZelf(e.gespreksdatum))}` : ''}`, dringend: herinneringZelf(e, nu) }]
      if (evaluator && e.status === 'observatie' && !e.zonderZelf) return [{ e, tekst: `Zelfevaluatie van ${data.naam(e.trainerId)} is klaar`, dringend: false }]
      if (e.status === 'akkoord' && ((trainer && !e.akkoordTrainer) || (evaluator && !e.akkoordEvaluator))) return [{ e, tekst: 'Akkoord gevraagd', dringend: true }]
      return []
    })
  if (!regels.length) return null
  return (
    <section aria-label="Trainersevaluatie">
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="font-kop text-2xl font-bold">Trainersevaluatie</h2>
        <Link to="/trainersevaluatie" className="text-sm text-gedempt hover:text-rood">openen</Link>
      </div>
      <ul className="space-y-2">
        {regels.map(({ e, tekst, dringend }) => (
          <li key={e.id}>
            <Link to={`/trainersevaluatie/${e.id}`} className="flex items-center gap-3 rounded-2xl border border-rand bg-kaart px-3 py-2.5 hover:border-inkt">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{tekst}</span>
                <span className="block truncate text-xs text-gedempt">{data.naam(e.trainerId)} · {MOMENT_NAAM[e.moment]}</span>
              </span>
              <Badge kleur={dringend ? 'rood' : 'geel'}>{dringend ? 'dringend' : 'te doen'}</Badge>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
