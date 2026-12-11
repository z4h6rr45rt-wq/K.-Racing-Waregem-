import { hoofdletter } from '../../data/tekst'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map } from '../../data/repo'
import { plusDagen, weekStart } from '../../data/planning'
import {
  ONDERDELEN,
  ONDERDEEL_CODES,
  THEMAS,
  THEMA_CODES,
  kopieerPeriodes,
  leerdoelenVoor,
  openWeken,
  overlappingen,
  periodeOp,
  periodesNaarTekst,
  seizoensWeken,
  totZondag,
  type Onderdeel,
  type Periode,
  type Thema,
} from '../../data/opleiding'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'
import { NiveauBadge, ThemaLabel, opleidingRechten } from './Leerlijnen'
import { DoelenKaart, FaseLabel, JaarplanImportKaart, WekenDashboard } from './JaarplanWeken'
import { weekOp } from '../../data/jaarplanWeken'
import type { Jaarplan } from '../../data/opleiding'

const MAANDEN = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']
const kortDatum = (d: string) => `${Number(d.slice(8, 10))} ${MAANDEN[Number(d.slice(5, 7)) - 1]}`
const nieuweId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

/** Seizoensleeftijden: leeftijden met een team in het actieve seizoen */
function useSeizoenLeeftijden() {
  const s = useSessie()
  const ids = new Set(s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && t.actief).map((t) => t.leeftijdId))
  return s.leeftijden.filter((l) => ids.has(l.id))
}

// ---------------------------------------------------------------- overzicht

