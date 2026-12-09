import Papa from 'papaparse'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map, type ImportBatch } from '../../data/repo'
import { controleer, kolomnaam } from '../../data/importcontrole'
import { Badge, Kaart, Knop, Laden, Melding, Vereist, tijdNl, useActie, useLaden } from '../../ui'
import { useAdminRechten } from './Layout'

const MAX_RIJEN = 300
const SJABLOON = 'voornaam;achternaam;geboortedatum;email;telefoon;team\nJan;Voorbeeld;;;;U12 A\n'

function statusKleur(st: string) {
  return st === 'toegepast' ? 'groen' : st === 'voorbeeld' ? 'geel' : st === 'onvolledig' ? 'rood' : 'grijs'
}

export function Import() {
  const s = useSessie()
  const r = useAdminRechten()
  const actie = useActie()
  const navigate = useNavigate()
  const { data: imports } = useLaden(
    async () => (await s.repo.lijst('imports', map.importBatch)).sort((a, b) => b.aangemaakt.localeCompare(a.aangemaakt)),
    [s],
  )

  function bestand(f: File) {
    void actie.voer(async () => {
      const tekst = await f.text()
      const res = Papa.parse<Record<string, string>>(tekst, {
        header: true,
        skipEmptyLines: 'greedy',
        transformHeader: kolomnaam,
      })
      if (!res.meta.fields?.includes('voornaam') || !res.meta.fields.includes('achternaam'))
        throw new Error('Kolommen voornaam en achternaam niet gevonden. Gebruik het sjabloon.')
      if (res.data.length === 0) throw new Error('Het bestand bevat geen rijen.')
      if (res.data.length > MAX_RIJEN) throw new Error(`Maximaal ${MAX_RIJEN} rijen per import. Splits het bestand.`)
      const personen = await s.repo.lijst('personen', map.persoon)
      const teams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && t.actief)
      const rijen = controleer(res.data, personen, teams)
      const id = await s.repo.importOpslaan(f.name, rijen)
      navigate(`/admin/import/${id}`)
    })
  }

  return (
    <Vereist ok={r.clubSchrijven}>
      <Melding fout={actie.fout} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Kaart>
          <h2 className="mb-2 font-semibold">Spelers importeren</h2>
          <p className="mb-4 text-sm text-gedempt">
            CSV-bestand (scheiding ; of ,) met kolommen voornaam, achternaam, geboortedatum, email, telefoon, team (enkel voornaam en achternaam zijn verplicht; laat de geboortedatum liever leeg zolang de privacyafspraken niet rond zijn). U krijgt eerst
            een voorbeeld met controle; pas daarna wordt er iets aangemaakt. Enkel fictieve gegevens tot de DPIA rond is.
          </p>
          <label className="label" htmlFor="csv">CSV-bestand</label>
          <input
            id="csv"
            type="file"
            accept=".csv,text/csv"
            disabled={actie.bezig}
            onChange={(e) => e.target.files?.[0] && bestand(e.target.files[0])}
            className="veld"
          />
          <a
            className="mt-3 inline-block text-sm text-rood hover:underline"
            href={`data:text/csv;charset=utf-8,${encodeURIComponent(SJABLOON)}`}
            download="racone-import-sjabloon.csv"
          >
            Sjabloon downloaden
          </a>
          {actie.bezig && <p className="mt-2 text-sm text-gedempt">Controleren...</p>}
        </Kaart>
        <Kaart className="overflow-x-auto p-0">
          <h2 className="px-4 pt-4 font-semibold">Eerdere imports</h2>
          {!imports ? (
            <div className="p-4"><Laden /></div>
          ) : imports.length === 0 ? (
            <p className="p-4 text-sm text-gedempt">Nog geen imports.</p>
          ) : (
            <table className="tabel">
              <tbody>
                {imports.map((i) => (
                  <tr key={i.id}>
                    <td><Link to={i.id} className="font-medium hover:text-rood">{i.bestandsnaam}</Link></td>
                    <td className="text-gedempt">{tijdNl(i.aangemaakt)}</td>
                    <td>{i.aantal} rijen</td>
                    <td><Badge kleur={statusKleur(i.status)}>{i.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Kaart>
      </div>
    </Vereist>
  )
}

export function ImportDetail() {
  const { id = '' } = useParams()
  const s = useSessie()
  const r = useAdminRechten()
  const actie = useActie()
  const { data: batch, fout, herlaad } = useLaden(
    async () => (await s.repo.lijst('imports', map.importBatch)).find((i) => i.id === id) ?? false,
    [s, id],
  )

  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (batch === null) return <Laden />
  if (!batch) return <p className="text-sm text-rood">Import niet gevonden.</p>
  const fouten = batch.rijen.filter((x) => x.fouten.length).length

  function toepassen() {
    void actie.voer(async () => {
      try {
        const n = await s.repo.importToepassen((batch as ImportBatch))
        return `${n} spelers aangemaakt.`
      } finally {
        herlaad()
      }
    })
  }

  function terugdraaien() {
    if (!window.confirm('Alle spelers uit deze import verwijderen?')) return
    void actie.voer(async () => {
      const n = await s.repo.importTerugdraaien((batch as ImportBatch).id)
      herlaad()
      return `Import teruggedraaid: ${n} personen verwijderd.`
    })
  }

  return (
    <Vereist ok={r.clubSchrijven}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/admin/import" className="text-sm text-gedempt hover:text-rood">← Import</Link>
          <h2 className="text-xl font-bold">{batch.bestandsnaam}</h2>
          <p className="text-sm text-gedempt">
            {batch.aantal} rijen · {fouten} met fouten · <Badge kleur={statusKleur(batch.status)}>{batch.status}</Badge>
          </p>
        </div>
        <div className="flex gap-2">
          {batch.status === 'voorbeeld' && (
            <Knop onClick={toepassen} disabled={actie.bezig || fouten > 0}>Import toepassen</Knop>
          )}
          {['toegepast', 'onvolledig'].includes(batch.status) && (
            <Knop variant="gevaar" onClick={terugdraaien} disabled={actie.bezig}>Terugdraaien</Knop>
          )}
        </div>
      </div>
      <Melding ok={actie.ok} fout={actie.fout} />
      {fouten > 0 && batch.status === 'voorbeeld' && (
        <Melding fout={`Er zijn ${fouten} rij(en) met fouten. Pas het bestand aan en laad het opnieuw op.`} />
      )}
      <Kaart className="overflow-x-auto p-0">
        <table className="tabel">
          <thead>
            <tr><th>Rij</th><th>Voornaam</th><th>Achternaam</th><th>Geboortedatum</th><th>E-mail</th><th>Team</th><th>Controle</th></tr>
          </thead>
          <tbody>
            {batch.rijen.map((x) => (
              <tr key={x.rij} className={x.fouten.length ? 'bg-rood/5' : ''}>
                <td>{x.rij}</td>
                <td>{x.voornaam}</td>
                <td>{x.achternaam}</td>
                <td>{x.geboortedatum}</td>
                <td>{x.email}</td>
                <td>{x.team}</td>
                <td>{x.fouten.length ? <span className="text-rood">{x.fouten.join('; ')}</span> : <Badge kleur="groen">ok</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Kaart>
    </Vereist>
  )
}
