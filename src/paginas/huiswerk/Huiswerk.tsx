// Huiswerk (module 23), kant van de staf: opdrachten geven, filmpjes bekijken en sterren geven.
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { config } from '../../config'
import { map, volledigeNaam, type Persoon } from '../../data/repo'
import { inzendingVan, leesAvatar, sterrenVan, stand, teamSpelers, voorWie, type Inzending, type Opdracht } from '../../data/huiswerk'
import { geenSpelersUitleg } from '../../data/teamleden'
import { hoofdletter } from '../../data/tekst'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, datumNl, tijdNl, useActie, useLaden, vandaag } from '../../ui'
import { Avatar, Filmpje, Sterren, SterrenKiezen } from './Onderdelen'

const zonderFictief = (t: string) => t.replace(/\s*\(fictief\)/, '')
const plusDagen = (d: string, n: number) => new Date(Date.parse(d) + n * 86_400_000).toISOString().slice(0, 10)

async function laadHuiswerk(s: ReturnType<typeof useSessie>) {
  const [opdrachten, inz, st, ps, av] = await Promise.all([
    s.repo.lijst('huiswerk', map.huiswerk).catch(() => []),
    s.repo.lijst('huiswerkInzendingen', map.huiswerkInzending).catch(() => []),
    s.repo.lijst('spelerTeams', map.spelerTeam),
    s.repo.lijst('personen', map.persoon),
    s.repo.lijst('avatars', map.avatar).catch(() => []),
  ])
  return { opdrachten, inz, st, personen: new Map(ps.map((p) => [p.id, p])), avatars: new Map(av.map((a) => [a.persoonId, a.avatar])) }
}

const STAND_BADGE = { open: 'grijs', 'te laat': 'rood', ingediend: 'geel', beoordeeld: 'groen' } as const

