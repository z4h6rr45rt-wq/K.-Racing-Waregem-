import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map, volledigeNaam } from '../../data/repo'
import { POSITIES } from '../../data/scouting'
import { nieuwId } from '../../data/iop'
import {
  ACTIE_SOORTEN,
  BEWAARTERMIJN_MAANDEN,
  STAP_SOORTEN,
  achterstallig,
  contactToegelaten,
  naarStap,
  overBewaartermijn,
  splitsNaam,
  standaardStappen,
  stappenVoor,
  trechter,
  volgendSeizoen,
  type ActieSoort,
  type Dossier,
  type Richting,
  type Stap,
} from '../../data/rekrutering'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'

const zonderFictief = (t: string) => t.replace(/\s*\(fictief\)/, '')

function useRekRecht() {
  const s = useSessie()
  return { heeft: (h: 'B' | 'A' | 'W' | 'V' | 'G') => s.heeftErgens('rekrutering', h) }
}

type Data = Awaited<ReturnType<typeof laad>>
async function laad(s: ReturnType<typeof useSessie>) {
  const [stappen, dossiers, ps, st, gr] = await Promise.all([
    s.repo.lijst('rekruteringsstappen', map.rekruteringsstap),
    s.repo.lijst('rekrutering', map.rekrutering),
    s.repo.lijst('personen', map.persoon),
    s.repo.lijst('spelerTeams', map.spelerTeam),
    s.repo.lijst('gebruikerRollen', map.gebruikerRol).catch(() => []),
  ])
  const rekRollen = new Set(s.rollen.filter((x) => x.rechten.has('rekrutering:W')).map((x) => x.id))
  const metRecht = new Set(gr.filter((g) => rekRollen.has(g.rolId)).map((g) => g.persoonId))
  const medewerkers = ps.filter((p) => metRecht.has(p.id) && p.email && !p.gearchiveerd).map((p) => ({ email: p.email, naam: `${p.voornaam} ${p.achternaam}` }))
  // eigen spelers (actief seizoen) voor uitgaande dossiers
  const seizoenTeams = new Set(s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id).map((t) => t.id))
  const spelerIds = new Set(st.filter((x) => seizoenTeams.has(x.teamId) && (!x.tot || x.tot >= vandaag())).map((x) => x.persoonId))
  const eigenSpelers = ps.filter((p) => spelerIds.has(p.id) && !p.gearchiveerd).sort((a, b) => a.achternaam.localeCompare(b.achternaam))
  return { stappen, dossiers, medewerkers, eigenSpelers, personen: new Map(ps.map((p) => [p.id, p])) }
}

const naamVan = (d: Data, email: string) => {
  const p = [...d.personen.values()].find((x) => x.email && x.email.toLowerCase() === email.toLowerCase())
  return p ? `${p.voornaam} ${p.achternaam}` : email
}
const initialen = (naam: string) => naam.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((x) => x[0]!.toUpperCase()).join('')
const STAP_KLEUR: Record<Stap['soort'], 'grijs' | 'groen' | 'rood'> = { open: 'grijs', gewonnen: 'groen', verloren: 'rood' }

function Keuze<T extends string>({ label, opties, waarde, kies, naam }: { label: string; opties: readonly T[]; waarde: T; kies: (v: T) => void; naam?: (v: T) => string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {opties.map((o) => (
        <button key={o} type="button" role="radio" aria-checked={waarde === o} onClick={() => kies(o)}
          className={cn('rounded-xl border px-3 py-1.5 text-sm font-semibold', waarde === o ? 'border-inkt bg-inkt text-white' : 'border-rand bg-kaart hover:border-inkt')}>
          {naam ? naam(o) : o}
        </button>
      ))}
    </div>
  )
}

// ---------------------------------------------------------- overzicht

