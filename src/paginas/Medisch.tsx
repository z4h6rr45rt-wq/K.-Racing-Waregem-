import { hoofdletter } from '../data/tekst'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useSessie } from '../sessie'
import { map, volledigeNaam, type Blessure } from '../data/repo'
import { nieuwId } from '../data/iop'
import {
  CONTEXTEN,
  FASEN,
  LICHAAMSDELEN,
  SOORTEN,
  afgeleid,
  cijfers,
  dagenAfwezig,
  geldigeLink,
  herstelVoorbij,
  statusVanFase,
} from '../data/medisch'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../ui'

// Medische opvolging. De blessures staan in een APARTE, afgeschermde map
// (Medisch) waar enkel het medisch team toegang toe heeft. Trainers zien
// enkel RO_Beschikbaarheid in de map Gegevens: status, tot wanneer en een
// functionele beperking (wat mag wel/niet), nooit de diagnose.

type Sessie = ReturnType<typeof useSessie>

async function laad(s: Sessie) {
  const [blessures, personen, spelerTeams] = await Promise.all([
    s.repo.lijst('blessures', map.blessure),
    s.repo.lijst('personen', map.persoon),
    s.repo.lijst('spelerTeams', map.spelerTeam),
  ])
  const actiefTeam = new Map(spelerTeams.filter((x) => !x.tot || x.tot >= vandaag()).map((x) => [x.persoonId, x.teamId]))
  return { blessures, personen: new Map(personen.map((p) => [p.id, p])), actiefTeam }
}
type Data = Awaited<ReturnType<typeof laad>>

/** Beschikbaarheid voor trainers opnieuw afleiden uit alle dossiers van een speler */
async function zetBeschikbaarheid(s: Sessie, persoonId: string) {
  const dossiers = (await s.repo.lijst('blessures', map.blessure)).filter((b) => b.persoonId === persoonId)
  const a = afgeleid(dossiers)
  const bestaand = (await s.repo.lijst('beschikbaarheid', map.beschikbaarheid)).find((b) => b.persoonId === persoonId)
  const velden = { Status: a.status, Tot: a.tot, Beperking: a.beperking }
  if (bestaand) await s.repo.wijzig('beschikbaarheid', bestaand.id, velden)
  else await s.repo.maak('beschikbaarheid', { Title: persoonId, PersoonId: persoonId, ...velden })
}

const naamVan = (d: Data, id: string) => {
  const p = d.personen.get(id)
  return p ? volledigeNaam(p) : '?'
}
const teamVan = (s: Sessie, d: Data, id: string) => s.teams.find((t) => t.id === d.actiefTeam.get(id))?.naam ?? ''
const STATUS_KLEUR = { geblesseerd: 'rood', beperkt: 'geel', hersteld: 'groen' } as const

function FaseBalk({ fase }: { fase: number }) {
  return (
    <span className="flex gap-1" aria-label={`Fase ${fase + 1} van ${FASEN.length}: ${FASEN[fase].naam}`}>
      {FASEN.map((f, i) => (
        <span key={f.naam} className={cn('h-1.5 flex-1 rounded-full', i <= fase ? (f.status === 'geblesseerd' ? 'bg-rood' : f.status === 'beperkt' ? 'bg-geel' : 'bg-emerald-600') : 'bg-papier')} />
      ))}
    </span>
  )
}

export function Medisch() {
  const s = useSessie()
  const [sp] = useSearchParams()
  const speler = sp.get('speler') ?? ''
  const [tab, setTab] = useState<'nu' | 'alle' | 'cijfers'>(speler ? 'alle' : 'nu')
  const { data, fout, herlaad } = useLaden(async () => {
    const d = await laad(s)
    if (speler) await s.repo.logLezing('blessures', speler, 'medisch dossier geopend')
    return d
  }, [s, speler])
  const knop = (v: typeof tab, label: string) => (
    <button key={v} onClick={() => setTab(v)} aria-pressed={tab === v} className={cn('px-3 py-2', tab === v ? 'bg-inkt font-semibold text-white' : 'hover:bg-papier')}>{label}</button>
  )

  return (
    <Vereist ok={s.heeftErgens('medisch')}>
      <PaginaKop titel="Medische opvolging" uitleg="Vertrouwelijk. Staat in een afgeschermde map in SharePoint; elke inzage van een dossier wordt gelogd. Trainers zien enkel de beschikbaarheid en de beperking, nooit de diagnose." />
      {fout ? (
        <p className="text-sm text-rood">Geen toegang tot de medische map: {fout}</p>
      ) : !data ? (
        <Laden />
      ) : (
        <>
          <div className="mb-4 flex overflow-x-auto rounded-xl border border-rand bg-kaart text-sm">
            {knop('nu', 'Nu in behandeling')}
            {knop('alle', 'Alle registraties')}
            {knop('cijfers', 'Cijfers')}
          </div>
          {tab === 'nu' ? <Nu data={data} herlaad={herlaad} /> : tab === 'alle' ? <Alle data={data} speler={speler} /> : <Cijfers data={data} />}
        </>
      )}
    </Vereist>
  )
}

