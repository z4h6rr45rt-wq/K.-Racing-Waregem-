import { hoofdletter } from '../../data/tekst'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map, volledigeNaam } from '../../data/repo'
import { plusDagen } from '../../data/planning'
import { TAGS, geldigeLink, isVeo, leesTijd, momentenUitFiche, nieuwMomentId, perTag, tijdTekst, type Moment, type Tag } from '../../data/video'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'

const zonderFictief = (t: string) => t.replace(/\s*\(fictief\)/, '')
type Sessie = ReturnType<typeof useSessie>

async function laad(s: Sessie) {
  const [opnames, activiteiten, fiches, ps, st] = await Promise.all([
    s.repo.lijst('video', map.opname),
    s.repo.lijst('activiteiten', map.activiteit),
    s.repo.lijst('wedstrijdfiches', map.wedstrijdfiche).catch(() => []),
    s.repo.lijst('personen', map.persoon),
    s.repo.lijst('spelerTeams', map.spelerTeam),
  ])
  return { opnames, activiteiten, fiches, personen: new Map(ps.map((p) => [p.id, p])), st }
}
type Data = Awaited<ReturnType<typeof laad>>

const naam = (d: Data, id: string) => {
  const p = d.personen.get(id)
  return p ? zonderFictief(volledigeNaam(p)) : '?'
}
const spelersVanTeam = (d: Data, teamId: string, datum: string) =>
  [...new Set(d.st.filter((x) => x.teamId === teamId && x.van <= datum && (!x.tot || x.tot >= datum)).map((x) => x.persoonId))]
    .map((id) => d.personen.get(id))
    .filter((p): p is NonNullable<typeof p> => !!p && !p.gearchiveerd)
    .sort((a, b) => a.achternaam.localeCompare(b.achternaam))

function VeoKnop({ url, label = 'Openen in VEO' }: { url: string; label?: string }) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-xl bg-inkt px-3 py-2 text-sm font-semibold text-white hover:bg-rood">
      {isVeo(url) ? label : 'Opname openen'} ↗
    </a>
  )
}

// ---------------------------------------------------------- overzicht

