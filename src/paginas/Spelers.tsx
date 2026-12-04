import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useSessie } from '../sessie'
import { map, volledigeNaam, type Persoon } from '../data/repo'
import { BeschikbaarheidBadge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, datumNl, useActie, useLaden } from '../ui'

type Rij = { persoon: Persoon; teamId: string; team: string; rugnummer: number | null; beschikbaarheid: string | null }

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
      if (!team || !persoon || persoon.gearchiveerd || (x.tot && x.tot < new Date().toISOString().slice(0, 10))) continue
      if (!s.heeft('spelers', 'B', team.id)) continue
      rijen.push({ persoon, teamId: team.id, team: team.naam, rugnummer: x.rugnummer, beschikbaarheid: besch.get(persoon.id) ?? null })
    }
    return rijen.sort(
      (a, b) => a.team.localeCompare(b.team) || (a.rugnummer ?? 99) - (b.rugnummer ?? 99) || a.persoon.achternaam.localeCompare(b.persoon.achternaam),
    )
  }, [s])
}

export function Spelers() {
  const s = useSessie()
  const { data, fout } = useSpelers()
  const [team, setTeam] = useState('')
  const [zoek, setZoek] = useState('')
  const alle = data ?? []
  const teams = Array.from(new Map(alle.map((r) => [r.teamId, r.team])).entries())
  const lijst = alle.filter(
    (r) => (!team || r.teamId === team) && (!zoek || volledigeNaam(r.persoon).toLowerCase().includes(zoek.toLowerCase())),
  )

  return (
    <Vereist ok={s.heeftErgens('spelers')}>
      <PaginaKop titel="Spelers" uitleg={`Seizoen ${s.actiefSeizoen?.naam ?? '-'}. U ziet de spelers van de teams waarvoor u bevoegd bent.`} />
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
              </tr>
            </thead>
            <tbody>
              {lijst.map((r) => (
                <tr key={r.persoon.id + r.teamId}>
                  <td className="whitespace-nowrap">{r.team}</td>
                  <td>{r.rugnummer ?? ''}</td>
                  <td>
                    <Link to={`/spelers/${r.persoon.id}`} className="font-medium hover:text-rood">
                      {r.persoon.achternaam}, {r.persoon.voornaam}
                    </Link>
                  </td>
                  <td className="hidden sm:table-cell">{datumNl(r.persoon.geboortedatum)}</td>
                  <td><BeschikbaarheidBadge waarde={r.beschikbaarheid} /></td>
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
    const [ps, st, bs] = await Promise.all([
      s.repo.lijst('personen', map.persoon),
      s.repo.lijst('spelerTeams', map.spelerTeam),
      s.repo.lijst('beschikbaarheid', map.beschikbaarheid),
    ])
    const persoon = ps.find((p) => p.id === id) ?? null
    const historiek = st.filter((x) => x.persoonId === id).sort((a, b) => b.van.localeCompare(a.van))
    return { persoon, historiek, beschikbaarheid: bs.find((b) => b.persoonId === id) ?? null }
  }, [s, id])

  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const { persoon, historiek, beschikbaarheid } = data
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
          <p className="mt-2 text-xs text-gedempt">Het medisch team beheert deze status. Diagnoses staan op een aparte, afgeschermde site.</p>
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
          {s.heeftErgens('medisch') && (
            <Link to={`/medisch?speler=${persoon.id}`} className="mt-5 inline-block text-sm font-medium text-rood hover:underline">
              Medisch dossier openen
            </Link>
          )}
        </Kaart>
      </div>
    </>
  )
}