function Nu({ data, herlaad }: { data: Data; herlaad: () => void }) {
  const s = useSessie()
  const open = data.blessures.filter((b) => b.status !== 'hersteld').sort((a, b) => a.fase - b.fase || a.start.localeCompare(b.start))
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
      <div>
        {open.length === 0 ? <Kaart><p className="text-sm text-gedempt">Niemand in behandeling.</p></Kaart> : (
          <ul className="grid gap-3 md:grid-cols-2" aria-label="In behandeling">
            {open.map((b) => (
              <li key={b.id}>
                <Link to={`/medisch/${b.id}`} className="block h-full rounded-2xl border border-rand bg-kaart p-4 hover:border-inkt">
                  <span className="flex items-start justify-between gap-2">
                    <span>
                      <span className="block font-semibold">{naamVan(data, b.persoonId)}</span>
                      <span className="block text-xs text-gedempt">{[teamVan(s, data, b.persoonId), b.lichaamsdeel, `${dagenAfwezig(b, vandaag())} dagen`].filter(Boolean).join(' · ')}</span>
                    </span>
                    <Badge kleur={STATUS_KLEUR[b.status]}>{b.status}</Badge>
                  </span>
                  <span className="mt-2 block text-sm">{b.omschrijving}</span>
                  <span className="mt-3 block"><FaseBalk fase={b.fase} /></span>
                  <span className="mt-1.5 flex justify-between text-xs text-gedempt">
                    <span>{FASEN[b.fase].naam}</span>
                    {b.verwachtHerstel && <span className={cn(herstelVoorbij(b, vandaag()) && 'font-semibold text-rood')}>terug {datumNl(b.verwachtHerstel)}</span>}
                  </span>
                  {b.beperking && <span className="mt-2 block text-xs"><span className="text-gedempt">Trainer ziet: </span>{b.beperking}</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      {s.heeft('medisch', 'A') && <NieuweRegistratie data={data} herlaad={herlaad} />}
    </div>
  )
}

function NieuweRegistratie({ data, herlaad }: { data: Data; herlaad: () => void }) {
  const s = useSessie()
  const [sp] = useSearchParams()
  const actie = useActie()
  const spelers = [...data.personen.values()].filter((p) => !p.gearchiveerd && data.actiefTeam.has(p.id)).sort((a, b) => a.achternaam.localeCompare(b.achternaam))
  function nieuw(form: FormData) {
    void actie.voer(async () => {
      const persoonId = String(form.get('persoon'))
      const fase = Number(form.get('fase')) || 0
      await s.repo.maak('blessures', {
        Title: String(form.get('omschrijving')), PersoonId: persoonId, Start: String(form.get('start')), VerwachtHerstel: String(form.get('herstel') ?? ''),
        Status: statusVanFase(fase), Fase: fase, Fasen: JSON.stringify([{ fase, datum: String(form.get('start')), door: s.email }]),
        Soort: String(form.get('soort')), Context: String(form.get('context')), Lichaamsdeel: String(form.get('lichaamsdeel')), Beperking: String(form.get('beperking') ?? ''),
        Hersteld: '', Notities: '[]', Documenten: '[]',
      })
      await zetBeschikbaarheid(s, persoonId)
      herlaad()
      return 'Registratie opgeslagen; beschikbaarheid bijgewerkt.'
    })
  }
  const kies = (naam: string, label: string, opties: readonly string[]) => (
    <div>
      <label className="label" htmlFor={naam}>{label}</label>
      <select id={naam} name={naam} className="veld">{opties.map((o) => <option key={o} value={o}>{hoofdletter(String(o))}</option>)}</select>
    </div>
  )
  return (
    <Kaart className="h-fit">
      <h2 className="mb-3 font-semibold">Nieuwe registratie</h2>
      <Melding ok={actie.ok} fout={actie.fout} />
      <form action={nieuw} className="space-y-3">
        <div>
          <label className="label" htmlFor="persoon">Speler</label>
          <select id="persoon" name="persoon" required defaultValue={sp.get('speler') ?? ''} className="veld">
            <option value="" disabled>Kies...</option>
            {spelers.map((p) => <option key={p.id} value={p.id}>{p.achternaam}, {p.voornaam}</option>)}
          </select>
        </div>
        <div><label className="label" htmlFor="omschrijving">Omschrijving</label><input id="omschrijving" name="omschrijving" required className="veld" /></div>
        <div className="grid grid-cols-2 gap-3">
          {kies('soort', 'Soort', SOORTEN)}
          {kies('context', 'Ontstaan', CONTEXTEN)}
        </div>
        {kies('lichaamsdeel', 'Lichaamsdeel', LICHAAMSDELEN)}
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="start">Start</label><input id="start" name="start" type="date" required defaultValue={vandaag()} className="veld" /></div>
          <div><label className="label" htmlFor="herstel">Verwacht herstel</label><input id="herstel" name="herstel" type="date" className="veld" /></div>
        </div>
        <div>
          <label className="label" htmlFor="fase">Fase</label>
          <select id="fase" name="fase" className="veld">{FASEN.slice(0, -1).map((f, i) => <option key={f.naam} value={i}>{f.naam} ({f.status === 'geblesseerd' ? 'niet beschikbaar' : 'beperkt'})</option>)}</select>
        </div>
        <div><label className="label" htmlFor="beperking">Beperking voor de trainer (zonder diagnose)</label><input id="beperking" name="beperking" placeholder="bv. geen duels, geen sprints" className="veld" /></div>
        <Knop type="submit" disabled={actie.bezig} className="w-full">Opslaan</Knop>
      </form>
    </Kaart>
  )
}

function Alle({ data, speler }: { data: Data; speler: string }) {
  const s = useSessie()
  const lijst = data.blessures.filter((b) => !speler || b.persoonId === speler).sort((a, b) => b.start.localeCompare(a.start))
  return (
    <Kaart className="overflow-x-auto p-0">
      {speler && (
        <div className="border-b border-rand px-4 py-2 text-sm">
          Dossier van <strong>{naamVan(data, speler)}</strong> · <a href="#/medisch" className="text-rood">alle spelers</a>
        </div>
      )}
      <table className="tabel" aria-label="Registraties">
        <thead><tr><th>Speler</th><th>Omschrijving</th><th>Lichaamsdeel</th><th>Start</th><th>Fase</th><th>Dagen</th><th>Status</th></tr></thead>
        <tbody>
          {lijst.map((b) => (
            <tr key={b.id}>
              <td>{naamVan(data, b.persoonId)}<span className="block text-xs text-gedempt">{teamVan(s, data, b.persoonId)}</span></td>
              <td><Link to={`/medisch/${b.id}`} className="font-semibold hover:text-rood">{b.omschrijving}</Link></td>
              <td>{b.lichaamsdeel}</td>
              <td className="whitespace-nowrap">{datumNl(b.start)}</td>
              <td>{FASEN[b.fase].naam}</td>
              <td>{dagenAfwezig(b, vandaag())}</td>
              <td><Badge kleur={STATUS_KLEUR[b.status]}>{b.status}</Badge></td>
            </tr>
          ))}
        </tbody>
      </table>
      {lijst.length === 0 && <p className="p-5 text-sm text-gedempt">Geen registraties.</p>}
    </Kaart>
  )
}

function Cijfers({ data }: { data: Data }) {
  const s = useSessie()
  const seizoen = s.actiefSeizoen
  const [team, setTeam] = useState('')
  const lijst = data.blessures.filter((b) => (!seizoen || (b.start >= seizoen.start && (!seizoen.einde || b.start <= seizoen.einde))) && (!team || data.actiefTeam.get(b.persoonId) === team))
  const c = cijfers(lijst, vandaag())
  const teams = s.teams.filter((t) => t.seizoenId === seizoen?.id)
  const balk = (titel: string, rijen: [string, number][]) => (
    <Kaart aria-label={titel}>
      <h3 className="mb-3 font-semibold">{titel}</h3>
      {rijen.length === 0 ? <p className="text-sm text-gedempt">Geen gegevens.</p> : (
        <ul className="space-y-1.5">
          {rijen.map(([k, n]) => (
            <li key={k} className="flex items-center gap-2 text-sm">
              <span className="w-32 shrink-0 truncate text-gedempt">{k}</span>
              <span className="h-2 flex-1 rounded-full bg-papier"><span className="block h-full rounded-full bg-inkt" style={{ width: `${(n / Math.max(...rijen.map((r) => r[1]))) * 100}%` }} /></span>
              <span className="w-6 text-right font-semibold">{n}</span>
            </li>
          ))}
        </ul>
      )}
    </Kaart>
  )
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <select aria-label="Team" className="veld" style={{ width: 160 }} value={team} onChange={(e) => setTeam(e.target.value)}>
          <option value="">Alle teams</option>
          {teams.map((t) => <option key={t.id} value={t.id}>{hoofdletter(String(t.naam))}</option>)}
        </select>
        <p className="text-sm text-gedempt">Seizoen {seizoen?.naam}: <b>{c.aantal}</b> registraties, <b>{c.lopend}</b> lopend, gemiddeld <b>{c.gemiddeldeDagen ?? '–'}</b> dagen afwezig.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {balk('Per lichaamsdeel', c.perLichaamsdeel)}
        {balk('Ontstaan', c.perContext)}
        {balk('Soort', c.perSoort)}
      </div>
      <p className="mt-3 text-xs text-gedempt">Bedoeld voor preventie: waar ontstaan blessures en waar moeten we op letten in de training. Enkel zichtbaar voor het medisch team.</p>
    </>
  )
}

// ---------------------------------------------------------- dossier

export function MedischDetail() {
  const { id } = useParams()
  const s = useSessie()
  const { data, fout, herlaad } = useLaden(async () => {
    const d = await laad(s)
    const b = d.blessures.find((x) => x.id === id)
    if (b) await s.repo.logLezing('blessures', b.persoonId, 'medisch dossier geopend')
    return d
  }, [s, id])
  const actie = useActie()
  const [concept, setConcept] = useState<Blessure | null>(null)
  const [notitie, setNotitie] = useState('')
  const [doc, setDoc] = useState({ titel: '', url: '' })
  const nav = useNavigate()
  if (fout) return <p className="text-sm text-rood">Geen toegang tot de medische map: {fout}</p>
  if (!data) return <Laden />
  const origineel = data.blessures.find((x) => x.id === id)
  if (!origineel) return <p className="text-sm text-rood">Registratie niet gevonden.</p>
  const b = concept ?? origineel
  const mag = s.heeft('medisch', 'W')
  const magWeg = s.heeft('medisch', 'V')
  const zet = (x: Partial<Blessure>) => setConcept({ ...b, ...x })
  const trainer = afgeleid([b])

  const bewaar = (x: Blessure, melding: string) =>
    actie.voer(async () => {
      await s.repo.wijzig('blessures', x.id, {
        Title: x.omschrijving.trim(), Start: x.start, VerwachtHerstel: x.verwachtHerstel, Status: x.status, Fase: x.fase, Fasen: JSON.stringify(x.fasen),
        Soort: x.soort, Context: x.context, Lichaamsdeel: x.lichaamsdeel, Beperking: x.beperking, Hersteld: x.hersteld,
        Notities: JSON.stringify(x.notities), Documenten: JSON.stringify(x.documenten),
      })
      await zetBeschikbaarheid(s, x.persoonId)
      setConcept(null)
      herlaad()
      return melding
    })

  function naarFase(f: number) {
    const status = statusVanFase(f)
    void bewaar({ ...b, fase: f, status, fasen: [...b.fasen, { fase: f, datum: vandaag(), door: s.email }], hersteld: status === 'hersteld' ? vandaag() : '', beperking: status === 'hersteld' ? '' : b.beperking }, `Fase: ${FASEN[f].naam}. Beschikbaarheid bijgewerkt.`)
  }
  function wegRegistratie() {
    if (!window.confirm('Deze registratie met alle notities en documentlinks verwijderen? Doe dit enkel bij een vergissing; een herstelde blessure zet je op hersteld.')) return
    void actie.voer(async () => {
      await s.repo.verwijder('blessures', origineel!.id)
      await zetBeschikbaarheid(s, origineel!.persoonId)
      nav('/medisch')
      return 'Registratie verwijderd.'
    })
  }
  function voegNotitieToe() {
    if (!notitie.trim()) return actie.setFout('Schrijf eerst een notitie.')
    void bewaar({ ...b, notities: [{ id: nieuwId('n', b.notities), datum: vandaag(), door: s.email, tekst: notitie.trim() }, ...b.notities] }, 'Notitie toegevoegd.').then(() => setNotitie(''))
  }
  function voegDocToe() {
    if (!geldigeLink(doc.url)) return actie.setFout('Plak een https-link naar het document in de map Medisch.')
    void bewaar({ ...b, documenten: [...b.documenten, { id: nieuwId('d', b.documenten), titel: doc.titel.trim() || 'Document', url: doc.url.trim(), datum: vandaag() }] }, 'Document gekoppeld.').then(() => setDoc({ titel: '', url: '' }))
  }

  return (
    <Vereist ok={s.heeftErgens('medisch')}>
      <Link to="/medisch" className="text-sm text-gedempt hover:text-rood">← Medische opvolging</Link>
      <div className="mt-1 mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-kop text-4xl leading-none font-extrabold md:text-[44px]">{naamVan(data, b.persoonId)}</h1>
          <p className="mt-1.5 text-sm text-gedempt">{[teamVan(s, data, b.persoonId), `sinds ${datumNl(b.start)}`, `${dagenAfwezig(b, vandaag())} dagen`].filter(Boolean).join(' · ')}</p>
        </div>
        <Badge kleur={STATUS_KLEUR[origineel.status]}>{origineel.status}</Badge>
      </div>
      <Melding ok={actie.ok} fout={actie.fout} />

      <Kaart className="mb-4" aria-label="Terugkeer naar spel">
        <h2 className="mb-1 font-semibold">Terugkeer naar spel</h2>
        <p className="mb-3 text-xs text-gedempt">De fase bepaalt wat de trainer ziet. Elke stap wordt met datum bewaard.</p>
        <div role="radiogroup" aria-label="Fase" className="grid gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
          {FASEN.map((f, i) => (
            <button key={f.naam} type="button" role="radio" aria-checked={origineel.fase === i} disabled={!mag || actie.bezig || origineel.fase === i} onClick={() => naarFase(i)}
              className={cn('rounded-xl border px-3 py-2 text-left text-sm disabled:cursor-default', origineel.fase === i ? 'border-inkt bg-inkt text-white' : i < origineel.fase ? 'border-rand bg-papier text-gedempt' : 'border-rand bg-kaart hover:border-inkt')}>
              <span className="block text-[11px] opacity-70">Fase {i + 1}</span>
              <span className="block font-semibold">{f.naam}</span>
            </button>
          ))}
        </div>
        <div className="mt-3 rounded-xl bg-papier px-3 py-2 text-sm" aria-label="Wat de trainer ziet">
          <span className="text-gedempt">Trainer ziet: </span><b>{trainer.status}</b>{trainer.tot && ` tot ${datumNl(trainer.tot)}`}{trainer.beperking && ` · ${trainer.beperking}`}
        </div>
        {b.fasen.length > 0 && <p className="mt-2 text-xs text-gedempt">{b.fasen.map((x) => `${datumNl(x.datum)}: ${FASEN[x.fase].naam}`).join(' → ')}</p>}
      </Kaart>

      <div className="grid gap-4 lg:grid-cols-2">
        <Kaart className="space-y-3" aria-label="Registratie">
          <h2 className="font-semibold">Registratie</h2>
          <div><label className="label" htmlFor="m-start">Sinds</label><input id="m-start" type="date" className="veld" disabled={!mag} value={b.start} onChange={(e) => zet({ start: e.target.value })} /></div>
          <div><label className="label" htmlFor="m-omschrijving">Omschrijving (blijft medisch)</label><input id="m-omschrijving" className="veld" disabled={!mag} value={b.omschrijving} onChange={(e) => zet({ omschrijving: e.target.value })} /></div>
          <div className="grid gap-3 sm:grid-cols-3">
            {([['soort', 'Soort', SOORTEN], ['context', 'Ontstaan', CONTEXTEN], ['lichaamsdeel', 'Lichaamsdeel', LICHAAMSDELEN]] as const).map(([k, label, opties]) => (
              <div key={k}><label className="label" htmlFor={`m-${k}`}>{label}</label>
                <select id={`m-${k}`} className="veld" disabled={!mag} value={b[k]} onChange={(e) => zet({ [k]: e.target.value })}>
                  {[...new Set([...opties, b[k]].filter(Boolean))].map((o) => <option key={o} value={o}>{hoofdletter(String(o))}</option>)}
                </select>
              </div>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="m-herstel">Verwacht herstel</label><input id="m-herstel" type="date" className="veld" disabled={!mag} value={b.verwachtHerstel} onChange={(e) => zet({ verwachtHerstel: e.target.value })} /></div>
            <div><label className="label" htmlFor="m-beperking">Beperking voor de trainer</label><input id="m-beperking" className="veld" disabled={!mag || b.status === 'hersteld'} placeholder="bv. geen duels" value={b.beperking} onChange={(e) => zet({ beperking: e.target.value })} /></div>
          </div>
          <p className="text-xs text-gedempt">Schrijf in de beperking wat de speler wel of niet mag (geen diagnose): de trainer ziet die tekst.</p>
          <div className="flex flex-wrap gap-2">
            {mag && <Knop onClick={() => void bewaar(b, 'Registratie opgeslagen; beschikbaarheid bijgewerkt.')} disabled={actie.bezig || !concept}>Registratie opslaan</Knop>}
            {magWeg && <Knop variant="gevaar" className="ml-auto" onClick={wegRegistratie} disabled={actie.bezig}>Registratie verwijderen</Knop>}
          </div>
        </Kaart>
        <div className="space-y-4">
          <Kaart className="space-y-3" aria-label="Verloop">
            <h2 className="font-semibold">Verloop</h2>
            {mag && (
              <div className="flex gap-2">
                <input aria-label="Nieuwe notitie" placeholder="Behandeling, evolutie, afspraken..." className="veld" value={notitie} onChange={(e) => setNotitie(e.target.value)} />
                <Knop variant="secundair" onClick={voegNotitieToe} disabled={actie.bezig}>Toevoegen</Knop>
              </div>
            )}
            {b.notities.length === 0 ? <p className="text-sm text-gedempt">Nog geen notities.</p> : (
              <ol className="space-y-2 border-l-2 border-rand pl-4" aria-label="Notities">
                {b.notities.map((n) => (
                  <li key={n.id}>
                    <p className="flex items-center gap-2 text-xs text-gedempt">
                      {datumNl(n.datum)} · {n.door}
                      {mag && (
                        <button type="button" className="ml-auto text-rood hover:underline" aria-label={`Notitie van ${datumNl(n.datum)} verwijderen`}
                          onClick={() => window.confirm('Deze notitie verwijderen?') && void bewaar({ ...b, notities: b.notities.filter((x) => x.id !== n.id) }, 'Notitie verwijderd.')}>
                          verwijderen
                        </button>
                      )}
                    </p>
                    <p className="text-sm">{n.tekst}</p>
                  </li>
                ))}
              </ol>
            )}
          </Kaart>
          <Kaart className="space-y-3" aria-label="Documenten">
            <h2 className="font-semibold">Documenten</h2>
            <p className="text-xs text-gedempt">Attesten en verslagen bewaart u in de afgeschermde map Medisch in SharePoint; hier koppelt u de link. Zo komen ze nooit in de gewone map.</p>
            {b.documenten.length > 0 && (
              <ul className="space-y-1 text-sm" aria-label="Gekoppelde documenten">
                {b.documenten.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-2">
                    <a href={d.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-rood hover:underline">{d.titel}</a>
                    <span className="flex items-center gap-2 text-xs text-gedempt">
                      {datumNl(d.datum)}
                      {mag && (
                        <button type="button" className="text-rood hover:underline" aria-label={`Link ${d.titel} verwijderen`}
                          onClick={() => window.confirm(`De link ${d.titel} verwijderen? Het document zelf blijft in SharePoint staan.`) && void bewaar({ ...b, documenten: b.documenten.filter((x) => x.id !== d.id) }, 'Link verwijderd.')}>
                          verwijderen
                        </button>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {mag && (
              <div className="grid gap-2 sm:grid-cols-[140px_1fr_auto]">
                <input aria-label="Titel document" placeholder="Titel" className="veld" value={doc.titel} onChange={(e) => setDoc({ ...doc, titel: e.target.value })} />
                <input aria-label="Link naar document" placeholder="https://..." className="veld" value={doc.url} onChange={(e) => setDoc({ ...doc, url: e.target.value })} />
                <Knop variant="secundair" onClick={voegDocToe} disabled={actie.bezig}>Koppelen</Knop>
              </div>
            )}
          </Kaart>
        </div>
      </div>
    </Vereist>
  )
}