export function Huiswerk() {
  const s = useSessie()
  const nav = useNavigate()
  const actie = useActie()
  const teams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && s.heeft('huiswerk', 'B', t.id))
  const [team, setTeam] = useState('')
  const teamId = team || teams[0]?.id || ''
  const { data, fout } = useLaden(() => laadHuiswerk(s), [s])
  const [nieuw, setNieuw] = useState(false)
  const [alsSpeler, setAlsSpeler] = useState(false)
  const nu = vandaag()

  const ids = data ? teamSpelers(data.st, teamId, nu) : []
  const spelers = ids
    .map((id) => data?.personen.get(id))
    .filter((p): p is Persoon => !!p && !p.gearchiveerd)
    .sort((a, b) => a.achternaam.localeCompare(b.achternaam))
  const opdrachten = (data?.opdrachten ?? []).filter((o) => o.teamId === teamId).sort((a, b) => b.deadline.localeCompare(a.deadline) || b.id.localeCompare(a.id))

  function maken(f: FormData) {
    void actie.voer(async () => {
      const titel = String(f.get('titel') ?? '').trim()
      if (!titel) throw new Error('Geef de opdracht een titel.')
      const deadline = String(f.get('deadline') ?? '')
      if (!deadline) throw new Error('Kies een deadline.')
      const gekozen = f.getAll('spelers').map(String)
      if (f.get('voor') === 'enkele' && !gekozen.length) throw new Error('Kies minstens één speler, of geef de opdracht aan heel het team.')
      const item = await s.repo.maak('huiswerk', {
        Title: titel,
        Uitleg: String(f.get('uitleg') ?? '').trim(),
        TeamId: teamId,
        Spelers: f.get('voor') === 'enkele' ? gekozen.join(',') : '',
        Van: String(f.get('van') || nu),
        Deadline: deadline,
        Voorbeeld: String(f.get('voorbeeld') ?? '').trim(),
        Door: s.email,
      })
      nav(`/huiswerk/${item.id}`)
      return `Opdracht "${titel}" gegeven. De spelers zien ze bij hun volgende bezoek aan het spelersportaal.`
    })
  }

  return (
    <Vereist ok={s.heeftErgens('huiswerk')}>
      <PaginaKop
        titel="Huiswerk"
        uitleg="Geef spelers een opdracht voor thuis. Ze laten zich filmen (bv. door een ouder) en laden hun filmpje op. Jij bekijkt het en geeft 1 tot 5 sterren. Het team ziet enkel wie al ingediend heeft; filmpjes zien enkel de trainers en coördinatoren, tenzij je er een deelt met het team."
      />
      <Melding ok={actie.ok} fout={actie.fout} />
      <Kaart className="mb-4 flex flex-wrap items-end gap-3">
        {s.heeft('huiswerk', 'A', teamId) && (
          <Knop onClick={() => setNieuw(!nieuw)} aria-expanded={nieuw}>+ Nieuwe opdracht</Knop>
        )}
        {teamId && (
          <Knop variant="secundair" onClick={() => setAlsSpeler(!alsSpeler)} aria-expanded={alsSpeler}>Bekijken als speler</Knop>
        )}
        <div className="ml-auto">
          <label className="label" htmlFor="h-team">Team</label>
          <select id="h-team" value={teamId} onChange={(e) => setTeam(e.target.value)} className="veld min-w-36">
            {teams.map((t) => <option key={t.id} value={t.id}>{hoofdletter(String(t.naam))}</option>)}
          </select>
        </div>
      </Kaart>
      {!teams.length && <Kaart className="mb-4 text-sm">Er is nog geen team van het actieve seizoen waarvoor u huiswerk mag bekijken.</Kaart>}
      {alsSpeler && data && (
        <Kaart className="mb-4" role="region" aria-label="Bekijken als speler">
          <h2 className="text-lg font-bold">Zo ziet een speler het</h2>
          <p className="mb-3 text-sm text-gedempt">
            Klik op een speler om het spelersportaal te openen zoals die speler het ziet: opdrachten, filmpje opladen, wie al ingediend heeft en de avatar.
            {config.spelersportaal ? ' In de proefomgeving kan je er ook een testfilmpje opladen en daarna zelf beoordelen.' : ''}
          </p>
          {spelers.length === 0 ? (
            <p className="text-sm text-gedempt" role="status">{geenSpelersUitleg(data.st, teamId, nu)}</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" aria-label="Spelers om als speler te bekijken">
              {spelers.map((p) => (
                <li key={p.id}>
                  <Link to={`/huiswerk/speler/${p.id}`} className="block truncate rounded-xl border border-rand bg-kaart px-3 py-2.5 font-semibold hover:border-inkt">
                    {zonderFictief(volledigeNaam(p))}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Kaart>
      )}
      {nieuw && data && (
        <Kaart className="mb-4" role="region" aria-label="Nieuwe opdracht">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              maken(new FormData(e.currentTarget))
            }}
            className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="h-titel">Titel</label>
              <input id="h-titel" name="titel" className="veld w-full" placeholder="bv. 10 keer hooghouden, links en rechts afwisselen" />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="h-uitleg">Uitleg voor de spelers</label>
              <textarea id="h-uitleg" name="uitleg" rows={3} className="veld w-full" placeholder="Wat moeten ze doen? Hoe filmen (bv. van opzij, heel de speler in beeld)?" />
            </div>
            <div>
              <label className="label" htmlFor="h-van">Zichtbaar vanaf</label>
              <input id="h-van" name="van" type="date" defaultValue={nu} className="veld w-full" />
            </div>
            <div>
              <label className="label" htmlFor="h-deadline">Deadline</label>
              <input id="h-deadline" name="deadline" type="date" defaultValue={plusDagen(nu, 7)} className="veld w-full" />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="h-voorbeeld">Voorbeeld (link, optioneel)</label>
              <input id="h-voorbeeld" name="voorbeeld" className="veld w-full" placeholder="https://..." />
            </div>
            <fieldset className="sm:col-span-2">
              <legend className="label">Voor wie</legend>
              <label className="mr-4 text-sm"><input type="radio" name="voor" value="team" defaultChecked /> Heel het team ({spelers.length})</label>
              <label className="text-sm"><input type="radio" name="voor" value="enkele" /> Enkele spelers (groep)</label>
              {spelers.length === 0 ? (
                <p className="mt-2 text-sm text-gedempt">{geenSpelersUitleg(data.st, teamId, nu)}</p>
              ) : (
                <div className="mt-2 grid gap-1 sm:grid-cols-3" aria-label="Spelers voor de groep">
                  {spelers.map((p) => (
                    <label key={p.id} className="text-sm"><input type="checkbox" name="spelers" value={p.id} /> {zonderFictief(volledigeNaam(p))}</label>
                  ))}
                </div>
              )}
            </fieldset>
            <p className="text-xs text-gedempt sm:col-span-2">
              De spelers krijgen een melding in het spelersportaal. Een echte pushmelding op hun gsm volgt pas als de koppeling met Microsoft 365 klaar is.
            </p>
            <div className="flex gap-2 sm:col-span-2">
              <Knop type="submit" disabled={actie.bezig}>Opdracht geven</Knop>
              <Knop type="button" variant="secundair" onClick={() => setNieuw(false)}>Annuleren</Knop>
            </div>
          </form>
        </Kaart>
      )}
      {fout ? (
        <p className="text-sm text-rood">{fout}</p>
      ) : !data ? (
        <Laden />
      ) : (
        <>
          <Kaart className="mb-4 overflow-x-auto p-0">
            <table className="tabel" aria-label="Opdrachten">
              <thead><tr><th>Opdracht</th><th>Deadline</th><th>Ingediend</th><th>Te beoordelen</th></tr></thead>
              <tbody>
                {opdrachten.length === 0 && <tr><td colSpan={4} className="text-sm text-gedempt">Nog geen opdrachten voor dit team.</td></tr>}
                {opdrachten.map((o) => {
                  const wie = voorWie(o, ids)
                  const inz = wie.map((id) => inzendingVan(data.inz, o.id, id)).filter((x): x is Inzending => !!x)
                  const open = inz.filter((x) => !x.sterren).length
                  return (
                    <tr key={o.id}>
                      <td><Link to={`/huiswerk/${o.id}`} className="font-semibold hover:text-rood">{o.titel}</Link>{o.spelers.length > 0 && <span className="ml-2 text-xs text-gedempt">groep van {o.spelers.length}</span>}</td>
                      <td>{datumNl(o.deadline)} {o.deadline < nu && <Badge>afgelopen</Badge>}</td>
                      <td>{inz.length}/{wie.length}</td>
                      <td>{open ? <Badge kleur="geel">{open} te beoordelen</Badge> : <span className="text-gedempt">-</span>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </Kaart>
          <Kaart>
            <h2 className="mb-1 text-lg font-bold">Sterren en avatars</h2>
            <p className="mb-3 text-sm text-gedempt">Met de sterren spelen spelers onderdelen voor hun avatar vrij (kapsel, shirt, ...). Sterren worden niet uitgegeven.</p>
            <ul className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5" aria-label="Sterren per speler">
              {spelers.map((p) => {
                const st = sterrenVan(data.inz, p.id)
                return (
                  <li key={p.id} className="flex items-center gap-2 rounded-xl border border-rand p-2">
                    <Avatar keuze={leesAvatar(data.avatars.get(p.id), st)} grootte={40} titel={`Avatar van ${p.voornaam}`} />
                    <span className="min-w-0 text-sm">
                      <span className="block truncate font-semibold">{zonderFictief(volledigeNaam(p))}</span>
                      <span className="text-gedempt">★ {st}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          </Kaart>
        </>
      )}
    </Vereist>
  )
}

export function HuiswerkDetail() {
  const { id } = useParams()
  const s = useSessie()
  const nav = useNavigate()
  const actie = useActie()
  const { data, fout, herlaad } = useLaden(() => laadHuiswerk(s), [s])
  const [open, setOpen] = useState<string | null>(null)
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const o = data.opdrachten.find((x) => x.id === id)
  if (!o) return <p className="text-sm">Opdracht niet gevonden. <Link to="/huiswerk" className="text-rood">Terug</Link></p>
  const nu = vandaag()
  const wie = voorWie(o, teamSpelers(data.st, o.teamId, nu))
  const spelers = wie
    .map((x) => data.personen.get(x))
    .filter((p): p is Persoon => !!p)
    .sort((a, b) => a.achternaam.localeCompare(b.achternaam))
  const beoordelen = s.heeft('huiswerk', 'W', o.teamId)
  const verwijderen = s.heeft('huiswerk', 'V', o.teamId) || o.door.toLowerCase() === s.email.toLowerCase()

  function beoordeel(i: Inzending, velden: { sterren?: number; feedback?: string; gedeeld?: boolean }) {
    void actie.voer(async () => {
      const v: Record<string, unknown> = {}
      if (velden.sterren !== undefined) Object.assign(v, { Sterren: velden.sterren, BeoordeeldDoor: s.email, BeoordeeldOp: new Date().toISOString() })
      if (velden.feedback !== undefined) v.Feedback = velden.feedback
      if (velden.gedeeld !== undefined) v.Gedeeld = velden.gedeeld
      await s.repo.wijzig('huiswerkInzendingen', i.id, v)
      herlaad()
      return velden.gedeeld !== undefined ? (velden.gedeeld ? 'Filmpje gedeeld met het team.' : 'Filmpje niet meer gedeeld.') : 'Beoordeling bewaard.'
    })
  }
  function weg(x: Opdracht) {
    if (!window.confirm(`Opdracht "${x.titel}" verwijderen? De ingediende filmpjes blijven bewaard, maar zijn niet meer zichtbaar bij een opdracht.`)) return
    void actie.voer(async () => {
      await s.repo.verwijder('huiswerk', x.id, x.titel)
      nav('/huiswerk')
    })
  }

  return (
    <Vereist ok={s.heeft('huiswerk', 'B', o.teamId)}>
      <Link to="/huiswerk" className="text-sm text-gedempt hover:text-rood">← Huiswerk</Link>
      <PaginaKop titel={o.titel} uitleg={`${s.teams.find((t) => t.id === o.teamId)?.naam ?? ''} · deadline ${datumNl(o.deadline)}${o.spelers.length ? ` · groep van ${o.spelers.length} spelers` : ' · heel het team'}`}>
        {verwijderen && <Knop variant="secundair" onClick={() => weg(o)}>Verwijderen</Knop>}
      </PaginaKop>
      <Melding ok={actie.ok} fout={actie.fout} />
      {(o.uitleg || o.voorbeeld) && (
        <Kaart className="mb-4 text-sm">
          {o.uitleg && <p className="whitespace-pre-line">{o.uitleg}</p>}
          {o.voorbeeld && /^https:\/\//.test(o.voorbeeld) && <a href={o.voorbeeld} target="_blank" rel="noreferrer noopener" className="mt-2 inline-block font-semibold text-rood">Voorbeeld bekijken</a>}
        </Kaart>
      )}
      <Kaart className="p-0">
        <ul aria-label="Inzendingen per speler" className="divide-y divide-rand">
          {spelers.map((p) => {
            const i = inzendingVan(data.inz, o.id, p.id)
            const st = stand(o, i, nu)
            return (
              <li key={p.id} className="p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold">{zonderFictief(volledigeNaam(p))}</span>
                  <Badge kleur={STAND_BADGE[st]}>{st}</Badge>
                  {i && <span className="text-xs text-gedempt">opgeladen {tijdNl(i.op)}</span>}
                  <Link to={`/huiswerk/speler/${p.id}`} className="text-xs font-semibold text-rood hover:underline">als speler bekijken</Link>
                  {i?.sterren && <Sterren aantal={i.sterren} klein />}
                  {i && (
                    <Knop variant="secundair" className="ml-auto" onClick={() => setOpen(open === i.id ? null : i.id)} aria-expanded={open === i.id}>
                      {open === i.id ? 'Sluiten' : beoordelen ? 'Bekijken en beoordelen' : 'Bekijken'}
                    </Knop>
                  )}
                </div>
                {i && open === i.id && (
                  <div className="mt-3 grid gap-4 md:grid-cols-2">
                    <div>
                      <Filmpje sleutel={i.video} titel={`${o.titel}, ${p.voornaam}`} />
                      {i.opmerking && <p className="mt-2 text-sm"><i>Opmerking bij het filmpje:</i> {i.opmerking}</p>}
                    </div>
                    {beoordelen ? (
                      <Beoordeling key={i.id} i={i} naam={p.voornaam} bezig={actie.bezig} bewaar={(v) => beoordeel(i, v)} />
                    ) : (
                      <div className="text-sm">{i.feedback && <p><i>Feedback:</i> {i.feedback}</p>}</div>
                    )}
                  </div>
                )}
              </li>
            )
          })}
          {spelers.length === 0 && <li className="p-4 text-sm text-gedempt">Er zijn geen spelers voor deze opdracht.</li>}
        </ul>
      </Kaart>
    </Vereist>
  )
}

function Beoordeling({ i, naam, bezig, bewaar }: { i: Inzending; naam: string; bezig: boolean; bewaar: (v: { sterren?: number; feedback?: string; gedeeld?: boolean }) => void }) {
  const [sterren, setSterren] = useState(i.sterren)
  const [feedback, setFeedback] = useState(i.feedback)
  return (
    <div className="space-y-3 text-sm">
      <div>
        <div className="label">Kwaliteit</div>
        <SterrenKiezen waarde={sterren} kies={setSterren} label={`Sterren voor ${naam}`} />
      </div>
      <div>
        <label className="label" htmlFor={`fb-${i.id}`}>Feedback voor {naam}</label>
        <textarea id={`fb-${i.id}`} rows={3} value={feedback} onChange={(e) => setFeedback(e.target.value)} className="veld w-full" placeholder="Wat ging goed? Waar let je de volgende keer op?" />
      </div>
      <Knop disabled={bezig || !sterren} onClick={() => bewaar({ sterren: sterren ?? undefined, feedback: feedback.trim() })}>Beoordeling bewaren</Knop>
      <label className="flex items-start gap-2">
        <input type="checkbox" checked={i.gedeeld} onChange={(e) => bewaar({ gedeeld: e.target.checked })} />
        <span>Delen met het team<span className="block text-xs text-gedempt">De ploegmaats mogen dit filmpje bekijken (bv. als voorbeeld). Doe dit enkel als de speler en de ouders akkoord zijn.</span></span>
      </label>
    </div>
  )
}

/** Startpagina: hoeveel filmpjes wachten op sterren */
export function HuiswerkTeBeoordelen() {
  const s = useSessie()
  const { data } = useLaden(async () => (s.heeftErgens('huiswerk', 'W') ? laadHuiswerk(s) : null), [s])
  if (!data) return null
  const opdrachten = new Map(data.opdrachten.filter((o) => s.heeft('huiswerk', 'W', o.teamId)).map((o) => [o.id, o]))
  const laatste = new Map<string, Inzending>()
  for (const i of data.inz) if (opdrachten.has(i.opdrachtId)) {
    const k = `${i.opdrachtId}|${i.persoonId}`
    const al = laatste.get(k)
    if (!al || i.op > al.op) laatste.set(k, i)
  }
  const open = [...laatste.values()].filter((i) => !i.sterren)
  if (!open.length) return null
  const perOpdracht = [...new Set(open.map((i) => i.opdrachtId))]
  return (
    <Kaart className="mb-4" role="region" aria-label="Huiswerk te beoordelen">
      <h2 className="text-lg font-bold">Huiswerk te beoordelen</h2>
      <p className="text-sm text-gedempt">Er {open.length === 1 ? 'wacht 1 filmpje' : `wachten ${open.length} filmpjes`} op sterren.</p>
      <ul className="mt-2 text-sm">
        {perOpdracht.map((oid) => (
          <li key={oid}>
            <Link to={`/huiswerk/${oid}`} className="font-semibold text-rood hover:underline">{opdrachten.get(oid)?.titel}</Link> ({open.filter((i) => i.opdrachtId === oid).length})
          </li>
        ))}
      </ul>
    </Kaart>
  )
}
