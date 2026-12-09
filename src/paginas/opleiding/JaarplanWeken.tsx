import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { plusDagen, weekStart } from '../../data/planning'
import type { Jaarplan } from '../../data/opleiding'
import {
  DOELVAKKEN,
  DOELVAK_CODES,
  WEEKGROEPEN,
  WEEKVELDEN,
  WEEKVELD_CODES,
  begrippenIn,
  doelenNaarTekst,
  faseKleur,
  heeftDoelen,
  leesJaarplanImport,
  perBlok,
  weekMaandagen,
  voegBegrippenToe,
  weekOp,
  weekPerGroep,
  wekenNaarTekst,
  type Begrip,
  type JaarplanImport,
  type PlanDoelen,
  type PlanWeek,
  type WeekVeld,
} from '../../data/jaarplanWeken'
import { Badge, Kaart, Knop, Melding, cn, datumNl, useActie } from '../../ui'
import { opleidingRechten } from './Leerlijnen'

const MAANDEN = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']
const kort = (d: string) => `${Number(d.slice(8, 10))} ${MAANDEN[Number(d.slice(5, 7)) - 1]}`

export function FaseLabel({ fase }: { fase?: string }) {
  if (!fase) return null
  return (
    <span className="inline-block rounded px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-white uppercase" style={{ background: faseKleur(fase) }}>
      {fase}
    </span>
  )
}

// ---------------------------------------------------------------- dashboard

/** Weekdashboard: per blok een tegel per week; klikken toont de inhoud van die week */
export function WekenDashboard({
  plan,
  magWijzigen,
  bewaar,
  nu,
}: {
  plan: Jaarplan
  magWijzigen: boolean
  bewaar: (velden: Record<string, unknown>, melding: string) => void
  nu: string
}) {
  const [zoek, setZoek] = useSearchParams()
  const gekozen = Number(zoek.get('week')) || null
  const kies = (nr: number | null) => {
    const z = new URLSearchParams(zoek)
    if (nr) z.set('week', String(nr))
    else z.delete('week')
    setZoek(z, { replace: false })
    window.scrollTo?.({ top: 0 })
  }
  const weken = plan.weken
  const laatste = weken[weken.length - 1]?.nr ?? 0
  const maandagen = weekMaandagen(plan.start, laatste, plan.rustweken)
  const datumVan = (nr: number) => maandagen[nr - 1] ?? ''
  const deze = weekOp(plan, nu)
  const begrippen = plan.doelen?.begrippen ?? []
  const week = gekozen ? weken.find((w) => w.nr === gekozen) : undefined

  if (gekozen && week) {
    const i = weken.indexOf(week)
    return (
      <WeekDetail
        key={week.nr}
        week={week}
        van={datumVan(week.nr)}
        isNu={deze?.nr === week.nr}
        vorige={weken[i - 1]?.nr}
        volgende={weken[i + 1]?.nr}
        kies={kies}
        begrippen={begrippen}
        magWijzigen={magWijzigen}
        bewaarWeek={(w) => bewaar({ Weken: wekenNaarTekst(weken.map((x) => (x.nr === w.nr ? w : x))) }, `Week ${w.nr} opgeslagen.`)}
      />
    )
  }

  return (
    <div>
      <Kaart className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm">
          {deze ? (
            <span>
              Deze week is <strong>week {deze.nr}</strong>
              {deze.blok > 0 && <> (blok {deze.blok})</>}.{' '}
            </span>
          ) : plan.start ? (
            <span>Deze week valt buiten het jaarplan of is een rustweek. </span>
          ) : (
            <span className="text-gedempt">Stel de startdatum in om te zien welke week het is. </span>
          )}
          {plan.start && <span className="text-gedempt">Week 1 start op {datumNl(weekStart(plan.start))}{plan.rustweken.length ? `, ${plan.rustweken.length} ${plan.rustweken.length === 1 ? 'rustweek' : 'rustweken'} overgeslagen` : ''}.</span>}
        </div>
        <span className="niet-afdrukken flex flex-wrap gap-2">
          {deze && <Knop onClick={() => kies(deze.nr)}>Open week {deze.nr}</Knop>}
        </span>
      </Kaart>

      {magWijzigen && <Kalender plan={plan} bewaar={bewaar} />}

      {perBlok(weken).map((b) => (
        <section key={`${b.blok}-${b.weken[0].nr}`} className="mb-5 break-inside-avoid" aria-label={b.blok ? `Blok ${b.blok}` : 'Weken'}>
          <h2 className="mb-2 flex items-baseline gap-2 font-semibold">
            {b.blok ? `Blok ${b.blok}` : 'Weken'}
            <span className="text-xs font-normal text-gedempt">
              week {b.weken[0].nr}–{b.weken[b.weken.length - 1].nr}
              {datumVan(b.weken[0].nr) && ` · ${kort(datumVan(b.weken[0].nr))} – ${kort(plusDagen(datumVan(b.weken[b.weken.length - 1].nr) || datumVan(b.weken[0].nr), 6))}`}
            </span>
          </h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {b.weken.map((w) => {
              const isNu = deze?.nr === w.nr
              const van = datumVan(w.nr)
              const leeg = !Object.keys(w.velden).length
              return (
                <button
                  key={w.nr}
                  type="button"
                  onClick={() => kies(w.nr)}
                  aria-label={`Week ${w.nr}${w.velden.teamfase ? `: ${w.velden.teamfase}` : ''}`}
                  className={cn(
                    'flex min-h-28 flex-col items-start gap-1 rounded-lg border border-rand bg-kaart p-3 text-left shadow-sm transition hover:border-rood hover:shadow',
                    isNu && 'ring-2 ring-rood',
                    leeg && 'border-dashed',
                  )}
                  style={{ borderLeft: `5px solid ${faseKleur(w.velden.teamfase)}` }}
                >
                  <span className="flex w-full items-baseline justify-between gap-1">
                    <span className="text-lg font-bold">Week {w.nr}</span>
                    {isNu ? <Badge kleur="rood">nu</Badge> : van && <span className="text-[11px] text-gedempt">{kort(van)}</span>}
                  </span>
                  <FaseLabel fase={w.velden.teamfase} />
                  <span className="line-clamp-3 text-xs text-gedempt">{w.velden.situatie || w.velden.teamtactics || (leeg ? 'Nog leeg' : '')}</span>
                  {w.velden.cyclus && <span className="mt-auto text-[11px] font-medium text-green-700">{w.velden.cyclus.split('\n')[0]}</span>}
                </button>
              )
            })}
          </div>
        </section>
      ))}
      {magWijzigen && (
        <Knop
          variant="secundair"
          className="niet-afdrukken"
          onClick={() => {
            const nr = laatste + 1
            bewaar({ Weken: wekenNaarTekst([...weken, { nr, blok: weken[weken.length - 1]?.blok ?? 1, velden: {} }]) }, `Week ${nr} toegevoegd.`)
          }}
        >
          Week toevoegen
        </Knop>
      )}
    </div>
  )
}