export function Jaarplannen() {
  const s = useSessie()
  const r = opleidingRechten(s)
  const leeftijden = useSeizoenLeeftijden().filter((l) => r.jaarplanZien(l.id))
  const { data, fout, herlaad } = useLaden(() => s.repo.lijst('jaarplannen', map.jaarplan), [s])
  const [importeren, setImporteren] = useState(false)
  const [geimporteerd, setGeimporteerd] = useState<string | null>(null)
  const sz = s.actiefSeizoen
  const magImporteren = s.leeftijden.some((l) => r.jaarplanWijzigen(l.id))
  const weken = sz ? seizoensWeken(sz.start, sz.einde) : []
  const nu = vandaag()

  return (
    <Vereist ok={r.zien}>
      <PaginaKop titel="Jaarplannen" uitleg={`Sportief jaarplan per leeftijd: wat staat er elke week op het programma in seizoen ${sz?.naam ?? ''}.`}>
        <Link to="/opleiding"><Knop variant="secundair">Leerlijnen</Knop></Link>
        <Link to="/opleiding/kader"><Knop variant="secundair">Afsprakenkader</Knop></Link>
        {magImporteren && sz && <Knop variant={importeren ? 'stil' : 'primair'} onClick={() => setImporteren(!importeren)}>{importeren ? 'Import sluiten' : 'Sportief jaarplan importeren'}</Knop>}
      </PaginaKop>
      <Melding ok={geimporteerd} />
      {importeren && data && <JaarplanImportKaart plannen={data} klaar={(m) => { setImporteren(false); setGeimporteerd(m); herlaad() }} />}
      {!sz ? (
        <Melding fout="Er is geen actief seizoen." />
      ) : fout ? (
        <p className="text-sm text-rood">{fout}</p>
      ) : !data ? (
        <Laden />
      ) : leeftijden.length === 0 ? (
        <Kaart className="text-sm text-gedempt">Geen leeftijdscategorieën met teams waarvoor je jaarplannen mag zien.</Kaart>
      ) : (
        <Kaart className="overflow-x-auto p-0">
          <table className="tabel">
            <thead>
              <tr><th>Leeftijd</th><th>Teams</th><th>Deze week</th><th>Ingevuld</th><th /></tr>
            </thead>
            <tbody>
              {leeftijden.map((l) => {
                const plan = data.find((p) => p.seizoenId === sz.id && p.leeftijdId === l.id)
                const huidig = periodeOp(plan, nu)
                const week = weekOp(plan, nu)
                const open = plan ? openWeken(plan.periodes, weken).length : weken.length
                return (
                  <tr key={l.id}>
                    <td><Link to={`/opleiding/jaarplannen/${l.id}`} className="font-medium hover:text-rood">{l.code}</Link></td>
                    <td className="text-sm">{s.teams.filter((t) => t.leeftijdId === l.id && t.seizoenId === sz.id).map((t) => t.naam).join(', ')}</td>
                    <td>
                      {week ? (
                        <Link to={`/opleiding/jaarplannen/${l.id}?week=${week.nr}`} className="flex flex-wrap items-center gap-1 hover:text-rood">
                          <span className="font-medium">Week {week.nr}</span> <FaseLabel fase={week.velden.teamfase} />
                        </Link>
                      ) : huidig ? (
                        <span className="flex flex-wrap items-center gap-1">{huidig.titel} <ThemaLabel thema={huidig.thema} /></span>
                      ) : (
                        <span className="text-gedempt">-</span>
                      )}
                    </td>
                    <td>
                      {!plan ? <Badge kleur="grijs">geen plan</Badge> : plan.weken.length ? <Badge kleur="groen">{plan.weken.length} weken</Badge> : open === 0 ? <Badge kleur="groen">volledig</Badge> : <Badge kleur="geel">{weken.length - open}/{weken.length} weken</Badge>}
                    </td>
                    <td className="text-right"><Link to={`/opleiding/jaarplannen/${l.id}`} className="text-sm text-rood hover:underline">Openen</Link></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Kaart>
      )}
    </Vereist>
  )
}

// ------------------------------------------------------------------ detail

export function JaarplanDetail() {
  const { leeftijdId = '' } = useParams()
  const s = useSessie()
  const r = opleidingRechten(s)
  const actie = useActie()
  const { data, fout, herlaad } = useLaden(async () => {
    const [plannen, doelen] = await Promise.all([s.repo.lijst('jaarplannen', map.jaarplan), s.repo.lijst('leerdoelen', map.leerdoel)])
    return { plannen, doelen }
  }, [s])
  const [concept, setConcept] = useState<Periode[] | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [kopie, setKopie] = useState('')
  const [zoek] = useSearchParams()
  const [tab, setTab] = useState<'weken' | 'doelen' | 'periodes'>(zoek.get('tab') === 'doelen' ? 'doelen' : zoek.get('tab') === 'periodes' ? 'periodes' : 'weken')

  const l = s.leeftijden.find((x) => x.id === leeftijdId)
  const sz = s.actiefSeizoen
  if (!l || !sz) return <p className="text-sm text-rood">Leeftijd of seizoen niet gevonden.</p>
  if (!r.jaarplanZien(l.id)) return <Vereist ok={false}>{null}</Vereist>
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />

  const magWijzigen = r.jaarplanWijzigen(l.id)
  const plan = data.plannen.find((p) => p.seizoenId === sz.id && p.leeftijdId === l.id) ?? null
  const periodes = concept ?? plan?.periodes ?? []
  const weken = seizoensWeken(sz.start, sz.einde)
  const vrij = openWeken(periodes, weken)
  const botsingen = overlappingen(periodes)
  const doelenHier = leerdoelenVoor(data.doelen, l.code)
  const doelNaam = new Map(data.doelen.map((d) => [d.id, d]))
  const anderePlannen = data.plannen.filter((p) => p.seizoenId === sz.id && p.leeftijdId !== l.id && p.periodes.length)
  const nu = vandaag()

  const zet = (lijst: Periode[]) => setConcept([...lijst].sort((a, b) => a.van.localeCompare(b.van)))
  const zetPeriode = (id: string, v: Partial<Periode>) => zet(periodes.map((p) => (p.id === id ? { ...p, ...v } : p)))

  function nieuwePeriode() {
    const van = vrij[0] ?? weekStart(nu)
    const p: Periode = { id: nieuweId(), van, tot: totZondag(plusDagen(van, 21)), titel: '', thema: '', leerdoelIds: [], notitie: '', rust: false, inhoud: {} }
    zet([...periodes, p])
    setOpen(p.id)
  }
  function opslaan() {
    void actie.voer(async () => {
      for (const p of periodes) {
        if (!p.titel.trim() && !p.rust) throw new Error(`Geef de periode van ${datumNl(p.van)} een titel.`)
        if (p.van > p.tot) throw new Error(`De periode "${p.titel}" eindigt voor ze begint.`)
      }
      const tekst = periodesNaarTekst(periodes)
      if (plan) await s.repo.wijzig('jaarplannen', plan.id, { Periodes: tekst })
      else await s.repo.maak('jaarplannen', { Title: `${l!.code} ${sz!.naam}`, SeizoenId: sz!.id, LeeftijdId: l!.id, Periodes: tekst, Door: s.email })
      setConcept(null)
      setOpen(null)
      herlaad()
      return 'Jaarplan opgeslagen.'
    })
  }
  /** Weekplan, startdatum of doelen bewaren; maakt het jaarplan aan als het nog niet bestaat */
  function bewaar(velden: Record<string, unknown>, melding: string) {
    void actie.voer(async () => {
      if (plan) await s.repo.wijzig('jaarplannen', plan.id, velden)
      else await s.repo.maak('jaarplannen', { Title: `${l!.code} ${sz!.naam}`, SeizoenId: sz!.id, LeeftijdId: l!.id, Periodes: '[]', Door: s.email, Start: weekStart(sz!.start), Rustweken: '[]', Weken: '[]', ...velden })
      herlaad()
      return melding
    })
  }
  const weekplan: Jaarplan = plan ?? { id: '', seizoenId: sz.id, leeftijdId: l.id, periodes: [], door: '', weken: [], start: '', rustweken: [], doelen: null }

  function kopieer() {
    const bron = anderePlannen.find((p) => p.id === kopie)
    if (!bron) return
    if (periodes.length && !window.confirm('De huidige periodes worden vervangen. Doorgaan?')) return
    zet(kopieerPeriodes(bron.periodes, new Set(doelenHier.map((d) => d.id)), nieuweId))
    setKopie('')
  }

  return (
    <Vereist ok={r.zien}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link to="/opleiding/jaarplannen" className="niet-afdrukken text-sm text-gedempt hover:text-rood">← Jaarplannen</Link>
          <h1 className="text-2xl font-bold">Jaarplan {l.code} · {sz.naam}</h1>
          <p className="text-sm text-gedempt">
            {plan?.doelen?.fase && `${plan.doelen.fase} · `}
            {weekplan.weken.length} weken · {periodes.length} periodes
          </p>
        </div>
        <div className="niet-afdrukken flex flex-wrap gap-2">
          <Knop variant="secundair" onClick={() => window.print()}>Afdrukken</Knop>
          {magWijzigen && tab === 'periodes' && <Knop onClick={nieuwePeriode}>Periode toevoegen</Knop>}
        </div>
      </div>
      <Melding ok={actie.ok} fout={actie.fout} />
      <div role="tablist" aria-label="Onderdelen van het jaarplan" className="niet-afdrukken mb-4 flex flex-wrap gap-1 border-b border-rand">
        {([['weken', 'Weken'], ['doelen', 'Ontwikkelingsdoelen'], ['periodes', 'Periodes en leerdoelen']] as const).map(([k, naam]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={cn('-mb-px border-b-2 px-3 py-2 text-sm font-medium', tab === k ? 'border-rood text-rood' : 'border-transparent text-gedempt hover:text-tekst')}
          >
            {naam}
          </button>
        ))}
      </div>
      {tab === 'weken' &&
        (weekplan.weken.length === 0 && !magWijzigen ? (
          <Kaart className="text-sm text-gedempt">Nog geen weekplan voor {l.code}.</Kaart>
        ) : (
          <>
            {weekplan.weken.length === 0 && (
              <Kaart className="mb-4 text-sm text-gedempt">
                Nog geen weekplan voor {l.code}. Importeer het sportief jaarplan van de club via <Link to="/opleiding/jaarplannen" className="text-rood hover:underline">Jaarplannen</Link>, of voeg zelf weken toe.
              </Kaart>
            )}
            <WekenDashboard plan={weekplan} magWijzigen={magWijzigen} bewaar={bewaar} nu={nu} />
          </>
        ))}
      {tab === 'doelen' && <DoelenKaart doelen={weekplan.doelen} code={l.code} />}
      {tab === 'periodes' && (<>
      {botsingen.length > 0 && (
        <Melding fout={`Overlappende periodes: ${botsingen.map(([a, b]) => `"${a.titel || datumNl(a.van)}" en "${b.titel || datumNl(b.van)}"`).join('; ')}.`} />
      )}

      <Tijdlijn weken={weken} periodes={periodes} nu={nu} kies={(id) => setOpen(id)} />

      {magWijzigen && anderePlannen.length > 0 && (
        <Kaart className="niet-afdrukken mb-4 flex flex-wrap items-end gap-2">
          <div>
            <label className="label" htmlFor="kopie">Kopieer van andere leeftijd</label>
            <select id="kopie" value={kopie} onChange={(e) => setKopie(e.target.value)} className="veld min-w-40">
              <option value="">Kies...</option>
              {anderePlannen.map((p) => <option key={p.id} value={p.id}>{hoofdletter(String(s.leeftijden.find((x) => x.id === p.leeftijdId)?.code))}</option>)}
            </select>
          </div>
          <Knop variant="secundair" disabled={!kopie} onClick={kopieer}>Overnemen</Knop>
          <span className="text-xs text-gedempt">Leerdoelen die niet bij {l.code} horen vallen weg.</span>
        </Kaart>
      )}

      {periodes.length === 0 ? (
        <Kaart className="text-sm text-gedempt">Nog geen periodes. {magWijzigen ? 'Begin met Periode toevoegen.' : ''}</Kaart>
      ) : (
        <ol className="space-y-3">
          {periodes.map((p) => {
            const kleur = p.rust ? '#a1a1aa' : p.thema ? THEMAS[p.thema].kleur : '#71717a'
            const bewerk = magWijzigen && open === p.id
            const actueel = p.van <= nu && nu <= p.tot
            return (
              <li key={p.id} id={`periode-${p.id}`}>
                <Kaart className={cn('break-inside-avoid', actueel && 'ring-2 ring-rood')} style={{ borderLeft: `6px solid ${kleur}` }}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-gedempt">
                        {kortDatum(p.van)} – {kortDatum(p.tot)} {actueel && <Badge kleur="rood">nu</Badge>}
                      </p>
                      <h2 className="flex flex-wrap items-center gap-2 font-semibold">
                        {p.titel || (p.rust ? 'Rustperiode' : 'Zonder titel')} {p.rust ? <Badge kleur="grijs">rust</Badge> : <ThemaLabel thema={p.thema} />}
                      </h2>
                    </div>
                    {magWijzigen && (
                      <span className="niet-afdrukken flex gap-1">
                        <Knop variant="stil" className="px-2 py-1 text-xs" onClick={() => setOpen(bewerk ? null : p.id)}>{bewerk ? 'Sluiten' : 'Wijzigen'}</Knop>
                        <Knop variant="stil" className="px-2 py-1 text-xs text-rood" aria-label={`Periode ${p.titel} verwijderen`} onClick={() => zet(periodes.filter((x) => x.id !== p.id))}>×</Knop>
                      </span>
                    )}
                  </div>
                  {bewerk ? (
                    <PeriodeForm p={p} zet={(v) => zetPeriode(p.id, v)} doelen={doelenHier} />
                  ) : (
                    !p.rust && (
                      <div className="mt-2 grid gap-2 text-sm md:grid-cols-2">
                        {ONDERDEEL_CODES.map((o) => {
                          const ld = p.leerdoelIds.map((id) => doelNaam.get(id)).filter((d) => d && d.onderdeel === o)
                          if (!p.inhoud[o] && !ld.length) return null
                          return (
                            <div key={o}>
                              <h3 className="text-xs font-bold uppercase" style={{ color: ONDERDELEN[o].kleur }}>{ONDERDELEN[o].naam}</h3>
                              {p.inhoud[o] && <p className="whitespace-pre-line">{p.inhoud[o]}</p>}
                              {ld.length > 0 && <ul className="list-disc pl-5 text-gedempt">{ld.map((d) => <li key={d!.id}>{d!.titel}</li>)}</ul>}
                            </div>
                          )
                        })}
                        {p.notitie && <p className="text-gedempt md:col-span-2">{p.notitie}</p>}
                      </div>
                    )
                  )}
                </Kaart>
              </li>
            )
          })}
        </ol>
      )}
      {concept && (
        <div className="niet-afdrukken sticky bottom-3 mt-3 flex items-center justify-between gap-3 rounded-lg border border-geel bg-kaart p-3 shadow-lg">
          <span className="text-sm">Jaarplan gewijzigd</span>
          <span className="flex gap-2">
            <Knop variant="secundair" onClick={() => { setConcept(null); setOpen(null) }}>Annuleren</Knop>
            <Knop onClick={opslaan} disabled={actie.bezig}>Jaarplan opslaan</Knop>
          </span>
        </div>
      )}
      </>)}
    </Vereist>
  )
}

function Tijdlijn({ weken, periodes, nu, kies }: { weken: string[]; periodes: Periode[]; nu: string; kies: (id: string) => void }) {
  if (!weken.length) return null
  return (
    <Kaart className="mb-4 overflow-x-auto">
      <div className="grid min-w-[720px] gap-px" style={{ gridTemplateColumns: `repeat(${weken.length}, minmax(12px, 1fr))` }}>
        {weken.map((m, i) => (
          <div key={m} className="h-4 text-[10px] text-gedempt">
            {(i === 0 || m.slice(5, 7) !== weken[i - 1].slice(5, 7)) && MAANDEN[Number(m.slice(5, 7)) - 1]}
          </div>
        ))}
        {weken.map((m) => {
          const p = periodes.find((x) => x.van <= totZondag(m) && m <= x.tot)
          const kleur = !p ? undefined : p.rust ? '#a1a1aa' : p.thema ? THEMAS[p.thema].kleur : '#71717a'
          const nuHier = m <= nu && nu <= totZondag(m)
          return (
            <button
              key={m}
              type="button"
              onClick={() => p && kies(p.id)}
              title={`Week van ${datumNl(m)}${p ? `: ${p.titel || 'rust'}` : ': nog open'}`}
              className={cn('h-8 rounded-sm', !p && 'border border-dashed border-rand', nuHier && 'outline-2 outline-offset-1 outline-rood')}
              style={{ background: kleur, opacity: p?.rust ? 0.5 : 1 }}
            />
          )
        })}
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-xs text-gedempt">
        {THEMA_CODES.filter((t) => periodes.some((p) => p.thema === t && !p.rust)).map((t) => (
          <span key={t} className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm" style={{ background: THEMAS[t].kleur }} />{THEMAS[t].naam}</span>
        ))}
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-zinc-400 opacity-50" />rust</span>
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm border border-dashed border-rand" />open</span>
      </div>
    </Kaart>
  )
}

function PeriodeForm({ p, zet, doelen }: { p: Periode; zet: (v: Partial<Periode>) => void; doelen: ReturnType<typeof leerdoelenVoor> }) {
  const veld = (id: string) => `per-${p.id}-${id}`
  return (
    <div className="mt-3 space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_2fr_1fr_auto]">
        <div>
          <label className="label" htmlFor={veld('van')}>Van (maandag)</label>
          <input id={veld('van')} type="date" value={p.van} onChange={(e) => e.target.value && zet({ van: weekStart(e.target.value) })} className="veld" />
        </div>
        <div>
          <label className="label" htmlFor={veld('tot')}>Tot (zondag)</label>
          <input id={veld('tot')} type="date" value={p.tot} onChange={(e) => e.target.value && zet({ tot: totZondag(weekStart(e.target.value)) })} className="veld" />
        </div>
        <div>
          <label className="label" htmlFor={veld('titel')}>Titel</label>
          <input id={veld('titel')} value={p.titel} onChange={(e) => zet({ titel: e.target.value })} className="veld" placeholder="bv. Opbouw van achteruit" />
        </div>
        <div>
          <label className="label" htmlFor={veld('thema')}>Hoofdthema</label>
          <select id={veld('thema')} value={p.thema} onChange={(e) => zet({ thema: e.target.value as Thema | '' })} className="veld" disabled={p.rust}>
            <option value="">-</option>
            {THEMA_CODES.map((t) => <option key={t} value={t}>{hoofdletter(String(THEMAS[t].naam))}</option>)}
          </select>
        </div>
        <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <input type="checkbox" checked={p.rust} onChange={(e) => zet({ rust: e.target.checked })} /> Rust/vakantie
        </label>
      </div>
      {!p.rust && (
        <div className="grid gap-3 md:grid-cols-2">
          {ONDERDEEL_CODES.map((o: Onderdeel) => {
            const hier = doelen.filter((d) => d.onderdeel === o)
            return (
              <fieldset key={o} className="rounded-md border border-rand p-2" style={{ borderTop: `3px solid ${ONDERDELEN[o].kleur}` }}>
                <legend className="px-1 text-sm font-semibold">{ONDERDELEN[o].naam}</legend>
                <textarea
                  aria-label={`${ONDERDELEN[o].naam} focus`}
                  rows={2}
                  value={p.inhoud[o] ?? ''}
                  placeholder={ONDERDELEN[o].uitleg}
                  onChange={(e) => {
                    const inhoud = { ...p.inhoud, [o]: e.target.value }
                    if (!e.target.value) delete inhoud[o]
                    zet({ inhoud })
                  }}
                  className="veld text-sm"
                />
                {hier.length > 0 && (
                  <div className="mt-2 max-h-64 space-y-1 overflow-y-auto pr-1">
                    {hier.map((d) => (
                      <label key={d.id} className="flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={p.leerdoelIds.includes(d.id)}
                          onChange={(e) => zet({ leerdoelIds: e.target.checked ? [...p.leerdoelIds, d.id] : p.leerdoelIds.filter((x) => x !== d.id) })}
                        />
                        <NiveauBadge n={d.niveau} klein /> <span>{d.titel}{d.subthema && <span className="text-gedempt"> ({d.subthema})</span>}</span>
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>
            )
          })}
        </div>
      )}
      <div>
        <label className="label" htmlFor={veld('notitie')}>Notitie</label>
        <input id={veld('notitie')} value={p.notitie} onChange={(e) => zet({ notitie: e.target.value })} className="veld" />
      </div>
    </div>
  )
}

