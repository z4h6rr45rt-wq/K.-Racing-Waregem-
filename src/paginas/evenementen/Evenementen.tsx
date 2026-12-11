import { hoofdletter } from '../../data/tekst'
import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useSessie, type Sessie } from '../../sessie'
import { map } from '../../data/repo'
import { mailtoHerinnering } from '../../data/communicatie'
import {
  FASEN,
  SOORTEN,
  STATUSSEN,
  TAAK_STATUSSEN,
  controleer,
  isLopend,
  isVoorbij,
  laatsteDag,
  magBeheren,
  magOpnemen,
  magTaakBijwerken,
  magVerwijderen,
  magZien,
  mijnTaken,
  opTeNemen,
  perFase,
  takenVanSjabloon,
  teLaat,
  voortgang,
  type EvRecht,
  type Evenement,
  type Fase,
  type Soort,
  type Status,
  type Taak,
  type TaakStatus,
} from '../../data/evenementen'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'
import { laadStaf } from '../communicatie/staf'

const evRecht = (s: Sessie): EvRecht => ({ email: s.email, heeft: (h) => s.heeftErgens('evenementen', h) })

async function laad(s: Sessie) {
  const [evenementen, taken, staf] = await Promise.all([
    s.repo.lijst('evenementen', map.evenement),
    s.repo.lijst('evenementTaken', map.evenementTaak),
    laadStaf(s, 'evenementen'),
  ])
  return { evenementen, taken, staf }
}

const STATUS_KLEUR = { concept: 'grijs', gepland: 'groen', afgelopen: 'grijs', geannuleerd: 'rood' } as const
const TAAK_KLEUR = { open: 'grijs', bezig: 'geel', klaar: 'groen' } as const

function wanneer(e: Evenement) {
  const dagen = laatsteDag(e) !== e.datum ? `${datumNl(e.datum)} tot ${datumNl(laatsteDag(e))}` : datumNl(e.datum)
  return `${dagen}${e.start ? ` · ${e.start}${e.einde ? `–${e.einde}` : ''}` : ''}${e.locatie ? ` · ${e.locatie}` : ''}`
}

function Keuze<T extends string>({ label, opties, waarde, kies }: { label: string; opties: [T, string][]; waarde: T; kies: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex overflow-hidden rounded-xl border border-rand text-sm">
      {opties.map(([v, naam]) => (
        <button key={v} type="button" role="radio" aria-checked={waarde === v} onClick={() => kies(v)} className={cn('px-3 py-2', waarde === v ? 'bg-inkt font-semibold text-white' : 'bg-kaart hover:bg-papier')}>
          {hoofdletter(naam)}
        </button>
      ))}
    </div>
  )
}

// ------------------------------------------------------------ overzicht

