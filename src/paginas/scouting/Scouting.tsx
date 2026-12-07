import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map } from '../../data/repo'
import {
  ADVIEZEN,
  BEWAARTERMIJN_MAANDEN,
  POSITIES,
  RUBRIEKEN,
  RUBRIEK_NAAM,
  SCHAAL,
  SCHAAL_NAAM,
  SPELER_STATUSSEN,
  categorie,
  isCoordinator,
  magOpdrachtZien,
  magSpelerWijzigen,
  magSpelerZien,
  magVerslagWijzigen,
  magVerslagZien,
  mogelijkDubbel,
  overBewaartermijn,
  samenvatting,
  shortlist,
  type Advies,
  type ExterneSpeler,
  type Opdracht,
  type Rubriek,
  type ScoutRecht,
  type SpelerStatus,
  type Verslag,
} from '../../data/scouting'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'

const zonderFictief = (t: string) => t.replace(/\s*\(fictief\)/, '')
const getal = (x: number | null | undefined) => (x === null || x === undefined ? '–' : x.toFixed(1).replace('.', ','))

function useScoutRecht(): ScoutRecht {
  const s = useSessie()
  return { heeft: (h) => s.heeftErgens('scouting', h), email: s.email }
}

type Data = Awaited<ReturnType<typeof laad>>
async function laad(s: ReturnType<typeof useSessie>, r: ScoutRecht) {
  const [spelers, opdrachten, verslagen, gr, ps] = await Promise.all([
    s.repo.lijst('scoutspelers', map.scoutspeler),
    s.repo.lijst('scoutopdrachten', map.scoutopdracht),
    s.repo.lijst('scoutverslagen', map.scoutverslag),
    s.repo.lijst('gebruikerRollen', map.gebruikerRol).catch(() => []),
    s.repo.lijst('personen', map.persoon),
  ])
  // Wat deze gebruiker mag zien (scout: enkel de eigen dossiers)
  const mijnVerslagen = verslagen.filter((v) => magVerslagZien(v, r))
  const mijnOpdrachten = opdrachten.filter((o) => magOpdrachtZien(o, r))
  const mijnSpelers = spelers.filter((sp) => magSpelerZien(sp, r, verslagen, opdrachten)).sort((a, b) => a.naam.localeCompare(b.naam))
  // Scouts: personen met een rol die scoutingverslagen mag aanmaken
  const scoutRollen = new Set(s.rollen.filter((x) => x.rechten.has('scouting:A')).map((x) => x.id))
  const scoutIds = new Set(gr.filter((g) => scoutRollen.has(g.rolId)).map((g) => g.persoonId))
  const scouts = ps.filter((p) => scoutIds.has(p.id) && p.email && !p.gearchiveerd).map((p) => ({ email: p.email, naam: `${p.voornaam} ${p.achternaam}` }))
  return { alleSpelers: spelers, alleVerslagen: verslagen, spelers: mijnSpelers, opdrachten: mijnOpdrachten, verslagen: mijnVerslagen, scouts }
}

const STATUS_KLEUR: Record<SpelerStatus, 'grijs' | 'rood' | 'geel' | 'groen'> = { volgen: 'grijs', interessant: 'geel', prioriteit: 'groen', 'niet weerhouden': 'rood' }
const ADVIES_KLEUR: Record<Advies, 'grijs' | 'rood' | 'geel' | 'groen'> = { 'opnieuw bekijken': 'grijs', opvolgen: 'geel', 'uitnodigen voor testtraining': 'groen', 'niet weerhouden': 'rood' }
const startjaar = (s: ReturnType<typeof useSessie>) => Number((s.actiefSeizoen?.start || vandaag()).slice(0, 4))
const naamScout = (d: Data, email: string) => d.scouts.find((x) => x.email.toLowerCase() === email.toLowerCase())?.naam ?? email

