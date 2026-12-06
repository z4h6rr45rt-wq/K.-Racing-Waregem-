import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map, volledigeNaam } from '../../data/repo'
import {
  FORMATIES,
  GEBEURTENISSEN,
  SPELVORMEN,
  opHetVeld,
  posities,
  score,
  sorteerGebeurtenissen,
  speelduurVoor,
  speelminuten,
  spelvormVoor,
  type Gebeurtenis,
  type GebeurtenisSoort,
  type Spelvorm,
  type Wedstrijd,
} from '../../data/wedstrijd'
import { Badge, Kaart, Knop, Laden, Melding, Vereist, cn, datumNl, useActie, useLaden } from '../../ui'
import { UitslagBadge, isWedstrijd, teamSpelers, useWedstrijdRecht } from './Wedstrijden'

type Fiche = Omit<Wedstrijd, 'id' | 'activiteitId' | 'door'>

const SOORT_NAAM: Record<GebeurtenisSoort, string> = {
  doelpunt: 'Doelpunt',
  tegendoelpunt: 'Tegendoelpunt',
  wissel: 'Wissel',
  geel: 'Gele kaart',
  rood: 'Rode kaart',
}
const SOORT_TEKEN: Record<GebeurtenisSoort, string> = { doelpunt: '⚽', tegendoelpunt: '⚽', wissel: '⇄', geel: '▮', rood: '▮' }

