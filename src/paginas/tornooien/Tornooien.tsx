import { hoofdletter } from '../../data/tekst'
import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useSessie, type Sessie } from '../../sessie'
import { map } from '../../data/repo'
import {
  EDITIE_STATUSSEN,
  aankomend,
  dagen,
  editieFout,
  isLink,
  laatsteDag,
  nogTePlannen,
  planSleutel,
  planningVelden,
  statusOp,
  volgendeEditie,
  type Editie,
  type EditieStatus,
  type Tornooi,
  type TornooiSoort,
} from '../../data/tornooien'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'

const mag = (s: Sessie, h: 'B' | 'A' | 'W' | 'V') => s.heeftErgens('tornooien', h)

async function laad(s: Sessie) {
  const [tornooien, edities] = await Promise.all([s.repo.lijst('tornooien', map.tornooi), s.repo.lijst('tornooiEdities', map.tornooiEditie)])
  return { tornooien, edities }
}

const STATUS_KLEUR = { gepland: 'geel', bevestigd: 'groen', afgelopen: 'grijs', geannuleerd: 'rood' } as const

const wanneer = (e: Editie) => (laatsteDag(e) !== e.van ? `${datumNl(e.van)} tot ${datumNl(laatsteDag(e))}` : datumNl(e.van))

function Keuze<T extends string>({ label, opties, waarde, kies }: { label: string; opties: [T, string][]; waarde: T; kies: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap overflow-hidden rounded-xl border border-rand text-sm">
      {opties.map(([v, naam]) => (
        <button key={v} type="button" role="radio" aria-checked={waarde === v} onClick={() => kies(v)} className={cn('px-3 py-2', waarde === v ? 'bg-inkt font-semibold text-white' : 'bg-kaart hover:bg-papier')}>
          {naam}
        </button>
      ))}
    </div>
  )
}

function teamNamen(s: Sessie, ids: string[]) {
  const namen = new Map(s.teams.map((t) => [t.id, t.naam]))
  return ids.map((id) => namen.get(id) ?? '?').join(', ')
}

function ExterneLink({ href, children }: { href: string; children: string }) {
  if (!href || !isLink(href)) return null
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-rood hover:underline">
      {children} ↗
    </a>
  )
}

// ------------------------------------------------------------ overzicht

