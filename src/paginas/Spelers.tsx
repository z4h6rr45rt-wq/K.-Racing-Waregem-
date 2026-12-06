import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useSessie } from '../sessie'
import { map, volledigeNaam, type Persoon } from '../data/repo'
import { leesDatum } from '../data/importcontrole'
import { magZien as magEvalZien } from '../data/evaluaties'
import { StatusBadge } from './evaluaties/Evaluaties'
import { VideoMomentenSpeler } from './video/Video'
import { BeschikbaarheidBadge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, datumNl, useActie, useLaden, vandaag } from '../ui'

type Rij = {
  persoon: Persoon
  stId: string
  teamId: string
  team: string
  rugnummer: number | null
  beschikbaarheid: string | null
}

// Spelers van het actieve seizoen, gefilterd op de teams waarvoor de gebruiker recht heeft.
function useSpelers() {
  const s = useSessie()
  return useLaden(async () => {
    const [st, ps, bs] = await Promise.all([
      s.repo.lijst('spelerTeams', map.spelerTeam),
      s.repo.lijst('personen', map.persoon),
      s.repo.lijst('beschikbaarheid', map.beschikbaarheid),
    ])
    const personen = new Map(ps.map((p) => [p.id, p]))
    const besch = new Map(bs.map((b) => [b.persoonId, b.status]))
    const teams = new Map(s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id).map((t) => [t.id, t]))
    const rijen: Rij[] = []
    for (const x of st) {
      const team = teams.get(x.teamId)
      const persoon = personen.get(x.persoonId)
      if (!team || !persoon || persoon.gearchiveerd || (x.tot && x.tot <= vandaag())) continue
      if (!s.heeft('spelers', 'B', team.id)) continue
      rijen.push({ persoon, stId: x.id, teamId: team.id, team: team.naam, rugnummer: x.rugnummer, beschikbaarheid: besch.get(persoon.id) ?? null })
    }
    return {
      rijen: rijen.sort(
        (a, b) => a.team.localeCompare(b.team) || (a.rugnummer ?? 99) - (b.rugnummer ?? 99) || a.persoon.achternaam.localeCompare(b.persoon.achternaam),
      ),
      personen: ps,
      spelerTeams: st,
      beschikbaarheid: bs,
    }
  }, [s])
}