export function Evenementen() {
  const s = useSessie()
  const r = evRecht(s)
  const { data, fout } = useLaden(() => laad(s), [s])
  const [toon, setToon] = useState<'komend' | 'voorbij'>('komend')
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const nu = vandaag()
  const zichtbaar = data.evenementen.filter((e) => magZien(e, r))
  const lijst = zichtbaar
    .filter((e) => (toon === 'komend' ? !isVoorbij(e, nu) : isVoorbij(e, nu)))
    .sort((a, b) => (toon === 'komend' ? a.datum.localeCompare(b.datum) : b.datum.localeCompare(a.datum)))
  const mijn = mijnTaken(zichtbaar, data.taken, s.email)
  const open = opTeNemen(zichtbaar, data.taken)

  return (
    <Vereist ok={r.heeft('B')}>
      <PaginaKop titel="Evenementen en clubactiviteiten" uitleg="Tornooien, eetfestijnen, kampen en feesten met hun draaiboek. Neem zelf een open taak op; de organisator volgt op.">
        {r.heeft('A') && (
          <Link to="/evenementen/nieuw" className="rounded-xl bg-rood px-4 py-2.5 text-sm font-semibold text-white hover:bg-rood-donker">Nieuw evenement</Link>
        )}
      </PaginaKop>
      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <Kaart aria-label="Mijn taken">
          <h2 className="mb-2 font-semibold">Mijn taken</h2>
          {mijn.length === 0 ? (
            <p className="text-sm text-gedempt">U heeft geen open taken.</p>
          ) : (
            <ul className="divide-y divide-rand text-sm">
              {mijn.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>
                    <Link to={`/evenementen/${t.evenementId}`} className="font-semibold hover:text-rood">{t.titel}</Link>
                    <span className="block text-xs text-gedempt">{t.evenement.titel}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    {t.deadline && <span className={cn('text-xs', teLaat(t, nu) ? 'font-semibold text-rood' : 'text-gedempt')}>{teLaat(t, nu) ? 'te laat: ' : 'tegen '}{datumNl(t.deadline)}</span>}
                    <Badge kleur={TAAK_KLEUR[t.status]}>{t.status}</Badge>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Kaart>
        <Kaart aria-label="Nog op te nemen">
          <h2 className="mb-2 font-semibold">Nog op te nemen</h2>
          {open.length === 0 ? (
            <p className="text-sm text-gedempt">Alle taken hebben iemand.</p>
          ) : (
            <ul className="divide-y divide-rand text-sm">
              {open.slice(0, 6).map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2 py-2">
                  <Link to={`/evenementen/${t.evenementId}`} className="hover:text-rood">
                    <span className="font-semibold">{t.titel}</span>
                    <span className="block text-xs text-gedempt">{zichtbaar.find((e) => e.id === t.evenementId)?.titel}</span>
                  </Link>
                  {t.deadline && <span className="text-xs text-gedempt">tegen {datumNl(t.deadline)}</span>}
                </li>
              ))}
              {open.length > 6 && <li className="py-2 text-xs text-gedempt">en nog {open.length - 6} andere</li>}
            </ul>
          )}
        </Kaart>
      </div>
      <div className="mb-3">
        <Keuze label="Welke evenementen" opties={[['komend', 'Komend'], ['voorbij', 'Voorbij']]} waarde={toon} kies={setToon} />
      </div>
      {lijst.length === 0 ? (
        <Kaart><p className="text-sm text-gedempt">{toon === 'komend' ? 'Geen komende evenementen.' : 'Nog geen voorbije evenementen.'}</p></Kaart>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2" aria-label="Evenementen">
          {lijst.map((e) => {
            const v = voortgang(data.taken.filter((t) => t.evenementId === e.id))
            const laat = data.taken.filter((t) => t.evenementId === e.id && teLaat(t, nu)).length
            return (
              <li key={e.id}>
                <Link to={`/evenementen/${e.id}`} className="block h-full rounded-2xl border border-rand bg-kaart p-5 hover:border-inkt" aria-label={e.titel}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold tracking-wide text-gedempt uppercase">{SOORTEN[e.soort]}</p>
                      <h3 className="mt-1 font-semibold">{e.titel}</h3>
                      <p className="mt-0.5 text-sm text-gedempt">{wanneer(e)}</p>
                    </div>
                    <Badge kleur={STATUS_KLEUR[e.status]}>{e.status}</Badge>
                  </div>
                  {v.totaal > 0 && (
                    <div className="mt-3">
                      <div className="h-2 overflow-hidden rounded-full bg-papier" role="progressbar" aria-label={`Draaiboek ${e.titel}`} aria-valuenow={v.procent} aria-valuemin={0} aria-valuemax={100}>
                        <div className="h-full rounded-full bg-groen" style={{ width: `${v.procent}%` }} />
                      </div>
                      <p className="mt-1 text-xs text-gedempt">
                        {v.klaar} van {v.totaal} taken klaar{laat > 0 && <span className="font-semibold text-rood"> · {laat} te laat</span>}
                      </p>
                    </div>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </Vereist>
  )
}

// ------------------------------------------------------------ bewerken

type Concept = Omit<Evenement, 'id' | 'door' | 'activiteitId'>

function EvenementFormulier({ begin, nieuw, staf, opslaan, bezig }: {
  begin: Concept
  nieuw: boolean
  staf: { email: string; naam: string }[]
  opslaan: (c: Concept, extra: { sjabloon: boolean; kalender: boolean }) => void
  bezig: boolean
}) {
  const s = useSessie()
  const [c, setC] = useState(begin)
  const [sjabloon, setSjabloon] = useState(true)
  const kanKalender = s.heeftErgens('planning', 'A')
  const [kalender, setKalender] = useState(kanKalender)
  const zet = (v: Partial<Concept>) => setC({ ...c, ...v })
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        opslaan(c, { sjabloon: nieuw && sjabloon, kalender: kanKalender && kalender })
      }}
    >
      <Kaart className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2"><label className="label" htmlFor="ev-titel">Titel</label><input id="ev-titel" className="veld" value={c.titel} onChange={(e) => zet({ titel: e.target.value })} placeholder="bv. Jeugdtornooi U10-U13" /></div>
        <div><label className="label" htmlFor="ev-soort">Soort</label>
          <select id="ev-soort" className="veld" value={c.soort} onChange={(e) => zet({ soort: e.target.value as Soort })}>{Object.entries(SOORTEN).map(([v, n]) => <option key={v} value={v}>{hoofdletter(String(n))}</option>)}</select>
        </div>
        <div><label className="label" htmlFor="ev-status">Status</label>
          <select id="ev-status" className="veld" value={c.status} onChange={(e) => zet({ status: e.target.value as Status })}>{STATUSSEN.map((x) => <option key={x} value={x}>{hoofdletter(String(x))}</option>)}</select>
        </div>
        <div><label className="label" htmlFor="ev-datum">Datum</label><input id="ev-datum" type="date" className="veld" value={c.datum} onChange={(e) => zet({ datum: e.target.value })} /></div>
        <div><label className="label" htmlFor="ev-tot">Tot en met (meerdaags)</label><input id="ev-tot" type="date" className="veld" value={c.einddatum} onChange={(e) => zet({ einddatum: e.target.value })} /></div>
        <div><label className="label" htmlFor="ev-start">Van</label><input id="ev-start" type="time" className="veld" value={c.start} onChange={(e) => zet({ start: e.target.value })} /></div>
        <div><label className="label" htmlFor="ev-einde">Tot</label><input id="ev-einde" type="time" className="veld" value={c.einde} onChange={(e) => zet({ einde: e.target.value })} /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="ev-locatie">Locatie</label><input id="ev-locatie" className="veld" value={c.locatie} onChange={(e) => zet({ locatie: e.target.value })} /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="ev-org">Organisator</label>
          <select id="ev-org" className="veld" value={c.organisator} onChange={(e) => zet({ organisator: e.target.value })}>
            {[...new Map([...staf, { email: c.organisator, naam: c.organisator }].filter((x) => x.email).map((x) => [x.email.toLowerCase(), x])).values()].map((x) => <option key={x.email} value={x.email}>{hoofdletter(String(x.naam))}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2 lg:col-span-4"><label className="label" htmlFor="ev-omschrijving">Omschrijving</label><textarea id="ev-omschrijving" rows={3} className="veld" value={c.omschrijving} onChange={(e) => zet({ omschrijving: e.target.value })} /></div>
        <div className="space-y-1 sm:col-span-2 lg:col-span-4">
          {nieuw && (
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={sjabloon} onChange={(e) => setSjabloon(e.target.checked)} /> Start met het standaarddraaiboek voor een {SOORTEN[c.soort].toLowerCase()} (aanpasbaar)</label>
          )}
          {kanKalender && (
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={kalender} onChange={(e) => setKalender(e.target.checked)} /> In de clubkalender zetten (Planning)</label>
          )}
          <p className="text-xs text-gedempt">Geen persoonsgegevens van spelers of ouders in de omschrijving: die horen niet in deze lijst.</p>
        </div>
      </Kaart>
      <Knop type="submit" disabled={bezig}>{nieuw ? 'Evenement aanmaken' : 'Opslaan'}</Knop>
    </form>
  )
}

/** Activiteit in de clubkalender aanmaken of bijwerken (eerste dag) */
async function naarKalender(s: Sessie, c: Concept, activiteitId: string): Promise<string> {
  const velden = {
    Title: c.titel.trim(), Soort: c.soort === 'tornooi' ? 'tornooi' : 'activiteit', Datum: c.datum, Start: c.start || '09:00', Einde: c.einde || '18:00',
    TeamIds: '', Locatie: c.locatie.trim(), Tegenstander: '', ThuisUit: '', Status: c.status === 'geannuleerd' ? 'afgelast' : 'gepland',
    Notitie: laatsteDag(c) !== c.datum ? `Tot en met ${datumNl(laatsteDag(c))}` : '', ReeksId: '',
  }
  if (activiteitId) {
    await s.repo.wijzig('activiteiten', activiteitId, velden)
    return activiteitId
  }
  return (await s.repo.maak('activiteiten', { ...velden, Door: s.email })).id
}

export function NieuwEvenement() {
  const s = useSessie()
  const r = evRecht(s)
  const nav = useNavigate()
  const actie = useActie()
  const { data } = useLaden(() => laadStaf(s, 'evenementen'), [s])
  if (!data) return <Vereist ok={r.heeft('A')}><Laden /></Vereist>
  const staf = data.staf.map((x) => ({ email: x.email, naam: data.naamVan(x.email) }))
  const begin: Concept = { titel: '', soort: 'tornooi', datum: '', einddatum: '', start: '', einde: '', locatie: '', omschrijving: '', status: 'gepland', organisator: s.email }

  function opslaan(c: Concept, extra: { sjabloon: boolean; kalender: boolean }) {
    void actie.voer(async () => {
      const f = controleer(c)
      if (f.length) throw new Error(f.join(' '))
      const activiteitId = extra.kalender && c.status !== 'concept' ? await naarKalender(s, c, '') : ''
      const item = await s.repo.maak('evenementen', {
        Title: c.titel.trim(), Soort: c.soort, Datum: c.datum, Einddatum: c.einddatum, Start: c.start, Einde: c.einde, Locatie: c.locatie.trim(),
        Omschrijving: c.omschrijving.trim(), Status: c.status, Organisator: c.organisator, ActiviteitId: activiteitId, Door: s.email,
      })
      if (extra.sjabloon)
        for (const t of takenVanSjabloon(c.soort, c.datum, vandaag()))
          await s.repo.maak('evenementTaken', { Title: t.titel, EvenementId: item.id, Fase: t.fase, Deadline: t.deadline, Verantwoordelijke: '', Status: 'open', Notitie: '' })
      nav(`/evenementen/${item.id}`, { replace: true, state: { melding: 'Evenement aangemaakt.' } })
    })
  }
  return (
    <Vereist ok={r.heeft('A')}>
      <Link to="/evenementen" className="text-sm text-gedempt hover:text-rood">← Evenementen</Link>
      <PaginaKop titel="Nieuw evenement" />
      <Melding ok={actie.ok} fout={actie.fout} />
      <EvenementFormulier begin={begin} nieuw staf={staf} opslaan={opslaan} bezig={actie.bezig} />
    </Vereist>
  )
}

// ------------------------------------------------------------ detail en draaiboek

export function EvenementDetail() {
  const { id = '' } = useParams()
  const s = useSessie()
  const r = evRecht(s)
  const nav = useNavigate()
  const actie = useActie()
  const melding = (useLocation().state as { melding?: string } | null)?.melding
  const { data, fout, herlaad } = useLaden(() => laad(s), [s, id])
  const [bewerk, setBewerk] = useState(false)
  const [enkelOpen, setEnkelOpen] = useState(false)
  const [nieuweTaak, setNieuweTaak] = useState<{ titel: string; fase: Fase; deadline: string; verantwoordelijke: string } | null>(null)
  const [taakBewerk, setTaakBewerk] = useState<Taak | null>(null)
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const e = data.evenementen.find((x) => x.id === id)
  if (!e || !magZien(e, r)) return <p className="text-sm text-rood">Evenement niet gevonden of geen toegang.</p>
  const beheer = magBeheren(e, r)
  const nu = vandaag()
  const taken = data.taken.filter((t) => t.evenementId === e.id)
  const getoond = enkelOpen ? taken.filter((t) => t.status !== 'klaar') : taken
  const v = voortgang(taken)
  const { naamVan } = data.staf
  const staf = data.staf.staf.map((x) => ({ email: x.email, naam: naamVan(x.email) }))
  const kalender = s.heeftErgens('planning', 'A')

  function opslaan(c: Concept, extra: { kalender: boolean }) {
    void actie.voer(async () => {
      const f = controleer(c)
      if (f.length) throw new Error(f.join(' '))
      let activiteitId = e!.activiteitId
      if (extra.kalender && (activiteitId || c.status !== 'concept')) activiteitId = await naarKalender(s, c, activiteitId)
      await s.repo.wijzig('evenementen', e!.id, {
        Title: c.titel.trim(), Soort: c.soort, Datum: c.datum, Einddatum: c.einddatum, Start: c.start, Einde: c.einde, Locatie: c.locatie.trim(),
        Omschrijving: c.omschrijving.trim(), Status: c.status, Organisator: c.organisator, ActiviteitId: activiteitId,
      })
      setBewerk(false)
      herlaad()
      return 'Evenement opgeslagen.'
    })
  }
  function verwijderen() {
    if (!window.confirm(`Het evenement ${e!.titel} met het hele draaiboek verwijderen?${e!.activiteitId ? ' De activiteit in de kalender blijft staan.' : ''}`)) return
    void actie.voer(async () => {
      for (const t of taken) await s.repo.verwijder('evenementTaken', t.id)
      await s.repo.verwijder('evenementen', e!.id)
      nav('/evenementen')
      return 'Evenement verwijderd.'
    })
  }
  const taakWijzig = (t: Taak, velden: Record<string, unknown>, ok: string) =>
    actie.voer(async () => {
      await s.repo.wijzig('evenementTaken', t.id, velden)
      herlaad()
      return ok
    })
  function taakToevoegen() {
    void actie.voer(async () => {
      if (!nieuweTaak?.titel.trim()) throw new Error('Geef de taak een naam.')
      await s.repo.maak('evenementTaken', { Title: nieuweTaak.titel.trim(), EvenementId: e!.id, Fase: nieuweTaak.fase, Deadline: nieuweTaak.deadline, Verantwoordelijke: nieuweTaak.verantwoordelijke, Status: 'open', Notitie: '' })
      setNieuweTaak({ ...nieuweTaak, titel: '' })
      herlaad()
      return 'Taak toegevoegd.'
    })
  }
  function taakOpslaan() {
    const t = taakBewerk!
    void actie.voer(async () => {
      if (!t.titel.trim()) throw new Error('Geef de taak een naam.')
      await s.repo.wijzig('evenementTaken', t.id, { Title: t.titel.trim(), Fase: t.fase, Deadline: t.deadline, Verantwoordelijke: t.verantwoordelijke, Status: t.status, Notitie: t.notitie.trim() })
      setTaakBewerk(null)
      herlaad()
      return 'Taak opgeslagen.'
    })
  }
  function taakWeg(t: Taak) {
    if (!window.confirm(`De taak ${t.titel} verwijderen?`)) return
    void actie.voer(async () => {
      await s.repo.verwijder('evenementTaken', t.id)
      herlaad()
      return 'Taak verwijderd.'
    })
  }
  const zonderKlaar = taken.filter((t) => t.status !== 'klaar' && t.verantwoordelijke)
  const herinnering = mailtoHerinnering(e.titel, zonderKlaar.map((t) => t.verantwoordelijke), `${location.origin}${location.pathname}#/evenementen/${e.id}`, 'een taak voor een evenement die nog niet klaar is')

  return (
    <Vereist ok={r.heeft('B')}>
      <Link to="/evenementen" className="niet-afdrukken text-sm text-gedempt hover:text-rood">← Evenementen</Link>
      <PaginaKop titel={e.titel} uitleg={`${SOORTEN[e.soort]} · ${wanneer(e)} · organisator ${naamVan(e.organisator)}`}>
        <div className="niet-afdrukken flex flex-wrap items-center gap-2">
          <Badge kleur={STATUS_KLEUR[e.status]}>{e.status}</Badge>
          <Knop variant="secundair" onClick={() => window.print()}>Afdrukken</Knop>
          {beheer && !bewerk && <Knop variant="secundair" onClick={() => setBewerk(true)}>Gegevens aanpassen</Knop>}
          {magVerwijderen(e, r) && <Knop variant="gevaar" onClick={verwijderen} disabled={actie.bezig}>Verwijderen</Knop>}
        </div>
      </PaginaKop>
      <Melding ok={actie.ok ?? melding} fout={actie.fout} />
      {bewerk ? (
        <div className="mb-4">
          <EvenementFormulier begin={e} nieuw={false} staf={staf} bezig={actie.bezig} opslaan={(c, x) => opslaan(c, x)} />
          <Knop variant="stil" className="mt-2" onClick={() => setBewerk(false)}>Annuleren</Knop>
          {kalender && e.activiteitId && <p className="mt-1 text-xs text-gedempt">Wijzigingen gaan ook naar de activiteit in de kalender.</p>}
        </div>
      ) : (
        e.omschrijving && <p className="mb-4 max-w-3xl text-sm whitespace-pre-line">{e.omschrijving}</p>
      )}

      <Kaart className="p-0 md:p-0" aria-label="Draaiboek">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 pb-3 md:px-6">
          <div>
            <h2 className="text-lg font-bold">Draaiboek</h2>
            <p className="text-sm text-gedempt">{v.totaal ? `${v.klaar} van ${v.totaal} taken klaar (${v.procent}%)` : 'Nog geen taken.'}</p>
          </div>
          <div className="niet-afdrukken flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={enkelOpen} onChange={(x) => setEnkelOpen(x.target.checked)} /> Enkel wat nog niet klaar is</label>
            {beheer && herinnering && <a href={herinnering} className="rounded-xl border border-rand px-3 py-2 text-sm font-medium hover:border-inkt">Herinnering via Outlook</a>}
            {beheer && !nieuweTaak && <Knop onClick={() => setNieuweTaak({ titel: '', fase: 'Voorbereiding', deadline: '', verantwoordelijke: '' })}>Taak toevoegen</Knop>}
          </div>
        </div>
        {nieuweTaak && (
          <div className="niet-afdrukken mx-5 mb-4 grid gap-2 rounded-xl border border-rand p-3 sm:grid-cols-[2fr_1fr_1fr_1.5fr_auto] md:mx-6" role="group" aria-label="Taak toevoegen">
            <input aria-label="Nieuwe taak" placeholder="Wat moet er gebeuren?" className="veld" value={nieuweTaak.titel} onChange={(x) => setNieuweTaak({ ...nieuweTaak, titel: x.target.value })} />
            <select aria-label="Fase nieuwe taak" className="veld" value={nieuweTaak.fase} onChange={(x) => setNieuweTaak({ ...nieuweTaak, fase: x.target.value as Fase })}>{FASEN.map((f) => <option key={f} value={f}>{hoofdletter(String(f))}</option>)}</select>
            <input aria-label="Deadline nieuwe taak" type="date" className="veld" value={nieuweTaak.deadline} onChange={(x) => setNieuweTaak({ ...nieuweTaak, deadline: x.target.value })} />
            <select aria-label="Verantwoordelijke nieuwe taak" className="veld" value={nieuweTaak.verantwoordelijke} onChange={(x) => setNieuweTaak({ ...nieuweTaak, verantwoordelijke: x.target.value })}>
              <option value="">Nog op te nemen</option>
              {staf.map((x) => <option key={x.email} value={x.email}>{hoofdletter(String(x.naam))}</option>)}
            </select>
            <div className="flex gap-1"><Knop onClick={taakToevoegen} disabled={actie.bezig}>Toevoegen</Knop><Knop variant="stil" onClick={() => setNieuweTaak(null)}>Sluiten</Knop></div>
          </div>
        )}
        {perFase(getoond).map(([fase, lijst]) => (
          <section key={fase} aria-label={fase} className="border-t border-rand">
            <h3 className="bg-papier px-5 py-2 text-xs font-semibold tracking-wide text-gedempt uppercase md:px-6">{fase}</h3>
            <ul className="divide-y divide-rand">
              {lijst.map((t) =>
                taakBewerk?.id === t.id ? (
                  <li key={t.id} className="grid gap-2 px-5 py-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1.5fr_1fr] md:px-6" aria-label={`Taak ${t.titel} aanpassen`}>
                    <input aria-label="Taak" className="veld" value={taakBewerk.titel} onChange={(x) => setTaakBewerk({ ...taakBewerk, titel: x.target.value })} />
                    <select aria-label="Fase" className="veld" value={taakBewerk.fase} onChange={(x) => setTaakBewerk({ ...taakBewerk, fase: x.target.value as Fase })}>{FASEN.map((f) => <option key={f} value={f}>{hoofdletter(String(f))}</option>)}</select>
                    <input aria-label="Deadline" type="date" className="veld" value={taakBewerk.deadline} onChange={(x) => setTaakBewerk({ ...taakBewerk, deadline: x.target.value })} />
                    <select aria-label="Verantwoordelijke" className="veld" value={taakBewerk.verantwoordelijke} onChange={(x) => setTaakBewerk({ ...taakBewerk, verantwoordelijke: x.target.value })}>
                      <option value="">Nog op te nemen</option>
                      {[...new Map([...staf, ...(t.verantwoordelijke ? [{ email: t.verantwoordelijke, naam: naamVan(t.verantwoordelijke) }] : [])].map((x) => [x.email.toLowerCase(), x])).values()].map((x) => <option key={x.email} value={x.email}>{hoofdletter(String(x.naam))}</option>)}
                    </select>
                    <select aria-label="Status" className="veld" value={taakBewerk.status} onChange={(x) => setTaakBewerk({ ...taakBewerk, status: x.target.value as TaakStatus })}>{TAAK_STATUSSEN.map((x) => <option key={x} value={x}>{hoofdletter(String(x))}</option>)}</select>
                    <input aria-label="Notitie" placeholder="Notitie" className="veld sm:col-span-2 lg:col-span-4" value={taakBewerk.notitie} onChange={(x) => setTaakBewerk({ ...taakBewerk, notitie: x.target.value })} />
                    <div className="flex gap-1"><Knop onClick={taakOpslaan} disabled={actie.bezig}>Opslaan</Knop><Knop variant="stil" onClick={() => setTaakBewerk(null)}>Annuleren</Knop></div>
                  </li>
                ) : (
                  <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-2.5 md:px-6">
                    <span className="min-w-48 flex-1">
                      <span className={cn('font-semibold', t.status === 'klaar' && 'text-gedempt line-through')}>{t.titel}</span>
                      {t.notitie && <span className="block text-xs text-gedempt">{t.notitie}</span>}
                    </span>
                    {t.deadline && <span className={cn('text-xs', teLaat(t, nu) ? 'font-semibold text-rood' : 'text-gedempt')}>{teLaat(t, nu) ? 'te laat: ' : ''}{datumNl(t.deadline)}</span>}
                    <span className="w-40 truncate text-sm">{t.verantwoordelijke ? naamVan(t.verantwoordelijke) : <span className="text-gedempt">nog op te nemen</span>}</span>
                    {magOpnemen(t, e, r) && (
                      <Knop variant="secundair" className="niet-afdrukken px-3 py-1.5 text-xs" aria-label={`Ik neem op: ${t.titel}`} onClick={() => void taakWijzig(t, { Verantwoordelijke: s.email, Status: t.status === 'open' ? 'bezig' : t.status }, 'U heeft de taak opgenomen.')}>
                        Ik neem dit op
                      </Knop>
                    )}
                    {magTaakBijwerken(t, e, r) && isLopend(e) ? (
                      <select aria-label={`Status ${t.titel}`} className="veld w-auto! py-1 text-xs" value={t.status} onChange={(x) => void taakWijzig(t, { Status: x.target.value }, `${t.titel}: ${x.target.value}.`)}>
                        {TAAK_STATUSSEN.map((x) => <option key={x} value={x}>{hoofdletter(String(x))}</option>)}
                      </select>
                    ) : (
                      <Badge kleur={TAAK_KLEUR[t.status]}>{t.status}</Badge>
                    )}
                    {beheer && (
                      <span className="niet-afdrukken flex gap-1">
                        <Knop variant="stil" className="px-2 py-1 text-xs" aria-label={`Aanpassen: ${t.titel}`} onClick={() => setTaakBewerk(t)}>Aanpassen</Knop>
                        <Knop variant="stil" className="px-2 py-1 text-xs text-rood" aria-label={`Verwijderen: ${t.titel}`} onClick={() => taakWeg(t)}>Verwijderen</Knop>
                      </span>
                    )}
                  </li>
                ),
              )}
            </ul>
          </section>
        ))}
      </Kaart>
    </Vereist>
  )
}

/** Dashboard: mijn open taken voor evenementen */
export function MijnEvenementTaken() {
  const s = useSessie()
  const aan = s.heeftErgens('evenementen')
  const { data } = useLaden(async () => (aan ? Promise.all([s.repo.lijst('evenementen', map.evenement), s.repo.lijst('evenementTaken', map.evenementTaak)]) : null), [s, aan])
  if (!data) return null
  const mijn = mijnTaken(data[0], data[1], s.email)
  if (!mijn.length) return null
  const nu = vandaag()
  return (
    <Kaart aria-label="Taken voor evenementen">
      <h2 className="mb-2 font-semibold">Taken voor evenementen</h2>
      <ul className="divide-y divide-rand text-sm">
        {mijn.slice(0, 5).map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-2 py-2">
            <Link to={`/evenementen/${t.evenementId}`} className="hover:text-rood"><span className="font-semibold">{t.titel}</span><span className="block text-xs text-gedempt">{t.evenement.titel}</span></Link>
            {t.deadline && <span className={cn('text-xs', teLaat(t, nu) ? 'font-semibold text-rood' : 'text-gedempt')}>{datumNl(t.deadline)}</span>}
          </li>
        ))}
      </ul>
    </Kaart>
  )
}
