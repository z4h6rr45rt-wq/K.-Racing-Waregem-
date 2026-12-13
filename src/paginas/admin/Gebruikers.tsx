import { hoofdletter } from '../../data/tekst'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map, volledigeNaam } from '../../data/repo'
import { Badge, Kaart, Knop, Laden, Melding, Vereist, useActie, useLaden } from '../../ui'
import { useAdminRechten } from './Layout'
import { CLUBFUNCTIES, FUNCTIENAAM, TEAMFUNCTIES, clubToekenning, isClubfunctie, isTeamfunctie, teamToekenningen } from '../../data/medewerkers'
import type { Sessie } from '../../sessie'

// Gebruikers = stafleden: personen met een e-mailadres (hun Microsoft 365-account).
function useStaf() {
  const s = useSessie()
  return useLaden(async () => {
    const [ps, gr] = await Promise.all([s.repo.lijst('personen', map.persoon), s.repo.lijst('gebruikerRollen', map.gebruikerRol)])
    // Stafleden: met een e-mailadres, of met een rol maar (nog) zonder e-mailadres
    const metRol = new Set(gr.map((t) => t.persoonId))
    return { personen: ps.filter((p) => p.email || metRol.has(p.id)), toekenningen: gr }
  }, [s])
}

/** Rollen voor de gegeven codes, in vaste volgorde (een rol die de club verwijderde, valt weg) */
function rollenVoor(s: Sessie, codes: readonly string[]) {
  return codes.map((c) => s.rollen.find((r) => r.code === c)).filter((r): r is NonNullable<typeof r> => Boolean(r))
}
/** De medische rol (verzorger) kent enkel een Super Administrator toe */
const magFunctie = (s: Sessie, code: string) => code !== 'medisch' || s.superAdmin
const functieNaam = (r: { code: string; naam: string }) => FUNCTIENAAM[r.code] ?? hoofdletter(r.naam)

/** Functie en teams kiezen; geeft de velden `functie` en `teams` (meerdere) */
function FunctieEnTeams({ s, pre, verplicht }: { s: Sessie; pre: string; verplicht: boolean }) {
  const [functie, setFunctie] = useState('')
  const teams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && t.actief)
  const rol = s.rollen.find((r) => r.id === functie)
  const club = rollenVoor(s, CLUBFUNCTIES).filter((r) => magFunctie(s, r.code))
  return (
    <>
      <div>
        <label className="label" htmlFor={`${pre}-functie`}>Functie</label>
        <select id={`${pre}-functie`} name="functie" className="veld" required={verplicht} value={functie} onChange={(e) => setFunctie(e.target.value)}>
          <option value="">{verplicht ? 'Kies...' : 'Geen (rol later toekennen)'}</option>
          <optgroup label="Per team">
            {rollenVoor(s, TEAMFUNCTIES).map((r) => <option key={r.id} value={r.id}>{functieNaam(r)}</option>)}
          </optgroup>
          <optgroup label="Clubbreed">
            {club.map((r) => <option key={r.id} value={r.id}>{functieNaam(r)}</option>)}
          </optgroup>
        </select>
        {!s.superAdmin && <p className="mt-1 text-xs text-gedempt">Een verzorger (medische rol) voegt de Super Administrator toe.</p>}
      </div>
      {rol && isClubfunctie(rol.code) && <p className="text-xs text-gedempt">{functieNaam(rol)} geldt voor de hele club, zonder team.</p>}
      {rol && isTeamfunctie(rol.code) && (
        <fieldset aria-label="Teams">
          <legend className="label">Teams ({s.actiefSeizoen?.naam})</legend>
          {teams.length === 0 && <p className="text-sm text-gedempt">Nog geen teams in dit seizoen.</p>}
          <div className="grid grid-cols-2 gap-1">
            {teams.map((t) => (
              <label key={t.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="teams" value={t.id} /> {hoofdletter(t.naam)}</label>
            ))}
          </div>
          {rol.code === 'teamafgevaardigde' && <p className="mt-1 text-xs text-gedempt">De afgevaardigde krijgt voor deze teams de rechten van de rol Teamafgevaardigde: standaard enkel lezen (aanpasbaar in Rollen en rechten).</p>}
        </fieldset>
      )}
    </>
  )
}

