import { useState } from 'react'
import { useSessie } from '../../sessie'
import { map } from '../../data/repo'
import { Badge, Kaart, Knop, Laden, Melding, Vereist, datumNl, useActie, useLaden } from '../../ui'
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
  const seizoenId = gekozen || s.actiefSeizoen?.id || seizoenen?.[0]?.id || ''
  const teams = s.teams.filter((t) => t.seizoenId === seizoenId)
  const lft = new Map(s.leeftijden.map((l) => [l.id, l.code]))
  const schrijf = r.clubSchrijven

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
      return klaar(`Team ${naam} toegevoegd.`)
    })
  }

  function wisselTeam(id: string, actief: boolean) {
    void actie.voer(async () => {
      await s.repo.wijzig('teams', id, { Actief: !actief })
      return klaar(actief ? 'Team gedeactiveerd.' : 'Team geactiveerd.')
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

  return (
    <Vereist ok={r.club || r.beheer}>
      <Melding ok={actie.ok} fout={actie.fout} />
      {!seizoenen ? (
        <Laden />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Kaart>
            <h2 className="mb-3 font-semibold">Seizoenen</h2>
            <ul className="space-y-2 text-sm">
              {seizoenen.map((x) => (
                <li key={x.id} className="flex items-center justify-between gap-2">
                  <button onClick={() => setGekozen(x.id)} className={x.id === seizoenId ? 'font-semibold text-rood' : 'hover:text-rood'}>
                    {x.naam} <span className="text-gedempt">({datumNl(x.start)} – {datumNl(x.einde)})</span>
                  </button>
                  <span className="flex items-center gap-2">
                    <Badge kleur={x.status === 'actief' ? 'groen' : x.status === 'gepland' ? 'geel' : 'grijs'}>{x.status}</Badge>
                    {schrijf && x.status !== 'actief' && (
                      <Knop variant="stil" onClick={() => activeer(x.id)}>Activeren</Knop>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            {schrijf && (
              <form action={nieuwSeizoen} className="mt-5 grid gap-3 border-t border-rand pt-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="start">Start</label>
                  <input id="start" name="start" type="date" required className="veld" />
                </div>
                <div>
                  <label className="label" htmlFor="einde">Einde</label>
                  <input id="einde" name="einde" type="date" required className="veld" />
                </div>
                <label className="flex items-center gap-2 text-sm sm:col-span-2">
                  <input type="checkbox" name="kopie" defaultChecked /> Teams van het actieve seizoen overnemen
                </label>
                <div className="sm:col-span-2">
                  <Knop type="submit" disabled={actie.bezig}>Seizoen aanmaken</Knop>
                </div>
              </form>
            )}
          </Kaart>

          <Kaart>
            <h2 className="mb-3 font-semibold">Teams {seizoenen.find((x) => x.id === seizoenId)?.naam}</h2>
            {teams.length === 0 && <p className="text-sm text-gedempt">Nog geen teams.</p>}
            <ul className="space-y-1 text-sm">
              {teams.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2">
                  <span className={t.actief ? '' : 'text-gedempt line-through'}>
                    {t.naam} <span className="text-gedempt">{t.leeftijdId ? lft.get(t.leeftijdId) : ''} · {t.soort}{t.niveau ? ` · ${t.niveau}` : ''}</span>
                  </span>
                  {schrijf && (
                    <Knop variant="stil" onClick={() => wisselTeam(t.id, t.actief)}>{t.actief ? 'Deactiveren' : 'Activeren'}</Knop>
                  )}
                </li>
              ))}
            </ul>
            {schrijf && seizoenId && (
              <form action={nieuwTeam} className="mt-5 grid gap-3 border-t border-rand pt-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="naam">Teamnaam</label>
                  <input id="naam" name="naam" required placeholder="U13 A" className="veld" />
                </div>
                <div>
                  <label className="label" htmlFor="leeftijd">Leeftijd</label>
                  <select id="leeftijd" name="leeftijd" className="veld">
                    <option value="">-</option>
                    {s.leeftijden.map((l) => <option key={l.id} value={l.id}>{l.code}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="soort">Soort</label>
                  <select id="soort" name="soort" className="veld">
                    <option value="wedstrijdteam">wedstrijdteam</option>
                    <option value="trainingsgroep">trainingsgroep</option>
                    <option value="keepersgroep">keepersgroep</option>
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="niveau">Niveau</label>
                  <input id="niveau" name="niveau" placeholder="provinciaal" className="veld" />
                </div>
                <div className="sm:col-span-2">
                  <Knop type="submit" disabled={actie.bezig}>Team toevoegen</Knop>
                </div>
              </form>
            )}
          </Kaart>

          <Kaart className="lg:col-span-2">
            <h2 className="mb-3 font-semibold">Leeftijdscategorieen</h2>
            <div className="flex flex-wrap gap-1">
              {s.leeftijden.map((l) => <Badge key={l.id}>{l.code}</Badge>)}
            </div>
            {schrijf && (
              <form action={nieuweLeeftijd} className="mt-4 flex flex-wrap items-end gap-3">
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