export function Spelers() {
  const s = useSessie()
  const actie = useActie()
  const { data, fout, herlaad } = useSpelers()
  const [params] = useSearchParams()
  const [team, setTeam] = useState(params.get('team') ?? '')
  const [zoek, setZoek] = useState('')
  const [nieuw, setNieuw] = useState(false)
  const [weg, setWeg] = useState<Rij | null>(null)
  const alle = data?.rijen ?? []
  const teams = Array.from(new Map(alle.map((r) => [r.teamId, r.team])).entries())
  const lijst = alle.filter(
    (r) => (!team || r.teamId === team) && (!zoek || volledigeNaam(r.persoon).toLowerCase().includes(zoek.toLowerCase())),
  )
  // Toevoegen kan in de teams van het actieve seizoen waarvoor de gebruiker "Aanmaken" heeft
  const aanmaakTeams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && t.actief && s.heeft('spelers', 'A', t.id))
  const magUitTeam = (r: Rij) => s.heeft('spelers', 'W', r.teamId)
  const magVerwijderen = (r: Rij) => s.heeft('spelers', 'V', r.teamId)
  const acties = alle.some((r) => magUitTeam(r) || magVerwijderen(r))

  function toevoegen(form: FormData) {
    void actie.voer(async () => {
      const v = (k: string) => String(form.get(k) ?? '').trim()
      const geboorte = leesDatum(v('geboortedatum'))
      if (!v('voornaam') || !v('achternaam')) throw new Error('Voornaam en achternaam zijn verplicht.')
      if (geboorte === null || geboorte === 'ongeldig' || geboorte > vandaag()) throw new Error('Geef een geldige geboortedatum.')
      const teamId = v('team')
      if (!aanmaakTeams.some((t) => t.id === teamId)) throw new Error('Kies een team waarvoor u spelers mag toevoegen.')
      const bestaat = data!.personen.find(
        (p) =>
          !p.gearchiveerd &&
          p.voornaam.toLowerCase() === v('voornaam').toLowerCase() &&
          p.achternaam.toLowerCase() === v('achternaam').toLowerCase() &&
          p.geboortedatum === geboorte,
      )
      if (bestaat) throw new Error(`${volledigeNaam(bestaat)} (${datumNl(geboorte)}) bestaat al.`)
      const rug = v('rugnummer')
      if (rug && alle.some((r) => r.teamId === teamId && r.rugnummer === Number(rug)))
        throw new Error(`Rugnummer ${rug} is al in gebruik in dit team.`)
      const p = await s.repo.maak('personen', {
        Title: `${v('voornaam')} ${v('achternaam')}`,
        Voornaam: v('voornaam'),
        Achternaam: v('achternaam'),
        Geboortedatum: geboorte,
        Telefoon: v('telefoon'),
        Gearchiveerd: false,
      })
      await s.repo.maak('spelerTeams', {
        Title: p.id,
        PersoonId: p.id,
        TeamId: teamId,
        Van: vandaag(),
        Rugnummer: rug ? Number(rug) : null,
      })
      setNieuw(false)
      herlaad()
      return `${v('voornaam')} ${v('achternaam')} toegevoegd aan ${s.teams.find((t) => t.id === teamId)?.naam}.`
    })
  }

  // Uit het team halen: de koppeling krijgt een einddatum; de historiek blijft
  function uitTeam(r: Rij) {
    void actie.voer(async () => {
      await s.repo.wijzig('spelerTeams', r.stId, { Tot: vandaag() })
      setWeg(null)
      herlaad()
      return `${volledigeNaam(r.persoon)} is uit ${r.team} gehaald (historiek bewaard).`
    })
  }

  // Definitief: persoon, teamhistoriek en beschikbaarheid verwijderen
  function definitief(r: Rij) {
    void actie.voer(async () => {
      const id = r.persoon.id
      const koppelingen = data!.spelerTeams.filter((x) => x.persoonId === id)
      if (koppelingen.some((x) => !s.heeft('spelers', 'V', x.teamId)))
        throw new Error('Deze speler zit ook in een team waarvoor u geen recht Verwijderen heeft.')
      for (const x of koppelingen) await s.repo.verwijder('spelerTeams', x.id, `teamkoppeling van ${volledigeNaam(r.persoon)}`)
      for (const b of data!.beschikbaarheid.filter((x) => x.persoonId === id))
        await s.repo.verwijder('beschikbaarheid', b.id, `beschikbaarheid van ${volledigeNaam(r.persoon)}`)
      await s.repo.verwijder('personen', id, volledigeNaam(r.persoon))
      setWeg(null)
      herlaad()
      return `${volledigeNaam(r.persoon)} is definitief verwijderd.`
    })
  }

  return (
    <Vereist ok={s.heeftErgens('spelers')}>
      <PaginaKop titel="Spelers" uitleg={`Seizoen ${s.actiefSeizoen?.naam ?? '-'}. U ziet de spelers van de teams waarvoor u bevoegd bent.`}>
        {aanmaakTeams.length > 0 && !nieuw && <Knop onClick={() => setNieuw(true)}>Nieuwe speler</Knop>}
      </PaginaKop>
      <Melding ok={actie.ok} fout={actie.fout} />

      {nieuw && (
        <Kaart className="mb-4 border-geel">
          <h2 className="mb-3 font-semibold">Nieuwe speler</h2>
          <form
            onSubmit={(e) => {
              // Geen form action: die maakt het formulier leeg, ook bij een foutmelding
              e.preventDefault()
              toevoegen(new FormData(e.currentTarget))
            }}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
          >
            <div>
              <label className="label" htmlFor="n-voornaam">Voornaam</label>
              <input id="n-voornaam" name="voornaam" required className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="n-achternaam">Achternaam</label>
              <input id="n-achternaam" name="achternaam" required className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="n-geboortedatum">Geboortedatum</label>
              <input id="n-geboortedatum" name="geboortedatum" type="date" required max={vandaag()} className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="n-team">Team</label>
              <select id="n-team" name="team" required defaultValue={aanmaakTeams.some((t) => t.id === team) ? team : ''} className="veld">
                <option value="" disabled>Kies...</option>
                {aanmaakTeams.map((t) => <option key={t.id} value={t.id}>{t.naam}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="n-rugnummer">Rugnummer <span className="font-normal text-gedempt">(optioneel)</span></label>
              <input id="n-rugnummer" name="rugnummer" type="number" min={1} max={99} className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="n-telefoon">Telefoon <span className="font-normal text-gedempt">(optioneel)</span></label>
              <input id="n-telefoon" name="telefoon" type="tel" className="veld" />
            </div>
            <p className="text-xs text-gedempt sm:col-span-2 lg:col-span-3">Enkel fictieve gegevens tot de DPIA en de toestemmingen in orde zijn.</p>
            <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
              <Knop type="submit" disabled={actie.bezig}>Toevoegen</Knop>
              <Knop type="button" variant="secundair" onClick={() => setNieuw(false)}>Annuleren</Knop>
            </div>
          </form>
        </Kaart>
      )}

      {weg && (
        <Kaart role="dialog" aria-label="Speler verwijderen" className="mb-4 border-rood">
          <h2 className="mb-1 font-semibold">{volledigeNaam(weg.persoon)} verwijderen</h2>
          <p className="mb-3 text-sm text-gedempt">Kies wat er moet gebeuren.</p>
          <div className="flex flex-wrap gap-2">
            {magUitTeam(weg) && (
              <Knop variant="secundair" disabled={actie.bezig} onClick={() => uitTeam(weg)}>
                Uit {weg.team} halen (historiek blijft)
              </Knop>
            )}
            {magVerwijderen(weg) && (
              <Knop variant="gevaar" disabled={actie.bezig} onClick={() => definitief(weg)}>
                Definitief verwijderen (alle gegevens)
              </Knop>
            )}
            <Knop variant="stil" onClick={() => setWeg(null)}>Annuleren</Knop>
          </div>
          {magVerwijderen(weg) && (
            <p className="mt-3 text-xs text-gedempt">
              Definitief verwijdert de persoon, de teamhistoriek en de beschikbaarheid. Eventuele medische gegevens verwijdert het medisch team.
            </p>
          )}
        </Kaart>
      )}

      <Kaart className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor="team">Team</label>
          <select id="team" value={team} onChange={(e) => setTeam(e.target.value)} className="veld min-w-40">
            <option value="">Alle teams</option>
            {teams.map(([id, naam]) => <option key={id} value={id}>{naam}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="zoek">Naam</label>
          <input id="zoek" value={zoek} onChange={(e) => setZoek(e.target.value)} className="veld" placeholder="Zoeken..." />
        </div>
      </Kaart>
      <Kaart className="overflow-x-auto p-0">
        {fout ? (
          <p className="p-5 text-sm text-rood">Spelers konden niet geladen worden: {fout}</p>
        ) : !data ? (
          <div className="p-5"><Laden /></div>
        ) : lijst.length === 0 ? (
          <p className="p-5 text-sm text-gedempt">Geen spelers gevonden.</p>
        ) : (
          <table className="tabel">
            <thead>
              <tr>
                <th>Team</th>
                <th>Nr.</th>
                <th>Naam</th>
                <th className="hidden sm:table-cell">Geboortedatum</th>
                <th>Beschikbaarheid</th>
                {acties && <th />}
              </tr>
            </thead>
            <tbody>
              {lijst.map((r) => (
                <tr key={r.stId}>
                  <td className="whitespace-nowrap">{r.team}</td>
                  <td>{r.rugnummer ?? ''}</td>
                  <td>
                    <Link to={`/spelers/${r.persoon.id}`} className="font-medium hover:text-rood">
                      {r.persoon.achternaam}, {r.persoon.voornaam}
                    </Link>
                  </td>
                  <td className="hidden sm:table-cell">{datumNl(r.persoon.geboortedatum)}</td>
                  <td><BeschikbaarheidBadge waarde={r.beschikbaarheid} /></td>
                  {acties && (
                    <td className="text-right">
                      {(magUitTeam(r) || magVerwijderen(r)) && (
                        <Knop variant="stil" className="-my-2" aria-label={`${volledigeNaam(r.persoon)} verwijderen`} onClick={() => setWeg(r)}>
                          Verwijderen
                        </Knop>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Kaart>
      {data && <p className="mt-3 text-xs text-gedempt">{lijst.length} speler(s)</p>}
    </Vereist>
  )
}

export function SpelerDetail() {
  const { id = '' } = useParams()
  const s = useSessie()
  const actie = useActie()
  const { data, fout, herlaad } = useLaden(async () => {
    const evalAan = s.heeftErgens('evaluaties', 'B') || s.heeftErgens('evaluaties', 'A')
    const iopAan = s.heeftErgens('iop')
    const [ps, st, bs, ev, iops] = await Promise.all([
      s.repo.lijst('personen', map.persoon),
      s.repo.lijst('spelerTeams', map.spelerTeam),
      s.repo.lijst('beschikbaarheid', map.beschikbaarheid),
      evalAan ? s.repo.lijst('evaluaties', map.evaluatie).catch(() => []) : Promise.resolve([]),
      iopAan ? s.repo.lijst('iops', map.iop).catch(() => []) : Promise.resolve([]),
    ])
    const persoon = ps.find((p) => p.id === id) ?? null
    const historiek = st.filter((x) => x.persoonId === id).sort((a, b) => b.van.localeCompare(a.van))
    // Evaluaties die de gebruiker mag zien (assistenten: enkel de eigen)
    const evaluaties = ev
      .filter((e) => e.persoonId === id && magEvalZien(e, { heeft: (h) => s.heeft('evaluaties', h, e.teamId), email: s.email }))
      .sort((a, b) => b.datum.localeCompare(a.datum))
    const iop = iops.filter((x) => x.persoonId === id && s.heeft('iop', 'B', x.teamId)).sort((a, b) => b.seizoenId.localeCompare(a.seizoenId))[0] ?? null
    return { persoon, historiek, beschikbaarheid: bs.find((b) => b.persoonId === id) ?? null, evaluaties, iop }
  }, [s, id])

  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const { persoon, historiek, beschikbaarheid, evaluaties, iop } = data
  // Zichtbaar als de gebruiker een team van deze speler mag zien (of clubbreed)
  const teamIds = historiek.map((h) => h.teamId)
  const magZien = s.heeft('spelers', 'B') || s.heeft('clubadministratie') || teamIds.some((t) => s.heeft('spelers', 'B', t))
  const magWijzigen = s.heeft('spelers', 'W') || s.heeft('clubadministratie', 'W') || teamIds.some((t) => s.heeft('spelers', 'W', t))
  if (!persoon || !magZien) return <p className="text-sm text-rood">Speler niet gevonden of geen toegang.</p>
  const teamNaam = new Map(s.teams.map((t) => [t.id, t.naam]))

  function opslaan(form: FormData) {
    void actie.voer(async () => {
      const v = (k: string) => String(form.get(k) ?? '').trim()
      await s.repo.wijzig('personen', persoon!.id, {
        Title: `${v('voornaam')} ${v('achternaam')}`,
        Voornaam: v('voornaam'),
        Achternaam: v('achternaam'),
        Geboortedatum: v('geboortedatum'),
        Telefoon: v('telefoon'),
      })
      herlaad()
      return 'Gegevens opgeslagen.'
    })
  }

  return (
    <>
      <PaginaKop titel={volledigeNaam(persoon)} uitleg="Spelersdossier">
        <Link to="/spelers" className="text-sm text-gedempt hover:text-rood">← Alle spelers</Link>
      </PaginaKop>
      <Melding ok={actie.ok} fout={actie.fout} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Kaart>
          <h2 className="mb-3 font-semibold">Gegevens</h2>
          <form action={opslaan} className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="voornaam">Voornaam</label>
              <input id="voornaam" name="voornaam" defaultValue={persoon.voornaam} required disabled={!magWijzigen} className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="achternaam">Achternaam</label>
              <input id="achternaam" name="achternaam" defaultValue={persoon.achternaam} required disabled={!magWijzigen} className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="geboortedatum">Geboortedatum</label>
              <input id="geboortedatum" name="geboortedatum" type="date" defaultValue={persoon.geboortedatum} disabled={!magWijzigen} className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="telefoon">Telefoon</label>
              <input id="telefoon" name="telefoon" defaultValue={persoon.telefoon} disabled={!magWijzigen} className="veld" />
            </div>
            {magWijzigen && (
              <div className="sm:col-span-2">
                <Knop type="submit" disabled={actie.bezig}>Opslaan</Knop>
              </div>
            )}
          </form>
        </Kaart>
        <Kaart>
          <h2 className="mb-3 font-semibold">Beschikbaarheid</h2>
          <BeschikbaarheidBadge waarde={beschikbaarheid?.status} />
          {beschikbaarheid?.tot && <span className="ml-2 text-xs text-gedempt">tot {datumNl(beschikbaarheid.tot)}</span>}
          {beschikbaarheid?.beperking && beschikbaarheid.status !== 'beschikbaar' && <p className="mt-1 text-sm"><span className="text-gedempt">Beperking: </span>{beschikbaarheid.beperking}</p>}
          <p className="mt-2 text-xs text-gedempt">Het medisch team beheert deze status. Diagnoses staan in een aparte, afgeschermde map.</p>
          <h2 className="mb-2 mt-6 font-semibold">Teamhistoriek</h2>
          <ul className="space-y-1 text-sm">
            {historiek.map((h) => (
              <li key={h.id} className="flex justify-between gap-2">
                <span>
                  {teamNaam.get(h.teamId) ?? '?'}
                  {h.rugnummer ? ` · nr. ${h.rugnummer}` : ''}
                </span>
                <span className="text-gedempt">{datumNl(h.van)} – {h.tot ? datumNl(h.tot) : 'nu'}</span>
              </li>
            ))}
          </ul>
          {evaluaties.length > 0 && (
            <>
              <h2 className="mb-2 mt-6 font-semibold">Evaluaties</h2>
              <ul className="space-y-1 text-sm" aria-label="Evaluaties van de speler">
                {evaluaties.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-2">
                    <Link to={`/evaluaties/${e.id}`} className="hover:text-rood">{e.periode}</Link>
                    <span className="flex items-center gap-2 text-gedempt">{datumNl(e.datum)} <StatusBadge status={e.status} /></span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {s.heeftErgens('performance') && historiek.some((h) => s.heeft('performance', 'B', h.teamId)) && (
            <Link to={`/performance/speler/${historiek.find((h) => s.heeft('performance', 'B', h.teamId))!.teamId}/${persoon.id}`} className="mt-5 mr-4 inline-block text-sm font-medium text-rood hover:underline">
              Testresultaten en belasting
            </Link>
          )}
          {iop && (
            <Link to={`/iop/${iop.id}`} className="mt-5 mr-4 inline-block text-sm font-medium text-rood hover:underline">
              POP/PAP openen ({iop.doelen.filter((d) => d.status === 'bereikt').length}/{iop.doelen.length} doelen bereikt)
            </Link>
          )}
          {s.heeftErgens('medisch') && (
            <Link to={`/medisch?speler=${persoon.id}`} className="mt-5 inline-block text-sm font-medium text-rood hover:underline">
              Medisch dossier openen
            </Link>
          )}
        </Kaart>
      </div>
      {s.heeftErgens('video') && <VideoMomentenSpeler persoonId={persoon.id} />}
    </>
  )
}
