import { hoofdletter } from '../../data/tekst'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Icoon, type IcoonNaam } from '../../iconen'
import { useSessie } from '../../sessie'
import { map, type Leeftijd, type Team } from '../../data/repo'
import { Badge, Kaart, Knop, Laden, Melding, Vereist, cn, datumNl, useActie, useLaden } from '../../ui'
import { useAdminRechten } from './Layout'
import { stafPerTeam, type Staflid } from '../../data/medewerkers'

export function Structuur() {
  const s = useSessie()
  const r = useAdminRechten()
  const actie = useActie()
  const { data: seizoenen, herlaad } = useLaden(
    async () => (await s.repo.lijst('seizoenen', map.seizoen)).sort((a, b) => b.start.localeCompare(a.start)),
    [s],
  )
  const { data: staf } = useLaden(async () => {
    const [personen, toekenningen] = await Promise.all([s.repo.lijst('personen', map.persoon), s.repo.lijst('gebruikerRollen', map.gebruikerRol)])
    return stafPerTeam(toekenningen, personen, s.rollen)
  }, [s])
  const [gekozen, setGekozen] = useState('')
  const [toonSeizoen, setToonSeizoen] = useState(false)
  const [toonTeam, setToonTeam] = useState(false)
  const [beheerLeeftijden, setBeheerLeeftijden] = useState(false)
  const [filter, setFilter] = useState('')
  const [zoek, setZoek] = useState('')
  const [bewerk, setBewerk] = useState<string | null>(null)
  const [sleep, setSleep] = useState<string | null>(null)
  const [lokaal, setLokaal] = useState<string[] | null>(null)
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
        // Achteraan als de lijst al een eigen volgorde heeft, anders op naam tussen de andere
        Volgorde: teams.length && teams.every((t) => t.volgorde !== null) ? Math.max(...teams.map((t) => t.volgorde!)) + 1 : '',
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

  function bewaarTeam(id: string, form: FormData) {
    void actie.voer(async () => {
      const naam = String(form.get('naam')).trim()
      if (!naam) throw new Error('Geef het team een naam.')
      if (teams.some((t) => t.id !== id && t.naam.toLowerCase() === naam.toLowerCase())) throw new Error('Dit team bestaat al in dit seizoen.')
      await s.repo.wijzig('teams', id, {
        Title: naam,
        LeeftijdId: String(form.get('leeftijd') ?? ''),
        Soort: String(form.get('soort')),
        Niveau: String(form.get('niveau') ?? ''),
      })
      setBewerk(null)
      return klaar(`Team ${naam} bewaard.`)
    })
  }

  /** Volgorde bewaren: enkel de teams waarvan de plaats veranderde */
  function bewaarVolgorde(ids: string[]) {
    setLokaal(ids)
    void actie.voer(async () => {
      const wijzigingen = ids
        .map((id, i) => ({ id, velden: { Volgorde: i + 1 }, oud: teams.find((t) => t.id === id)?.volgorde }))
        .filter((x) => x.oud !== x.velden.Volgorde)
        .map(({ id, velden }) => ({ id, velden }))
      try {
        for (const w of wijzigingen) await s.repo.wijzig('teams', w.id, w.velden)
      } catch (e) {
        setLokaal(null)
        throw e
      }
      return klaar('Volgorde bewaard.')
    })
  }

  function verplaats(id: string, naar: string | number) {
    const ids = geordend.map((t) => t.id)
    const van = ids.indexOf(id)
    const doel = typeof naar === 'number' ? naar : ids.indexOf(naar)
    if (van < 0 || doel < 0 || doel >= ids.length || van === doel) return
    ids.splice(doel, 0, ...ids.splice(van, 1))
    bewaarVolgorde(ids)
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
  // Na het slepen meteen de nieuwe volgorde tonen; teams die er later bij komen, achteraan
  const plaats = (t: Team) => {
    const i = lokaal ? lokaal.indexOf(t.id) : -1
    return i >= 0 ? i : 10000 + (t.volgorde ?? 10000)
  }
  const geordend = [...teams].sort((a, b) => plaats(a) - plaats(b) || a.naam.localeCompare(b.naam, 'nl', { numeric: true }))
  const zichtbaar = geordend.filter((t) => !filter || t.niveau === filter).filter((t) => !q || t.naam.toLowerCase().includes(q))
  const magSlepen = schrijf && !filter && !q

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
                    {seizoenen.map((x) => <option key={x.id} value={x.id}>{hoofdletter(String(x.naam))}</option>)}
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

          {/* Teams: lijst in eigen volgorde, slepen met de greep */}
          <Kaart className="overflow-hidden p-0! md:p-0!">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-inkt px-5 py-3 text-white md:px-6">
              <h2 className="font-semibold">Teams {seizoen?.naam}</h2>
              {schrijf && seizoenId && (
                <Knop aria-expanded={toonTeam} onClick={() => setToonTeam(!toonTeam)}>
                  <Icoon naam="plus" grootte={16} /> Toevoegen
                </Knop>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 border-b border-rand px-5 py-3 md:px-6">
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
              {schrijf && (
                <span className="ml-auto text-xs text-gedempt">
                  {magSlepen ? 'Sleep aan ≡ om de volgorde te wijzigen' : 'Volgorde wijzigen kan zonder zoeken of filter'}
                </span>
              )}
            </div>

            {schrijf && seizoenId && toonTeam && (
              <form action={nieuwTeam} className="flex flex-wrap items-end gap-3 border-b border-rand bg-rood/5 px-5 py-4 md:px-6">
                <TeamVelden leeftijden={s.leeftijden} niveaus={niveaus} />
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
              <>
              <div aria-hidden className="hidden items-center gap-3 border-b border-rand px-3 py-2 text-xs font-semibold uppercase tracking-wide text-gedempt md:flex md:px-4">
                <span className="size-8" />
                <span className="w-6" />
                <span className="min-w-0 flex-1">Team</span>
                <span className="w-80 shrink-0">Stafleden</span>
                <span className="w-32 shrink-0" />
                <span className="flex shrink-0 gap-1">
                  {Array.from({ length: (schrijf ? 2 : 0) + (magVerwijderen ? 1 : 0) + 1 }, (_, k) => <span key={k} className="size-8" />)}
                </span>
              </div>
              <ul aria-label="Teams">
                {zichtbaar.map((t, i) =>
                  bewerk === t.id ? (
                    <li key={t.id} className="border-b border-rand bg-geel/10 px-5 py-4 last:border-b-0 md:px-6">
                      <form action={(f) => bewaarTeam(t.id, f)} className="flex flex-wrap items-end gap-3">
                        <TeamVelden leeftijden={s.leeftijden} niveaus={niveaus} team={t} />
                        <div className="flex gap-2">
                          <Knop type="button" variant="secundair" onClick={() => setBewerk(null)}>Annuleren</Knop>
                          <Knop type="submit" disabled={actie.bezig}>Bewaren</Knop>
                        </div>
                      </form>
                    </li>
                  ) : (
                    <li
                      key={t.id}
                      onDragOver={(e) => magSlepen && sleep && e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault()
                        if (sleep) verplaats(sleep, t.id)
                        setSleep(null)
                      }}
                      className={cn(
                        'flex items-center gap-3 border-b border-rand px-3 py-2 last:border-b-0 odd:bg-zinc-500/[0.03] md:px-4',
                        sleep === t.id && 'opacity-40',
                        !t.actief && 'text-gedempt',
                      )}
                    >
                      {magSlepen ? (
                        <button
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.effectAllowed = 'move'
                            setSleep(t.id)
                          }}
                          onDragEnd={() => setSleep(null)}
                          onKeyDown={(e) => {
                            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                              e.preventDefault()
                              verplaats(t.id, i + (e.key === 'ArrowUp' ? -1 : 1))
                            }
                          }}
                          aria-label={`${t.naam} verplaatsen (pijltjes omhoog of omlaag)`}
                          title="Slepen om te verplaatsen"
                          className="grid size-8 cursor-grab place-items-center rounded-lg text-gedempt hover:bg-zinc-500/10 hover:text-tekst active:cursor-grabbing"
                        >
                          <Icoon naam="greep" grootte={18} />
                        </button>
                      ) : (
                        <span className="size-8" />
                      )}
                      <span className="w-6 text-right text-xs text-gedempt tabular-nums">{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className={cn('font-semibold', !t.actief && 'line-through')}>{t.naam}</span>
                        <span className="ml-2 text-xs text-gedempt">
                          {[t.leeftijdId ? lft.get(t.leeftijdId) : '', t.soort].filter(Boolean).join(' · ')}
                        </span>
                        {!!staf?.get(t.id)?.length && (
                          <span className="block text-xs text-gedempt md:hidden">{staf.get(t.id)!.map((l) => `${l.naam} (${l.functie})`).join(', ')}</span>
                        )}
                      </span>
                      <Stafleden team={t.naam} leden={staf?.get(t.id) ?? []} />
                      <span className="hidden w-32 shrink-0 items-center justify-end gap-1 sm:flex">
                        {!t.actief && <Badge>inactief</Badge>}
                        {t.niveau && <NiveauLabel niveau={t.niveau} tekst={t.niveau} />}
                      </span>
                      <span className="flex shrink-0 gap-1">
                        {schrijf && (
                          <ActieKnop kleur="bg-geel/30 text-yellow-900 dark:text-geel" label={`Team ${t.naam} bewerken`} titel="Bewerken" onClick={() => setBewerk(t.id)} icoon="potlood" />
                        )}
                        {magVerwijderen && (
                          <ActieKnop kleur="bg-rood/10 text-rood" label={`Team ${t.naam} verwijderen`} titel="Verwijderen" onClick={() => verwijder('team', t.id, `Team ${t.naam}`)} icoon="sluit" />
                        )}
                        <Link
                          to={`/spelers?team=${encodeURIComponent(t.id)}`}
                          aria-label={`Spelers van ${t.naam}`}
                          title="Spelers"
                          className="grid size-8 place-items-center rounded-lg bg-sky-500/15 text-sky-800 hover:brightness-95 dark:text-sky-300"
                        >
                          <Icoon naam="shirt" grootte={16} />
                        </Link>
                        {schrijf && (
                          <ActieKnop
                            kleur={t.actief ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300' : 'bg-zinc-500/10 text-gedempt'}
                            label={`Team ${t.naam} ${t.actief ? 'deactiveren' : 'activeren'}`}
                            titel={t.actief ? 'Actief – klik om te deactiveren' : 'Inactief – klik om te activeren'}
                            onClick={() => wisselTeam(t.id, t.actief)}
                            icoon={t.actief ? 'pauze' : 'start'}
                          />
                        )}
                      </span>
                    </li>
                  ),
                )}
              </ul>
              </>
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

/** Kolom Stafleden: wie aan het team gekoppeld is, met de functie; een klik opent de medewerker */
function Stafleden({ team, leden }: { team: string; leden: Staflid[] }) {
  return (
    <span aria-label={`Stafleden ${team}`} className="hidden w-80 shrink-0 text-sm md:block">
      {leden.length === 0 ? (
        <span className="text-xs text-gedempt">Nog geen stafleden</span>
      ) : (
        leden.map((l, k) => (
          <span key={`${l.persoonId}-${l.functie}`}>
            {k > 0 && ', '}
            <Link to={`/admin/gebruikers/${l.persoonId}`} className="hover:text-rood">{l.naam}</Link>
            <span className="text-xs text-gedempt"> ({l.functie})</span>
          </span>
        ))
      )}
    </span>
  )
}

function NiveauLabel({ niveau, tekst }: { niveau: string; tekst: string }) {
  const kleur =
    niveau === 'interprovinciaal'
      ? 'bg-inkt text-white dark:bg-zinc-200 dark:text-zinc-900'
      : niveau === 'provinciaal'
        ? 'bg-geel/25 text-yellow-800 dark:text-geel'
        : 'bg-zinc-500/10 text-tekst'
  return <span className={cn('inline-block whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold', kleur)}>{tekst}</span>
}

function ActieKnop({ kleur, label, titel, onClick, icoon }: { kleur: string; label: string; titel: string; onClick: () => void; icoon: IcoonNaam }) {
  return (
    <button aria-label={label} title={titel} onClick={onClick} className={cn('grid size-8 place-items-center rounded-lg hover:brightness-95', kleur)}>
      <Icoon naam={icoon} grootte={16} />
    </button>
  )
}

/** Velden voor een nieuw of bestaand team */
function TeamVelden({ leeftijden, niveaus, team }: { leeftijden: Leeftijd[]; niveaus: string[]; team?: Team }) {
  const id = (x: string) => (team ? `${x}-${team.id}` : x)
  return (
    <>
      <div className="min-w-36 flex-1">
        <label className="label" htmlFor={id('naam')}>Teamnaam</label>
        <input id={id('naam')} name="naam" required defaultValue={team?.naam} placeholder="bv. U13 B" className="veld" />
      </div>
      <div className="min-w-28 flex-1">
        <label className="label" htmlFor={id('leeftijd')}>Leeftijd</label>
        <select id={id('leeftijd')} name="leeftijd" defaultValue={team?.leeftijdId ?? ''} className="veld">
          <option value="">-</option>
          {leeftijden.map((l) => <option key={l.id} value={l.id}>{hoofdletter(String(l.code))}</option>)}
        </select>
      </div>
      <div className="min-w-36 flex-1">
        <label className="label" htmlFor={id('soort')}>Soort</label>
        <select id={id('soort')} name="soort" defaultValue={team?.soort ?? 'wedstrijdteam'} className="veld">
          <option value="wedstrijdteam">Wedstrijdteam</option>
          <option value="trainingsgroep">Trainingsgroep</option>
          <option value="keepersgroep">Keepersgroep</option>
        </select>
      </div>
      <div className="min-w-36 flex-1">
        <label className="label" htmlFor={id('niveau')}>Niveau</label>
        <select id={id('niveau')} name="niveau" defaultValue={team?.niveau ?? ''} className="veld">
          <option value="">-</option>
          {niveaus.map((n) => <option key={n} value={n}>{hoofdletter(String(n))}</option>)}
        </select>
      </div>
    </>
  )
}