export function Tornooien() {
  const s = useSessie()
  const location = useLocation()
  const { data, fout } = useLaden(() => laad(s), [s])
  const [tab, setTab] = useState<'aankomend' | TornooiSoort>('aankomend')
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const nu = vandaag()
  const naam = new Map(data.tornooien.map((t) => [t.id, t]))
  const komend = aankomend(data.edities.filter((e) => naam.has(e.tornooiId)), nu)
  const lijst = data.tornooien.filter((t) => t.soort === tab).sort((a, b) => a.naam.localeCompare(b.naam))
  const melding = (location.state as { melding?: string } | null)?.melding

  return (
    <Vereist ok={mag(s, 'B')}>
      <PaginaKop titel="Tornooien" uitleg="Eigen tornooien (die de club organiseert) en externe tornooien waaraan onze teams deelnemen, met hun edities. Poules, speelschema en uitslagen blijven in het tornooiprogramma; hier staan de afspraken, de deelnemende teams en de links.">
        {mag(s, 'A') && (
          <Link to="/tornooien/nieuw" className="rounded-xl bg-rood px-4 py-2.5 text-sm font-semibold text-white hover:bg-rood-donker">Nieuw tornooi</Link>
        )}
      </PaginaKop>
      <Melding ok={melding} />
      <div className="mb-4">
        <Keuze label="Weergave" waarde={tab} kies={setTab} opties={[['aankomend', 'Aankomende edities'], ['eigen', 'Eigen tornooien'], ['extern', 'Externe tornooien']]} />
      </div>
      {tab === 'aankomend' ? (
        <Kaart aria-label="Aankomende edities">
          {komend.length === 0 ? (
            <p className="text-sm text-gedempt">Geen aankomende edities.</p>
          ) : (
            <table className="w-full text-sm">
              <caption className="sr-only">Aankomende edities</caption>
              <thead>
                <tr className="border-b border-rand text-left text-xs text-gedempt">
                  <th className="py-2 pr-3">Datum</th>
                  <th className="py-2 pr-3">Tornooi</th>
                  <th className="py-2 pr-3">Teams</th>
                  <th className="py-2 pr-3">Inschrijven tot</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rand">
                {komend.map((e) => {
                  const t = naam.get(e.tornooiId)!
                  return (
                    <tr key={e.id}>
                      <td className="py-2 pr-3 whitespace-nowrap">{wanneer(e)}</td>
                      <td className="py-2 pr-3">
                        <Link to={`/tornooien/${t.id}`} className="font-semibold hover:text-rood">{e.naam}</Link>
                        <span className="block text-xs text-gedempt">{t.soort === 'eigen' ? 'Eigen tornooi' : `Extern${t.organisator ? ` · ${t.organisator}` : ''}`}</span>
                      </td>
                      <td className="py-2 pr-3">{teamNamen(s, e.teamIds) || <span className="text-gedempt">nog geen</span>}</td>
                      <td className={cn('py-2 pr-3 whitespace-nowrap', e.inschrijvenTot && e.inschrijvenTot < nu && 'text-rood')}>{e.inschrijvenTot ? datumNl(e.inschrijvenTot) : ''}</td>
                      <td className="py-2"><Badge kleur={STATUS_KLEUR[statusOp(e, nu)]}>{statusOp(e, nu)}</Badge></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </Kaart>
      ) : (
        <Kaart aria-label={tab === 'eigen' ? 'Eigen tornooien' : 'Externe tornooien'}>
          {lijst.length === 0 ? (
            <p className="text-sm text-gedempt">{tab === 'eigen' ? 'Nog geen eigen tornooien.' : 'Nog geen externe tornooien.'}</p>
          ) : (
            <table className="w-full text-sm">
              <caption className="sr-only">{tab === 'eigen' ? 'Eigen tornooien' : 'Externe tornooien'}</caption>
              <thead>
                <tr className="border-b border-rand text-left text-xs text-gedempt">
                  <th className="py-2 pr-3">Naam</th>
                  {tab === 'extern' && <th className="py-2 pr-3">Organisator</th>}
                  <th className="py-2 pr-3">Leeftijden</th>
                  <th className="py-2">Volgende editie</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rand">
                {lijst.map((t) => {
                  const v = volgendeEditie(t.id, data.edities, nu)
                  return (
                    <tr key={t.id}>
                      <td className="py-2 pr-3"><Link to={`/tornooien/${t.id}`} className="font-semibold hover:text-rood">{t.naam}</Link></td>
                      {tab === 'extern' && <td className="py-2 pr-3">{t.organisator}</td>}
                      <td className="py-2 pr-3">{t.leeftijden}</td>
                      <td className="py-2">{v ? wanneer(v) : <span className="text-gedempt">geen gepland</span>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </Kaart>
      )}
    </Vereist>
  )
}

// ------------------------------------------------------------ tornooi aanmaken / wijzigen

type TornooiConcept = Omit<Tornooi, 'id' | 'door'>
const leegTornooi: TornooiConcept = { naam: '', soort: 'eigen', organisator: '', locatie: '', leeftijden: '', link: '', notitie: '' }

function TornooiFormulier({ start, bewaar, annuleer, knop }: { start: TornooiConcept; bewaar: (c: TornooiConcept) => Promise<void>; annuleer: () => void; knop: string }) {
  const [c, setC] = useState(start)
  const actie = useActie()
  const zet = (p: Partial<TornooiConcept>) => setC((x) => ({ ...x, ...p }))
  const veld = (id: string, label: string, k: 'naam' | 'organisator' | 'locatie' | 'leeftijden' | 'link', extra: Record<string, unknown> = {}) => (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} className="veld" value={c[k]} onChange={(e) => zet({ [k]: e.target.value })} {...extra} />
    </div>
  )
  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault()
        void actie.voer(async () => {
          if (!c.naam.trim()) throw new Error('Geef de naam van het tornooi.')
          if (!isLink(c.link)) throw new Error('De link moet beginnen met https:// (of http://).')
          await bewaar({ ...c, naam: c.naam.trim(), organisator: c.organisator.trim(), locatie: c.locatie.trim(), leeftijden: c.leeftijden.trim(), link: c.link.trim(), notitie: c.notitie.trim() })
        })
      }}
      className="space-y-4"
    >
      <Melding fout={actie.fout} />
      <div className="grid gap-4 md:grid-cols-2">
        {veld('t-naam', 'Naam', 'naam', { required: true })}
        <div>
          <span className="label">Soort</span>
          <Keuze label="Soort tornooi" waarde={c.soort} kies={(soort) => zet({ soort })} opties={[['eigen', 'Eigen tornooi'], ['extern', 'Extern tornooi']]} />
        </div>
        {c.soort === 'extern' && veld('t-organisator', 'Organiserende club', 'organisator')}
        {veld('t-locatie', 'Locatie', 'locatie')}
        {veld('t-leeftijden', 'Leeftijden', 'leeftijden', { placeholder: 'bv. U8 tot U13' })}
        {veld('t-link', 'Link (site van het tornooi)', 'link', { type: 'url', placeholder: 'https://' })}
      </div>
      <div>
        <label className="label" htmlFor="t-notitie">Notitie</label>
        <textarea id="t-notitie" rows={3} className="veld" value={c.notitie} onChange={(e) => zet({ notitie: e.target.value })} />
      </div>
      <div className="flex gap-2">
        <Knop type="submit" disabled={actie.bezig}>{knop}</Knop>
        <Knop type="button" variant="secundair" onClick={annuleer}>Annuleren</Knop>
      </div>
    </form>
  )
}

const tornooiVelden = (c: TornooiConcept) => ({
  Title: c.naam, Soort: c.soort, Organisator: c.soort === 'extern' ? c.organisator : '', Locatie: c.locatie, Leeftijden: c.leeftijden, Link: c.link, Notitie: c.notitie, Gewijzigd: new Date().toISOString(),
})

export function NieuwTornooi() {
  const s = useSessie()
  const nav = useNavigate()
  return (
    <Vereist ok={mag(s, 'A')}>
      <PaginaKop titel="Nieuw tornooi" uitleg="Daarna voegt u de edities toe (bv. één per seizoen)." />
      <Kaart>
        <TornooiFormulier
          start={leegTornooi}
          knop="Tornooi aanmaken"
          annuleer={() => nav('/tornooien')}
          bewaar={async (c) => {
            const item = await s.repo.maak('tornooien', { ...tornooiVelden(c), Door: s.email })
            nav(`/tornooien/${item.id}`, { state: { melding: 'Tornooi aangemaakt. Voeg nu een editie toe.' } })
          }}
        />
      </Kaart>
    </Vereist>
  )
}

// ------------------------------------------------------------ detail met edities

type EditieConcept = Omit<Editie, 'id' | 'tornooiId' | 'planning' | 'door'> & { id?: string }
const leegEditie = (t: Tornooi): EditieConcept => ({
  naam: `${t.naam} ${new Date().getFullYear()}`, van: '', tot: '', status: 'gepland', teamIds: [], inschrijvenTot: '', kost: '', link: '', beheerLink: '', notitie: '', evaluatie: '',
})

function EditieFormulier({ start, bewaar, annuleer }: { start: EditieConcept; bewaar: (c: EditieConcept) => Promise<void>; annuleer: () => void }) {
  const s = useSessie()
  const [c, setC] = useState(start)
  const actie = useActie()
  const zet = (p: Partial<EditieConcept>) => setC((x) => ({ ...x, ...p }))
  const teams = s.teams.filter((t) => (t.seizoenId === s.actiefSeizoen?.id && t.actief) || c.teamIds.includes(t.id))
  const veld = (id: string, label: string, k: 'naam' | 'van' | 'tot' | 'inschrijvenTot' | 'kost' | 'link' | 'beheerLink', extra: Record<string, unknown> = {}) => (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} className="veld" value={c[k]} onChange={(e) => zet({ [k]: e.target.value })} {...extra} />
    </div>
  )
  return (
    <form
      aria-label={c.id ? 'Editie wijzigen' : 'Nieuwe editie'}
      onSubmit={(ev) => {
        ev.preventDefault()
        void actie.voer(async () => {
          const f = editieFout(c)
          if (f) throw new Error(f)
          await bewaar(c)
        })
      }}
      className="space-y-4 rounded-xl border border-rand p-4"
    >
      <h3 className="font-semibold">{c.id ? 'Editie wijzigen' : 'Nieuwe editie'}</h3>
      <Melding fout={actie.fout} />
      <div className="grid gap-4 md:grid-cols-3">
        {veld('e-naam', 'Naam van de editie', 'naam', { required: true })}
        {veld('e-van', 'Eerste dag', 'van', { type: 'date', required: true })}
        {veld('e-tot', 'Laatste dag (leeg bij één dag)', 'tot', { type: 'date' })}
        <div>
          <label className="label" htmlFor="e-status">Status</label>
          <select id="e-status" className="veld" value={c.status} onChange={(e) => zet({ status: e.target.value as EditieStatus })}>
            {EDITIE_STATUSSEN.map((st) => <option key={st} value={st}>{hoofdletter(st)}</option>)}
          </select>
        </div>
        {veld('e-inschrijven', 'Inschrijven tot', 'inschrijvenTot', { type: 'date' })}
        {veld('e-kost', 'Kostprijs', 'kost', { placeholder: 'bv. 40 euro per team' })}
        {veld('e-link', 'Publieke link (inschrijving, tornooisite)', 'link', { type: 'url', placeholder: 'https://' })}
        {veld('e-beheer', 'Beheerlink (bv. tornooiprogramma)', 'beheerLink', { type: 'url', placeholder: 'https://' })}
      </div>
      <p className="text-xs text-gedempt">De beheerlink geeft vaak toegang om het tornooi te wijzigen. Enkel wie in deze module mag wijzigen, ziet hem.</p>
      <fieldset>
        <legend className="label">Deelnemende teams</legend>
        {teams.length === 0 ? (
          <p className="text-sm text-gedempt">Geen teams in het actieve seizoen.</p>
        ) : (
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {teams.map((t) => (
              <label key={t.id} className="flex items-center gap-1.5">
                <input type="checkbox" checked={c.teamIds.includes(t.id)} onChange={(e) => zet({ teamIds: e.target.checked ? [...c.teamIds, t.id] : c.teamIds.filter((x) => x !== t.id) })} />
                {t.naam}
              </label>
            ))}
          </div>
        )}
      </fieldset>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className="label" htmlFor="e-notitie">Notitie (afspraken, vervoer, ...)</label>
          <textarea id="e-notitie" rows={3} className="veld" value={c.notitie} onChange={(e) => zet({ notitie: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="e-evaluatie">Evaluatie (achteraf)</label>
          <textarea id="e-evaluatie" rows={3} className="veld" value={c.evaluatie} onChange={(e) => zet({ evaluatie: e.target.value })} />
        </div>
      </div>
      <div className="flex gap-2">
        <Knop type="submit" disabled={actie.bezig}>{c.id ? 'Editie bewaren' : 'Editie toevoegen'}</Knop>
        <Knop type="button" variant="secundair" onClick={annuleer}>Annuleren</Knop>
      </div>
    </form>
  )
}

const editieVelden = (c: EditieConcept) => ({
  Title: c.naam.trim(), Van: c.van, Tot: c.tot && c.tot > c.van ? c.tot : '', Status: c.status, TeamIds: c.teamIds.join(','), InschrijvenTot: c.inschrijvenTot,
  Kost: c.kost.trim(), Link: c.link.trim(), BeheerLink: c.beheerLink.trim(), Notitie: c.notitie.trim(), Evaluatie: c.evaluatie.trim(), Gewijzigd: new Date().toISOString(),
})

export function TornooiDetail() {
  const s = useSessie()
  const { id } = useParams()
  const nav = useNavigate()
  const location = useLocation()
  const { data, fout, herlaad } = useLaden(async () => {
    const [d, activiteiten] = await Promise.all([laad(s), s.repo.lijst('activiteiten', map.activiteit)])
    return { ...d, activiteiten: new Set(activiteiten.map((a) => a.id)) }
  }, [s])
  const [wijzigTornooi, setWijzigTornooi] = useState(false)
  const [editie, setEditie] = useState<EditieConcept | null>(null)
  const [uur, setUur] = useState({ start: '09:00', einde: '17:00' })
  const actie = useActie()
  const [gedaan, setGedaan] = useState<string | null>(null)
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const t = data.tornooien.find((x) => x.id === id)
  if (!t) return <p className="text-sm text-rood">Tornooi niet gevonden.</p>
  const nu = vandaag()
  const edities = data.edities.filter((e) => e.tornooiId === t.id).sort((a, b) => b.van.localeCompare(a.van))
  const melding = actie.ok ?? gedaan ?? (location.state as { melding?: string } | null)?.melding

  function verwijderTornooi() {
    if (!confirm(`Tornooi "${t!.naam}" en de ${edities.length} editie(s) verwijderen? Wat al in de planning staat, blijft staan.`)) return
    void actie.voer(async () => {
      for (const e of edities) await s.repo.verwijder('tornooiEdities', e.id, `${t!.naam}: ${e.naam}`)
      await s.repo.verwijder('tornooien', t!.id, t!.naam)
      nav('/tornooien', { state: { melding: 'Tornooi verwijderd.' } })
    })
  }

  function verwijderEditie(e: Editie) {
    if (!confirm(`Editie "${e.naam}" verwijderen? Wat al in de planning staat, blijft staan.`)) return
    void actie.voer(async () => {
      await s.repo.verwijder('tornooiEdities', e.id, `${t!.naam}: ${e.naam}`)
      herlaad()
      return 'Editie verwijderd.'
    })
  }

  function inPlanning(e: Editie) {
    void actie.voer(async () => {
      if (uur.einde <= uur.start) throw new Error('Het einduur moet na het startuur liggen.')
      const open = nogTePlannen(e, data!.activiteiten)
      const toegelaten = open.filter((p) => s.heeft('planning', 'A', p.teamId))
      if (open.length === 0) return 'Alle deelnemende teams staan al in de planning.'
      if (toegelaten.length === 0) throw new Error('U mag niet plannen voor de deelnemende teams.')
      const planning = { ...e.planning }
      for (const p of toegelaten) {
        const item = await s.repo.maak('activiteiten', planningVelden(e, t!, { ...p, ...uur, door: s.email }))
        planning[planSleutel(p.teamId, p.datum)] = item.id
      }
      await s.repo.wijzig('tornooiEdities', e.id, { Planning: JSON.stringify(planning) })
      herlaad()
      const overslaan = open.length - toegelaten.length
      return `${toegelaten.length} activiteit(en) in de planning gezet.${overslaan ? ` ${overslaan} niet: daarvoor heeft u geen planningsrecht.` : ''}`
    })
  }

  return (
    <Vereist ok={mag(s, 'B')}>
      <p className="mb-2 text-sm"><Link to="/tornooien" className="text-gedempt hover:text-rood">← Tornooien</Link></p>
      <PaginaKop titel={t.naam} uitleg={t.soort === 'eigen' ? 'Eigen tornooi' : `Extern tornooi${t.organisator ? `, georganiseerd door ${t.organisator}` : ''}`}>
        <div className="flex gap-2">
          {mag(s, 'W') && !wijzigTornooi && <Knop variant="secundair" onClick={() => setWijzigTornooi(true)}>Tornooi wijzigen</Knop>}
          {mag(s, 'V') && <Knop variant="gevaar" onClick={verwijderTornooi}>Tornooi verwijderen</Knop>}
        </div>
      </PaginaKop>
      <Melding ok={melding} fout={actie.fout} />
      <Kaart className="mb-4" aria-label="Gegevens van het tornooi">
        {wijzigTornooi ? (
          <TornooiFormulier
            start={t}
            knop="Tornooi bewaren"
            annuleer={() => setWijzigTornooi(false)}
            bewaar={async (c) => {
              await s.repo.wijzig('tornooien', t.id, tornooiVelden(c))
              setWijzigTornooi(false)
              setGedaan('Tornooi bijgewerkt.')
              herlaad()
            }}
          />
        ) : (
          <dl className="grid gap-3 text-sm md:grid-cols-3">
            <div><dt className="text-xs text-gedempt">Locatie</dt><dd>{t.locatie || '—'}</dd></div>
            <div><dt className="text-xs text-gedempt">Leeftijden</dt><dd>{t.leeftijden || '—'}</dd></div>
            <div><dt className="text-xs text-gedempt">Link</dt><dd>{t.link ? <ExterneLink href={t.link}>Site van het tornooi</ExterneLink> : '—'}</dd></div>
            {t.notitie && <div className="md:col-span-3"><dt className="text-xs text-gedempt">Notitie</dt><dd className="whitespace-pre-line">{t.notitie}</dd></div>}
          </dl>
        )}
      </Kaart>

      <Kaart aria-label="Edities">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Edities</h2>
          {mag(s, 'A') && !editie && <Knop onClick={() => setEditie(leegEditie(t))}>Nieuwe editie</Knop>}
        </div>
        {editie && !editie.id && (
          <EditieFormulier
            start={editie}
            annuleer={() => setEditie(null)}
            bewaar={async (c) => {
              await s.repo.maak('tornooiEdities', { ...editieVelden(c), TornooiId: t.id, Planning: '{}', Door: s.email })
              setEditie(null)
              herlaad()
              setGedaan('Editie toegevoegd.')
            }}
          />
        )}
        {edities.length === 0 && !editie && <p className="text-sm text-gedempt">Nog geen edities.</p>}
        <ul className="mt-3 space-y-3">
          {edities.map((e) =>
            editie?.id === e.id ? (
              <li key={e.id}>
                <EditieFormulier
                  start={editie}
                  annuleer={() => setEditie(null)}
                  bewaar={async (c) => {
                    await s.repo.wijzig('tornooiEdities', e.id, editieVelden(c))
                    setEditie(null)
                    herlaad()
                    setGedaan('Editie bijgewerkt.')
                  }}
                />
              </li>
            ) : (
              <li key={e.id} aria-label={`Editie ${e.naam}`} className="rounded-xl border border-rand p-4 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{e.naam}</p>
                    <p className="text-gedempt">{wanneer(e)}{dagen(e).length > 1 ? ` (${dagen(e).length} dagen)` : ''}</p>
                  </div>
                  <Badge kleur={STATUS_KLEUR[statusOp(e, nu)]}>{statusOp(e, nu)}</Badge>
                </div>
                <dl className="mt-3 grid gap-2 md:grid-cols-3">
                  <div><dt className="text-xs text-gedempt">Teams</dt><dd>{teamNamen(s, e.teamIds) || '—'}</dd></div>
                  <div><dt className="text-xs text-gedempt">Inschrijven tot</dt><dd>{e.inschrijvenTot ? datumNl(e.inschrijvenTot) : '—'}</dd></div>
                  <div><dt className="text-xs text-gedempt">Kostprijs</dt><dd>{e.kost || '—'}</dd></div>
                  {(e.link || (mag(s, 'W') && e.beheerLink)) && (
                    <div className="flex flex-wrap gap-4 md:col-span-3">
                      <ExterneLink href={e.link}>Publieke link</ExterneLink>
                      {mag(s, 'W') && <ExterneLink href={e.beheerLink}>Tornooi uitwerken (beheerlink)</ExterneLink>}
                    </div>
                  )}
                  {e.notitie && <div className="md:col-span-3"><dt className="text-xs text-gedempt">Notitie</dt><dd className="whitespace-pre-line">{e.notitie}</dd></div>}
                  {e.evaluatie && <div className="md:col-span-3"><dt className="text-xs text-gedempt">Evaluatie</dt><dd className="whitespace-pre-line">{e.evaluatie}</dd></div>}
                </dl>
                <div className="mt-3 flex flex-wrap items-end gap-2">
                  {e.status !== 'geannuleerd' && e.teamIds.length > 0 && e.teamIds.some((tm) => s.heeft('planning', 'A', tm)) && (() => {
                    const open = nogTePlannen(e, data.activiteiten).length
                    return open === 0 ? (
                      <span className="text-xs text-gedempt">Staat in de planning van alle deelnemende teams.</span>
                    ) : (
                      <>
                        <div>
                          <label className="label" htmlFor={`uur-${e.id}`}>Van</label>
                          <input id={`uur-${e.id}`} type="time" className="veld" value={uur.start} onChange={(ev) => setUur({ ...uur, start: ev.target.value })} />
                        </div>
                        <div>
                          <label className="label" htmlFor={`tot-${e.id}`}>Tot</label>
                          <input id={`tot-${e.id}`} type="time" className="veld" value={uur.einde} onChange={(ev) => setUur({ ...uur, einde: ev.target.value })} />
                        </div>
                        <Knop variant="secundair" disabled={actie.bezig} onClick={() => inPlanning(e)}>In de planning zetten ({open})</Knop>
                      </>
                    )
                  })()}
                  {mag(s, 'W') && <Knop variant="secundair" onClick={() => setEditie({ ...e })}>Wijzigen</Knop>}
                  {mag(s, 'V') && <Knop variant="gevaar" onClick={() => verwijderEditie(e)}>Verwijderen</Knop>}
                </div>
              </li>
            ),
          )}
        </ul>
      </Kaart>
    </Vereist>
  )
}
