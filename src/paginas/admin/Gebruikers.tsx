import { hoofdletter } from '../../data/tekst'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map, volledigeNaam } from '../../data/repo'
import { Badge, Kaart, Knop, Laden, Melding, Vereist, useActie, useLaden } from '../../ui'
import { useAdminRechten } from './Layout'

// Gebruikers = stafleden: personen met een e-mailadres (hun Microsoft 365-account).
function useStaf() {
  const s = useSessie()
  return useLaden(async () => {
    const [ps, gr] = await Promise.all([s.repo.lijst('personen', map.persoon), s.repo.lijst('gebruikerRollen', map.gebruikerRol)])
    return { personen: ps.filter((p) => p.email), toekenningen: gr }
  }, [s])
}

export function Gebruikers() {
  const s = useSessie()
  const r = useAdminRechten()
  const { data, fout, herlaad } = useStaf()
  const actie = useActie()
  const [archief, setArchief] = useState(false)
  const rolNaam = new Map(s.rollen.map((x) => [x.id, x.naam]))

  function nieuw(form: FormData) {
    void actie.voer(async () => {
      const v = (k: string) => String(form.get(k) ?? '').trim()
      const email = v('email').toLowerCase()
      if (data?.personen.some((p) => p.email.toLowerCase() === email)) throw new Error('Dit e-mailadres bestaat al.')
      await s.repo.maak('personen', {
        Title: `${v('voornaam')} ${v('achternaam')}`,
        Voornaam: v('voornaam'),
        Achternaam: v('achternaam'),
        Email: email,
        Gearchiveerd: false,
      })
      herlaad()
      return `${v('voornaam')} toegevoegd. Ken nu een rol toe en laat de M365-beheerder de SharePoint-toegang geven.`
    })
  }

  const lijst = (data?.personen ?? [])
    .filter((p) => p.gearchiveerd === archief)
    .sort((a, b) => a.achternaam.localeCompare(b.achternaam))

  return (
    <Vereist ok={r.club || r.beheer}>
      <Melding ok={actie.ok} fout={actie.fout ?? fout} />
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <Kaart className="overflow-x-auto p-0">
          <div className="flex items-center justify-between border-b border-rand px-4 py-2 text-sm">
            <span className="font-semibold">{archief ? 'Gearchiveerde gebruikers' : 'Actieve gebruikers'}</span>
            <button className="text-rood" onClick={() => setArchief(!archief)}>
              {archief ? 'Toon actieve' : 'Toon archief'}
            </button>
          </div>
          {!data ? (
            <div className="p-5"><Laden /></div>
          ) : (
            <table className="tabel">
              <thead>
                <tr><th>Naam</th><th>E-mail</th><th>Rollen</th></tr>
              </thead>
              <tbody>
                {lijst.map((p) => (
                  <tr key={p.id}>
                    <td><Link to={p.id} className="font-medium hover:text-rood">{volledigeNaam(p)}</Link></td>
                    <td className="text-gedempt">{p.email}</td>
                    <td className="flex flex-wrap gap-1">
                      {data.toekenningen
                        .filter((t) => t.persoonId === p.id)
                        .map((t) => <Badge key={t.id}>{rolNaam.get(t.rolId) ?? '?'}</Badge>)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Kaart>
        {r.clubSchrijven && (
          <Kaart className="h-fit">
            <h2 className="mb-3 font-semibold">Nieuwe gebruiker</h2>
            <form action={nieuw} className="space-y-3">
              <div>
                <label className="label" htmlFor="voornaam">Voornaam</label>
                <input id="voornaam" name="voornaam" required className="veld" />
              </div>
              <div>
                <label className="label" htmlFor="achternaam">Achternaam</label>
                <input id="achternaam" name="achternaam" required className="veld" />
              </div>
              <div>
                <label className="label" htmlFor="email">E-mailadres (Microsoft 365)</label>
                <input id="email" name="email" type="email" required className="veld" />
              </div>
              <Knop type="submit" disabled={actie.bezig} className="w-full">Toevoegen</Knop>
            </form>
          </Kaart>
        )}
      </div>
    </Vereist>
  )
}

export function GebruikerDetail() {
  const { id = '' } = useParams()
  const s = useSessie()
  const r = useAdminRechten()
  const actie = useActie()
  const { data, fout, herlaad } = useStaf()
  const [scope, setScope] = useState<'club' | 'team' | 'leeftijd'>('club')

  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const p = data.personen.find((x) => x.id === id)
  if (!p) return <p className="text-sm text-rood">Gebruiker niet gevonden.</p>
  const mijn = data.toekenningen.filter((t) => t.persoonId === p.id)
  const teamNaam = new Map(s.teams.map((t) => [t.id, t.naam]))
  const lftNaam = new Map(s.leeftijden.map((l) => [l.id, l.code]))
  const seizoenTeams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id)
  // Enkel een Super Administrator kent super- of medische rollen toe
  const toekenbaar = s.rollen.filter((x) => s.superAdmin || (!x.isSuper && !x.rechten.has('medisch:B')))
  const ikZelf = p.email.toLowerCase() === s.email.toLowerCase()

  function toekennen(form: FormData) {
    void actie.voer(async () => {
      const rolId = String(form.get('rol'))
      const rol = s.rollen.find((x) => x.id === rolId)
      if (!rol) throw new Error('Kies een rol.')
      const teamId = scope === 'team' ? String(form.get('team') ?? '') : ''
      const leeftijdId = scope === 'leeftijd' ? String(form.get('leeftijd') ?? '') : ''
      await s.repo.maak('gebruikerRollen', {
        Title: p!.email,
        PersoonId: p!.id,
        RolId: rolId,
        TeamId: teamId,
        LeeftijdId: leeftijdId,
        SeizoenId: form.get('seizoen') ? (s.actiefSeizoen?.id ?? '') : '',
      })
      herlaad()
      if (ikZelf) s.herlaad()
      return `Rol ${rol.naam} toegekend.`
    })
  }

  function intrekken(tid: string, naam: string) {
    const t = mijn.find((x) => x.id === tid)
    const rol = s.rollen.find((x) => x.id === t?.rolId)
    if (ikZelf && rol?.isSuper) return actie.setFout('U kan uw eigen Super Administrator-rol niet intrekken.')
    if (!window.confirm(`Rol ${naam} intrekken?`)) return
    void actie.voer(async () => {
      await s.repo.verwijder('gebruikerRollen', tid, `${naam} voor ${p!.email}`)
      herlaad()
      return 'Rol ingetrokken.'
    })
  }

  function archiveren() {
    if (ikZelf) return actie.setFout('U kan uzelf niet archiveren.')
    void actie.voer(async () => {
      await s.repo.wijzig('personen', p!.id, { Gearchiveerd: !p!.gearchiveerd })
      herlaad()
      return p!.gearchiveerd ? 'Gebruiker opnieuw actief.' : 'Gebruiker gearchiveerd; hij/zij heeft geen toegang meer tot de app.'
    })
  }

  return (
    <Vereist ok={r.club || r.beheer}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/admin/gebruikers" className="text-sm text-gedempt hover:text-rood">← Gebruikers</Link>
          <h2 className="text-xl font-bold">{volledigeNaam(p)}</h2>
          <p className="text-sm text-gedempt">{p.email}{p.gearchiveerd && ' · gearchiveerd'}</p>
        </div>
        {r.clubSchrijven && (
          <Knop variant={p.gearchiveerd ? 'secundair' : 'gevaar'} onClick={archiveren} disabled={actie.bezig}>
            {p.gearchiveerd ? 'Heractiveren' : 'Archiveren'}
          </Knop>
        )}
      </div>
      <Melding ok={actie.ok} fout={actie.fout} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Kaart>
          <h3 className="mb-3 font-semibold">Rollen</h3>
          {mijn.length === 0 && <p className="text-sm text-gedempt">Nog geen rollen.</p>}
          <ul className="space-y-2 text-sm">
            {mijn.map((t) => {
              const naam = s.rollen.find((x) => x.id === t.rolId)?.naam ?? '?'
              const sc = (t.teamId && teamNaam.get(t.teamId)) || (t.leeftijdId && lftNaam.get(t.leeftijdId)) || 'clubbreed'
              return (
                <li key={t.id} className="flex items-center justify-between gap-2">
                  <span>
                    {naam} <Badge>{sc}</Badge> {t.seizoenId && <Badge kleur="geel">enkel dit seizoen</Badge>}
                  </span>
                  {r.beheer && <Knop variant="stil" onClick={() => intrekken(t.id, naam)}>Intrekken</Knop>}
                </li>
              )
            })}
          </ul>
        </Kaart>
        {r.beheer && !p.gearchiveerd && (
          <Kaart>
            <h3 className="mb-3 font-semibold">Rol toekennen</h3>
            <form action={toekennen} className="space-y-3">
              <div>
                <label className="label" htmlFor="rol">Rol</label>
                <select id="rol" name="rol" required className="veld" defaultValue="">
                  <option value="" disabled>Kies...</option>
                  {toekenbaar.map((x) => <option key={x.id} value={x.id}>{hoofdletter(String(x.naam))}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="scope">Scope</label>
                <select id="scope" value={scope} onChange={(e) => setScope(e.target.value as typeof scope)} className="veld">
                  <option value="club">Clubbreed</option>
                  <option value="team">Een team</option>
                  <option value="leeftijd">Een leeftijdscategorie</option>
                </select>
              </div>
              {scope === 'team' && (
                <div>
                  <label className="label" htmlFor="team">Team</label>
                  <select id="team" name="team" required className="veld">
                    {seizoenTeams.map((t) => <option key={t.id} value={t.id}>{hoofdletter(String(t.naam))}</option>)}
                  </select>
                </div>
              )}
              {scope === 'leeftijd' && (
                <div>
                  <label className="label" htmlFor="leeftijd">Leeftijdscategorie</label>
                  <select id="leeftijd" name="leeftijd" required className="veld">
                    {s.leeftijden.map((l) => <option key={l.id} value={l.id}>{hoofdletter(String(l.code))}</option>)}
                  </select>
                </div>
              )}
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="seizoen" defaultChecked={scope !== 'club'} /> Enkel geldig in seizoen {s.actiefSeizoen?.naam}
              </label>
              <Knop type="submit" disabled={actie.bezig}>Toekennen</Knop>
            </form>
          </Kaart>
        )}
      </div>
    </Vereist>
  )
}