export function WedstrijdDetail() {
  const { id = '' } = useParams()
  const s = useSessie()
  const recht = useWedstrijdRecht()
  const actie = useActie()
  const { data, fout, herlaad } = useLaden(async () => {
    const [act, fiches, st, ps, bs] = await Promise.all([
      s.repo.lijst('activiteiten', map.activiteit),
      s.repo.lijst('wedstrijden', map.wedstrijd),
      s.repo.lijst('spelerTeams', map.spelerTeam),
      s.repo.lijst('personen', map.persoon),
      s.repo.lijst('beschikbaarheid', map.beschikbaarheid),
    ])
    const a = act.find((x) => x.id === id) ?? null
    return {
      a,
      fiche: fiches.find((f) => f.activiteitId === id) ?? null,
      spelers: a ? teamSpelers(a.teamIds, a.datum, st, ps) : [],
      niet: new Set(bs.filter((b) => b.status === 'niet beschikbaar').map((b) => b.persoonId)),
    }
  }, [s, id])
  const [concept, setConcept] = useState<Fiche | null>(null)
  const [positie, setPositie] = useState<string | null>(null)
  const [nieuw, setNieuw] = useState<{ minuut: string; soort: GebeurtenisSoort; persoonId: string; ander: string }>({ minuut: '', soort: 'doelpunt', persoonId: '', ander: '' })

  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const { a, fiche, spelers, niet } = data
  if (!a || !isWedstrijd(a) || !recht.zien(a)) return <p className="text-sm text-rood">Wedstrijd niet gevonden of geen toegang.</p>
  const mag = recht.invullen(a)
  const leeftijd = s.leeftijden.find((l) => l.id === s.teams.find((t) => a.teamIds.includes(t.id))?.leeftijdId)?.code ?? ''
  const standaardVorm = spelvormVoor(leeftijd)
  const huidig: Fiche = concept ?? fiche ?? {
    spelvorm: standaardVorm,
    formatie: FORMATIES[standaardVorm][0],
    speelduur: speelduurVoor(leeftijd),
    selectie: spelers.filter((p) => !niet.has(p.id)).map((p) => p.id),
    opstelling: {},
    kapitein: '',
    gebeurtenissen: [],
    minuten: {},
    verslag: '',
    status: 'voorbereiding',
  }
  const zet = (v: Partial<Fiche>) => setConcept({ ...huidig, ...v })
  const naam = new Map(spelers.map((p) => [p.id, p]))
  const kort = (pid: string) => {
    const p = naam.get(pid)
    return p ? `${p.voornaam} ${p.achternaam.replace(/\s*\(fictief\)/, '').slice(0, 1)}.` : '?'
  }
  const pos = posities(huidig.formatie)
  const geplaatst = new Set(Object.values(huidig.opstelling))
  const bank = huidig.selectie.filter((p) => !geplaatst.has(p))
  const [voor, tegen] = score(huidig.gebeurtenissen)
  const minuten = speelminuten(huidig)
  const nuOpVeld = opHetVeld(huidig)
  const titelTeam = a.teamIds.map((t) => s.teams.find((x) => x.id === t)?.naam).join(', ')
  const maxSpelers = SPELVORMEN[huidig.spelvorm].spelers

  function wisselSelectie(pid: string) {
    if (!mag) return
    const in_ = huidig.selectie.includes(pid)
    zet({
      selectie: in_ ? huidig.selectie.filter((x) => x !== pid) : [...huidig.selectie, pid],
      opstelling: in_ ? Object.fromEntries(Object.entries(huidig.opstelling).filter(([, v]) => v !== pid)) : huidig.opstelling,
    })
  }
  function plaats(code: string, pid: string) {
    const o = Object.fromEntries(Object.entries(huidig.opstelling).filter(([k, v]) => v !== pid && k !== code))
    if (pid) o[code] = pid
    zet({ opstelling: o })
    setPositie(null)
  }
  function zetFormatie(formatie: string) {
    // Spelers blijven op dezelfde positiecode als die bestaat in de nieuwe formatie
    const codes = new Set(posities(formatie).map((p) => p.code))
    zet({ formatie, opstelling: Object.fromEntries(Object.entries(huidig.opstelling).filter(([k]) => codes.has(k))) })
  }
  function voegToe() {
    const g: Gebeurtenis = {
      id: `g${Date.now().toString(36)}`,
      minuut: Math.max(0, Math.min(huidig.speelduur, Number(nieuw.minuut) || 0)),
      soort: nieuw.soort,
      persoonId: nieuw.soort === 'tegendoelpunt' ? '' : nieuw.persoonId,
      ander: nieuw.soort === 'doelpunt' || nieuw.soort === 'wissel' ? nieuw.ander : '',
    }
    zet({ gebeurtenissen: sorteerGebeurtenissen([...huidig.gebeurtenissen, g]) })
    setNieuw({ ...nieuw, persoonId: '', ander: '' })
  }
  function opslaan() {
    void actie.voer(async () => {
      const velden = {
        Title: a!.titel,
        Spelvorm: huidig.spelvorm,
        Formatie: huidig.formatie,
        Speelduur: huidig.speelduur,
        Selectie: JSON.stringify(huidig.selectie),
        Opstelling: JSON.stringify(huidig.opstelling),
        Kapitein: huidig.kapitein,
        Gebeurtenissen: JSON.stringify(huidig.gebeurtenissen),
        Minuten: JSON.stringify(huidig.minuten),
        Verslag: huidig.verslag.trim(),
        Status: huidig.status,
      }
      if (fiche) await s.repo.wijzig('wedstrijden', fiche.id, velden)
      else await s.repo.maak('wedstrijden', { ...velden, ActiviteitId: a!.id, Door: s.email })
      setConcept(null)
      herlaad()
      return 'Wedstrijdfiche opgeslagen.'
    })
  }

  // Keuzelijsten voor een gebeurtenis, afhankelijk van de soort
  const keuze = (label: string, waarde: string, zetW: (v: string) => void, lijst: string[], leeg = 'kies...') => (
    <div className="min-w-36 flex-1">
      <label className="label" htmlFor={`g-${label}`}>{label}</label>
      <select id={`g-${label}`} className="veld" value={waarde} onChange={(e) => zetW(e.target.value)}>
        <option value="">{leeg}</option>
        {lijst.map((p) => <option key={p} value={p}>{naam.get(p) ? volledigeNaam(naam.get(p)!) : p}</option>)}
      </select>
    </div>
  )
  const opVeldLijst = [...nuOpVeld].filter((p) => huidig.selectie.includes(p))
  const nietOpVeld = huidig.selectie.filter((p) => !nuOpVeld.has(p))

  return (
    <Vereist ok={s.heeftErgens('wedstrijden')}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link to="/wedstrijden" className="niet-afdrukken text-sm text-gedempt hover:text-rood">← Wedstrijden</Link>
          <h1 className="mt-1 font-kop text-4xl leading-none font-extrabold md:text-[44px]">
            {a.titel} {a.status === 'afgelast' && <Badge kleur="rood">afgelast</Badge>}
          </h1>
          <p className="mt-1.5 text-sm text-gedempt">
            {datumNl(a.datum)} · {a.start}–{a.einde} · {titelTeam}{a.locatie ? ` · ${a.locatie}` : ''}{a.thuisUit ? ` · ${a.thuisUit}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-inkt px-5 py-2 text-center text-white" aria-label={`Score ${voor}-${tegen}`}>
            <div className="text-[11px] font-semibold tracking-wider text-geel uppercase">{huidig.status === 'gespeeld' ? 'Einde' : 'Score'}</div>
            <div className="font-kop text-4xl leading-none font-extrabold">{voor} – {tegen}</div>
          </div>
          <Knop variant="secundair" className="niet-afdrukken" onClick={() => window.print()}>Afdrukken</Knop>
        </div>
      </div>
      <Melding ok={actie.ok} fout={actie.fout} />
      {!fiche && !mag && <p className="mb-4 text-sm text-gedempt">Voor deze wedstrijd is nog geen wedstrijdfiche gemaakt.</p>}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-4">
          <Kaart>
            <div className="mb-3 flex flex-wrap items-end gap-3">
              <h2 className="mr-auto text-lg font-bold">Opstelling</h2>
              <div>
                <label className="label" htmlFor="w-vorm">Spelvorm</label>
                <select id="w-vorm" className="veld" disabled={!mag} value={huidig.spelvorm} onChange={(e) => {
                  const v = e.target.value as Spelvorm
                  zet({ spelvorm: v, formatie: FORMATIES[v][0], opstelling: {} })
                }}>
                  {Object.entries(SPELVORMEN).map(([k, v]) => <option key={k} value={k}>{v.naam}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="w-formatie">Formatie</label>
                <select id="w-formatie" className="veld" disabled={!mag} value={huidig.formatie} onChange={(e) => zetFormatie(e.target.value)}>
                  {FORMATIES[huidig.spelvorm].map((f) => <option key={f}>{f}</option>)}
                </select>
              </div>
              <div className="w-28">
                <label className="label" htmlFor="w-duur">Speelduur (min)</label>
                <input id="w-duur" type="number" min={10} max={120} className="veld" disabled={!mag} value={huidig.speelduur} onChange={(e) => zet({ speelduur: Math.max(0, Number(e.target.value) || 0) })} />
              </div>
            </div>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_220px]">
              <div className="relative mx-auto aspect-[68/90] w-full max-w-[460px] overflow-hidden rounded-2xl bg-[#2E7D3A]" role="group" aria-label="Veld met opstelling">
                <svg viewBox="0 0 68 90" className="absolute inset-0 h-full w-full" aria-hidden="true">
                  {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x="0" y={i * 15} width="68" height="7.5" fill="#2A7335" />)}
                  <g fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth=".4">
                    <rect x="2" y="2" width="64" height="86" />
                    <line x1="2" y1="45" x2="66" y2="45" />
                    <circle cx="34" cy="45" r="7" />
                    <rect x="18" y="74" width="32" height="14" />
                    <rect x="18" y="2" width="32" height="14" />
                  </g>
                </svg>
                {pos.map((p) => {
                  const pid = huidig.opstelling[p.code]
                  const actief = positie === p.code
                  return (
                    <button
                      key={p.code}
                      type="button"
                      disabled={!mag}
                      onClick={() => setPositie(actief ? null : p.code)}
                      aria-label={`Positie ${p.code}: ${pid ? volledigeNaam(naam.get(pid) ?? { voornaam: '?', achternaam: '' }) : 'leeg'}`}
                      className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-0.5"
                      style={{ left: `${p.x}%`, top: `${p.y}%` }}
                    >
                      <span className={cn(
                        'flex h-10 w-10 items-center justify-center rounded-full border-2 text-xs font-bold shadow',
                        pid ? (p.code === 'K' ? 'border-white bg-geel text-inkt' : 'border-white bg-rood text-white') : 'border-dashed border-white/80 bg-white/15 text-white',
                        actief && 'ring-4 ring-geel',
                      )}>
                        {pid ? (naam.get(pid)?.rugnummer ?? p.code) : p.code}
                      </span>
                      {pid && (
                        <span className="max-w-24 truncate rounded bg-inkt/70 px-1.5 text-[11px] font-semibold text-white">
                          {kort(pid)}{huidig.kapitein === pid ? ' (C)' : ''}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
              <div>
                {positie && mag ? (
                  <div className="rounded-2xl border border-inkt p-3" role="group" aria-label={`Speler kiezen voor ${positie}`}>
                    <div className="mb-2 text-sm font-semibold">Speler voor {pos.find((p) => p.code === positie)?.naam}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {huidig.selectie.map((pid) => (
                        <button key={pid} type="button" onClick={() => plaats(positie, pid)} className={cn('rounded-full border px-2.5 py-1 text-xs', geplaatst.has(pid) ? 'border-rand text-gedempt' : 'border-inkt font-semibold')}>
                          {kort(pid)}
                        </button>
                      ))}
                      {huidig.opstelling[positie] && (
                        <button type="button" onClick={() => plaats(positie, '')} className="rounded-full border border-rood px-2.5 py-1 text-xs text-rood">leegmaken</button>
                      )}
                    </div>
                  </div>
                ) : (
                  mag && <p className="text-xs text-gedempt">Tik op een positie om er een speler uit de selectie te zetten.</p>
                )}
                <h3 className="mt-3 mb-1.5 text-xs font-semibold tracking-wide text-gedempt uppercase">Bank ({bank.length})</h3>
                <ul className="flex flex-wrap gap-1.5 text-xs">
                  {bank.map((pid) => <li key={pid} className="rounded-full bg-papier px-2.5 py-1">{kort(pid)}</li>)}
                  {bank.length === 0 && <li className="text-gedempt">niemand</li>}
                </ul>
                <div className="mt-3">
                  <label className="label" htmlFor="w-kapitein">Kapitein</label>
                  <select id="w-kapitein" className="veld" disabled={!mag} value={huidig.kapitein} onChange={(e) => zet({ kapitein: e.target.value })}>
                    <option value="">geen</option>
                    {huidig.selectie.map((pid) => <option key={pid} value={pid}>{volledigeNaam(naam.get(pid) ?? { voornaam: '?', achternaam: '' })}</option>)}
                  </select>
                </div>
                <p className={cn('mt-3 text-xs', geplaatst.size > maxSpelers ? 'text-rood' : 'text-gedempt')}>
                  {geplaatst.size} van {maxSpelers} posities ingevuld
                </p>
              </div>
            </div>
          </Kaart>

          <Kaart>
            <h2 className="mb-3 text-lg font-bold">Wedstrijdverloop</h2>
            {mag && (
              <div className="mb-4 flex flex-wrap items-end gap-2 rounded-2xl bg-papier p-3">
                <div className="w-20">
                  <label className="label" htmlFor="g-minuut">Minuut</label>
                  <input id="g-minuut" type="number" min={0} max={huidig.speelduur} className="veld" value={nieuw.minuut} onChange={(e) => setNieuw({ ...nieuw, minuut: e.target.value })} />
                </div>
                <div className="min-w-36">
                  <label className="label" htmlFor="g-soort">Gebeurtenis</label>
                  <select id="g-soort" className="veld" value={nieuw.soort} onChange={(e) => setNieuw({ ...nieuw, soort: e.target.value as GebeurtenisSoort, persoonId: '', ander: '' })}>
                    {GEBEURTENISSEN.map((g) => <option key={g} value={g}>{SOORT_NAAM[g]}</option>)}
                  </select>
                </div>
                {nieuw.soort === 'doelpunt' && (
                  <>
                    {keuze('Doelpuntenmaker', nieuw.persoonId, (v) => setNieuw({ ...nieuw, persoonId: v }), huidig.selectie, 'onbekend')}
                    {keuze('Assist', nieuw.ander, (v) => setNieuw({ ...nieuw, ander: v }), huidig.selectie.filter((p) => p !== nieuw.persoonId), 'geen')}
                  </>
                )}
                {nieuw.soort === 'wissel' && (
                  <>
                    {keuze('Eruit', nieuw.persoonId, (v) => setNieuw({ ...nieuw, persoonId: v }), opVeldLijst)}
                    {keuze('Erin', nieuw.ander, (v) => setNieuw({ ...nieuw, ander: v }), nietOpVeld)}
                  </>
                )}
                {(nieuw.soort === 'geel' || nieuw.soort === 'rood') && keuze('Speler', nieuw.persoonId, (v) => setNieuw({ ...nieuw, persoonId: v }), huidig.selectie)}
                <Knop type="button" onClick={voegToe} disabled={nieuw.soort === 'wissel' ? !nieuw.persoonId || !nieuw.ander : (nieuw.soort === 'geel' || nieuw.soort === 'rood') && !nieuw.persoonId}>
                  Toevoegen
                </Knop>
              </div>
            )}
            {huidig.gebeurtenissen.length === 0 ? (
              <p className="text-sm text-gedempt">Nog geen gebeurtenissen.</p>
            ) : (
              <ol className="divide-y divide-rand text-sm" aria-label="Gebeurtenissen">
                {huidig.gebeurtenissen.map((g) => (
                  <li key={g.id} className="flex items-center gap-3 py-2">
                    <span className="w-10 font-kop text-lg font-bold">{g.minuut}'</span>
                    <span className={cn('w-5 text-center', g.soort === 'geel' && 'text-[#e0b400]', g.soort === 'rood' && 'text-rood', g.soort === 'tegendoelpunt' && 'opacity-40')} aria-hidden="true">{SOORT_TEKEN[g.soort]}</span>
                    <span className="flex-1">
                      <span className="font-semibold">{SOORT_NAAM[g.soort]}</span>
                      {g.soort === 'doelpunt' && <> · {g.persoonId ? volledigeNaam(naam.get(g.persoonId) ?? { voornaam: '?', achternaam: '' }) : 'onbekend'}{g.ander && <span className="text-gedempt"> (assist {kort(g.ander)})</span>}</>}
                      {g.soort === 'wissel' && <> · {kort(g.ander)} <span className="text-gedempt">voor</span> {kort(g.persoonId)}</>}
                      {(g.soort === 'geel' || g.soort === 'rood') && <> · {kort(g.persoonId)}</>}
                    </span>
                    {mag && (
                      <button type="button" className="rounded px-2 text-gedempt hover:text-rood" aria-label={`${SOORT_NAAM[g.soort]} minuut ${g.minuut} verwijderen`} onClick={() => zet({ gebeurtenissen: huidig.gebeurtenissen.filter((x) => x.id !== g.id) })}>
                        ×
                      </button>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </Kaart>

          <Kaart>
            <h2 className="mb-2 text-lg font-bold">Verslag</h2>
            <label className="label" htmlFor="w-verslag">Wat ging goed, wat nemen we mee naar de training?</label>
            <textarea id="w-verslag" rows={4} className="veld" disabled={!mag} value={huidig.verslag} onChange={(e) => zet({ verslag: e.target.value })} />
            {mag && (
              <div className="niet-afdrukken mt-4 flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={huidig.status === 'gespeeld'} onChange={(e) => zet({ status: e.target.checked ? 'gespeeld' : 'voorbereiding' })} />
                  Wedstrijd gespeeld (telt mee voor de speeltijd)
                </label>
                <Knop className="ml-auto" onClick={opslaan} disabled={actie.bezig || (!concept && !!fiche)}>Wedstrijdfiche opslaan</Knop>
              </div>
            )}
          </Kaart>
        </div>

        <div className="space-y-4">
          <Kaart>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold">Selectie</h2>
              <span className="text-sm text-gedempt">{huidig.selectie.length}/{spelers.length}</span>
            </div>
            <div role="group" aria-label="Selectie" className="grid grid-cols-2 gap-2">
              {spelers.map((p) => {
                const in_ = huidig.selectie.includes(p.id)
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={!mag}
                    aria-pressed={in_}
                    aria-label={`${volledigeNaam(p)} in selectie`}
                    onClick={() => wisselSelectie(p.id)}
                    className={cn('flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-sm', in_ ? 'border-inkt bg-kaart' : 'border-rand bg-achtergrond text-gedempt')}
                  >
                    <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold', in_ ? 'bg-inkt text-white' : 'bg-papier')}>{p.rugnummer ?? '–'}</span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{p.voornaam}</span>
                      <span className="block truncate text-[11px]">{niet.has(p.id) ? 'niet beschikbaar' : p.achternaam.replace(/\s*\(fictief\)/, '')}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          </Kaart>

          <Kaart className="p-0">
            <h2 className="px-5 pt-5 text-lg font-bold">Speelminuten</h2>
            <p className="px-5 pb-2 text-xs text-gedempt">Berekend uit opstelling en wissels. Pas een getal aan als het anders liep.</p>
            <ul className="divide-y divide-rand px-5" aria-label="Speelminuten">
                {huidig.selectie.map((pid) => (
                  <li key={pid} className="flex items-center gap-3 py-1.5 text-sm">
                    <span className="w-28 shrink-0 truncate">{kort(pid)}{geplaatst.has(pid) && <span className="ml-1 text-[11px] text-gedempt">basis</span>}</span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-papier"><span className="block h-full rounded-full bg-emerald-600" style={{ width: `${Math.min(100, (minuten[pid] * 100) / Math.max(1, huidig.speelduur))}%` }} /></span>
                    <input
                        type="number"
                        min={0}
                        max={huidig.speelduur}
                        aria-label={`Minuten ${kort(pid)}`}
                        disabled={!mag}
                        style={{ width: 72 }} className={cn('veld shrink-0 text-right', huidig.minuten[pid] !== undefined && 'border-inkt font-semibold')}
                        value={minuten[pid]}
                        onChange={(e) => {
                          const m = { ...huidig.minuten }
                          if (e.target.value === '') delete m[pid]
                          else m[pid] = Math.max(0, Number(e.target.value) || 0)
                          zet({ minuten: m })
                        }}
                      />
                  </li>
                ))}
            </ul>
            <div className="px-5 py-3 text-xs text-gedempt">Status: <UitslagBadge w={fiche ? { ...fiche, ...huidig } : undefined} /></div>
          </Kaart>
        </div>
      </div>
    </Vereist>
  )
}