/** Toekenningen voor de gekozen functie (en teams); fout als een teamfunctie zonder team gekozen is */
function koppelingen(s: Sessie, form: FormData, p: { id: string; email: string }, bestaande: Parameters<typeof clubToekenning>[2]) {
  const rolId = String(form.get('functie') ?? '')
  if (!rolId) return { rol: null, items: [] }
  const rol = s.rollen.find((r) => r.id === rolId)
  if (rol && isClubfunctie(rol.code) && magFunctie(s, rol.code)) return { rol, items: clubToekenning(p, rolId, bestaande) }
  if (!rol || !isTeamfunctie(rol.code)) throw new Error('Kies een functie uit de lijst.')
  const teamIds = form.getAll('teams').map(String)
  if (!teamIds.length) throw new Error('Vink minstens één team aan.')
  return { rol, items: teamToekenningen(p, rolId, teamIds, s.actiefSeizoen?.id ?? '', bestaande) }
}

/** De clubadministratie trekt een functie in die ze zelf kan toekennen: een teamfunctie voor een team, of een clubbrede functie */
function magIntrekken(s: Sessie, t: { rolId: string; teamId: string | null; leeftijdId: string | null }) {
  const code = s.rollen.find((x) => x.id === t.rolId)?.code ?? ''
  if (isTeamfunctie(code)) return Boolean(t.teamId)
  return isClubfunctie(code) && magFunctie(s, code) && !t.teamId && !t.leeftijdId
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
      if (email && data?.personen.some((p) => p.email && p.email.toLowerCase() === email)) throw new Error('Dit e-mailadres bestaat al.')
      // Zonder e-mailadres (voorlopig toegelaten) is een functie nodig: anders is de persoon niet als medewerker te herkennen
      if (!email && !form.get('functie')) throw new Error('Kies een functie, of vul het e-mailadres in.')
      const klein = (x: string) => x.trim().toLowerCase()
      if (!email && data?.personen.some((p) => !p.gearchiveerd && klein(p.voornaam) === klein(v('voornaam')) && klein(p.achternaam) === klein(v('achternaam'))))
        throw new Error('Er is al een medewerker met deze naam. Open zijn of haar fiche om een functie toe te voegen.')
      // eerst controleren (functie zonder team), dan pas aanmaken
      koppelingen(s, form, { id: '', email }, [])
      const nieuwePersoon = await s.repo.maak('personen', {
        Title: `${v('voornaam')} ${v('achternaam')}`,
        Voornaam: v('voornaam'),
        Achternaam: v('achternaam'),
        Email: email,
        Gearchiveerd: false,
      })
      const { rol, items } = koppelingen(s, form, { id: nieuwePersoon.id, email }, [])
      for (const item of items) await s.repo.maak('gebruikerRollen', item)
      herlaad()
      const toegang = email ? ' Laat de M365-beheerder de SharePoint-toegang geven.' : ' Zonder e-mailadres kan die zich nog niet aanmelden: vul het later aan op de fiche.'
      if (rol && isClubfunctie(rol.code)) return `${v('voornaam')} toegevoegd als ${functieNaam(rol)} (clubbreed).${toegang}`
      if (rol) return `${v('voornaam')} toegevoegd als ${functieNaam(rol).toLowerCase()} van ${items.length} team(s).${toegang}`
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
                    <td className="text-gedempt">{p.email || <i>nog geen e-mailadres</i>}</td>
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
            <h2 className="mb-3 font-semibold">Nieuwe medewerker</h2>
            <form
              onSubmit={(e) => {
                // geen form action: die maakt het formulier leeg, ook bij een foutmelding
                e.preventDefault()
                nieuw(new FormData(e.currentTarget))
              }}
              className="space-y-3"
            >
              <div>
                <label className="label" htmlFor="voornaam">Voornaam</label>
                <input id="voornaam" name="voornaam" required className="veld" />
              </div>
              <div>
                <label className="label" htmlFor="achternaam">Achternaam</label>
                <input id="achternaam" name="achternaam" required className="veld" />
              </div>
              <div>
                <label className="label" htmlFor="email">E-mailadres (Microsoft 365) <span className="font-normal text-gedempt">(optioneel)</span></label>
                <input id="email" name="email" type="email" className="veld" />
                <p className="mt-1 text-xs text-gedempt">Mag voorlopig leeg blijven (kies dan een functie). Zonder e-mailadres kan de medewerker zich niet aanmelden; aanvullen kan later op de fiche.</p>
              </div>
              <FunctieEnTeams s={s} pre="n" verplicht={false} />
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

  function emailAanvullen(invoer: string) {
    void actie.voer(async () => {
      const email = invoer.trim().toLowerCase()
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Geef een geldig e-mailadres.')
      const alle = await s.repo.lijst('personen', map.persoon)
      if (alle.some((x) => x.id !== p!.id && x.email && x.email.toLowerCase() === email)) throw new Error('Dit e-mailadres bestaat al.')
      await s.repo.wijzig('personen', p!.id, { Email: email })
      herlaad()
      return `E-mailadres van ${p!.voornaam} bewaard. Laat de M365-beheerder de SharePoint-toegang geven.`
    })
  }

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

  function koppelen(form: FormData) {
    void actie.voer(async () => {
      const { rol, items } = koppelingen(s, form, p!, data!.toekenningen)
      if (!rol) throw new Error('Kies een functie.')
      for (const item of items) await s.repo.maak('gebruikerRollen', item)
      herlaad()
      if (ikZelf) s.herlaad()
      if (isClubfunctie(rol.code)) return items.length ? `Functie ${functieNaam(rol)} toegekend (clubbreed).` : `${functieNaam(rol)} was al toegekend.`
      return items.length ? `${rol.naam} gekoppeld aan ${items.length} team(s).` : 'Die teams waren al gekoppeld.'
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
          <Link to="/admin/gebruikers" className="text-sm text-gedempt hover:text-rood">← Medewerkers</Link>
          <h2 className="text-xl font-bold">{volledigeNaam(p)}</h2>
          <p className="text-sm text-gedempt">{p.email || 'Nog geen e-mailadres: kan zich nog niet aanmelden'}{p.gearchiveerd && ' · gearchiveerd'}</p>
        </div>
        {r.clubSchrijven && (
          <Knop variant={p.gearchiveerd ? 'secundair' : 'gevaar'} onClick={archiveren} disabled={actie.bezig}>
            {p.gearchiveerd ? 'Heractiveren' : 'Archiveren'}
          </Knop>
        )}
      </div>
      <Melding ok={actie.ok} fout={actie.fout} />
      {!p.email && r.clubSchrijven && (
        <Kaart className="mb-4 border-geel" role="region" aria-label="E-mailadres aanvullen">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              emailAanvullen(String(new FormData(e.currentTarget).get('email') ?? ''))
            }}
            className="flex flex-wrap items-end gap-3"
          >
            <div>
              <label className="label" htmlFor="g-email">E-mailadres (Microsoft 365)</label>
              <input id="g-email" name="email" type="email" required className="veld min-w-64" />
            </div>
            <Knop type="submit" disabled={actie.bezig}>E-mailadres bewaren</Knop>
            <p className="w-full text-xs text-gedempt">Met een e-mailadres kan {p.voornaam} zich aanmelden met de rollen hieronder.</p>
          </form>
        </Kaart>
      )}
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
                  {(r.beheer || (r.clubSchrijven && magIntrekken(s, t))) && (
                    <Knop variant="stil" onClick={() => intrekken(t.id, naam)} aria-label={`${naam} ${sc} intrekken`}>Intrekken</Knop>
                  )}
                </li>
              )
            })}
          </ul>
        </Kaart>
        {r.clubSchrijven && !p.gearchiveerd && (
          <Kaart>
            <h3 className="mb-3 font-semibold">Functie toekennen</h3>
            <p className="mb-3 text-sm text-gedempt">Trainer of afgevaardigde voor één of meer teams van dit seizoen, of een clubbrede functie.</p>
            <form action={koppelen} className="space-y-3">
              <FunctieEnTeams s={s} pre="k" verplicht />
              <Knop type="submit" disabled={actie.bezig}>Koppelen</Knop>
            </form>
          </Kaart>
        )}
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
