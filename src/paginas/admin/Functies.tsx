import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map, type Rol } from '../../data/repo'
import { FUNCTIENAAM, functieSoort, functiesVan } from '../../data/medewerkers'
import { hoofdletter } from '../../data/tekst'
import { Badge, Kaart, Knop, Melding, Vereist, useActie, useLaden } from '../../ui'

const SOORT_NAAM = { team: 'Per team', club: 'Clubbreed', '': 'Geen functie' } as const
const naamVan = (r: Rol) => FUNCTIENAAM[r.code] ?? hoofdletter(r.naam)
const maakCode = (naam: string) => naam.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')

/**
 * Functies: de rollen die de clubadministratie in Medewerkers kan toekennen, per team of clubbreed.
 * Een functie is een rol; de rechten stel je in de rechtenmatrix van die rol in.
 */
export function Functies() {
  const s = useSessie()
  const actie = useActie()
  const navigate = useNavigate()
  const { data: gr } = useLaden(() => s.repo.lijst('gebruikerRollen', map.gebruikerRol), [s])
  const [naam, setNaam] = useState('')
  const [soort, setSoort] = useState<'team' | 'club'>('team')
  const [van, setVan] = useState('')
  const aantal = (id: string) => (gr ?? []).filter((t) => t.rolId === id).length
  const kiesbaar = s.rollen.filter((r) => !r.isSuper && r.code !== 'speler' && r.code !== 'ouder')
  const anderen = kiesbaar.filter((r) => !functieSoort(r)).sort((a, b) => a.naam.localeCompare(b.naam))

  function nieuw() {
    void actie.voer(async () => {
      const n = naam.trim()
      if (!n) throw new Error('Geef de naam van de functie.')
      const code = maakCode(n)
      if (!code) throw new Error('Gebruik minstens één letter of cijfer in de naam.')
      if (s.rollen.some((r) => r.code === code || r.naam.toLowerCase() === n.toLowerCase())) throw new Error('Er bestaat al een functie of rol met deze naam.')
      const bron = s.rollen.find((r) => r.id === van)
      // medische rechten kan enkel een Super Administrator geven
      const rechten = bron ? [...bron.rechten].filter((x) => s.superAdmin || !x.startsWith('medisch:')).sort().join(';') : ''
      const item = await s.repo.maak('rollen', { Title: n, Code: code, Rechten: rechten, IsSuper: false, Systeem: false, Functie: soort })
      s.herlaad()
      navigate(`/admin/rollen/${item.id}`)
    })
  }

  function zetSoort(r: Rol, nieuweSoort: 'team' | 'club' | 'geen') {
    void actie.voer(async () => {
      await s.repo.wijzig('rollen', r.id, { Functie: nieuweSoort })
      s.herlaad()
      return nieuweSoort === 'geen' ? `${naamVan(r)} staat niet meer bij de functies in Medewerkers.` : `${naamVan(r)}: ${SOORT_NAAM[nieuweSoort].toLowerCase()}.`
    })
  }

  const rij = (r: Rol) => {
    const sr = functieSoort(r)
    return (
      <tr key={r.id}>
        <td>
          <span className="font-medium">{naamVan(r)}</span>
          {r.systeem && <span className="ml-2"><Badge>standaard</Badge></span>}
        </td>
        <td>
          <select
            className="veld py-1"
            aria-label={`${naamVan(r)}: geldt voor`}
            value={sr || 'geen'}
            disabled={actie.bezig}
            onChange={(e) => zetSoort(r, e.target.value as 'team' | 'club' | 'geen')}
          >
            <option value="team">Per team</option>
            <option value="club">Clubbreed</option>
            <option value="geen">Geen functie</option>
          </select>
        </td>
        <td className="text-gedempt">{r.rechten.size} rechten</td>
        <td>{gr ? aantal(r.id) : ''}</td>
        <td className="text-right"><Link to={`/admin/rollen/${r.id}`} className="text-sm font-semibold hover:text-rood" aria-label={`Rechten van ${naamVan(r)}`}>Rechten</Link></td>
      </tr>
    )
  }

  return (
    <Vereist ok={s.heeft('admin', 'W')}>
      <Melding ok={actie.ok} fout={actie.fout} />
      <p className="mb-4 max-w-3xl text-sm text-gedempt">
        Functies kiest de clubadministratie in <em>Clubadministratie → Medewerkers</em>: <strong>per team</strong> (bv. trainer, afgevaardigde; met de rechten enkel voor die teams)
        of <strong>clubbreed</strong> (bv. TVJO, materiaalmeester). Een functie is een rol: klik op <em>Rechten</em> om in te stellen wat ze mag.
      </p>
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          {(['team', 'club'] as const).map((sr) => (
            <Kaart key={sr} className="overflow-x-auto p-0">
              <table className="tabel" aria-label={sr === 'team' ? 'Functies per team' : 'Clubbrede functies'}>
                <thead>
                  <tr><th>{sr === 'team' ? 'Functies per team' : 'Clubbrede functies'}</th><th>Geldt voor</th><th>Rechten</th><th>Toegekend</th><th /></tr>
                </thead>
                <tbody>
                  {functiesVan(kiesbaar, sr).map(rij)}
                  {!functiesVan(kiesbaar, sr).length && <tr><td colSpan={5} className="text-sm text-gedempt">Nog geen functies.</td></tr>}
                </tbody>
              </table>
            </Kaart>
          ))}
          {anderen.length > 0 && (
            <Kaart className="overflow-x-auto p-0">
              <table className="tabel" aria-label="Andere rollen">
                <thead>
                  <tr><th>Andere rollen (geen functie)</th><th>Geldt voor</th><th>Rechten</th><th>Toegekend</th><th /></tr>
                </thead>
                <tbody>{anderen.map(rij)}</tbody>
              </table>
              <p className="border-t border-rand px-4 py-2 text-xs text-gedempt">Deze rollen kent enkel de beheerder toe (bij de medewerker: Rol toekennen). Kies <em>Per team</em> of <em>Clubbreed</em> om er een functie van te maken.</p>
            </Kaart>
          )}
        </div>
        <Kaart className="h-fit">
          <h2 className="mb-3 font-semibold">Nieuwe functie</h2>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              nieuw()
            }}
          >
            <div>
              <label className="label" htmlFor="fn-naam">Naam</label>
              <input id="fn-naam" className="veld" required value={naam} onChange={(e) => setNaam(e.target.value)} placeholder="bv. Jeugdscout, Kantineverantwoordelijke" />
            </div>
            <fieldset>
              <legend className="label">Geldt voor</legend>
              <label className="flex items-center gap-2 text-sm"><input type="radio" name="fn-soort" checked={soort === 'team'} onChange={() => setSoort('team')} /> Per team (rechten enkel voor de gekozen teams)</label>
              <label className="flex items-center gap-2 text-sm"><input type="radio" name="fn-soort" checked={soort === 'club'} onChange={() => setSoort('club')} /> Clubbreed</label>
            </fieldset>
            <div>
              <label className="label" htmlFor="fn-van">Rechten overnemen van <span className="font-normal text-gedempt">(optioneel)</span></label>
              <select id="fn-van" className="veld" value={van} onChange={(e) => setVan(e.target.value)}>
                <option value="">Geen: zelf instellen</option>
                {kiesbaar.map((r) => <option key={r.id} value={r.id}>{naamVan(r)}</option>)}
              </select>
            </div>
            <Knop type="submit" disabled={actie.bezig} className="w-full">Aanmaken en rechten instellen</Knop>
          </form>
        </Kaart>
      </div>
    </Vereist>
  )
}
