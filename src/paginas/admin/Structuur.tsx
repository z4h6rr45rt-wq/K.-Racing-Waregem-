import { useState } from 'react'
import { Icoon } from '../../iconen'
import { useSessie } from '../../sessie'
import { map } from '../../data/repo'
import { Badge, Kaart, Knop, Laden, Melding, Vereist, cn, datumNl, useActie, useLaden } from '../../ui'
import { useAdminRechten } from './Layout'

export function Structuur() {
  const s = useSessie()
  const r = useAdminRechten()
  const actie = useActie()
  const { data: seizoenen, herlaad } = useLaden(
    async () => (await s.repo.lijst('seizoenen', map.seizoen)).sort((a, b) => b.start.localeCompare(a.start)),
    [s],
  )
  const [gekozen, setGekozen] = useState('')
  const [toonSeizoen, setToonSeizoen] = useState(false)
  const [toonTeam, setToonTeam] = useState(false)
  const [beheerLeeftijden, setBeheerLeeftijden] = useState(false)
  const [filter, setFilter] = useState('')
  const [zoek, setZoek] = useState('')
  const seizoenId = gekozen || s.actiefSeizoen?.id || seizoenen?.[0]?.id || ''
  const teams = s.teams.filter((t) => t.seizoenId === seizoenId)
  const lft = new Map(s.leeftijden.map((l) => [l.id, l.code]))
  const schrijf = r.clubSchrijven
  // Verwijderen: recht Verwijderen op clubadministratie (standaard clubadministrator) of Super Administrator
  const magVerwijderen = s.heeft('clubadministratie', 'V') || s.superAdmin

  const klaar = (msg: string) => {
    herlaad()
    s.herlaad()
    return msg
  }

  function nieuwSeizoen(form: FormData) {
    void actie.voer(async () => {
      const start = String(form.get('start'))
      const einde = String(form.get('einde'))
      if (einde <= start) throw new Error('Het einde moet na de start liggen.')
      const naam = `${start.slice(0, 4)}-${einde.slice(0, 4)}`
      if (seizoenen?.some((x) => x.naam === naam)) throw new Error(`Seizoen ${naam} bestaat al.`)
      const item = await s.repo.maak('seizoenen', { Title: naam, Start: start, Einde: einde, Status: 'gepland' })
      if (form.get('kopie') && s.actiefSeizoen) {
        for (const t of s.teams.filter((x) => x.seizoenId === s.actiefSeizoen!.id && x.actief))
          await s.repo.maak('teams', {
            Title: t.naam,
            SeizoenId: item.id,
            LeeftijdId: t.leeftijdId ?? '',
            Soort: t.soort,
            Niveau: t.niveau,
            Actief: true,
          })
      }
      setGekozen(item.id)
      setToonSeizoen(false)
      return klaar(`Seizoen ${naam} aangemaakt (gepland).`)
    })
  }

  function activeer(id: string) {
    if (!window.confirm('Dit seizoen actief maken? Het huidige actieve seizoen wordt afgesloten.')) return
    void actie.voer(async () => {
      for (const x of seizoenen ?? []) {
        if (x.id === id) await s.repo.wijzig('seizoenen', x.id, { Status: 'actief' })
        else if (x.status === 'actief') await s.repo.wijzig('seizoenen', x.id, { Status: 'afgesloten' })
      }
      return klaar('Actief seizoen gewijzigd.')
    })
  }

  function nieuwTeam(form: FormData) {
    void actie.voer(async () => {
      const naam = String(form.get('naam')).trim()
      if (teams.some((t) => t.naam.toLowerCase() === naam.toLowerCase())) throw new Error('Dit team bestaat al in dit seizoen.')
      await s.repo.maak('teams', {
        Title: naam,
        SeizoenId: seizoenId,
        LeeftijdId: String(form.get('leeftijd') ?? ''),
        Soort: String(form.get('soort')),
        Niveau: String(form.get('niveau') ?? ''),
        Actief: true,
      })
      setToonTeam(false)
      return klaar(`Team ${naam} toegevoegd.`)
    })
  }

  function wisselTeam(id: string, actief: boolean) {
    void actie.voer(async () => {
      await s.repo.wijzig('teams', id, { Actief: !actief })
      return klaar(actief ? 'Team gedeactiveerd.' : 'Team geactiveerd.')
    })
  }

  /** Wat hangt er nog aan? Lege lijst = veilig om te verwijderen */
  async function inGebruik(soort: 'team' | 'seizoen' | 'leeftijd', id: string): Promise<string[]> {
    const [st, gr, act] = await Promise.all([
      s.repo.lijst('spelerTeams', map.spelerTeam),
      s.repo.lijst('gebruikerRollen', map.gebruikerRol),
      s.repo.lijst('activiteiten', map.activiteit),
    ])
    const uit: string[] = []
    const tel = (n: number, tekst: string) => n > 0 && uit.push(`${n} ${tekst}`)
    if (soort === 'team') {
      tel(st.filter((x) => x.teamId === id).length, 'speler(s) of spelersgeschiedenis')
      tel(gr.filter((x) => x.teamId === id).length, 'roltoekenning(en) aan stafleden')
      tel(act.filter((x) => x.teamIds.includes(id)).length, 'activiteit(en) in de planning')
    } else if (soort === 'seizoen') {
      tel(s.teams.filter((x) => x.seizoenId === id).length, 'team(s)')
      tel(gr.filter((x) => x.seizoenId === id).length, 'roltoekenning(en) voor dit seizoen')
    } else {
      tel(s.teams.filter((x) => x.leeftijdId === id).length, 'team(s)')
      tel(gr.filter((x) => x.leeftijdId === id).length, 'roltoekenning(en) voor deze categorie')
    }
    return uit
  }

  function verwijder(soort: 'team' | 'seizoen' | 'leeftijd', id: string, naam: string) {
    void actie.voer(async () => {
      if (soort === 'seizoen' && seizoenen?.find((x) => x.id === id)?.status === 'actief')
        throw new Error('Het actieve seizoen kan niet verwijderd worden. Activeer eerst een ander seizoen.')
      const gebruik = await inGebruik(soort, id)
      if (gebruik.length)
        throw new Error(
          `${naam} kan niet verwijderd worden: er hangen nog ${gebruik.join(', ')} aan.` +
            (soort === 'team' ? ' Deactiveer het team of verwijder eerst die koppelingen.' : ' Verwijder of verplaats die eerst.'),
        )
      if (!window.confirm(`${naam} definitief verwijderen?`)) return 'Niet verwijderd.'
      const lijst = soort === 'team' ? 'teams' : soort === 'seizoen' ? 'seizoenen' : 'leeftijden'
      await s.repo.verwijder(lijst, id, naam)
      if (soort === 'seizoen' && gekozen === id) setGekozen('')
      return klaar(`${naam} verwijderd.`)
    })
  }

  function nieuweLeeftijd(form: FormData) {
    void actie.voer(async () => {
      const code = String(form.get('code')).trim().toUpperCase()
      if (s.leeftijden.some((l) => l.code === code)) throw new Error('Deze categorie bestaat al.')
      await s.repo.maak('leeftijden', { Title: code, Naam: String(form.get('lnaam') ?? code), Volgorde: Number(form.get('volgorde') || 0) })
      return klaar(`Categorie ${code} toegevoegd.`)
    })
  }

  const seizoen = seizoenen?.find((x) => x.id === seizoenId)
  const actieveTeams = teams.filter((t) => t.actief)
  const niveaus = [...new Set([...NIVEAUS, ...teams.map((t) => t.niveau).filter(Boolean)])]
  const perNiveau = niveaus.map((n) => ({ n, aantal: actieveTeams.filter((t) => t.niveau === n).length })).filter((x) => x.aantal > 0)
  const perLeeftijd = s.leeftijden.map((l) => ({ ...l, aantal: actieveTeams.filter((t) => t.leeftijdId === l.id).length }))
  const q = zoek.trim().toLowerCase()
  const zichtbaar = teams
    .filter((t) => !filter || t.niveau === filter)
    .filter((t) => !q || t.naam.toLowerCase().includes(q))
    .sort((a, b) => Number(b.actief) - Number(a.actief) || a.naam.localeCompare(b.naam, 'nl', { numeric: true }))

  return (
    <Vereist ok={r.club || r.beheer}>
      <Melding ok={actie.ok} fout={actie.fout} />
      {!seizoenen ? (
        <Laden />
      ) : (
        <div className="space-y-4">
          {/* Seizoen: kiezen, status, en (zelden) een nieuw seizoen */}
          <Kaart aria-label="Seizoen">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
                <div>
                  <label className="label text-gedempt" htmlFor="seizoen">Seizoen</label>
                  <select id="seizoen" value={seizoenId} onChange={(e) => setGekozen(e.target.value)} className="veld min-w-40 text-base font-semibold">
                    {seizoenen.map((x) => <option key={x.id} value={x.id}>{x.naam}</option>)}
                  </select>
                </div>
                {seizoen && (
                  <div className="pb-2.5 text-sm">
                    <span className="mr-3">{datumNl(seizoen.start)} – {datumNl(seizoen.einde)}</span>
                    <Badge kleur={seizoen.status === 'actief' ? 'groen' : seizoen.status === 'gepland' ? 'geel' : 'grijs'}>{seizoen.status}</Badge>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {seizoen && schrijf && seizoen.status !== 'actief' && (
                  <Knop variant="secundair" onClick={() => activeer(seizoen.id)}>Activeren</Knop>
                )}
                {seizoen && magVerwijderen && seizoen.status !== 'actief' && (
                  <Knop variant="stil" aria-label={`Seizoen ${seizoen.naam} verwijderen`} onClick={() => verwijder('seizoen', seizoen.id, `Seizoen ${seizoen.naam}`)}>
                    Verwijderen
                  </Knop>
                )}
                {schrijf && (
                  <Knop variant="secundair" aria-expanded={toonSeizoen} onClick={() => setToonSeizoen(!toonSeizoen)}>Nieuw seizoen</Knop>
                )}
              </div>
            </div>
            {schrijf && toonSeizoen && (
              <form action={nieuwSeizoen} className="mt-4 flex flex-wrap items-end gap-3 border-t border-rand pt-4">
                <div>
                  <label className="label" htmlFor="start">Start</label>
                  <input id="start" name="start" type="date" required className="veld" />
                </div>
                <div>
                  <label className="label" htmlFor="einde">Einde</label>
                  <input id="einde" name="einde" type="date" required className="veld" />
                </div>
                <label className="flex items-center gap-2 py-2 text-sm">
                  <input type="checkbox" name="kopie" defaultChecked className="size-4 accent-rood" /> Teams van het actieve seizoen overnemen
                </label>
                <Knop type="submit" disabled={actie.bezig}>Seizoen aanmaken</Knop>
              </form>
            )}
          </Kaart>

          {/* Kerncijfers */}
          <div className="grid gap-4 sm:grid-cols-3">
            <Kaart>
              <p className="text-sm text-gedempt">Actieve teams</p>
              <p className="mt-1 text-3xl font-bold">{actieveTeams.length}</p>
            </Kaart>
            <Kaart>
              <p className="text-sm text-gedempt">Leeftijden met team</p>
              <p className="mt-1 text-3xl font-bold">
                {perLeeftijd.filter((l) => l.aantal > 0).length} <span className="text-base font-medium text-gedempt">van {perLeeftijd.length}</span>
              </p>
            </Kaart>
            <Kaart>
              <p className="text-sm text-gedempt">Per niveau</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {perNiveau.length === 0 && <span className="text-sm text-gedempt">–</span>}
                {perNiveau.map((x) => <NiveauLabel key={x.n} niveau={x.n} tekst={`${x.aantal} ${x.n}`} />)}
              </div>
            </Kaart>
          </div>

          {/* Teams */}
          <Kaart className="p-0 md:p-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rand px-5 py-4 md:px-6">
              <h2 className="font-semibold">Teams {seizoen?.naam}</h2>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 rounded-xl border border-rand px-3 text-gedempt focus-within:border-inkt">
                  <Icoon naam="zoek" grootte={16} />
                  <input aria-label="Zoek team" placeholder="Zoek team" value={zoek} onChange={(e) => setZoek(e.target.value)} className="w-32 bg-transparent py-2 text-sm text-tekst outline-none" />
                </label>
                <div role="group" aria-label="Filter op niveau" className="flex rounded-xl bg-zinc-500/10 p-0.5">
                  {['', ...niveaus].map((n) => (
                    <button
                      key={n || 'alle'}
                      aria-pressed={filter === n}
                      onClick={() => setFilter(n)}
                      className={cn('rounded-[10px] px-3 py-1.5 text-xs font-semibold', filter === n ? 'bg-kaart shadow-sm' : 'text-gedempt hover:text-tekst')}
                    >
                      {n ? n.charAt(0).toUpperCase() + n.slice(1) : 'Alle'}
                    </button>
                  ))}
                </div>
                {schrijf && seizoenId && (
                  <Knop aria-expanded={toonTeam} onClick={() => setToonTeam(!toonTeam)}>
                    <Icoon naam="plus" grootte={16} /> Team toevoegen
                  </Knop>
                )}
              </div>
            </div>

            {schrijf && seizoenId && toonTeam && (
              <form action={nieuwTeam} className="flex flex-wrap items-end gap-3 border-b border-rand bg-rood/5 px-5 py-4 md:px-6">
                <div className="min-w-36 flex-1">
                  <label className="label" htmlFor="naam">Teamnaam</label>
                  <input id="naam" name="naam" required placeholder="bv. U13 B" className="veld" />
                </div>
                <div className="min-w-28 flex-1">
                  <label className="label" htmlFor="leeftijd">Leeftijd</label>
                  <select id="leeftijd" name="leeftijd" className="veld">
                    <option value="">-</option>
                    {s.leeftijden.map((l) => <option key={l.id} value={l.id}>{l.code}</option>)}
                  </select>
                </div>
                <div className="min-w-36 flex-1">
                  <label className="label" htmlFor="soort">Soort</label>
                  <select id="soort" name="soort" className="veld">
                    <option value="wedstrijdteam">wedstrijdteam</option>
                    <option value="trainingsgroep">trainingsgroep</option>
                    <option value="keepersgroep">keepersgroep</option>
                  </select>
                </div>
                <div className="min-w-36 flex-1">
                  <label className="label" htmlFor="niveau">Niveau</label>
                  <select id="niveau" name="niveau" className="veld">
                    <option value="">-</option>
                    {niveaus.map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
                <div className="flex gap-2">
                  <Knop type="button" variant="secundair" onClick={() => setToonTeam(false)}>Annuleren</Knop>
                  <Knop type="submit" disabled={actie.bezig}>Opslaan</Knop>
                </div>
              </form>
            )}

            {teams.length === 0 ? (
              <p className="px-6 py-8 text-center text-sm text-gedempt">Nog geen teams in dit seizoen.</p>
            ) : zichtbaar.length === 0 ? (
              <p className="px-6 py-8 text-center text-sm text-gedempt">Geen teams gevonden voor deze filter.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="tabel min-w-[640px]">
                  <thead>
                    <tr>
                      <th className="pl-5 md:pl-6">Team</th>
                      <th>Leeftijd</th>
                      <th>Soort</th>
                      <th>Niveau</th>
                      <th>Status</th>
                      {(schrijf || magVerwijderen) && <th className="pr-5 text-right md:pr-6">Acties</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {zichtbaar.map((t) => (
                      <tr key={t.id} className={cn('hover:bg-zinc-500/5', !t.actief && 'text-gedempt')}>
                        <td className="pl-5 align-middle! text-[15px] font-semibold md:pl-6">{t.naam}</td>
                        <td className="align-middle!">{t.leeftijdId ? lft.get(t.leeftijdId) : '–'}</td>
                        <td className="align-middle!">{t.soort}</td>
                        <td className="align-middle!">{t.niveau ? <NiveauLabel niveau={t.niveau} tekst={t.niveau} /> : '–'}</td>
                        <td className="align-middle!">
                          <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold', t.actief ? 'text-emerald-700 dark:text-emerald-400' : 'text-gedempt')}>
                            <span className={cn('size-2 rounded-full', t.actief ? 'bg-emerald-500' : 'bg-zinc-400')} />
                            {t.actief ? 'Actief' : 'Inactief'}
                          </span>
                        </td>
                        {(schrijf || magVerwijderen) && (
                          <td className="whitespace-nowrap pr-5 text-right align-middle! md:pr-6">
                            {schrijf && (
                              <button
                                aria-label={`Team ${t.naam} ${t.actief ? 'deactiveren' : 'activeren'}`}
                                title={t.actief ? 'Deactiveren' : 'Activeren'}
                                onClick={() => wisselTeam(t.id, t.actief)}
                                className="inline-grid size-9 place-items-center rounded-lg text-gedempt hover:bg-zinc-500/10 hover:text-tekst"
                              >
                                <Icoon naam={t.actief ? 'pauze' : 'start'} grootte={18} />
                              </button>
                            )}
                            {magVerwijderen && (
                              <button
                                aria-label={`Team ${t.naam} verwijderen`}
                                title="Verwijderen"
                                onClick={() => verwijder('team', t.id, `Team ${t.naam}`)}
                                className="inline-grid size-9 place-items-center rounded-lg text-rood hover:bg-rood hover:text-white"
                              >
                                <Icoon naam="prullenbak" grootte={18} />
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Kaart>

          {/* Leeftijdscategorieën: dekking per categorie, beheer op aanvraag */}
          <Kaart>
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-semibold">Leeftijdscategorieën</h2>
                <p className="text-sm text-gedempt">Aantal actieve teams per categorie – grijs = nog geen team</p>
              </div>
              {(schrijf || magVerwijderen) && (
                <Knop variant="stil" aria-expanded={beheerLeeftijden} onClick={() => setBeheerLeeftijden(!beheerLeeftijden)}>
                  {beheerLeeftijden ? 'Klaar' : 'Categorieën beheren'}
                </Knop>
              )}
            </div>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-2">
              {perLeeftijd.map((l) => (
                <li key={l.id} className={cn('relative flex flex-col items-center rounded-xl py-2', l.aantal ? 'bg-rood/10 text-rood' : 'bg-zinc-500/10 text-gedempt')}>
                  <span className="text-xs font-semibold">{l.code}</span>
                  <span className="text-lg font-bold">{l.aantal}</span>
                  {beheerLeeftijden && magVerwijderen && (
                    <button
                      aria-label={`Categorie ${l.code} verwijderen`}
                      title={`${l.code} verwijderen`}
                      onClick={() => verwijder('leeftijd', l.id, `Categorie ${l.code}`)}
                      className="absolute top-0.5 right-0.5 grid size-6 place-items-center rounded-md text-gedempt hover:bg-rood hover:text-white"
                    >
                      <Icoon naam="sluit" grootte={12} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {beheerLeeftijden && schrijf && (
              <form action={nieuweLeeftijd} className="mt-4 flex flex-wrap items-end gap-3 border-t border-rand pt-4">
                <div>
                  <label className="label" htmlFor="code">Code</label>
                  <input id="code" name="code" required placeholder="U23" className="veld w-28" />
                </div>
                <div>
                  <label className="label" htmlFor="lnaam">Naam</label>
                  <input id="lnaam" name="lnaam" placeholder="Beloften" className="veld" />
                </div>
                <div>
                  <label className="label" htmlFor="volgorde">Volgorde</label>
                  <input id="volgorde" name="volgorde" type="number" className="veld w-24" />
                </div>
                <Knop type="submit" variant="secundair" disabled={actie.bezig}>Toevoegen</Knop>
              </form>
            )}
          </Kaart>
        </div>
      )}
    </Vereist>
  )
}

const NIVEAUS = ['gewestelijk', 'provinciaal', 'interprovinciaal']

function NiveauLabel({ niveau, tekst }: { niveau: string; tekst: string }) {
  const kleur =
    niveau === 'interprovinciaal'
      ? 'bg-inkt text-white dark:bg-zinc-200 dark:text-zinc-900'
      : niveau === 'provinciaal'
        ? 'bg-geel/25 text-yellow-800 dark:text-geel'
        : 'bg-zinc-500/10 text-tekst'
  return <span className={cn('inline-block whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold', kleur)}>{tekst}</span>
}
