import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map } from '../../data/repo'
import { HANDELINGEN } from '../../data/rechten'
import { functieSoort } from '../../data/medewerkers'
import { Badge, Kaart, Knop, Laden, Melding, Vereist, useActie, useLaden } from '../../ui'

export function Rollen() {
  const s = useSessie()
  const actie = useActie()
  const navigate = useNavigate()
  const { data: gr } = useLaden(() => s.repo.lijst('gebruikerRollen', map.gebruikerRol), [s])
  const aantal = (id: string) => (gr ?? []).filter((t) => t.rolId === id).length

  function nieuw(form: FormData) {
    void actie.voer(async () => {
      const naam = String(form.get('naam')).trim()
      const code = naam.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
      if (s.rollen.some((r) => r.code === code)) throw new Error('Er bestaat al een rol met deze naam.')
      const item = await s.repo.maak('rollen', { Title: naam, Code: code, Rechten: '', IsSuper: false, Systeem: false })
      s.herlaad()
      navigate(`/admin/rollen/${item.id}`)
    })
  }

  return (
    <Vereist ok={s.heeft('admin', 'W')}>
      <Melding fout={actie.fout} />
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <Kaart className="overflow-x-auto p-0">
          <table className="tabel">
            <thead>
              <tr><th>Rol</th><th>Rechten</th><th>Toegekend</th></tr>
            </thead>
            <tbody>
              {s.rollen.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link to={r.id} className="font-medium hover:text-rood">{r.naam}</Link>
                    {r.systeem && <span className="ml-2"><Badge>standaard</Badge></span>}
                  </td>
                  <td className="text-gedempt">{r.isSuper ? 'alles behalve medisch' : `${r.rechten.size} rechten`}</td>
                  <td>{gr ? aantal(r.id) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Kaart>
        <Kaart className="h-fit">
          <h2 className="mb-3 font-semibold">Nieuwe rol</h2>
          <form action={nieuw} className="space-y-3">
            <div>
              <label className="label" htmlFor="naam">Naam</label>
              <input id="naam" name="naam" required className="veld" />
            </div>
            <Knop type="submit" disabled={actie.bezig} className="w-full">Aanmaken</Knop>
          </form>
        </Kaart>
      </div>
    </Vereist>
  )
}

export function RolDetail() {
  const { id = '' } = useParams()
  const s = useSessie()
  const actie = useActie()
  const navigate = useNavigate()
  const rol = s.rollen.find((r) => r.id === id)
  const [rechten, setRechten] = useState<Set<string>>(() => new Set(rol?.rechten ?? []))
  const { data: gr } = useLaden(() => s.repo.lijst('gebruikerRollen', map.gebruikerRol), [s])

  if (!rol) return <p className="text-sm text-rood">Rol niet gevonden.</p>
  if (!gr) return <Laden />
  const modules = s.modules
  // Medische rechten kan enkel een Super Administrator geven
  const magModule = (code: string) => !rol.isSuper && (code !== 'medisch' || s.superAdmin)

  function zet(code: string, h: string) {
    const n = new Set(rechten)
    const k = `${code}:${h}`
    if (n.has(k)) n.delete(k)
    else n.add(k)
    setRechten(n)
  }

  function opslaan() {
    void actie.voer(async () => {
      await s.repo.wijzig('rollen', rol!.id, { Rechten: [...rechten].sort().join(';') })
      s.herlaad()
      return 'Rechten opgeslagen.'
    })
  }

  function verwijderen() {
    if (gr!.some((t) => t.rolId === rol!.id)) return actie.setFout('Deze rol is nog toegekend. Trek hem eerst in.')
    if (!window.confirm(`Rol ${rol!.naam} verwijderen?`)) return
    void actie.voer(async () => {
      await s.repo.verwijder('rollen', rol!.id, rol!.naam)
      s.herlaad()
      navigate('/admin/rollen')
    })
  }

  return (
    <Vereist ok={s.heeft('admin', 'W')}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          {functieSoort(rol) ? (
            <Link to="/admin/functies" className="text-sm text-gedempt hover:text-rood">← Functies</Link>
          ) : (
            <Link to="/admin/rollen" className="text-sm text-gedempt hover:text-rood">← Rollen</Link>
          )}
          <h2 className="text-xl font-bold">{rol.naam}</h2>
          {functieSoort(rol) && <p className="text-sm text-gedempt">Functie in Medewerkers: {functieSoort(rol) === 'team' ? 'per team (rechten enkel voor de gekozen teams)' : 'clubbreed'}</p>}
        </div>
        <div className="flex gap-2">
          {!rol.systeem && <Knop variant="gevaar" onClick={verwijderen}>Verwijderen</Knop>}
          {!rol.isSuper && <Knop onClick={opslaan} disabled={actie.bezig}>Opslaan</Knop>}
        </div>
      </div>
      <Melding ok={actie.ok} fout={actie.fout} />
      {rol.isSuper ? (
        <Kaart className="text-sm">
          De Super Administrator heeft alle rechten in alle actieve modules, behalve de medische module. Deze rol is vast.
        </Kaart>
      ) : (
        <Kaart className="overflow-x-auto p-0">
          <table className="tabel">
            <thead>
              <tr>
                <th>Module</th>
                {HANDELINGEN.map(([h, naam]) => <th key={h} title={naam} className="text-center">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {modules.map((m) => (
                <tr key={m.code} className={m.actief ? '' : 'text-gedempt'}>
                  <td>{m.naam}{!m.actief && <span className="ml-2 text-xs">(fase {m.fase})</span>}</td>
                  {HANDELINGEN.map(([h, naam]) => (
                    <td key={h} className="text-center">
                      <input
                        type="checkbox"
                        aria-label={`${m.naam} ${naam}`}
                        checked={rechten.has(`${m.code}:${h}`)}
                        disabled={!magModule(m.code)}
                        onChange={() => zet(m.code, h)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-rand px-4 py-2 text-xs text-gedempt">
            {HANDELINGEN.map(([h, naam]) => `${h} = ${naam}`).join(' · ')}
          </p>
        </Kaart>
      )}
    </Vereist>
  )
}
