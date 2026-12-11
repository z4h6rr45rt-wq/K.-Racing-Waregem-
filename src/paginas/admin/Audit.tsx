import { hoofdletter } from '../../data/tekst'
import { useState } from 'react'
import { useSessie } from '../../sessie'
import { map } from '../../data/repo'
import { Badge, Kaart, Laden, Vereist, tijdNl, useLaden } from '../../ui'

const PER_PAGINA = 100

export function Audit() {
  const s = useSessie()
  const { data, fout } = useLaden(
    async () => {
      // De auditlog van medische en sportieve gegevens staat in die afgeschermde mappen: enkel voor wie daar recht op heeft
      const extra = [
        ...(s.heeftErgens('medisch') ? [s.repo.lijst('auditMedisch', map.audit).catch(() => [])] : []),
        ...(s.heeftErgens('scouting') || s.heeftErgens('rekrutering') ? [s.repo.lijst('auditSportief', map.audit).catch(() => [])] : []),
        ...(s.heeftErgens('financieel', 'W') ? [s.repo.lijst('auditFinancieel', map.audit).catch(() => [])] : []),
      ]
      const lijsten = await Promise.all([s.repo.lijst('audit', map.audit), ...extra])
      return lijsten.flat().sort((a, b) => b.tijd.localeCompare(a.tijd))
    },
    [s],
  )
  const [lijst, setLijst] = useState('')
  const [door, setDoor] = useState('')
  const [actie, setActie] = useState('')
  const [aantal, setAantal] = useState(PER_PAGINA)

  const alle = data ?? []
  const lijsten = [...new Set(alle.map((a) => a.lijst))].sort()
  const acties = [...new Set(alle.map((a) => a.actie))].sort()
  const rijen = alle.filter(
    (a) => (!lijst || a.lijst === lijst) && (!actie || a.actie === actie) && (!door || a.door.toLowerCase().includes(door.toLowerCase())),
  )

  return (
    <Vereist ok={s.heeft('audit', 'B')}>
      <p className="mb-4 text-sm text-gedempt">
        Alle wijzigingen via de app. Let op: deze lijst staat in SharePoint en is niet fraudebestendig; de sluitende bron is de
        versiegeschiedenis van SharePoint en de Microsoft 365-auditlog (Purview).
      </p>
      <Kaart className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor="flijst">Lijst</label>
          <select id="flijst" value={lijst} onChange={(e) => setLijst(e.target.value)} className="veld">
            <option value="">Alle</option>
            {lijsten.map((l) => <option key={l} value={l}>{hoofdletter(String(l))}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="factie">Actie</label>
          <select id="factie" value={actie} onChange={(e) => setActie(e.target.value)} className="veld">
            <option value="">Alle</option>
            {acties.map((l) => <option key={l} value={l}>{hoofdletter(String(l))}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="fdoor">Door</label>
          <input id="fdoor" value={door} onChange={(e) => setDoor(e.target.value)} className="veld" placeholder="e-mail" />
        </div>
      </Kaart>
      <Kaart className="overflow-x-auto p-0">
        {fout ? (
          <p className="p-5 text-sm text-rood">{fout}</p>
        ) : !data ? (
          <div className="p-5"><Laden /></div>
        ) : (
          <table className="tabel">
            <thead>
              <tr><th>Tijd</th><th>Actie</th><th>Lijst</th><th>Door</th><th>Details</th></tr>
            </thead>
            <tbody>
              {rijen.slice(0, aantal).map((a, i) => (
                <tr key={`${a.lijst}-${a.id}-${i}`}>
                  <td className="whitespace-nowrap">{tijdNl(a.tijd)}</td>
                  <td><Badge kleur={a.actie === 'VERWIJDERD' ? 'rood' : a.actie === 'GELEZEN' ? 'geel' : 'grijs'}>{a.actie}</Badge></td>
                  <td>{a.lijst}{a.itemId && <span className="text-gedempt"> #{a.itemId.slice(0, 8)}</span>}</td>
                  <td className="text-gedempt">{a.door}</td>
                  <td className="max-w-md truncate text-xs text-gedempt" title={a.details}>{a.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Kaart>
      {rijen.length > aantal && (
        <button className="mt-3 text-sm text-rood" onClick={() => setAantal(aantal + PER_PAGINA)}>
          Meer tonen ({rijen.length - aantal} resterend)
        </button>
      )}
    </Vereist>
  )
}