export function Video() {
  const s = useSessie()
  const teams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && s.heeft('video', 'B', t.id))
  const [team, setTeam] = useState('')
  const [soort, setSoort] = useState<'wedstrijd' | 'training'>('wedstrijd')
  const teamId = team || teams[0]?.id || ''
  const { data, fout, herlaad } = useLaden(() => laad(s), [s])
  const actie = useActie()
  const [links, setLinks] = useState<Record<string, string>>({})
  const magKoppelen = s.heeft('video', 'A', teamId)

  function koppel(a: Data['activiteiten'][number]) {
    const url = (links[a.id] ?? '').trim()
    void actie.voer(async () => {
      if (!geldigeLink(url)) throw new Error('Plak de volledige link uit VEO (begint met https://).')
      await s.repo.maak('video', { Title: a.titel, ActiviteitId: a.id, TeamId: teamId, Datum: a.datum, Url: url, Aftrap: '', TweedeHelft: '', Momenten: '[]', Door: s.email })
      setLinks({ ...links, [a.id]: '' })
      herlaad()
      return 'Opname gekoppeld.'
    })
  }

  const lijst = (data?.activiteiten ?? [])
    .filter((a) => a.soort === soort && a.teamIds.includes(teamId) && a.status !== 'afgelast' && a.datum <= vandaag() && a.datum >= plusDagen(vandaag(), -70))
    .sort((a, b) => b.datum.localeCompare(a.datum))
  const vanTeam = (data?.opnames ?? []).filter((o) => o.teamId === teamId)
  const tags = perTag(vanTeam.flatMap((o) => o.momenten))

  return (
    <Vereist ok={s.heeftErgens('video')}>
      <PaginaKop titel="Video en wedstrijdanalyse" uitleg="De beelden staan bij VEO: u bekijkt ze met uw eigen VEO-account. Hier koppelt u de opname aan de wedstrijd en markeert u de momenten voor de bespreking, per speler terug te vinden." />
      <Kaart className="mb-4 flex flex-wrap items-end gap-3">
        <div role="radiogroup" aria-label="Soort" className="flex overflow-hidden rounded-xl border border-rand text-sm">
          {(['wedstrijd', 'training'] as const).map((x) => (
            <button key={x} type="button" role="radio" aria-checked={soort === x} onClick={() => setSoort(x)} className={cn('px-3 py-2', soort === x ? 'bg-inkt font-semibold text-white' : 'hover:bg-papier')}>{x === 'wedstrijd' ? 'Wedstrijden' : 'Trainingen'}</button>
          ))}
        </div>
        <div className="ml-auto">
          <label className="label" htmlFor="v-team">Team</label>
          <select id="v-team" className="veld min-w-36" value={teamId} onChange={(e) => setTeam(e.target.value)}>
            {teams.map((t) => <option key={t.id} value={t.id}>{hoofdletter(String(t.naam))}</option>)}
          </select>
        </div>
      </Kaart>
      <Melding ok={actie.ok} fout={actie.fout} />
      {fout ? <p className="text-sm text-rood">{fout}</p> : !data ? <Laden /> : (
        <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
          <Kaart className="overflow-x-auto p-0">
            {lijst.length === 0 ? <p className="p-5 text-sm text-gedempt">Geen {soort === 'wedstrijd' ? 'wedstrijden' : 'trainingen'} in de laatste 10 weken.</p> : (
              <table className="tabel" aria-label="Opnames">
                <thead><tr><th>Datum</th><th>{soort === 'wedstrijd' ? 'Wedstrijd' : 'Training'}</th><th>Opname</th></tr></thead>
                <tbody>
                  {lijst.map((a) => {
                    const o = data.opnames.find((x) => x.activiteitId === a.id)
                    return (
                      <tr key={a.id}>
                        <td className="whitespace-nowrap">{datumNl(a.datum)}</td>
                        <td className="font-semibold">{a.titel}</td>
                        <td>
                          {o ? (
                            <span className="flex flex-wrap items-center gap-3">
                              <Link to={`/video/${o.id}`} className="font-semibold text-rood hover:underline" aria-label={`Analyse ${a.titel}`}>Analyse</Link>
                              <span className="text-sm text-gedempt">{o.momenten.length} momenten</span>
                              <a href={o.url} target="_blank" rel="noopener noreferrer" className="text-sm text-gedempt hover:text-rood">{isVeo(o.url) ? 'VEO ↗' : 'opname ↗'}</a>
                            </span>
                          ) : magKoppelen ? (
                            <span className="flex gap-2">
                              <input aria-label={`VEO-link voor ${a.titel}`} placeholder="Plak de link uit VEO" className="veld" style={{ minWidth: 220 }} value={links[a.id] ?? ''} onChange={(e) => setLinks({ ...links, [a.id]: e.target.value })} />
                              <Knop variant="secundair" disabled={actie.bezig} onClick={() => koppel(a)}>Koppelen</Knop>
                            </span>
                          ) : <span className="text-sm text-gedempt">nog geen opname</span>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </Kaart>
          <Kaart className="h-fit" aria-label="Momenten van het team">
            <h2 className="mb-1 font-semibold">Momenten van het team</h2>
            <p className="mb-3 text-xs text-gedempt">{vanTeam.length} opnames, {vanTeam.reduce((n, o) => n + o.momenten.length, 0)} momenten</p>
            {tags.length === 0 ? <p className="text-sm text-gedempt">Nog geen momenten gemarkeerd.</p> : (
              <ul className="flex flex-wrap gap-1.5">{tags.map(([t, n]) => <li key={t}><Badge kleur={t === 'werkpunt' || t === 'balverlies' || t.includes('tegen') ? 'rood' : t === 'goed voorbeeld' || t === 'doelpunt' ? 'groen' : 'grijs'}>{t} {n}</Badge></li>)}</ul>
            )}
          </Kaart>
        </div>
      )}
    </Vereist>
  )
}

// ---------------------------------------------------------- analyse

export function VideoAnalyse() {
  const { id } = useParams()
  const s = useSessie()
  const { data, fout, herlaad } = useLaden(() => laad(s), [s])
  const actie = useActie()
  const [tijden, setTijden] = useState<{ aftrap?: string; tweede?: string; url?: string }>({})
  const leeg = { tijd: '', tag: 'werkpunt' as Tag, spelers: [] as string[], notitie: '', clip: '' }
  const [nieuw, setNieuw] = useState(leeg)
  const [filterTag, setFilterTag] = useState<'' | Tag>('')
  const [filterSpeler, setFilterSpeler] = useState('')
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const o = data.opnames.find((x) => x.id === id)
  if (!o || !s.heeft('video', 'B', o.teamId)) return <p className="text-sm text-rood">Opname niet gevonden of geen toegang.</p>
  const mag = s.heeft('video', 'W', o.teamId) || s.heeft('video', 'A', o.teamId)
  const magVerwijderen = s.heeft('video', 'V', o.teamId)
  const fiche = data.fiches.find((f) => f.activiteitId === o.activiteitId)
  const spelers = fiche?.selectie.length ? fiche.selectie.map((p) => data.personen.get(p)).filter((p): p is NonNullable<typeof p> => !!p) : spelersVanTeam(data, o.teamId, o.datum)
  const voorstellen = fiche ? momentenUitFiche(fiche, o, s.email) : []
  const team = s.teams.find((t) => t.id === o.teamId)

  const bewaarMomenten = (momenten: Moment[], melding: string) =>
    actie.voer(async () => {
      await s.repo.wijzig('video', o.id, { Momenten: JSON.stringify([...momenten].sort((a, b) => a.tijd - b.tijd)) })
      herlaad()
      return melding
    })

  function bewaarTijden() {
    const aftrap = tijden.aftrap === undefined ? o!.aftrap : tijden.aftrap.trim() ? leesTijd(tijden.aftrap) : null
    const tweede = tijden.tweede === undefined ? o!.tweedeHelft : tijden.tweede.trim() ? leesTijd(tijden.tweede) : null
    const url = (tijden.url ?? o!.url).trim()
    if ((tijden.aftrap?.trim() && aftrap === null) || (tijden.tweede?.trim() && tweede === null)) return actie.setFout('Schrijf de tijd als minuten:seconden, bv. 1:35.')
    if (!geldigeLink(url)) return actie.setFout('De link moet met https:// beginnen.')
    void actie.voer(async () => {
      await s.repo.wijzig('video', o!.id, { Aftrap: aftrap ?? '', TweedeHelft: tweede ?? '', Url: url })
      setTijden({})
      herlaad()
      return 'Opname bijgewerkt.'
    })
  }
  function voegToe() {
    const tijd = leesTijd(nieuw.tijd)
    if (tijd === null) return actie.setFout('Geef de tijd in de opname als minuten:seconden, bv. 23:15.')
    if (nieuw.clip.trim() && !geldigeLink(nieuw.clip)) return actie.setFout('De clip-link moet met https:// beginnen.')
    void bewaarMomenten([...o!.momenten, { id: nieuwMomentId(o!.momenten), tijd, tag: nieuw.tag, spelers: nieuw.spelers, notitie: nieuw.notitie.trim(), clip: nieuw.clip.trim(), bron: '', door: s.email }], 'Moment toegevoegd.').then(() => setNieuw({ ...leeg, tag: nieuw.tag }))
  }
  function overnemen() {
    let lijst = [...o!.momenten]
    for (const m of voorstellen) lijst = [...lijst, { ...m, id: nieuwMomentId(lijst) }]
    void bewaarMomenten(lijst, `${voorstellen.length} momenten uit de wedstrijdfiche overgenomen.`)
  }
  function verwijderMoment(m: Moment) {
    if (!window.confirm(`Moment op ${tijdTekst(m.tijd)} verwijderen?`)) return
    void bewaarMomenten(o!.momenten.filter((x) => x.id !== m.id), 'Moment verwijderd.')
  }

  const zichtbaar = o.momenten.filter((m) => (!filterTag || m.tag === filterTag) && (!filterSpeler || m.spelers.includes(filterSpeler)))
  const inMomenten = [...new Set(o.momenten.flatMap((m) => m.spelers))]

  return (
    <Vereist ok={s.heeftErgens('video')}>
      <Link to="/video" className="text-sm text-gedempt hover:text-rood">← Video</Link>
      <div className="mt-1 mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-kop text-4xl leading-none font-extrabold md:text-[44px]">{o.titel}</h1>
          <p className="mt-1.5 text-sm text-gedempt">{team?.naam} · {datumNl(o.datum)}{fiche?.scoreVoor !== null && fiche?.scoreVoor !== undefined && ` · ${fiche.scoreVoor}-${fiche.scoreTegen}`}{fiche && <> · <Link to={`/wedstrijden/${o.activiteitId}`} className="text-rood hover:underline">wedstrijdfiche</Link></>}</p>
        </div>
        <VeoKnop url={o.url} />
      </div>
      <Melding ok={actie.ok} fout={actie.fout} />

      <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-4">
          {mag && (
            <Kaart className="space-y-3" aria-label="Nieuw moment">
              <h2 className="font-semibold">Moment markeren</h2>
              <p className="text-xs text-gedempt">Kijk in VEO en noteer het tijdstip dat VEO toont.</p>
              <div className="grid gap-3 sm:grid-cols-[110px_1fr]">
                <div><label className="label" htmlFor="m-tijd">Tijd</label><input id="m-tijd" inputMode="numeric" placeholder="23:15" className="veld" value={nieuw.tijd} onChange={(e) => setNieuw({ ...nieuw, tijd: e.target.value })} /></div>
                <div><label className="label" htmlFor="m-notitie">Notitie</label><input id="m-notitie" className="veld" value={nieuw.notitie} onChange={(e) => setNieuw({ ...nieuw, notitie: e.target.value })} /></div>
              </div>
              <div>
                <span className="label">Tag</span>
                <div role="radiogroup" aria-label="Tag" className="flex flex-wrap gap-1.5">
                  {TAGS.map((t) => (
                    <button key={t} type="button" role="radio" aria-checked={nieuw.tag === t} onClick={() => setNieuw({ ...nieuw, tag: t })}
                      className={cn('rounded-full border px-2.5 py-1 text-xs font-semibold', nieuw.tag === t ? 'border-inkt bg-inkt text-white' : 'border-rand bg-kaart hover:border-inkt')}>{hoofdletter(t)}</button>
                  ))}
                </div>
              </div>
              <div>
                <span className="label">Spelers</span>
                <div role="group" aria-label="Spelers in dit moment" className="flex flex-wrap gap-1.5">
                  {spelers.map((p) => {
                    const aan = nieuw.spelers.includes(p.id)
                    return (
                      <button key={p.id} type="button" aria-pressed={aan} onClick={() => setNieuw({ ...nieuw, spelers: aan ? nieuw.spelers.filter((x) => x !== p.id) : [...nieuw.spelers, p.id] })}
                        className={cn('rounded-full border px-2.5 py-1 text-xs font-semibold', aan ? 'border-rood bg-rood text-white' : 'border-rand bg-kaart hover:border-inkt')}>{zonderFictief(volledigeNaam(p))}</button>
                    )
                  })}
                </div>
              </div>
              <div><label className="label" htmlFor="m-clip">Link naar een clip in VEO (optioneel)</label><input id="m-clip" placeholder="https://..." className="veld" value={nieuw.clip} onChange={(e) => setNieuw({ ...nieuw, clip: e.target.value })} /></div>
              <Knop onClick={voegToe} disabled={actie.bezig}>Moment toevoegen</Knop>
            </Kaart>
          )}
          <Kaart className="space-y-3" aria-label="Opname">
            <h2 className="font-semibold">Opname</h2>
            <p className="text-xs text-gedempt">Met het tijdstip van de aftrap en van de tweede helft in de opname zet de app de doelpunten en kaarten uit de wedstrijdfiche op het juiste moment.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label" htmlFor="o-aftrap">Aftrap in de opname</label><input id="o-aftrap" placeholder="1:35" className="veld" disabled={!mag} value={tijden.aftrap ?? tijdTekst(o.aftrap)} onChange={(e) => setTijden({ ...tijden, aftrap: e.target.value })} /></div>
              <div><label className="label" htmlFor="o-tweede">Start tweede helft</label><input id="o-tweede" placeholder="38:00" className="veld" disabled={!mag} value={tijden.tweede ?? tijdTekst(o.tweedeHelft)} onChange={(e) => setTijden({ ...tijden, tweede: e.target.value })} /></div>
            </div>
            <div><label className="label" htmlFor="o-url">Link naar de opname</label><input id="o-url" className="veld" disabled={!mag} value={tijden.url ?? o.url} onChange={(e) => setTijden({ ...tijden, url: e.target.value })} /></div>
            {mag && <Knop variant="secundair" onClick={bewaarTijden} disabled={actie.bezig || !Object.keys(tijden).length}>Opname opslaan</Knop>}
            {mag && fiche && (
              o.aftrap === null ? <p className="text-sm text-gedempt">Vul de aftrap in om de momenten uit de wedstrijdfiche over te nemen.</p>
                : voorstellen.length > 0 && <Knop onClick={overnemen} disabled={actie.bezig}>Uit de wedstrijdfiche overnemen ({voorstellen.length})</Knop>
            )}
            {magVerwijderen && (
              <Knop variant="stil" className="px-0!" onClick={() => { if (window.confirm('De koppeling met deze opname en alle momenten verwijderen? De beelden in VEO blijven bestaan.')) void actie.voer(async () => { await s.repo.verwijder('video', o.id, o.titel); history.back() }) }}>Koppeling verwijderen</Knop>
            )}
          </Kaart>
        </div>

        <Kaart className="p-0 md:p-0" aria-label="Momenten">
          <div className="flex flex-wrap items-center gap-2 px-5 pt-5 md:px-6">
            <h2 className="mr-auto font-semibold">Momenten ({o.momenten.length})</h2>
            <select aria-label="Filter tag" className="veld" style={{ width: 150 }} value={filterTag} onChange={(e) => setFilterTag(e.target.value as Tag | '')}>
              <option value="">Alle tags</option>
              {perTag(o.momenten).map(([t, n]) => <option key={t} value={t}>{t} ({n})</option>)}
            </select>
            <select aria-label="Filter speler" className="veld" style={{ width: 170 }} value={filterSpeler} onChange={(e) => setFilterSpeler(e.target.value)}>
              <option value="">Alle spelers</option>
              {inMomenten.map((p) => <option key={p} value={p}>{hoofdletter(String(naam(data, p)))}</option>)}
            </select>
          </div>
          {zichtbaar.length === 0 ? <p className="p-5 text-sm text-gedempt">Geen momenten.</p> : (
            <ol className="mt-2 divide-y divide-rand" aria-label="Lijst momenten">
              {zichtbaar.map((m) => (
                <li key={m.id} className="flex gap-3 px-5 py-3 md:px-6">
                  <span className="w-16 shrink-0 font-mono text-sm font-bold">{tijdTekst(m.tijd)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <Badge kleur={m.tag === 'werkpunt' || m.tag === 'balverlies' || m.tag.includes('tegen') ? 'rood' : m.tag === 'goed voorbeeld' || m.tag === 'doelpunt' ? 'groen' : 'grijs'}>{m.tag}</Badge>
                      {m.spelers.length > 0 && <span className="text-sm font-semibold">{m.spelers.map((p) => naam(data, p)).join(', ')}</span>}
                    </span>
                    {m.notitie && <span className="mt-1 block text-sm">{m.notitie}</span>}
                    <span className="mt-1 flex flex-wrap gap-3 text-xs text-gedempt">
                      {m.clip ? <a href={m.clip} target="_blank" rel="noopener noreferrer" className="font-semibold text-rood hover:underline">clip ↗</a> : <span>in VEO naar {tijdTekst(m.tijd)}</span>}
                      {m.bron && <span>uit de wedstrijdfiche</span>}
                      {mag && <button type="button" className="hover:text-rood" onClick={() => verwijderMoment(m)}>verwijderen</button>}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Kaart>
      </div>
    </Vereist>
  )
}

/** Videomomenten van één speler, voor het spelersdossier */
export function VideoMomentenSpeler({ persoonId }: { persoonId: string }) {
  const s = useSessie()
  const { data } = useLaden(() => s.repo.lijst('video', map.opname), [s])
  if (!data) return null
  const lijst = data
    .filter((o) => s.heeft('video', 'B', o.teamId))
    .sort((a, b) => b.datum.localeCompare(a.datum))
    .flatMap((o) => o.momenten.filter((m) => m.spelers.includes(persoonId)).map((m) => ({ o, m })))
    .slice(0, 8)
  if (!lijst.length) return null
  return (
    <Kaart className="mt-4" aria-label="Videomomenten">
      <h2 className="mb-2 font-semibold">Videomomenten</h2>
      <ul className="space-y-1.5 text-sm">
        {lijst.map(({ o, m }) => (
          <li key={`${o.id}-${m.id}`} className="flex flex-wrap items-baseline gap-2">
            <Link to={`/video/${o.id}`} className="font-semibold hover:text-rood">{datumNl(o.datum)} · {o.titel}</Link>
            <span className="font-mono text-xs">{tijdTekst(m.tijd)}</span>
            <Badge>{m.tag}</Badge>
            {m.notitie && <span className="text-gedempt">{m.notitie}</span>}
          </li>
        ))}
      </ul>
    </Kaart>
  )
}