/** Startdatum en rustweken (vakanties) van het weekplan */
function Kalender({ plan, bewaar }: { plan: Jaarplan; bewaar: (velden: Record<string, unknown>, melding: string) => void }) {
  const [open, setOpen] = useState(!plan.start)
  const [start, setStart] = useState(plan.start)
  const [rust, setRust] = useState(plan.rustweken)
  const [nieuw, setNieuw] = useState('')
  if (!open)
    return (
      <p className="niet-afdrukken mb-3 text-right">
        <button type="button" className="text-sm text-gedempt hover:text-rood" onClick={() => setOpen(true)}>Startdatum en rustweken instellen</button>
      </p>
    )
  return (
    <Kaart className="niet-afdrukken mb-4">
      <h2 className="mb-2 font-semibold">Startdatum en rustweken</h2>
      <p className="mb-3 text-sm text-gedempt">Week 1 begint op de maandag van de startdatum. Rustweken (vakantie, geen training) tellen niet mee: de volgende jaarplanweek schuift een week op.</p>
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor="jp-start">Start week 1</label>
          <input id="jp-start" type="date" className="veld" value={start} onChange={(e) => setStart(e.target.value ? weekStart(e.target.value) : '')} />
        </div>
        <div>
          <label className="label" htmlFor="jp-rust">Rustweek toevoegen</label>
          <span className="flex gap-1">
            <input id="jp-rust" type="date" className="veld" value={nieuw} onChange={(e) => setNieuw(e.target.value)} />
            <Knop
              variant="secundair"
              disabled={!nieuw}
              onClick={() => {
                setRust([...new Set([...rust, weekStart(nieuw)])].sort())
                setNieuw('')
              }}
            >
              Toevoegen
            </Knop>
          </span>
        </div>
      </div>
      {rust.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2 text-sm" aria-label="Rustweken">
          {rust.map((m) => (
            <li key={m} className="flex items-center gap-1 rounded border border-rand px-2 py-0.5">
              week van {datumNl(m)}
              <button type="button" aria-label={`Rustweek ${datumNl(m)} verwijderen`} className="text-rood" onClick={() => setRust(rust.filter((x) => x !== m))}>×</button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex gap-2">
        <Knop onClick={() => { bewaar({ Start: start, Rustweken: JSON.stringify(rust) }, 'Startdatum en rustweken opgeslagen.'); setOpen(false) }}>Opslaan</Knop>
        {plan.start && <Knop variant="stil" onClick={() => setOpen(false)}>Sluiten</Knop>}
      </div>
    </Kaart>
  )
}

// ---------------------------------------------------------------- één week

function WeekDetail({
  week,
  van,
  isNu,
  vorige,
  volgende,
  kies,
  begrippen,
  magWijzigen,
  bewaarWeek,
}: {
  week: PlanWeek
  van: string
  isNu: boolean
  vorige?: number
  volgende?: number
  kies: (nr: number | null) => void
  begrippen: Begrip[]
  magWijzigen: boolean
  bewaarWeek: (w: PlanWeek) => void
}) {
  const [bewerk, setBewerk] = useState<PlanWeek | null>(null)
  return (
    <div>
      <div className="niet-afdrukken mb-3 flex flex-wrap items-center justify-between gap-2">
        <Knop variant="secundair" onClick={() => kies(null)}>← Alle weken</Knop>
        <span className="flex gap-2">
          <Knop variant="secundair" disabled={!vorige} onClick={() => vorige && kies(vorige)} aria-label="Vorige week">‹ Week {vorige ?? ''}</Knop>
          <Knop variant="secundair" disabled={!volgende} onClick={() => volgende && kies(volgende)} aria-label="Volgende week">Week {volgende ?? ''} ›</Knop>
        </span>
      </div>
      <Kaart className="mb-4" style={{ borderTop: `6px solid ${faseKleur(week.velden.teamfase)}` }}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex flex-wrap items-center gap-2 text-2xl font-bold">
              Week {week.nr} {isNu && <Badge kleur="rood">deze week</Badge>}
            </h2>
            <p className="text-sm text-gedempt">
              {week.blok > 0 && `Blok ${week.blok}`}
              {van && `${week.blok > 0 ? ' · ' : ''}${datumNl(van)} – ${datumNl(plusDagen(van, 6))}`}
            </p>
          </div>
          {magWijzigen && !bewerk && <Knop variant="secundair" className="niet-afdrukken" onClick={() => setBewerk(week)}>Week wijzigen</Knop>}
        </div>
        {bewerk ? (
          <WeekForm
            w={bewerk}
            zet={setBewerk}
            annuleer={() => setBewerk(null)}
            opslaan={() => {
              bewaarWeek(bewerk)
              setBewerk(null)
            }}
          />
        ) : (
          <WeekInhoud week={week} begrippen={begrippen} />
        )}
      </Kaart>
    </div>
  )
}

/** Inhoud van een week, per onderdeel (ook op de trainingsfiche gebruikt) */
export function WeekInhoud({ week, begrippen = [], compact = false }: { week: PlanWeek; begrippen?: Begrip[]; compact?: boolean }) {
  const groepen = weekPerGroep(week)
  if (!groepen.length) return <p className="mt-3 text-sm text-gedempt">Voor deze week is nog niets ingevuld.</p>
  const alleTekst = Object.values(week.velden).join('\n')
  const gebruikt = begrippenIn(alleTekst, begrippen)
  return (
    <div className="mt-3 space-y-4">
      {groepen.map((g) => (
        <section key={g.groep} aria-label={WEEKGROEPEN[g.groep].naam}>
          {!compact && <h3 className="mb-2 text-xs font-bold tracking-wide uppercase" style={{ color: WEEKGROEPEN[g.groep].kleur }}>{WEEKGROEPEN[g.groep].naam}</h3>}
          <dl className={cn('grid gap-3', compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3')}>
            {g.velden.map(({ veld, tekst }) => (
              <div key={veld} className="rounded-md border border-rand p-3" style={{ borderTop: `3px solid ${WEEKGROEPEN[g.groep].kleur}` }}>
                <dt className="text-xs font-semibold text-gedempt">{WEEKVELDEN[veld].naam}</dt>
                <dd className="mt-1 text-sm">
                  {veld === 'teamfase' ? <FaseLabel fase={tekst} /> : <Regels tekst={tekst} lijst={veld === 'basics'} />}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      {gebruikt.length > 0 && (
        <p className="text-xs text-gedempt">
          {gebruikt.map((b) => <span key={b.term} className="mr-3 inline-block"><strong>{b.term}</strong> = {b.uitleg}</span>)}
        </p>
      )}
    </div>
  )
}

function Regels({ tekst, lijst }: { tekst: string; lijst?: boolean }) {
  const r = tekst.split('\n')
  if (r.length === 1) return <span>{tekst}</span>
  if (lijst) return <ul className="list-disc space-y-0.5 pl-5">{r.map((x, i) => <li key={i}>{x}</li>)}</ul>
  return <span className="whitespace-pre-line">{tekst}</span>
}

function WeekForm({ w, zet, annuleer, opslaan }: { w: PlanWeek; zet: (w: PlanWeek) => void; annuleer: () => void; opslaan: () => void }) {
  const zetVeld = (k: WeekVeld, v: string) => {
    const velden = { ...w.velden, [k]: v }
    if (!v.trim()) delete velden[k]
    zet({ ...w, velden })
  }
  return (
    <div className="mt-3 space-y-3">
      <div className="w-32">
        <label className="label" htmlFor="wk-blok">Blok</label>
        <input id="wk-blok" type="number" min={0} max={20} className="veld" value={w.blok} onChange={(e) => zet({ ...w, blok: Math.max(0, Math.min(20, Number(e.target.value) || 0)) })} />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {WEEKVELD_CODES.map((k) => (
          <div key={k}>
            <label className="label" htmlFor={`wk-${k}`} style={{ color: WEEKGROEPEN[WEEKVELDEN[k].groep].kleur }}>{WEEKVELDEN[k].naam}</label>
            <textarea id={`wk-${k}`} rows={k === 'teamfase' ? 1 : 3} className="veld text-sm" value={w.velden[k] ?? ''} onChange={(e) => zetVeld(k, e.target.value)} />
          </div>
        ))}
      </div>
      <p className="text-xs text-gedempt">Eén punt per regel wordt een opsomming.</p>
      <div className="flex gap-2">
        <Knop onClick={opslaan}>Week opslaan</Knop>
        <Knop variant="stil" onClick={annuleer}>Annuleren</Knop>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ doelen

export function DoelenKaart({ doelen, code }: { doelen: PlanDoelen | null; code: string }) {
  if (!heeftDoelen(doelen) || !doelen) return <Kaart className="text-sm text-gedempt">Nog geen ontwikkelingsdoelen voor {code}. Ze komen mee met de import van het sportief jaarplan.</Kaart>
  return (
    <div className="space-y-4">
      {(doelen.fase || doelen.hoofddoel || doelen.accenten.length > 0) && (
        <Kaart>
          {doelen.fase && <p className="text-xs font-bold tracking-wide text-rood uppercase">{doelen.fase}</p>}
          {doelen.hoofddoel && <h2 className="text-xl font-bold">{doelen.hoofddoel}</h2>}
          {doelen.accenten.length > 0 && (
            <>
              <h3 className="mt-3 text-sm font-semibold">Accenten</h3>
              <ul className="list-disc pl-5 text-sm">{doelen.accenten.map((a) => <li key={a}>{a}</li>)}</ul>
            </>
          )}
        </Kaart>
      )}
      {DOELVAK_CODES.some((k) => doelen.vakken[k].length) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {DOELVAK_CODES.filter((k) => doelen.vakken[k].length).map((k) => (
            <Kaart key={k} aria-label={DOELVAKKEN[k]}>
              <h3 className="mb-1 font-semibold">{DOELVAKKEN[k]}</h3>
              <ul className="list-disc pl-5 text-sm">{doelen.vakken[k].map((a) => <li key={a}>{a}</li>)}</ul>
            </Kaart>
          ))}
        </div>
      )}
      {doelen.trainingsopbouw.length > 0 && (
        <Kaart>
          <h3 className="mb-1 font-semibold">Opbouw van een training</h3>
          <ol className="list-decimal pl-5 text-sm">{doelen.trainingsopbouw.map((a) => <li key={a}>{a}</li>)}</ol>
        </Kaart>
      )}
      {doelen.begrippen.length > 0 && (
        <Kaart>
          <h3 className="mb-1 font-semibold">Begrippen en afkortingen</h3>
          <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
            {doelen.begrippen.map((b) => (
              <div key={b.term} className="contents">
                <dt className="font-semibold">{b.term}</dt>
                <dd>{b.uitleg}</dd>
              </div>
            ))}
          </dl>
        </Kaart>
      )}
    </div>
  )
}

// ------------------------------------------------------------------ import

/** Sportief jaarplan (Excel) inlezen: weken, doelen en begrippen per leeftijd in het actieve seizoen */
export function JaarplanImportKaart({ plannen, klaar }: { plannen: Jaarplan[]; klaar: (melding: string) => void }) {
  const s = useSessie()
  const r = opleidingRechten(s)
  const actie = useActie()
  const sz = s.actiefSeizoen
  const [gelezen, setGelezen] = useState<{ bestand: string; plannen: JaarplanImport[]; begrippen: Begrip[]; fouten: string[]; waarschuwingen: string[] } | null>(null)
  const [start, setStart] = useState(sz ? weekStart(sz.start) : '')

  async function lees(f: File) {
    actie.setFout(null)
    setGelezen(null)
    try {
      const { default: leesXlsx } = await import('read-excel-file/browser')
      const bladen = await leesXlsx(f)
      const uit = leesJaarplanImport(bladen.map((b) => ({ sheet: b.sheet, data: b.data as unknown[][] })))
      if (!uit.plannen.length && !uit.begrippen.length) throw new Error(uit.fouten[0] ?? 'Geen jaarplan gevonden in dit bestand.')
      setGelezen({ bestand: f.name, ...uit })
    } catch (e) {
      actie.setFout(`Bestand kon niet gelezen worden: ${(e as Error).message}`)
    }
  }

  if (!sz) return null
  const rijen = (gelezen?.plannen ?? []).map((p) => {
    const l = s.leeftijden.find((x) => x.code.toUpperCase() === p.code)
    const bestaand = l ? plannen.find((j) => j.seizoenId === sz.id && j.leeftijdId === l.id) : undefined
    const mag = !!l && r.jaarplanWijzigen(l.id)
    return { p, l, bestaand, mag }
  })
  const doen = rijen.filter((x) => x.l && x.mag)
  // Enkel afkortingen in het bestand: bij alle bestaande plannen van het seizoen bijwerken, verder niets wijzigen
  const enkelBegrippen = !!gelezen && !gelezen.plannen.length && gelezen.begrippen.length > 0
  const begrippenDoel = enkelBegrippen ? plannen.filter((j) => j.seizoenId === sz?.id && r.jaarplanWijzigen(j.leeftijdId)) : []
  const codeVan = (id: string) => s.leeftijden.find((l) => l.id === id)?.code ?? '?'

  function importeer() {
    if (doen.some((x) => x.p.weken.length && x.bestaand?.weken.length) && !window.confirm('Bestaande weekplannen worden vervangen door de inhoud van het bestand. Doorgaan?')) return
    void actie.voer(async () => {
      if (enkelBegrippen) {
        for (const j of begrippenDoel) await s.repo.wijzig('jaarplannen', j.id, { Doelen: doelenNaarTekst(voegBegrippenToe(j.doelen, gelezen!.begrippen)) })
        setGelezen(null)
        const melding = `Afkortingen bijgewerkt voor ${begrippenDoel.map((j) => codeVan(j.leeftijdId)).join(', ')}. Weken en doelen zijn niet gewijzigd.`
        klaar(melding)
        return melding
      }
      for (const { p, l, bestaand } of doen) {
        const velden: Record<string, unknown> = {}
        // Geen weken in het bestand: het bestaande weekplan blijft
        if (p.weken.length || !bestaand) velden.Weken = wekenNaarTekst(p.weken)
        // Geen doelen in het bestand voor deze leeftijd: enkel de afkortingen bijwerken
        if (p.eigenDoelen && p.doelen) velden.Doelen = doelenNaarTekst(p.doelen)
        else if (p.doelen) velden.Doelen = doelenNaarTekst(voegBegrippenToe(bestaand?.doelen, p.doelen.begrippen))
        if (bestaand) {
          if (!bestaand.start && start) velden.Start = start
          await s.repo.wijzig('jaarplannen', bestaand.id, velden)
        } else {
          await s.repo.maak('jaarplannen', { Title: `${l!.code} ${sz!.naam}`, SeizoenId: sz!.id, LeeftijdId: l!.id, Periodes: '[]', Door: s.email, Start: start, Rustweken: '[]', ...velden })
        }
      }
      setGelezen(null)
      const melding = `Sportief jaarplan geïmporteerd voor ${doen.map((x) => x.l!.code).join(', ')}.`
      klaar(melding)
      return melding
    })
  }

  return (
    <Kaart className="mb-4">
      <h2 className="mb-1 font-semibold">Sportief jaarplan importeren (Excel)</h2>
      <p className="mb-3 text-sm text-gedempt">
        Excel-bestand van de club met een tabblad <strong>Weken</strong> (Leeftijd, Week, Blok, Teamfase, Wedstrijdsituatie, Teamtactics, Restverdediging, Basics, Cyclus, Coördinatie,
        Kracht, Blessurepreventie, Uithouding, Snelheid, Mentaal), en eventueel <strong>Doelen</strong> (Leeftijd, Fase, Hoofddoel, Accenten, Technisch, Tactisch, Mentaal, Fysiek,
        Trainingsopbouw) en <strong>Begrippen</strong> (Afkorting, Betekenis). Een leeftijd als <em>U10-U11</em> geldt voor beide leeftijden. Het plan komt in seizoen {sz.naam}.
      </p>
      <Melding ok={actie.ok} fout={actie.fout} />
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor="jp-bestand">Bestand (.xlsx)</label>
          <input id="jp-bestand" type="file" accept=".xlsx" className="text-sm" onChange={(e) => e.target.files?.[0] && void lees(e.target.files[0])} />
        </div>
        <div>
          <label className="label" htmlFor="jp-imp-start">Start week 1 (nieuwe plannen)</label>
          <input id="jp-imp-start" type="date" className="veld" value={start} onChange={(e) => setStart(e.target.value ? weekStart(e.target.value) : '')} />
        </div>
      </div>
      {gelezen && (
        <div className="mt-4">
          <p className="mb-2 text-sm">{gelezen.bestand}:</p>
          {enkelBegrippen && (
            <p className="mb-2 text-sm" role="status">
              Enkel afkortingen ({gelezen.begrippen.map((b) => b.term).join(', ')}): ze worden toegevoegd of bijgewerkt bij{' '}
              {begrippenDoel.length ? begrippenDoel.map((j) => codeVan(j.leeftijdId)).join(', ') : 'geen enkel jaarplan (importeer eerst een jaarplan)'}. Weken en doelen blijven zoals ze zijn.
            </p>
          )}
          {!enkelBegrippen && <div className="overflow-x-auto">
            <table className="tabel" aria-label="Voorbeeld import">
              <thead>
                <tr><th>Leeftijd</th><th>Weken</th><th>Blokken</th><th>Doelen</th><th>Resultaat</th></tr>
              </thead>
              <tbody>
                {rijen.map(({ p, l, bestaand, mag }) => (
                  <tr key={p.code}>
                    <td className="font-medium">{p.code}</td>
                    <td>{p.weken.length}</td>
                    <td>{new Set(p.weken.map((w) => w.blok).filter(Boolean)).size || '-'}</td>
                    <td>{heeftDoelen(p.doelen) ? 'ja' : '-'}</td>
                    <td>
                      {!l ? <Badge kleur="grijs">leeftijd bestaat niet</Badge> : !mag ? <Badge kleur="grijs">geen rechten</Badge> : bestaand?.weken.length && p.weken.length ? <Badge kleur="geel">vervangt weekplan</Badge> : bestaand ? <Badge kleur="groen">bijwerken</Badge> : <Badge kleur="groen">nieuw</Badge>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>}
          {[...gelezen.fouten, ...gelezen.waarschuwingen].length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-xs text-gedempt" aria-label="Opmerkingen bij het bestand">
              {[...gelezen.fouten, ...gelezen.waarschuwingen].map((f) => <li key={f}>{f}</li>)}
            </ul>
          )}
          <div className="mt-3 flex gap-2">
            <Knop onClick={importeer} disabled={!(enkelBegrippen ? begrippenDoel.length : doen.length) || actie.bezig}>Importeren ({enkelBegrippen ? begrippenDoel.length : doen.length})</Knop>
            <Knop variant="stil" onClick={() => setGelezen(null)}>Annuleren</Knop>
          </div>
        </div>
      )}
    </Kaart>
  )
}