/** Knoppen 1..n of opties als keuzegroep: groot genoeg voor de gsm langs het veld */
function Keuze<T extends string | number>({ label, opties, waarde, kies, naam }: { label: string; opties: readonly T[]; waarde: T | undefined; kies: (v: T) => void; naam?: (v: T) => string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {opties.map((o) => (
        <button
          key={String(o)}
          type="button"
          role="radio"
          aria-checked={waarde === o}
          onClick={() => kies(o)}
          className={cn('min-w-11 rounded-xl border px-3 py-2 text-sm font-semibold', waarde === o ? 'border-inkt bg-inkt text-white' : 'border-rand bg-kaart hover:border-inkt')}
        >
          {naam ? naam(o) : String(o)}
        </button>
      ))}
    </div>
  )
}

function Profiel({ per }: { per: Partial<Record<Rubriek, number>> }) {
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

// ---------------------------------------------------------- overzicht

export function Scouting() {
  const s = useSessie()
  const r = useScoutRecht()
  const coord = isCoordinator(r)
  const [tab, setTab] = useState<'opdrachten' | 'spelers' | 'shortlist' | 'opschonen'>('opdrachten')
  const { data, fout, herlaad } = useLaden(() => laad(s, r), [s])
  const knop = (v: typeof tab, label: string) => (
    <button key={v} onClick={() => setTab(v)} aria-pressed={tab === v} className={cn('px-3 py-2', tab === v ? 'bg-inkt font-semibold text-white' : 'hover:bg-papier')}>{label}</button>
  )
  return (
    <Vereist ok={r.heeft('B')}>
      <PaginaKop
        titel="Scouting"
        uitleg={coord ? 'Externe spelers volgen, opdrachten toewijzen en de verslagen van alle scouts samenleggen.' : 'Uw opdrachten, uw spelers en uw verslagen. Verslagen van andere scouts ziet u niet.'}
      >
        {r.heeft('A') && <Link to="/scouting/verslag" className="rounded-xl bg-rood px-4 py-2.5 text-sm font-semibold text-white hover:bg-rood-donker">Snelverslag</Link>}
      </PaginaKop>
      <div className="mb-4 flex overflow-x-auto rounded-xl border border-rand bg-kaart text-sm">
        {knop('opdrachten', coord ? 'Opdrachten' : 'Mijn opdrachten')}
        {knop('spelers', 'Spelers')}
        {knop('shortlist', 'Shortlist')}
        {r.heeft('V') && knop('opschonen', 'Opschonen')}
      </div>
      {fout ? <p className="text-sm text-rood">{fout}</p> : !data ? <Laden /> : tab === 'opdrachten' ? (
        <Opdrachten data={data} herlaad={herlaad} />
      ) : tab === 'spelers' ? (
        <Spelers data={data} />
      ) : tab === 'shortlist' ? (
        <Shortlist data={data} />
      ) : (
        <Opschonen data={data} herlaad={herlaad} />
      )}
    </Vereist>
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
                <option value="">kies...</option>
                {data.scouts.map((x) => <option key={x.email} value={x.email}>{x.naam}</option>)}
              </select>
            </div>
            <div><label className="label" htmlFor="o-datum">Datum</label><input id="o-datum" type="date" className="veld" value={nieuw.datum} onChange={(e) => setNieuw({ ...nieuw, datum: e.target.value })} /></div>
            <div><label className="label" htmlFor="o-plaats">Plaats</label><input id="o-plaats" className="veld" value={nieuw.plaats} onChange={(e) => setNieuw({ ...nieuw, plaats: e.target.value })} /></div>
            <div><label className="label" htmlFor="o-leeftijd">Leeftijd</label>
              <select id="o-leeftijd" className="veld" value={nieuw.leeftijd} onChange={(e) => setNieuw({ ...nieuw, leeftijd: e.target.value })}>
                <option value="">–</option>
                {s.leeftijden.map((l) => <option key={l.id} value={l.code}>{l.code}</option>)}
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

function Spelers({ data }: { data: Data }) {
  const s = useSessie()
  const [zoek, setZoek] = useState('')
  const [status, setStatus] = useState<'' | SpelerStatus>('')
  const k = zoek.toLowerCase()
  const lijst = data.spelers.filter((sp) => (!status || sp.status === status) && (!k || `${sp.naam} ${sp.club} ${sp.positie}`.toLowerCase().includes(k)))
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2">
        <input aria-label="Zoeken" placeholder="Zoek op naam, club of positie" className="veld" style={{ maxWidth: 320 }} value={zoek} onChange={(e) => setZoek(e.target.value)} />
        <select aria-label="Status" className="veld" style={{ width: 180 }} value={status} onChange={(e) => setStatus(e.target.value as SpelerStatus | '')}>
          <option value="">alle statussen</option>
          {SPELER_STATUSSEN.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
      </div>
      <Kaart className="overflow-x-auto p-0">
        {lijst.length === 0 ? <p className="p-5 text-sm text-gedempt">Geen spelers gevonden.</p> : (
          <table className="tabel" aria-label="Gescoute spelers">
            <thead><tr><th>Speler</th><th>Cat.</th><th>Club</th><th>Positie</th><th>Status</th><th>Verslagen</th><th>Profiel</th><th>Laatste advies</th></tr></thead>
            <tbody>
              {lijst.map((sp) => {
                const sam = samenvatting(sp.id, data.verslagen)
                return (
                  <tr key={sp.id}>
                    <td><Link to={`/scouting/speler/${sp.id}`} className="font-semibold hover:text-rood">{zonderFictief(sp.naam)}</Link></td>
                    <td>{categorie(sp.geboortejaar, startjaar(s))}</td>
                    <td>{sp.club}</td>
                    <td>{sp.positie}</td>
                    <td><Badge kleur={STATUS_KLEUR[sp.status]}>{sp.status}</Badge></td>
                    <td>{sam.aantal}{sam.scouts > 1 && <span className="text-gedempt"> ({sam.scouts} scouts)</span>}</td>
                    <td className="font-semibold">{getal(sam.totaal)}</td>
                    <td>{sam.laatsteAdvies ? <Badge kleur={ADVIES_KLEUR[sam.laatsteAdvies]}>{sam.laatsteAdvies}</Badge> : '–'}</td>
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
            <option value="">alle</option>
            {s.leeftijden.map((l) => <option key={l.id} value={l.code}>{l.code}</option>)}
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

function Opschonen({ data, herlaad }: { data: Data; herlaad: () => void }) {
  const s = useSessie()
  const actie = useActie()
  const lijst = data.alleSpelers.filter((sp) => overBewaartermijn(sp, data.alleVerslagen, vandaag()))
  function verwijder(sp: ExterneSpeler) {
    if (!window.confirm(`Het dossier van ${zonderFictief(sp.naam)} met alle verslagen verwijderen?`)) return
    void actie.voer(async () => {
      for (const v of data.alleVerslagen.filter((x) => x.spelerId === sp.id)) await s.repo.verwijder('scoutverslagen', v.id, sp.naam)
      await s.repo.verwijder('scoutspelers', sp.id, sp.naam)
      herlaad()
      return 'Dossier verwijderd.'
    })
  }
  return (
    <>
      <Melding ok={actie.ok} fout={actie.fout} />
      <Kaart className="mb-4">
        <p className="text-sm">
          Gegevens van spelers van andere clubs bewaren we niet langer dan nodig. Voorstel (te bevestigen in de DPIA): een dossier zonder nieuw verslag
          in {BEWAARTERMIJN_MAANDEN} maanden, of met status <i>niet weerhouden</i> en 6 maanden zonder verslag, wordt verwijderd.
        </p>
      </Kaart>
      <Kaart className="overflow-x-auto p-0">
        {lijst.length === 0 ? <p className="p-5 text-sm text-gedempt">Geen dossiers over de bewaartermijn.</p> : (
          <table className="tabel" aria-label="Dossiers over de bewaartermijn">
            <thead><tr><th>Speler</th><th>Club</th><th>Status</th><th>Laatste verslag</th><th /></tr></thead>
            <tbody>
              {lijst.map((sp) => (
                <tr key={sp.id}>
                  <td className="font-semibold">{zonderFictief(sp.naam)}</td>
                  <td>{sp.club}</td>
                  <td><Badge kleur={STATUS_KLEUR[sp.status]}>{sp.status}</Badge></td>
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
          Status: 'volgen', Notitie: '', Door: s.email, Aangemaakt: vandaag(),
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
      <Link to="/scouting" className="text-sm text-gedempt hover:text-rood">← Scouting</Link>
      <h1 className="mt-1 mb-1 font-kop text-4xl leading-none font-extrabold md:text-[44px]">Snelverslag</h1>
      <p className="mb-4 text-sm text-gedempt">{opdracht ? `Opdracht: ${opdracht.titel}` : 'Vul in langs het veld; tekst kan later.'}</p>
      <Melding ok={actie.ok} fout={actie.fout} />
      <div className="max-w-2xl space-y-4">
        <Kaart className="space-y-3">
          <label className="label" htmlFor="v-speler">Speler</label>
          <select id="v-speler" className="veld" value={gekozen} onChange={(e) => setKeuze(e.target.value)}>
            <option value="">kies...</option>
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
                  {POSITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2"><span className="label">Voet</span><Keuze label="Voet" opties={['links', 'rechts', 'beide'] as const} waarde={nieuweSpeler.voet as 'links'} kies={(x) => setNieuweSpeler({ ...nieuweSpeler, voet: x })} /></div>
              <p className="text-xs text-gedempt sm:col-span-2">Enkel sportieve info. Geen telefoonnummer, adres, foto of gezondheidsinfo: contact met de speler en de ouders loopt via rekrutering.</p>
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

// ---------------------------------------------------------- dossier

export function ScoutDossier() {
  const { id } = useParams()
  const s = useSessie()
  const r = useScoutRecht()
  const nav = useNavigate()
  const { data, fout, herlaad } = useLaden(() => laad(s, r), [s])
  const actie = useActie()
  const melding = (useLocation().state as { melding?: string } | null)?.melding
  const [concept, setConcept] = useState<ExterneSpeler | null>(null)
  const [verslag, setVerslag] = useState<Verslag | null>(null)
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const origineel = data.spelers.find((x) => x.id === id)
  if (!origineel) return <p className="text-sm text-rood">Dossier niet gevonden of geen toegang.</p>
  const sp = concept ?? origineel
  const coord = isCoordinator(r)
  const magWijzigen = magSpelerWijzigen(origineel, r)
  const verslagen = data.verslagen.filter((v) => v.spelerId === sp.id).sort((a, b) => b.datum.localeCompare(a.datum))
  const sam = samenvatting(sp.id, data.verslagen)
  const zet = (x: Partial<ExterneSpeler>) => setConcept({ ...sp, ...x })

  function opslaan() {
    void actie.voer(async () => {
      if (!sp.naam.trim()) throw new Error('Naam is verplicht.')
      const velden: Record<string, unknown> = { Title: sp.naam.trim(), Geboortejaar: sp.geboortejaar ?? '', Club: sp.club, Positie: sp.positie, Voet: sp.voet, Notitie: sp.notitie }
      if (coord) velden.Status = sp.status
      await s.repo.wijzig('scoutspelers', sp.id, velden)
      setConcept(null)
      herlaad()
      return 'Dossier opgeslagen.'
    })
  }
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
  function verwijderDossier() {
    if (!window.confirm(`Het dossier van ${zonderFictief(sp.naam)} met alle verslagen verwijderen?`)) return
    void actie.voer(async () => {
      for (const v of data!.alleVerslagen.filter((x) => x.spelerId === sp.id)) await s.repo.verwijder('scoutverslagen', v.id, sp.naam)
      await s.repo.verwijder('scoutspelers', sp.id, sp.naam)
      nav('/scouting')
    })
  }

  return (
    <Vereist ok={r.heeft('B')}>
      <Link to="/scouting" className="text-sm text-gedempt hover:text-rood">← Scouting</Link>
      <div className="mt-1 mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-kop text-4xl leading-none font-extrabold md:text-[44px]">{zonderFictief(origineel.naam)}</h1>
          <p className="mt-1.5 text-sm text-gedempt">
            {[origineel.club, categorie(origineel.geboortejaar, startjaar(s)), origineel.positie, origineel.voet && `${origineel.voet} voet`].filter(Boolean).join(' · ')}
          </p>
        </div>
        <span className="flex items-center gap-2">
          <Badge kleur={STATUS_KLEUR[origineel.status]}>{origineel.status}</Badge>
          {s.heeftErgens('rekrutering', 'A') && origineel.status !== 'niet weerhouden' && (
            <Link to={`/rekrutering?scout=${sp.id}`} className="rounded-xl border border-[#d9d4c7] bg-kaart px-3 py-2 text-sm font-semibold hover:border-inkt">Naar rekrutering</Link>
          )}
          {r.heeft('A') && <Link to={`/scouting/verslag?speler=${sp.id}`} className="rounded-xl bg-rood px-3 py-2 text-sm font-semibold text-white hover:bg-rood-donker">Verslag toevoegen</Link>}
        </span>
      </div>
      <Melding ok={actie.ok ?? (actie.fout ? null : melding)} fout={actie.fout} />
      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-4">
          <Kaart aria-label="Profiel">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="font-semibold">Profiel</h2>
              <span className="text-sm text-gedempt">{sam.aantal} verslag{sam.aantal === 1 ? '' : 'en'}{sam.scouts > 1 && `, ${sam.scouts} scouts`}</span>
            </div>
            <Profiel per={sam.per} />
            <p className="mt-3 text-sm">Gemiddeld <b>{getal(sam.totaal)}</b> op {SCHAAL}{sam.laatsteAdvies && <> · laatste advies <Badge kleur={ADVIES_KLEUR[sam.laatsteAdvies]}>{sam.laatsteAdvies}</Badge></>}</p>
          </Kaart>
          <Kaart className="space-y-3" aria-label="Gegevens">
            <h2 className="font-semibold">Gegevens</h2>
            {coord && (
              <div><span className="label">Status</span><Keuze label="Status speler" opties={SPELER_STATUSSEN} waarde={sp.status} kies={(x) => zet({ status: x })} /></div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label" htmlFor="d-naam">Naam</label><input id="d-naam" className="veld" disabled={!magWijzigen} value={sp.naam} onChange={(e) => zet({ naam: e.target.value })} /></div>
              <div><label className="label" htmlFor="d-jaar">Geboortejaar</label><input id="d-jaar" inputMode="numeric" className="veld" disabled={!magWijzigen} value={sp.geboortejaar ?? ''} onChange={(e) => zet({ geboortejaar: Number(e.target.value.replace(/\D/g, '').slice(0, 4)) || null })} /></div>
              <div><label className="label" htmlFor="d-club">Club</label><input id="d-club" className="veld" disabled={!magWijzigen} value={sp.club} onChange={(e) => zet({ club: e.target.value })} /></div>
              <div><label className="label" htmlFor="d-positie">Positie</label>
                <select id="d-positie" className="veld" disabled={!magWijzigen} value={sp.positie} onChange={(e) => zet({ positie: e.target.value })}>
                  <option value="">–</option>
                  {[...new Set([...POSITIES, sp.positie].filter(Boolean))].map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>
            <div><label className="label" htmlFor="d-notitie">Notitie</label><textarea id="d-notitie" rows={2} className="veld" disabled={!magWijzigen} value={sp.notitie} onChange={(e) => zet({ notitie: e.target.value })} /></div>
            {(magWijzigen || coord) && (
              <div className="flex flex-wrap gap-2">
                <Knop onClick={opslaan} disabled={actie.bezig || !concept}>Dossier opslaan</Knop>
                {r.heeft('V') && <Knop variant="gevaar" onClick={verwijderDossier} disabled={actie.bezig}>Dossier verwijderen</Knop>}
              </div>
            )}
          </Kaart>
        </div>
        <Kaart className="p-0 md:p-0" aria-label="Verslagen">
          <h2 className="px-5 pt-5 font-semibold md:px-6">Verslagen</h2>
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
    </Vereist>
  )
}