export function Rekrutering() {
  const s = useSessie()
  const r = useRekRecht()
  const [zoek] = useSearchParams()
  const vanScout = zoek.get('scout')
  const [tab, setTab] = useState<'pijplijn' | 'stappen' | 'opschonen'>('pijplijn')
  const [richting, setRichting] = useState<Richting>(zoek.get('richting') === 'uitgaand' ? 'uitgaand' : 'inkomend')
  const [leeftijd, setLeeftijd] = useState('')
  const [mijn, setMijn] = useState(false)
  const [nieuw, setNieuw] = useState(!!vanScout)
  const { data, fout, herlaad } = useLaden(() => laad(s), [s])
  const knop = (v: typeof tab, label: string) => (
    <button key={v} onClick={() => setTab(v)} aria-pressed={tab === v} className={cn('px-3 py-2', tab === v ? 'bg-inkt font-semibold text-white' : 'hover:bg-papier')}>{label}</button>
  )
  return (
    <Vereist ok={r.heeft('B')}>
      <PaginaKop titel="Rekrutering en transfers" uitleg="Nieuwe spelers aantrekken en vertrekkende spelers opvolgen, stap voor stap. Stappen met een slotje vragen eerst een akkoord van de coördinator.">
        {r.heeft('A') && tab === 'pijplijn' && !nieuw && <Knop onClick={() => setNieuw(true)}>Nieuw dossier</Knop>}
      </PaginaKop>
      <div className="mb-4 flex overflow-x-auto rounded-xl border border-rand bg-kaart text-sm">
        {knop('pijplijn', 'Pijplijn')}
        {r.heeft('G') && knop('stappen', 'Stappen instellen')}
        {r.heeft('V') && knop('opschonen', 'Opschonen')}
      </div>
      {fout ? <p className="text-sm text-rood">{fout}</p> : !data ? <Laden /> : tab === 'stappen' ? (
        <Stappen data={data} herlaad={herlaad} />
      ) : tab === 'opschonen' ? (
        <Opschonen data={data} herlaad={herlaad} />
      ) : (
        <>
          {nieuw && <NieuwDossier data={data} richting={richting} scoutId={vanScout} sluit={() => setNieuw(false)} />}
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Keuze label="Richting" opties={['inkomend', 'uitgaand'] as const} waarde={richting} kies={setRichting} />
            <select aria-label="Leeftijd" className="veld" style={{ width: 120 }} value={leeftijd} onChange={(e) => setLeeftijd(e.target.value)}>
              <option value="">alle</option>
              {s.leeftijden.map((l) => <option key={l.id} value={l.code}>{l.code}</option>)}
            </select>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={mijn} onChange={(e) => setMijn(e.target.checked)} /> enkel mijn dossiers</label>
          </div>
          <Bord data={data} richting={richting} filter={(d) => (!leeftijd || d.leeftijd === leeftijd) && (!mijn || d.verantwoordelijke.toLowerCase() === s.email.toLowerCase())} />
        </>
      )}
    </Vereist>
  )
}

