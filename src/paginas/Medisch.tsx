import { useSearchParams } from 'react-router-dom'
import { useSessie } from '../sessie'
import { map, volledigeNaam } from '../data/repo'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, datumNl, useActie, useLaden, vandaag } from '../ui'

// Medische opvolging. De blessures staan in een APARTE, afgeschermde map
// (Medisch) waar enkel het medisch team toegang toe heeft. Trainers zien
// enkel RO_Beschikbaarheid in de map Gegevens (status, geen diagnose).
export function Medisch() {
  const s = useSessie()
  const [sp] = useSearchParams()
  const speler = sp.get('speler') ?? ''
  const actie = useActie()

  const { data, fout, herlaad } = useLaden(async () => {
    const [blessures, personen, spelerTeams] = await Promise.all([
      s.repo.lijst('blessures', map.blessure),
      s.repo.lijst('personen', map.persoon),
      s.repo.lijst('spelerTeams', map.spelerTeam),
    ])
    if (speler) await s.repo.logLezing('blessures', speler, 'medisch dossier geopend')
    const spelerIds = new Set(spelerTeams.filter((x) => !x.tot).map((x) => x.persoonId))
    return { blessures, personen, spelerIds }
  }, [s, speler])

  const naam = new Map((data?.personen ?? []).map((p) => [p.id, volledigeNaam(p)]))
  const lijst = (data?.blessures ?? [])
    .filter((b) => !speler || b.persoonId === speler)
    .sort((a, b) => b.start.localeCompare(a.start))

  // Beschikbaarheid afleiden uit de open blessures van een speler
  async function zetBeschikbaarheid(persoonId: string) {
    const blessures = (await s.repo.lijst('blessures', map.blessure)).filter((b) => b.persoonId === persoonId)
    const open = blessures.filter((b) => b.status !== 'hersteld')
    const status = open.some((b) => b.status === 'geblesseerd')
      ? 'niet beschikbaar'
      : open.length
        ? 'beperkt beschikbaar'
        : 'beschikbaar'
    const tot = open.map((b) => b.verwachtHerstel).sort().at(-1) ?? ''
    const bestaand = (await s.repo.lijst('beschikbaarheid', map.beschikbaarheid)).find((b) => b.persoonId === persoonId)
    if (bestaand) await s.repo.wijzig('beschikbaarheid', bestaand.id, { Status: status, Tot: tot })
    else await s.repo.maak('beschikbaarheid', { Title: persoonId, PersoonId: persoonId, Status: status, Tot: tot })
  }

  function nieuw(form: FormData) {
    void actie.voer(async () => {
      const persoonId = String(form.get('persoon'))
      await s.repo.maak('blessures', {
        Title: String(form.get('omschrijving')),
        PersoonId: persoonId,
        Start: String(form.get('start')),
        VerwachtHerstel: String(form.get('herstel') ?? ''),
        Status: String(form.get('status')),
      })
      await zetBeschikbaarheid(persoonId)
      herlaad()
      return 'Registratie opgeslagen; beschikbaarheid bijgewerkt.'
    })
  }

  function status(id: string, persoonId: string, nieuweStatus: string) {
    void actie.voer(async () => {
      await s.repo.wijzig('blessures', id, { Status: nieuweStatus })
      await zetBeschikbaarheid(persoonId)
      herlaad()
      return 'Status bijgewerkt.'
    })
  }

  const spelers = (data?.personen ?? []).filter((p) => !p.gearchiveerd && data!.spelerIds.has(p.id)).sort((a, b) => a.achternaam.localeCompare(b.achternaam))
  const magSchrijven = s.heeft('medisch', 'A')

  return (
    <Vereist ok={s.heeftErgens('medisch')}>
      <PaginaKop titel="Medische opvolging" uitleg="Vertrouwelijk. Staat in een afgeschermde map in SharePoint; elke inzage van een dossier wordt gelogd." />
      <Melding ok={actie.ok} fout={actie.fout} />
      {fout ? (
        <p className="text-sm text-rood">Geen toegang tot de medische map: {fout}</p>
      ) : !data ? (
        <Laden />
      ) : (
        <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
          <Kaart className="overflow-x-auto p-0">
            {speler && (
              <div className="border-b border-rand px-4 py-2 text-sm">
                Dossier van <strong>{naam.get(speler)}</strong> · <a href="#/medisch" className="text-rood">alle spelers</a>
              </div>
            )}
            <table className="tabel">
              <thead>
                <tr><th>Speler</th><th>Omschrijving</th><th>Start</th><th>Verwacht herstel</th><th>Status</th></tr>
              </thead>
              <tbody>
                {lijst.map((b) => (
                  <tr key={b.id}>
                    <td>{naam.get(b.persoonId) ?? '?'}</td>
                    <td>{b.omschrijving}</td>
                    <td>{datumNl(b.start)}</td>
                    <td>{datumNl(b.verwachtHerstel)}</td>
                    <td>
                      {magSchrijven ? (
                        <select
                          aria-label="Status"
                          value={b.status}
                          onChange={(e) => status(b.id, b.persoonId, e.target.value)}
                          className="veld py-1"
                        >
                          <option value="geblesseerd">geblesseerd</option>
                          <option value="beperkt">beperkt</option>
                          <option value="hersteld">hersteld</option>
                        </select>
                      ) : (
                        <Badge kleur={b.status === 'hersteld' ? 'groen' : 'rood'}>{b.status}</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {lijst.length === 0 && <p className="p-5 text-sm text-gedempt">Geen registraties.</p>}
          </Kaart>
          {magSchrijven && (
            <Kaart className="h-fit">
              <h2 className="mb-3 font-semibold">Nieuwe registratie</h2>
              <form action={nieuw} className="space-y-3">
                <div>
                  <label className="label" htmlFor="persoon">Speler</label>
                  <select id="persoon" name="persoon" required defaultValue={speler} className="veld">
                    <option value="" disabled>Kies...</option>
                    {spelers.map((p) => <option key={p.id} value={p.id}>{p.achternaam}, {p.voornaam}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="omschrijving">Omschrijving</label>
                  <input id="omschrijving" name="omschrijving" required className="veld" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label" htmlFor="start">Start</label>
                    <input id="start" name="start" type="date" required defaultValue={vandaag()} className="veld" />
                  </div>
                  <div>
                    <label className="label" htmlFor="herstel">Verwacht herstel</label>
                    <input id="herstel" name="herstel" type="date" className="veld" />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="status">Status</label>
                  <select id="status" name="status" className="veld">
                    <option value="geblesseerd">geblesseerd (niet beschikbaar)</option>
                    <option value="beperkt">beperkt beschikbaar</option>
                  </select>
                </div>
                <Knop type="submit" disabled={actie.bezig} className="w-full">Opslaan</Knop>
              </form>
            </Kaart>
          )}
        </div>
      )}
    </Vereist>
  )
}