function Bord({ data, richting, filter }: { data: Data; richting: Richting; filter: (d: Dossier) => boolean }) {
  const stappen = stappenVoor(richting, data.stappen)
  const dossiers = data.dossiers.filter((d) => d.richting === richting && filter(d))
  const t = trechter(dossiers, data.stappen, richting)
  if (!stappen.length) return <Kaart><p className="text-sm text-gedempt">Nog geen stappen voor deze richting. Stel ze in onder <i>Stappen instellen</i>.</p></Kaart>
  return (
    <>
      <p className="mb-3 text-sm text-gedempt">
        {t.open} lopend · {t.gewonnen} {richting === 'inkomend' ? 'aangetrokken' : 'vertrokken'} · {t.verloren} {richting === 'inkomend' ? 'afgehaakt' : 'gebleven'}
        {t.slaagkans !== null && ` · slaagkans ${t.slaagkans}%`}
      </p>
      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 md:mx-0 md:px-0" aria-label="Pijplijn">
        {stappen.map((stap) => {
          const lijst = dossiers.filter((d) => d.stapId === stap.id).sort((a, b) => (a.volgendeDatum || '9').localeCompare(b.volgendeDatum || '9'))
          return (
            <section key={stap.id} aria-label={stap.naam} className="w-60 shrink-0 snap-start rounded-2xl border border-rand bg-papier/60 p-2">
              <h3 className="flex items-center justify-between px-2 py-1.5 text-xs font-semibold tracking-wide uppercase">
                <span>{stap.akkoord && <span title="akkoord nodig" aria-label="akkoord nodig">🔒 </span>}{stap.naam}</span>
                <span className={cn('rounded-full px-2 py-0.5', stap.soort === 'gewonnen' ? 'bg-emerald-600 text-white' : stap.soort === 'verloren' ? 'bg-rood/10 text-rood' : 'bg-kaart text-gedempt')}>{lijst.length}</span>
              </h3>
              <ul className="space-y-2">
                {lijst.map((d) => {
                  const laat = achterstallig(d, stap, vandaag())
                  return (
                    <li key={d.id}>
                      <Link to={`/rekrutering/${d.id}`} className="block rounded-xl border border-rand bg-kaart p-3 hover:border-inkt">
                        <span className="flex items-start justify-between gap-2">
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold">{zonderFictief(d.naam)}</span>
                            <span className="block truncate text-xs text-gedempt">{[d.club, d.leeftijd, d.positie].filter(Boolean).join(' · ')}</span>
                          </span>
                          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-papier text-[10px] font-bold" title={naamVan(data, d.verantwoordelijke)}>{initialen(naamVan(data, d.verantwoordelijke))}</span>
                        </span>
                        {d.volgendeActie && (
                          <span className={cn('mt-2 block text-xs', laat ? 'font-semibold text-rood' : 'text-gedempt')}>
                            {laat ? 'Te laat: ' : '→ '}{d.volgendeActie}{d.volgendeDatum && ` (${datumNl(d.volgendeDatum)})`}
                          </span>
                        )}
                        {d.akkoord === 'gevraagd' && <span className="mt-2 inline-block"><Badge kleur="geel">akkoord gevraagd</Badge></span>}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>
    </>
  )
}

function NieuwDossier({ data, richting, scoutId, sluit }: { data: Data; richting: Richting; scoutId: string | null; sluit: () => void }) {
  const s = useSessie()
  const nav = useNavigate()
  const actie = useActie()
  const { data: scout } = useLaden(async () => (scoutId ? (await s.repo.lijst('scoutspelers', map.scoutspeler)).find((x) => x.id === scoutId) ?? null : null), [s, scoutId])
  const startjaar = Number((s.actiefSeizoen?.start || vandaag()).slice(0, 4))
  const [r, setR] = useState<Richting>(scoutId ? 'inkomend' : richting)
  const [v, setV] = useState<Record<string, string>>({})
  const w = (k: string, standaard = '') => v[k] ?? standaard
  const bestaand = scoutId ? data.dossiers.find((d) => d.scoutSpelerId === scoutId) : undefined
  const leeftijdVoor = (jaar: number | null) => (jaar ? `U${startjaar + 2 - jaar}` : '')

  function maak() {
    void actie.voer(async () => {
      const stap = stappenVoor(r, data.stappen)[0]
      if (!stap) throw new Error('Stel eerst de stappen van de pijplijn in.')
      let velden: Record<string, unknown>
      if (r === 'uitgaand') {
        const p = data.personen.get(w('persoon'))
        if (!p) throw new Error('Kies de speler die vertrekt.')
        velden = { Title: volledigeNaam(p), PersoonId: p.id, Club: w('club'), Leeftijd: w('leeftijd'), Reden: w('reden') }
      } else {
        const naam = w('naam', scout?.naam ?? '').trim()
        if (!naam) throw new Error('Geef de naam van de speler.')
        const jaar = Number(w('jaar', scout?.geboortejaar ? String(scout.geboortejaar) : '')) || ''
        velden = {
          Title: naam, ScoutSpelerId: scout?.id ?? '', Geboortejaar: jaar, Club: w('club', scout?.club ?? ''), Positie: w('positie', scout?.positie ?? ''),
          Leeftijd: w('leeftijd', leeftijdVoor(jaar || null)),
        }
      }
      const d = await s.repo.maak('rekrutering', {
        ...velden, Richting: r, Doelseizoen: w('seizoen', volgendSeizoen(startjaar)), StapId: stap.id, Verantwoordelijke: s.email, Akkoord: '', Acties: '[]', Gewijzigd: vandaag(), Door: s.email,
      })
      nav(`/rekrutering/${d.id}`)
    })
  }

  if (bestaand)
    return (
      <Kaart className="mb-4">
        <p className="text-sm">Er bestaat al een rekruteringsdossier voor deze speler. <Link to={`/rekrutering/${bestaand.id}`} className="font-semibold text-rood">Dossier openen</Link></p>
      </Kaart>
    )
  return (
    <Kaart className="mb-4 space-y-3" aria-label="Nieuw dossier">
      <Melding fout={actie.fout} />
      {!scoutId && <Keuze label="Soort dossier" opties={['inkomend', 'uitgaand'] as const} waarde={r} kies={setR} naam={(x) => (x === 'inkomend' ? 'Nieuwe speler' : 'Vertrek eigen speler')} />}
      {scout && <p className="text-sm text-gedempt">Uit scouting: {zonderFictief(scout.naam)} ({scout.club})</p>}
      <div className="grid gap-3 sm:grid-cols-3">
        {r === 'inkomend' ? (
          <>
            <div><label className="label" htmlFor="n-naam">Naam</label><input id="n-naam" className="veld" value={w('naam', scout?.naam ?? '')} onChange={(e) => setV({ ...v, naam: e.target.value })} /></div>
            <div><label className="label" htmlFor="n-jaar">Geboortejaar</label><input id="n-jaar" inputMode="numeric" className="veld" value={w('jaar', scout?.geboortejaar ? String(scout.geboortejaar) : '')} onChange={(e) => setV({ ...v, jaar: e.target.value.replace(/\D/g, '').slice(0, 4) })} /></div>
            <div><label className="label" htmlFor="n-club">Huidige club</label><input id="n-club" className="veld" value={w('club', scout?.club ?? '')} onChange={(e) => setV({ ...v, club: e.target.value })} /></div>
          </>
        ) : (
          <>
            <div><label className="label" htmlFor="n-persoon">Speler die vertrekt</label>
              <select id="n-persoon" className="veld" value={w('persoon')} onChange={(e) => setV({ ...v, persoon: e.target.value })}>
                <option value="">kies...</option>
                {data.eigenSpelers.map((p) => <option key={p.id} value={p.id}>{zonderFictief(volledigeNaam(p))}</option>)}
              </select>
            </div>
            <div><label className="label" htmlFor="n-club">Naar club (als gekend)</label><input id="n-club" className="veld" value={w('club')} onChange={(e) => setV({ ...v, club: e.target.value })} /></div>
            <div><label className="label" htmlFor="n-reden">Reden</label><input id="n-reden" className="veld" value={w('reden')} onChange={(e) => setV({ ...v, reden: e.target.value })} /></div>
          </>
        )}
        <div><label className="label" htmlFor="n-seizoen">Voor seizoen</label><input id="n-seizoen" className="veld" value={w('seizoen', volgendSeizoen(startjaar))} onChange={(e) => setV({ ...v, seizoen: e.target.value })} /></div>
        <div><label className="label" htmlFor="n-leeftijd">Categorie</label>
          <select id="n-leeftijd" className="veld" value={w('leeftijd', r === 'inkomend' ? leeftijdVoor(Number(w('jaar', scout?.geboortejaar ? String(scout.geboortejaar) : '')) || null) : '')} onChange={(e) => setV({ ...v, leeftijd: e.target.value })}>
            <option value="">–</option>
            {s.leeftijden.map((l) => <option key={l.id} value={l.code}>{l.code}</option>)}
          </select>
        </div>
      </div>
      <div className="flex gap-2"><Knop onClick={maak} disabled={actie.bezig}>Dossier aanmaken</Knop><Knop variant="secundair" onClick={sluit}>Annuleren</Knop></div>
    </Kaart>
  )
}

function Stappen({ data, herlaad }: { data: Data; herlaad: () => void }) {
  const s = useSessie()
  const actie = useActie()
  const [richting, setRichting] = useState<Richting>('inkomend')
  const [concept, setConcept] = useState<Record<string, Partial<Stap>>>({})
  const [nieuweNaam, setNieuweNaam] = useState('')
  const lijst = stappenVoor(richting, data.stappen).map((x) => ({ ...x, ...concept[x.id] }))
  const zet = (id: string, x: Partial<Stap>) => setConcept({ ...concept, [id]: { ...concept[id], ...x } })

  function opslaan() {
    void actie.voer(async () => {
      for (const [id, x] of Object.entries(concept)) {
        const velden: Record<string, unknown> = {}
        if (x.naam !== undefined) velden.Title = x.naam.trim()
        if (x.soort !== undefined) velden.Soort = x.soort
        if (x.akkoord !== undefined) velden.Akkoord = x.akkoord
        if (x.volgorde !== undefined) velden.Volgorde = x.volgorde
        await s.repo.wijzig('rekruteringsstappen', id, velden)
      }
      setConcept({})
      herlaad()
      return 'Stappen opgeslagen.'
    })
  }
  function voegToe() {
    void actie.voer(async () => {
      if (!nieuweNaam.trim()) throw new Error('Geef de stap een naam.')
      await s.repo.maak('rekruteringsstappen', { Title: nieuweNaam.trim(), Volgorde: (lijst.at(-1)?.volgorde ?? 0) + 1, Richting: richting, Soort: 'open', Akkoord: false })
      setNieuweNaam('')
      herlaad()
      return 'Stap toegevoegd.'
    })
  }
  function verplaats(i: number, j: number) {
    const a = lijst[i], b = lijst[j]
    if (!a || !b) return
    setConcept({ ...concept, [a.id]: { ...concept[a.id], volgorde: b.volgorde }, [b.id]: { ...concept[b.id], volgorde: a.volgorde } })
  }
  function verwijder(x: Stap) {
    const n = data.dossiers.filter((d) => d.stapId === x.id).length
    if (n) return actie.setFout(`Er staan nog ${n} dossiers in "${x.naam}". Verplaats ze eerst.`)
    if (!window.confirm(`Stap "${x.naam}" verwijderen?`)) return
    void actie.voer(async () => { await s.repo.verwijder('rekruteringsstappen', x.id, x.naam); herlaad(); return 'Stap verwijderd.' })
  }
  function standaard() {
    void actie.voer(async () => {
      for (const x of standaardStappen()) await s.repo.maak('rekruteringsstappen', { Title: x.naam, Volgorde: x.volgorde, Richting: x.richting, Soort: x.soort, Akkoord: x.akkoord })
      herlaad()
      return 'Standaardstappen toegevoegd.'
    })
  }

  return (
    <>
      <Melding ok={actie.ok} fout={actie.fout} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Keuze label="Richting stappen" opties={['inkomend', 'uitgaand'] as const} waarde={richting} kies={setRichting} />
        {!data.stappen.length && <Knop variant="secundair" onClick={standaard}>Standaardstappen toevoegen</Knop>}
      </div>
      <Kaart className="overflow-x-auto p-0">
        <table className="tabel" aria-label="Stappen">
          <thead><tr><th>Volgorde</th><th>Naam</th><th>Soort</th><th>Akkoord nodig</th><th /></tr></thead>
          <tbody>
            {lijst.sort((a, b) => a.volgorde - b.volgorde).map((x, i) => (
              <tr key={x.id}>
                <td className="whitespace-nowrap">
                  <Knop variant="stil" aria-label={`${x.naam} hoger`} disabled={i === 0} onClick={() => verplaats(i, i - 1)}>↑</Knop>
                  <Knop variant="stil" aria-label={`${x.naam} lager`} disabled={i === lijst.length - 1} onClick={() => verplaats(i, i + 1)}>↓</Knop>
                </td>
                <td><input aria-label={`Naam stap ${i + 1}`} className="veld" value={x.naam} onChange={(e) => zet(x.id, { naam: e.target.value })} /></td>
                <td>
                  <select aria-label={`Soort ${x.naam}`} className="veld" style={{ width: 130 }} value={x.soort} onChange={(e) => zet(x.id, { soort: e.target.value as Stap['soort'] })}>
                    {STAP_SOORTEN.map((k) => <option key={k} value={k}>{k === 'open' ? 'lopend' : k === 'gewonnen' ? 'afgerond (gelukt)' : 'afgerond (niet gelukt)'}</option>)}
                  </select>
                </td>
                <td><input type="checkbox" aria-label={`Akkoord nodig voor ${x.naam}`} checked={x.akkoord} onChange={(e) => zet(x.id, { akkoord: e.target.checked })} /></td>
                <td className="text-right"><Knop variant="stil" onClick={() => verwijder(x)}>Verwijderen</Knop></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Kaart>
      <div className="mt-3 flex flex-wrap gap-2">
        <Knop onClick={opslaan} disabled={actie.bezig || !Object.keys(concept).length}>Stappen opslaan</Knop>
        <input aria-label="Nieuwe stap" placeholder="Nieuwe stap" className="veld" style={{ maxWidth: 220 }} value={nieuweNaam} onChange={(e) => setNieuweNaam(e.target.value)} />
        <Knop variant="secundair" onClick={voegToe} disabled={actie.bezig}>Stap toevoegen</Knop>
      </div>
    </>
  )
}

function Opschonen({ data, herlaad }: { data: Data; herlaad: () => void }) {
  const s = useSessie()
  const actie = useActie()
  const lijst = data.dossiers.filter((d) => overBewaartermijn(d, data.stappen.find((x) => x.id === d.stapId), vandaag()))
  function verwijder(d: Dossier) {
    if (!window.confirm(`Het dossier van ${zonderFictief(d.naam)} verwijderen?`)) return
    void actie.voer(async () => { await s.repo.verwijder('rekrutering', d.id, d.naam); herlaad(); return 'Dossier verwijderd.' })
  }
  return (
    <>
      <Melding ok={actie.ok} fout={actie.fout} />
      <Kaart className="mb-4"><p className="text-sm">Afgesloten dossiers (gelukt of niet) bewaren we niet langer dan nodig. Voorstel, te bevestigen in de DPIA: verwijderen {BEWAARTERMIJN_MAANDEN} maanden na de laatste stap. Wie bij ons aansloot, staat dan al in Spelersbeheer.</p></Kaart>
      <Kaart className="overflow-x-auto p-0">
        {lijst.length === 0 ? <p className="p-5 text-sm text-gedempt">Geen dossiers over de bewaartermijn.</p> : (
          <table className="tabel" aria-label="Dossiers over de bewaartermijn">
            <thead><tr><th>Speler</th><th>Richting</th><th>Stap</th><th>Laatst gewijzigd</th><th /></tr></thead>
            <tbody>
              {lijst.map((d) => (
                <tr key={d.id}>
                  <td className="font-semibold">{zonderFictief(d.naam)}</td>
                  <td>{d.richting}</td>
                  <td>{data.stappen.find((x) => x.id === d.stapId)?.naam}</td>
                  <td>{datumNl(d.gewijzigd)}</td>
                  <td className="text-right"><Knop variant="gevaar" disabled={actie.bezig} onClick={() => verwijder(d)} aria-label={`Dossier ${zonderFictief(d.naam)} verwijderen`}>Verwijderen</Knop></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Kaart>
    </>
  )
}

// ---------------------------------------------------------- dossier

export function RekruteringDossier() {
  const { id } = useParams()
  const s = useSessie()
  const r = useRekRecht()
  const nav = useNavigate()
  const { data, fout, herlaad } = useLaden(() => laad(s), [s])
  const actie = useActie()
  const [concept, setConcept] = useState<Dossier | null>(null)
  const [nieuweActie, setNieuweActie] = useState<{ soort: ActieSoort; tekst: string }>({ soort: 'telefoon', tekst: '' })
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const origineel = data.dossiers.find((x) => x.id === id)
  if (!origineel) return <p className="text-sm text-rood">Dossier niet gevonden.</p>
  const d = concept ?? origineel
  const mag = r.heeft('W')
  const stappen = stappenVoor(d.richting, data.stappen)
  const stap = data.stappen.find((x) => x.id === origineel.stapId)
  const zet = (x: Partial<Dossier>) => setConcept({ ...d, ...x })
  const persoon = d.persoonId ? data.personen.get(d.persoonId) : undefined

  const bewaar = (velden: Record<string, unknown>, melding: string) =>
    actie.voer(async () => {
      await s.repo.wijzig('rekrutering', d.id, velden)
      setConcept(null)
      herlaad()
      return melding
    })

  function opslaan() {
    if (!contactToegelaten(d) && (d.contactNaam || d.contactTelefoon || d.contactEmail)) return actie.setFout('Contactgegevens bewaren mag enkel met toestemming. Vul eerst de datum van de toestemming in.')
    void bewaar({
      Title: d.naam.trim(), Club: d.club, Positie: d.positie, Doelseizoen: d.doelseizoen, Leeftijd: d.leeftijd, Verantwoordelijke: d.verantwoordelijke,
      ContactNaam: d.contactNaam, ContactTelefoon: d.contactTelefoon, ContactEmail: d.contactEmail, Toestemming: d.toestemming,
      VolgendeActie: d.volgendeActie, VolgendeDatum: d.volgendeDatum, Reden: d.reden,
    }, 'Dossier opgeslagen.')
  }
  function naar(x: Stap) {
    const reden = naarStap(origineel!, x)
    if (reden) return actie.setFout(reden)
    void bewaar({ StapId: x.id, Gewijzigd: vandaag(), Acties: JSON.stringify([{ id: nieuwId("a", origineel!.acties), datum: vandaag(), soort: 'notitie', tekst: `Naar stap "${x.naam}".`, door: s.email }, ...origineel!.acties]) }, `Naar "${x.naam}".`)
  }
  function voegActieToe() {
    if (!nieuweActie.tekst.trim()) return actie.setFout('Schrijf kort wat er gebeurde.')
    void bewaar({ Acties: JSON.stringify([{ id: nieuwId("a", origineel!.acties), datum: vandaag(), soort: nieuweActie.soort, tekst: nieuweActie.tekst.trim(), door: s.email }, ...origineel!.acties]) }, 'Actie toegevoegd.').then(() => setNieuweActie({ ...nieuweActie, tekst: '' }))
  }
  function aansluiten() {
    void actie.voer(async () => {
      const { voornaam, achternaam } = splitsNaam(origineel!.naam)
      const p = await s.repo.maak('personen', { Title: `${voornaam} ${achternaam}`, Voornaam: voornaam, Achternaam: achternaam, Geboortedatum: '', Email: '', Telefoon: '', Gearchiveerd: false })
      await s.repo.wijzig('rekrutering', origineel!.id, { PersoonId: p.id })
      if (origineel!.scoutSpelerId && s.heeftErgens('scouting', 'W')) await s.repo.wijzig('scoutspelers', origineel!.scoutSpelerId, { Status: 'prioriteit', Notitie: 'Aangesloten via rekrutering.' }).catch(() => undefined)
      herlaad()
      return 'Speler aangemaakt in Spelersbeheer. Vul daar de geboortedatum aan en zet hem in een team.'
    })
  }

  return (
    <Vereist ok={r.heeft('B')}>
      <Link to={`/rekrutering${d.richting === 'uitgaand' ? '?richting=uitgaand' : ''}`} className="text-sm text-gedempt hover:text-rood">← Rekrutering</Link>
      <div className="mt-1 mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-kop text-4xl leading-none font-extrabold md:text-[44px]">{zonderFictief(origineel.naam)}</h1>
          <p className="mt-1.5 text-sm text-gedempt">
            {d.richting === 'inkomend' ? 'Nieuwe speler' : 'Vertrek'} · {[origineel.club, origineel.leeftijd, origineel.positie, origineel.doelseizoen && `seizoen ${origineel.doelseizoen}`].filter(Boolean).join(' · ')}
          </p>
        </div>
        {stap && <Badge kleur={STAP_KLEUR[stap.soort]}>{stap.naam}</Badge>}
      </div>
      <Melding ok={actie.ok} fout={actie.fout} />

      <Kaart className="mb-4" aria-label="Stap">
        <h2 className="mb-2 font-semibold">Stap</h2>
        <div role="radiogroup" aria-label="Stap in de pijplijn" className="flex flex-wrap gap-1.5">
          {stappen.map((x) => {
            const geblokt = !!naarStap(origineel, x)
            return (
              <button key={x.id} type="button" role="radio" aria-checked={x.id === origineel.stapId} disabled={!mag || actie.bezig || x.id === origineel.stapId}
                onClick={() => naar(x)} title={geblokt ? 'Eerst akkoord nodig' : undefined}
                className={cn('rounded-xl border px-3 py-1.5 text-sm font-semibold disabled:cursor-default', x.id === origineel.stapId ? 'border-inkt bg-inkt text-white' : 'border-rand bg-kaart hover:border-inkt', geblokt && x.id !== origineel.stapId && 'opacity-60')}>
                {x.akkoord && '🔒 '}{x.naam}
              </button>
            )
          })}
        </div>
        {stappen.some((x) => x.akkoord) && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-rand pt-3 text-sm" aria-label="Akkoord">
            <span>Akkoord coördinator:</span>
            {origineel.akkoord === 'goedgekeurd' ? <Badge kleur="groen">goedgekeurd{origineel.akkoordDoor && ` door ${naamVan(data, origineel.akkoordDoor)}`}</Badge>
              : origineel.akkoord === 'geweigerd' ? <Badge kleur="rood">geweigerd</Badge>
              : origineel.akkoord === 'gevraagd' ? <Badge kleur="geel">gevraagd</Badge> : <span className="text-gedempt">nog niet gevraagd</span>}
            {mag && (origineel.akkoord === '' || origineel.akkoord === 'geweigerd') && <Knop variant="secundair" onClick={() => void bewaar({ Akkoord: 'gevraagd', AkkoordDoor: '' }, 'Akkoord gevraagd.')}>Akkoord vragen</Knop>}
            {r.heeft('G') && origineel.akkoord !== 'goedgekeurd' && <Knop onClick={() => void bewaar({ Akkoord: 'goedgekeurd', AkkoordDoor: s.email }, 'Akkoord gegeven.')}>Goedkeuren</Knop>}
            {r.heeft('G') && origineel.akkoord === 'gevraagd' && <Knop variant="gevaar" onClick={() => void bewaar({ Akkoord: 'geweigerd', AkkoordDoor: s.email }, 'Akkoord geweigerd.')}>Weigeren</Knop>}
          </div>
        )}
        {stap?.soort === 'gewonnen' && d.richting === 'inkomend' && (
          <div className="mt-3 border-t border-rand pt-3 text-sm">
            {persoon ? (
              <span>Staat in Spelersbeheer: <Link to={`/spelers/${persoon.id}`} className="font-semibold text-rood">{zonderFictief(volledigeNaam(persoon))}</Link></span>
            ) : s.heeftErgens('spelers', 'A') ? (
              <Knop onClick={aansluiten} disabled={actie.bezig}>Aansluiten in Spelersbeheer</Knop>
            ) : <span className="text-gedempt">De clubadministratie maakt de speler aan in Spelersbeheer.</span>}
          </div>
        )}
        {d.richting === 'uitgaand' && persoon && <p className="mt-3 border-t border-rand pt-3 text-sm">Eigen speler: <Link to={`/spelers/${persoon.id}`} className="font-semibold text-rood">{zonderFictief(volledigeNaam(persoon))}</Link></p>}
      </Kaart>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-4">
          <Kaart className="space-y-3" aria-label="Opvolging">
            <h2 className="font-semibold">Volgende actie</h2>
            <div className="grid gap-3 sm:grid-cols-[1fr_170px]">
              <div><label className="label" htmlFor="r-volgende">Wat</label><input id="r-volgende" className="veld" disabled={!mag} value={d.volgendeActie} onChange={(e) => zet({ volgendeActie: e.target.value })} /></div>
              <div><label className="label" htmlFor="r-wanneer">Tegen</label><input id="r-wanneer" type="date" className="veld" disabled={!mag} value={d.volgendeDatum} onChange={(e) => zet({ volgendeDatum: e.target.value })} /></div>
            </div>
            {achterstallig(origineel, stap, vandaag()) && <p className="text-sm font-semibold text-rood">Deze actie is te laat.</p>}
            <div><label className="label" htmlFor="r-wie">Verantwoordelijke</label>
              <select id="r-wie" className="veld" disabled={!mag} value={d.verantwoordelijke} onChange={(e) => zet({ verantwoordelijke: e.target.value })}>
                {[...new Map([...data.medewerkers, { email: d.verantwoordelijke, naam: naamVan(data, d.verantwoordelijke) }].map((x) => [x.email.toLowerCase(), x])).values()].map((x) => <option key={x.email} value={x.email}>{x.naam}</option>)}
              </select>
            </div>
          </Kaart>
          <Kaart className="space-y-3" aria-label="Gegevens">
            <h2 className="font-semibold">Gegevens</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label" htmlFor="r-club">{d.richting === 'inkomend' ? 'Huidige club' : 'Naar club'}</label><input id="r-club" className="veld" disabled={!mag} value={d.club} onChange={(e) => zet({ club: e.target.value })} /></div>
              <div><label className="label" htmlFor="r-positie">Positie</label>
                <select id="r-positie" className="veld" disabled={!mag} value={d.positie} onChange={(e) => zet({ positie: e.target.value })}>
                  <option value="">–</option>
                  {[...new Set([...POSITIES, d.positie].filter(Boolean))].map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div><label className="label" htmlFor="r-seizoen">Voor seizoen</label><input id="r-seizoen" className="veld" disabled={!mag} value={d.doelseizoen} onChange={(e) => zet({ doelseizoen: e.target.value })} /></div>
              <div><label className="label" htmlFor="r-leeftijd">Categorie</label>
                <select id="r-leeftijd" className="veld" disabled={!mag} value={d.leeftijd} onChange={(e) => zet({ leeftijd: e.target.value })}>
                  <option value="">–</option>
                  {s.leeftijden.map((l) => <option key={l.id} value={l.code}>{l.code}</option>)}
                </select>
              </div>
            </div>
            <div><label className="label" htmlFor="r-reden">{d.richting === 'inkomend' ? 'Reden afhaken (indien van toepassing)' : 'Reden vertrek'}</label><input id="r-reden" className="veld" disabled={!mag} value={d.reden} onChange={(e) => zet({ reden: e.target.value })} /></div>
            {d.richting === 'inkomend' && (
              <fieldset className="space-y-3 rounded-xl border border-rand p-3">
                <legend className="px-1 text-sm font-semibold">Contact ouders</legend>
                <div><label className="label" htmlFor="r-toestemming">Toestemming om contactgegevens te bewaren, gegeven op</label><input id="r-toestemming" type="date" className="veld" disabled={!mag} value={d.toestemming} onChange={(e) => zet({ toestemming: e.target.value })} /></div>
                {contactToegelaten(d) ? (
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div><label className="label" htmlFor="r-cnaam">Naam</label><input id="r-cnaam" className="veld" disabled={!mag} value={d.contactNaam} onChange={(e) => zet({ contactNaam: e.target.value })} /></div>
                    <div><label className="label" htmlFor="r-ctel">Telefoon</label><input id="r-ctel" type="tel" className="veld" disabled={!mag} value={d.contactTelefoon} onChange={(e) => zet({ contactTelefoon: e.target.value })} /></div>
                    <div><label className="label" htmlFor="r-cmail">E-mail</label><input id="r-cmail" type="email" className="veld" disabled={!mag} value={d.contactEmail} onChange={(e) => zet({ contactEmail: e.target.value })} /></div>
                  </div>
                ) : <p className="text-xs text-gedempt">Zonder toestemming bewaren we geen contactgegevens. Vraag ze bij het eerste contact en vul de datum in.</p>}
                {d.contactTelefoon && contactToegelaten(d) && <a href={`tel:${d.contactTelefoon.replace(/\s/g, '')}`} className="inline-block rounded-xl border border-rand px-3 py-1.5 text-sm font-semibold hover:border-inkt">Bellen</a>}
              </fieldset>
            )}
          </Kaart>
          {mag && (
            <div className="flex flex-wrap gap-2">
              <Knop onClick={opslaan} disabled={actie.bezig || !concept}>Dossier opslaan</Knop>
              {r.heeft('V') && <Knop variant="gevaar" disabled={actie.bezig} onClick={() => { if (window.confirm('Dit dossier verwijderen?')) void actie.voer(async () => { await s.repo.verwijder('rekrutering', d.id, d.naam); nav('/rekrutering') }) }}>Dossier verwijderen</Knop>}
            </div>
          )}
        </div>
        <Kaart className="space-y-3" aria-label="Tijdlijn">
          <h2 className="font-semibold">Tijdlijn</h2>
          {mag && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                <select aria-label="Soort actie" className="veld" style={{ width: 150 }} value={nieuweActie.soort} onChange={(e) => setNieuweActie({ ...nieuweActie, soort: e.target.value as ActieSoort })}>
                  {ACTIE_SOORTEN.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
                <input aria-label="Wat gebeurde er" placeholder="Wat gebeurde er?" className="veld" style={{ flex: 1, minWidth: 160 }} value={nieuweActie.tekst} onChange={(e) => setNieuweActie({ ...nieuweActie, tekst: e.target.value })} />
              </div>
              <Knop variant="secundair" onClick={voegActieToe} disabled={actie.bezig}>Actie toevoegen</Knop>
            </div>
          )}
          {origineel.acties.length === 0 ? <p className="text-sm text-gedempt">Nog niets geregistreerd.</p> : (
            <ol className="space-y-3 border-l-2 border-rand pl-4" aria-label="Acties">
              {origineel.acties.map((a) => (
                <li key={a.id}>
                  <p className="text-xs text-gedempt">{datumNl(a.datum)} · {a.soort} · {naamVan(data, a.door)}</p>
                  <p className="text-sm">{a.tekst}</p>
                </li>
              ))}
            </ol>
          )}
          {origineel.scoutSpelerId && s.heeftErgens('scouting', 'B') && <Link to={`/scouting/speler/${origineel.scoutSpelerId}`} className="inline-block text-sm font-semibold text-rood">Scoutingdossier openen</Link>}
        </Kaart>
      </div>
    </Vereist>
  )
}
