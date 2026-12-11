import { hoofdletter } from '../../data/tekst'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map, volledigeNaam } from '../../data/repo'
import { isVoor, mailtoHerinnering, type Doelgroep } from '../../data/communicatie'
import {
  INZENDING_STATUSSEN,
  SJABLONEN,
  VRAAGSOORTEN,
  controleer,
  controleerOpzet,
  heeftOpties,
  kanInvullen,
  naarCsv,
  nieuweVraagId,
  overBewaartermijn,
  respons,
  samenvatting,
  schoon,
  teBeantwoorden,
  vanMij,
  vanSjabloon,
  type Antwoord,
  type Formulier,
  type Inzending,
  type InzendingStatus,
  type Vraag,
  type Vraagsoort,
} from '../../data/formulieren'
import { laadStaf } from '../communicatie/staf'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'

type Sessie = ReturnType<typeof useSessie>

async function laad(s: Sessie) {
  const lijst = <T,>(p: Promise<T[]>) => p.catch(() => [] as T[])
  const [formulieren, inzendingen, st] = await Promise.all([
    lijst(s.repo.lijst('formulieren', map.vragenlijst)),
    lijst(s.repo.lijst('inzendingen', map.inzending)),
    laadStaf(s, 'formulieren'),
  ])
  return { formulieren, inzendingen, ...st }
}
type Data = Awaited<ReturnType<typeof laad>>

function useRechten() {
  const s = useSessie()
  const eigen = (f: Formulier) => f.door.toLowerCase() === s.email.toLowerCase()
  return {
    kanMaken: s.heeft('formulieren', 'A'),
    alles: s.heeft('formulieren', 'W'),
    eigen,
    magBeheren: (f: Formulier) => eigen(f) || s.heeft('formulieren', 'W'),
    magVerwijderen: (f: Formulier) => (eigen(f) && s.heeftErgens('formulieren', 'A')) || s.heeft('formulieren', 'V'),
    magExporteren: (f: Formulier) => eigen(f) || s.heeft('formulieren', 'E'),
  }
}

const STATUS_KLEUR = { concept: 'grijs', open: 'groen', gesloten: 'grijs' } as const
const soortTekst = (f: Pick<Formulier, 'soort'>) => (f.soort === 'enquete' ? 'enquête' : 'doorlopend formulier')
const tijdKort = (iso: string) => `${datumNl(iso.slice(0, 10))} ${iso.slice(11, 16)}`

function Keuzeknoppen<T extends string>({ label, opties, waarde, kies }: { label: string; opties: [T, string][]; waarde: T; kies: (w: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {opties.map(([k, t]) => (
        <button key={k} type="button" role="radio" aria-checked={waarde === k} onClick={() => kies(k)}
          className={cn('rounded-full border px-3 py-1 text-sm font-semibold', waarde === k ? 'border-inkt bg-inkt text-white' : 'border-rand bg-kaart hover:border-inkt')}>
          {hoofdletter(t)}
        </button>
      ))}
    </div>
  )
}

// ---------------------------------------------------------- overzicht

type Weergave = 'invullen' | 'mijn' | 'alle'

export function Formulieren() {
  const s = useSessie()
  const r = useRechten()
  const { data, fout } = useLaden(() => laad(s), [s])
  const [weergave, setWeergave] = useState<Weergave>('invullen')
  const keuzes: [Weergave, string][] = [['invullen', 'In te vullen'], ...(r.kanMaken ? [['mijn', 'Mijn formulieren'] as [Weergave, string]] : []), ...(r.alles ? [['alle', 'Alle'] as [Weergave, string]] : [])]

  return (
    <Vereist ok={s.heeftErgens('formulieren')}>
      <PaginaKop titel="Formulieren en enquêtes" uitleg="Enquêtes voor de staf en doorlopende formulieren zoals een incidentmelding of materiaalaanvraag. Antwoorden zijn niet anoniem.">
        {r.kanMaken && (
          <Link to="/formulieren/nieuw" className="inline-flex items-center gap-2 rounded-xl bg-rood px-3 py-2 text-sm font-semibold text-white hover:bg-inkt">Nieuw formulier</Link>
        )}
      </PaginaKop>
      <Melding fout={fout} />
      {keuzes.length > 1 && <div className="mb-4"><Keuzeknoppen label="Weergave" opties={keuzes} waarde={weergave} kies={setWeergave} /></div>}
      {!data ? <Laden /> : weergave === 'invullen' ? <InTeVullen data={data} /> : <Beheer data={data} alle={weergave === 'alle'} />}
    </Vereist>
  )
}

function InTeVullen({ data }: { data: Data }) {
  const s = useSessie()
  const open = teBeantwoorden(data.formulieren, data.ik, data.inzendingen, vandaag())
  const ingevuld = data.formulieren.filter((f) => f.soort === 'enquete' && kanInvullen(f, vandaag()) && data.inzendingen.some((i) => i.formulierId === f.id && vanMij(i, s.email)))
  const doorlopend = data.formulieren.filter((f) => f.soort === 'formulier' && f.status === 'open' && isVoor(f, data.ik)).sort((a, b) => a.titel.localeCompare(b.titel))
  const rij = (f: Formulier, rechts: ReactNode) => (
    <li key={f.id}>
      <Link to={`/formulieren/${f.id}`} className="flex items-center gap-3 rounded-2xl border border-rand bg-kaart px-4 py-3 hover:border-inkt">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{f.titel}</span>
          <span className="block truncate text-xs text-gedempt">{data.naamVan(f.door)}{f.tot && ` · tot ${datumNl(f.tot)}`}</span>
        </span>
        {rechts}
      </Link>
    </li>
  )
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section aria-label="Enquêtes">
        <h2 className="mb-2 px-1 font-kop text-2xl font-bold">Enquêtes</h2>
        {!open.length && !ingevuld.length ? (
          <Kaart className="text-sm text-gedempt">Geen enquêtes voor u.</Kaart>
        ) : (
          <ul className="space-y-2">
            {open.map((f) => rij(f, <Badge kleur="rood">in te vullen</Badge>))}
            {ingevuld.map((f) => rij(f, <Badge kleur="groen">ingevuld</Badge>))}
          </ul>
        )}
      </section>
      <section aria-label="Formulieren">
        <h2 className="mb-2 px-1 font-kop text-2xl font-bold">Formulieren</h2>
        {!doorlopend.length ? <Kaart className="text-sm text-gedempt">Geen formulieren.</Kaart> : <ul className="space-y-2">{doorlopend.map((f) => rij(f, <span className="text-sm font-semibold text-rood">Invullen</span>))}</ul>}
      </section>
    </div>
  )
}

function Beheer({ data, alle }: { data: Data; alle: boolean }) {
  const r = useRechten()
  const lijst = data.formulieren.filter((f) => alle || r.eigen(f)).sort((a, b) => ['open', 'concept', 'gesloten'].indexOf(a.status) - ['open', 'concept', 'gesloten'].indexOf(b.status) || a.titel.localeCompare(b.titel))
  if (!lijst.length) return <Kaart className="text-sm text-gedempt">Nog geen formulieren. Start met <Link to="/formulieren/nieuw" className="text-rood underline">een nieuw formulier</Link>.</Kaart>
  return (
    <Kaart className="p-0 md:p-0">
      <table className="tabel" aria-label="Formulieren beheren">
        <thead><tr><th>Titel</th><th>Soort</th><th>Status</th><th>Antwoorden</th></tr></thead>
        <tbody>
          {lijst.map((f) => {
            const van = data.inzendingen.filter((i) => i.formulierId === f.id)
            const rs = f.soort === 'enquete' ? respons(f, data.staf, data.inzendingen) : null
            return (
              <tr key={f.id}>
                <td>
                  <Link to={f.status === 'concept' ? `/formulieren/${f.id}/bewerken` : `/formulieren/${f.id}/resultaten`} className="font-semibold hover:text-rood">{f.titel}</Link>
                  {alle && !r.eigen(f) && <div className="text-xs text-gedempt">{data.naamVan(f.door)}</div>}
                </td>
                <td className="text-gedempt">{soortTekst(f)}</td>
                <td><Badge kleur={STATUS_KLEUR[f.status]}>{f.status}</Badge>{f.tot && <span className="ml-2 text-xs text-gedempt">tot {datumNl(f.tot)}</span>}</td>
                <td>{rs ? `${rs.ingevuld.length}/${rs.totaal}` : `${van.length}`}{!rs && van.some((i) => i.status === 'nieuw') && <span className="ml-2"><Badge kleur="rood">{van.filter((i) => i.status === 'nieuw').length} nieuw</Badge></span>}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </Kaart>
  )
}

// ---------------------------------------------------------- nieuw

export function NieuwFormulier() {
  const s = useSessie()
  const r = useRechten()
  const nav = useNavigate()
  const actie = useActie()
  const maak = (basis: Pick<Formulier, 'titel' | 'uitleg' | 'soort' | 'vragen'>) =>
    void actie.voer(async () => {
      const item = await s.repo.maak('formulieren', {
        Title: basis.titel, Uitleg: basis.uitleg, Soort: basis.soort, Vragen: JSON.stringify(basis.vragen),
        Doelgroep: JSON.stringify({ iedereen: true, teams: [], rollen: [] }), Status: 'concept', Door: s.email,
      })
      nav(`/formulieren/${item.id}/bewerken`)
    })
  return (
    <Vereist ok={r.kanMaken}>
      <Link to="/formulieren" className="text-sm text-gedempt hover:text-rood">← Formulieren</Link>
      <PaginaKop titel="Nieuw formulier" uitleg="Start van een sjabloon of van een leeg formulier. Alles is daarna aan te passen; het formulier blijft een concept tot u het openzet." />
      <Melding fout={actie.fout} />
      <ul aria-label="Sjablonen" className="grid gap-3 md:grid-cols-2">
        {SJABLONEN.map((sj) => (
          <li key={sj.titel}>
            <button type="button" disabled={actie.bezig} onClick={() => maak(vanSjabloon(sj))} className="h-full w-full rounded-2xl border border-rand bg-kaart p-4 text-left hover:border-inkt">
              <span className="block font-semibold">{sj.titel}</span>
              <span className="mt-1 block text-xs text-gedempt">{soortTekst(sj)} · {sj.vragen.length} vragen</span>
              <span className="mt-2 block text-sm text-[#3d3d44]">{sj.uitleg}</span>
            </button>
          </li>
        ))}
        <li>
          <button type="button" disabled={actie.bezig} onClick={() => maak({ titel: 'Nieuw formulier', uitleg: '', soort: 'enquete', vragen: [] })} className="h-full w-full rounded-2xl border border-dashed border-rand bg-kaart p-4 text-left hover:border-inkt">
            <span className="block font-semibold">Leeg formulier</span>
            <span className="mt-1 block text-xs text-gedempt">zelf de vragen opstellen</span>
          </button>
        </li>
      </ul>
    </Vereist>
  )
}

// ---------------------------------------------------------- bouwer

export function FormulierBewerken() {
  const s = useSessie()
  const r = useRechten()
  const { id } = useParams()
  const nav = useNavigate()
  const { data, fout, herlaad } = useLaden(() => laad(s), [s])
  const f = data?.formulieren.find((x) => x.id === id)
  if (fout) return <Melding fout={fout} />
  if (!data) return <Laden />
  if (!f || !r.magBeheren(f)) return <Vereist ok={false}>{null}</Vereist>
  return <Bouwer key={f.id} f={f} data={data} herlaad={herlaad} weg={() => nav('/formulieren')} />
}

function Bouwer({ f, data, herlaad, weg }: { f: Formulier; data: Data; herlaad: () => void; weg: () => void }) {
  const s = useSessie()
  const r = useRechten()
  const actie = useActie()
  const [v, setV] = useState(f)
  const [opties, setOpties] = useState<Record<string, string>>(() => Object.fromEntries(f.vragen.map((q) => [q.id, q.opties.join('\n')])))
  const van = data.inzendingen.filter((i) => i.formulierId === f.id)
  const vast = van.length > 0 // met antwoorden: geen vragen meer weghalen of van soort veranderen
  const teams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && t.actief)
  const rollen = s.rollen.filter((x) => !x.isSuper && x.rechten.has('formulieren:B'))
  const soortDoel: 'iedereen' | 'teams' | 'rollen' = v.doelgroep.iedereen ? 'iedereen' : v.doelgroep.teams.length || !v.doelgroep.rollen.length ? 'teams' : 'rollen'
  const [doelSoort, setDoelSoort] = useState(soortDoel)
  const wissel = (l: string[], x: string) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x])

  const zetVraag = (i: number, w: Partial<Vraag>) => setV({ ...v, vragen: v.vragen.map((q, j) => (j === i ? { ...q, ...w } : q)) })
  const verplaats = (i: number, d: number) => {
    const l = [...v.vragen]
    const [q] = l.splice(i, 1)
    l.splice(i + d, 0, q)
    setV({ ...v, vragen: l })
  }
  const metOpties = (): Formulier => ({
    ...v,
    doelgroep: { iedereen: doelSoort === 'iedereen', teams: doelSoort === 'teams' ? v.doelgroep.teams : [], rollen: doelSoort === 'rollen' ? v.doelgroep.rollen : [] },
    tot: v.soort === 'enquete' ? v.tot : '',
    vragen: v.vragen.map((q) => ({ ...q, vraag: q.vraag.trim(), opties: heeftOpties(q.soort) ? [...new Set((opties[q.id] ?? '').split('\n').map((o) => o.trim()).filter(Boolean))] : [] })),
  })
  const bewaar = (status: Formulier['status'], melding: string) => {
    const n = metOpties()
    if (status === 'open') {
      const p = controleerOpzet(n, vandaag())
      if (p.length) return actie.setFout(p.join(' '))
    } else if (!n.titel.trim()) return actie.setFout('Geef een titel.')
    void actie.voer(async () => {
      await s.repo.wijzig('formulieren', f.id, {
        Title: n.titel.trim(), Uitleg: n.uitleg.trim(), Soort: n.soort, Vragen: JSON.stringify(n.vragen.filter((q) => q.vraag)),
        Doelgroep: JSON.stringify(n.doelgroep satisfies Doelgroep), Tot: n.tot, Status: status,
      })
      herlaad()
      return melding
    })
  }

  return (
    <Vereist ok={s.heeftErgens('formulieren')}>
      <Link to="/formulieren" className="text-sm text-gedempt hover:text-rood">← Formulieren</Link>
      <PaginaKop titel={v.titel || 'Formulier'}>
        <div className="flex flex-wrap items-center gap-2">
          <Badge kleur={STATUS_KLEUR[f.status]}>{f.status}</Badge>
          {f.status !== 'concept' && <Link to={`/formulieren/${f.id}/resultaten`} className="text-sm font-semibold text-rood hover:underline">Resultaten</Link>}
          <Link to={`/formulieren/${f.id}`} className="text-sm font-semibold text-rood hover:underline">Voorbeeld</Link>
        </div>
      </PaginaKop>
      <Melding ok={actie.ok} fout={actie.fout} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Kaart className="space-y-3" aria-label="Algemeen">
            <div><label className="label" htmlFor="fb-titel">Titel</label><input id="fb-titel" className="veld" maxLength={120} value={v.titel} onChange={(e) => setV({ ...v, titel: e.target.value })} /></div>
            <div><label className="label" htmlFor="fb-uitleg">Uitleg voor wie invult</label><textarea id="fb-uitleg" className="veld min-h-20" value={v.uitleg} onChange={(e) => setV({ ...v, uitleg: e.target.value })} /></div>
            <div>
              <span className="label">Soort</span>
              <Keuzeknoppen label="Soort formulier" opties={[['enquete', 'Enquête (één keer invullen)'], ['formulier', 'Doorlopend formulier']]} waarde={v.soort} kies={(k) => setV({ ...v, soort: k })} />
            </div>
            {v.soort === 'enquete' && (
              <div><label className="label" htmlFor="fb-tot">In te vullen tot (optioneel)</label><input id="fb-tot" type="date" className="veld" value={v.tot} onChange={(e) => setV({ ...v, tot: e.target.value })} /></div>
            )}
          </Kaart>

          <section aria-label="Vragen" className="space-y-3">
            {vast && <p className="px-1 text-xs text-gedempt">Er zijn al {van.length} antwoorden: vragen weghalen of van soort veranderen kan niet meer. Tekst aanpassen en vragen toevoegen kan wel.</p>}
            {v.vragen.map((q, i) => {
              const bestaand = f.vragen.some((x) => x.id === q.id) && vast
              return (
                <Kaart key={q.id} className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="font-kop text-xl font-bold">{i + 1}</span>
                    <input aria-label={`Vraag ${i + 1}`} className="veld flex-1" value={q.vraag} placeholder="Vraag" onChange={(e) => zetVraag(i, { vraag: e.target.value })} />
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <select aria-label={`Soort vraag ${i + 1}`} className="veld" style={{ width: 190 }} disabled={bestaand} value={q.soort} onChange={(e) => zetVraag(i, { soort: e.target.value as Vraagsoort })}>
                      {VRAAGSOORTEN.map(([k, t]) => <option key={k} value={k}>{hoofdletter(String(t))}</option>)}
                    </select>
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={q.verplicht} onChange={(e) => zetVraag(i, { verplicht: e.target.checked })} />Verplicht</label>
                    <span className="ml-auto flex gap-1">
                      <Knop variant="stil" aria-label={`Vraag ${i + 1} omhoog`} disabled={i === 0} onClick={() => verplaats(i, -1)}>↑</Knop>
                      <Knop variant="stil" aria-label={`Vraag ${i + 1} omlaag`} disabled={i === v.vragen.length - 1} onClick={() => verplaats(i, 1)}>↓</Knop>
                      {!bestaand && <Knop variant="stil" aria-label={`Vraag ${i + 1} verwijderen`} onClick={() => setV({ ...v, vragen: v.vragen.filter((_, j) => j !== i) })}>✕</Knop>}
                    </span>
                  </div>
                  {heeftOpties(q.soort) && (
                    <textarea aria-label={`Opties vraag ${i + 1}`} className="veld text-sm" rows={Math.max(3, (opties[q.id] ?? '').split('\n').length + 1)} placeholder="Eén optie per regel" value={opties[q.id] ?? ''} onChange={(e) => setOpties({ ...opties, [q.id]: e.target.value })} />
                  )}
                </Kaart>
              )
            })}
            <Knop variant="secundair" onClick={() => setV({ ...v, vragen: [...v.vragen, { id: nieuweVraagId(v.vragen), soort: 'kort', vraag: '', uitleg: '', opties: [], verplicht: false }] })}>Vraag toevoegen</Knop>
          </section>
        </div>

        <div className="space-y-4">
          <Kaart className="space-y-3" aria-label="Voor wie">
            <h2 className="font-semibold">Voor wie</h2>
            <Keuzeknoppen label="Doelgroep" opties={[['iedereen', 'Hele staf'], ['teams', 'Staf van teams'], ['rollen', 'Rollen']]} waarde={doelSoort} kies={setDoelSoort} />
            {doelSoort === 'teams' && (
              <div role="group" aria-label="Teams" className="flex flex-wrap gap-1.5">
                {teams.map((t) => (
                  <button key={t.id} type="button" aria-pressed={v.doelgroep.teams.includes(t.id)} onClick={() => setV({ ...v, doelgroep: { ...v.doelgroep, teams: wissel(v.doelgroep.teams, t.id) } })}
                    className={cn('rounded-full border px-2.5 py-1 text-xs font-semibold', v.doelgroep.teams.includes(t.id) ? 'border-rood bg-rood text-white' : 'border-rand bg-kaart hover:border-inkt')}>{t.naam}</button>
                ))}
              </div>
            )}
            {doelSoort === 'rollen' && (
              <div role="group" aria-label="Rollen" className="flex flex-wrap gap-1.5">
                {rollen.map((x) => (
                  <button key={x.code} type="button" aria-pressed={v.doelgroep.rollen.includes(x.code)} onClick={() => setV({ ...v, doelgroep: { ...v.doelgroep, rollen: wissel(v.doelgroep.rollen, x.code) } })}
                    className={cn('rounded-full border px-2.5 py-1 text-xs font-semibold', v.doelgroep.rollen.includes(x.code) ? 'border-rood bg-rood text-white' : 'border-rand bg-kaart hover:border-inkt')}>{x.naam}</button>
                ))}
              </div>
            )}
            <p className="text-xs text-gedempt">Antwoorden zijn niet anoniem en leesbaar voor de staf met toegang tot de gegevensmap. Vraag geen gezondheidsgegevens; voor een anonieme bevraging gebruikt u Microsoft Forms.</p>
          </Kaart>
          <Kaart className="flex flex-wrap gap-2" aria-label="Acties">
            <Knop variant="secundair" disabled={actie.bezig} onClick={() => bewaar(f.status, 'Opgeslagen.')}>Opslaan</Knop>
            {f.status !== 'open' && <Knop disabled={actie.bezig} onClick={() => bewaar('open', 'Het formulier staat open: de doelgroep kan het nu invullen.')}>{f.status === 'concept' ? 'Openzetten' : 'Heropenen'}</Knop>}
            {f.status === 'open' && <Knop variant="secundair" disabled={actie.bezig} onClick={() => bewaar('gesloten', 'Het formulier is gesloten.')}>Sluiten</Knop>}
            {r.magVerwijderen(f) && (
              <Knop variant="stil" onClick={() => {
                if (!window.confirm(`Dit formulier${van.length ? ` en de ${van.length} antwoorden` : ''} verwijderen?`)) return
                void actie.voer(async () => {
                  for (const i of van) await s.repo.verwijder('inzendingen', i.id)
                  await s.repo.verwijder('formulieren', f.id, f.titel)
                  weg()
                })
              }}>Verwijderen</Knop>
            )}
          </Kaart>
        </div>
      </div>
    </Vereist>
  )
}

// ---------------------------------------------------------- invullen

function VraagVeld({ q, waarde, fout, zet, alleenLezen }: { q: Vraag; waarde: Antwoord | undefined; fout?: string; zet: (w: Antwoord) => void; alleenLezen?: boolean }) {
  const t = Array.isArray(waarde) ? '' : (waarde ?? '')
  const l = Array.isArray(waarde) ? waarde : []
  const id = `fv-${q.id}`
  const knop = (k: string, label: string, aan: boolean, klik: () => void, rol: 'radio' | 'checkbox') => (
    <button key={k} type="button" role={rol} aria-checked={aan} disabled={alleenLezen} onClick={klik}
      className={cn('rounded-full border px-3 py-1.5 text-sm font-semibold', aan ? 'border-inkt bg-inkt text-white' : 'border-rand bg-kaart hover:border-inkt')}>{label}</button>
  )
  return (
    <div className="space-y-1.5">
      <label className="block font-semibold" htmlFor={id} id={`${id}-l`}>{q.vraag}{q.verplicht && <span className="text-rood"> *</span>}</label>
      {q.soort === 'kort' && <input id={id} className="veld" disabled={alleenLezen} value={t} onChange={(e) => zet(e.target.value)} />}
      {q.soort === 'lang' && <textarea id={id} className="veld min-h-24" disabled={alleenLezen} value={t} onChange={(e) => zet(e.target.value)} />}
      {q.soort === 'getal' && <input id={id} inputMode="decimal" className="veld" style={{ maxWidth: 160 }} disabled={alleenLezen} value={t} onChange={(e) => zet(e.target.value)} />}
      {q.soort === 'datum' && <input id={id} type="date" className="veld" style={{ maxWidth: 200 }} disabled={alleenLezen} value={t} onChange={(e) => zet(e.target.value)} />}
      {(q.soort === 'keuze' || q.soort === 'janee' || q.soort === 'schaal') && (
        <div role="radiogroup" aria-labelledby={`${id}-l`} className="flex flex-wrap gap-1.5">
          {(q.soort === 'keuze' ? q.opties : q.soort === 'janee' ? ['ja', 'nee'] : ['1', '2', '3', '4', '5']).map((o) => knop(o, o, t === o, () => zet(t === o ? '' : o), 'radio'))}
          {q.soort === 'schaal' && <span className="self-center text-xs text-gedempt">1 = helemaal niet, 5 = helemaal wel</span>}
        </div>
      )}
      {q.soort === 'meerkeuze' && (
        <div role="group" aria-labelledby={`${id}-l`} className="flex flex-wrap gap-1.5">
          {q.opties.map((o) => knop(o, o, l.includes(o), () => zet(l.includes(o) ? l.filter((x) => x !== o) : [...l, o]), 'checkbox'))}
        </div>
      )}
      {fout && <p className="text-sm text-rood">{fout}</p>}
    </div>
  )
}

export function FormulierInvullen() {
  const s = useSessie()
  const r = useRechten()
  const { id } = useParams()
  const { data, fout, herlaad } = useLaden(() => laad(s), [s])
  const f = data?.formulieren.find((x) => x.id === id)
  if (fout) return <Melding fout={fout} />
  if (!data) return <Laden />
  if (!f || !(isVoor(f, data.ik) || r.magBeheren(f))) return <Vereist ok={false}>{null}</Vereist>
  const mijn = data.inzendingen.filter((i) => i.formulierId === f.id && vanMij(i, s.email)).sort((a, b) => b.ingediend.localeCompare(a.ingediend))
  return <Invullen key={f.id} f={f} data={data} mijn={mijn} herlaad={herlaad} />
}

function Invullen({ f, data, mijn, herlaad }: { f: Formulier; data: Data; mijn: Inzending[]; herlaad: () => void }) {
  const s = useSessie()
  const r = useRechten()
  const actie = useActie()
  const vorige = f.soort === 'enquete' ? mijn[0] : undefined
  const [antw, setAntw] = useState<Record<string, Antwoord>>(vorige?.antwoorden ?? {})
  const [fouten, setFouten] = useState<Record<string, string>>({})
  const open = kanInvullen(f, vandaag())
  const voorMij = isVoor(f, data.ik)

  function verstuur() {
    const fo = controleer(f.vragen, antw)
    setFouten(fo)
    if (Object.keys(fo).length) return actie.setFout('Kijk de aangeduide vragen na.')
    const antwoorden = JSON.stringify(schoon(f.vragen, antw))
    void actie.voer(async () => {
      if (vorige) {
        await s.repo.wijzig('inzendingen', vorige.id, { Antwoorden: antwoorden, Ingediend: new Date().toISOString() })
        herlaad()
        return 'Uw antwoorden zijn aangepast.'
      }
      await s.repo.maak('inzendingen', { Title: s.email, FormulierId: f.id, Email: s.email, Ingediend: new Date().toISOString(), Antwoorden: antwoorden, Status: 'nieuw' })
      if (f.soort === 'formulier') setAntw({})
      herlaad()
      return f.soort === 'formulier' ? 'Bedankt, uw formulier is verstuurd.' : 'Bedankt, uw antwoorden zijn verstuurd.'
    })
  }

  return (
    <Vereist ok={s.heeftErgens('formulieren')}>
      <Link to="/formulieren" className="text-sm text-gedempt hover:text-rood">← Formulieren</Link>
      <PaginaKop titel={f.titel} uitleg={f.uitleg || undefined}>
        {r.magBeheren(f) && (
          <div className="flex gap-3 text-sm font-semibold">
            <Link to={`/formulieren/${f.id}/bewerken`} className="text-rood hover:underline">Bewerken</Link>
            {f.status !== 'concept' && <Link to={`/formulieren/${f.id}/resultaten`} className="text-rood hover:underline">Resultaten</Link>}
          </div>
        )}
      </PaginaKop>
      <Melding ok={actie.ok} fout={actie.fout} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Kaart className="space-y-5" aria-label="Vragenlijst">
          <p className="text-xs text-gedempt">
            {data.naamVan(f.door)} · {soortTekst(f)}{f.tot && ` · in te vullen tot ${datumNl(f.tot)}`} · niet anoniem
          </p>
          {f.status === 'concept' && <p className="rounded-xl bg-geel/25 px-3 py-2 text-sm">Voorbeeld: dit formulier is nog een concept.</p>}
          {!open && f.status !== 'concept' && <p className="rounded-xl bg-papier px-3 py-2 text-sm">Dit formulier is gesloten.</p>}
          {f.vragen.map((q) => (
            <VraagVeld key={q.id} q={q} waarde={antw[q.id]} fout={fouten[q.id]} alleenLezen={!open || !voorMij} zet={(w) => setAntw({ ...antw, [q.id]: w })} />
          ))}
          {open && voorMij && <Knop onClick={verstuur} disabled={actie.bezig}>{vorige ? 'Antwoorden aanpassen' : 'Versturen'}</Knop>}
          {vorige && <p className="text-xs text-gedempt">Ingevuld op {tijdKort(vorige.ingediend)}. Zolang de enquête open is, kunt u uw antwoorden aanpassen.</p>}
        </Kaart>
        {f.soort === 'formulier' && mijn.length > 0 && (
          <Kaart aria-label="Mijn inzendingen" className="h-fit space-y-2">
            <h2 className="font-semibold">Mijn inzendingen</h2>
            <ul className="space-y-2 text-sm">
              {mijn.map((i) => (
                <li key={i.id} className="flex items-start justify-between gap-2 border-t border-rand pt-2">
                  <span>
                    <span className="block">{tijdKort(i.ingediend)}</span>
                    {i.notitie && <span className="block text-xs text-gedempt">{i.notitie}</span>}
                  </span>
                  <Badge kleur={i.status === 'afgehandeld' ? 'groen' : i.status === 'nieuw' ? 'geel' : 'grijs'}>{i.status}</Badge>
                </li>
              ))}
            </ul>
          </Kaart>
        )}
      </div>
    </Vereist>
  )
}

// ---------------------------------------------------------- resultaten

function Balk({ label, n, totaal }: { label: string; n: number; totaal: number }) {
  return (
    <div className="grid grid-cols-[minmax(0,10rem)_1fr_2.5rem] items-center gap-2 text-sm">
      <span className="truncate">{label}</span>
      <div className="h-2.5 overflow-hidden rounded-full bg-papier"><div className="h-full bg-rood" style={{ width: `${totaal ? (n / totaal) * 100 : 0}%` }} /></div>
      <span className="text-right font-semibold tabular-nums">{n}</span>
    </div>
  )
}

function VraagResultaat({ q, inzendingen }: { q: Vraag; inzendingen: Inzending[] }) {
  const sv = samenvatting(q, inzendingen)
  return (
    <Kaart className="space-y-2" aria-label={`Resultaat ${q.vraag}`}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-semibold">{q.vraag}</h3>
        <span className="shrink-0 text-xs text-gedempt">{sv.aantal} {sv.aantal === 1 ? 'antwoord' : 'antwoorden'}</span>
      </div>
      {sv.soort === 'telling' && sv.per.map(([k, n]) => <Balk key={k} label={k} n={n} totaal={sv.aantal} />)}
      {sv.soort === 'schaal' && (
        <>
          <p className="text-sm">Gemiddelde: <strong>{sv.gemiddelde ?? '-'}</strong> / 5</p>
          {sv.per.map(([k, n]) => <Balk key={k} label={k} n={n} totaal={sv.aantal} />)}
        </>
      )}
      {sv.soort === 'getal' && <p className="text-sm">Gemiddelde <strong>{sv.gemiddelde ?? '-'}</strong> · laagste {sv.min ?? '-'} · hoogste {sv.max ?? '-'}</p>}
      {sv.soort === 'tekst' && (
        <ul className="max-h-64 space-y-1.5 overflow-y-auto text-sm">
          {sv.antwoorden.map((a, i) => <li key={i} className="rounded-lg bg-papier px-3 py-1.5 whitespace-pre-wrap">{q.soort === 'datum' ? datumNl(a) : a}</li>)}
        </ul>
      )}
    </Kaart>
  )
}

export function FormulierResultaten() {
  const s = useSessie()
  const r = useRechten()
  const { id } = useParams()
  const { data, fout, herlaad } = useLaden(() => laad(s), [s])
  const actie = useActie()
  const [open, setOpen] = useState<string | null>(null)
  const f = data?.formulieren.find((x) => x.id === id)
  if (fout) return <Melding fout={fout} />
  if (!data) return <Laden />
  if (!f || !r.magBeheren(f)) return <Vereist ok={false}>{null}</Vereist>

  const van = data.inzendingen.filter((i) => i.formulierId === f.id).sort((a, b) => b.ingediend.localeCompare(a.ingediend))
  const rs = f.soort === 'enquete' ? respons(f, data.staf, data.inzendingen) : null
  const link = `${window.location.origin}${window.location.pathname}#/formulieren/${f.id}`
  const mailto = rs ? mailtoHerinnering(f.titel, rs.open.map((x) => x.email), link, 'een enquête die je nog niet invulde') : null
  const oud = overBewaartermijn(f, van, vandaag())

  const exporteer = () => {
    const blob = new Blob(['﻿' + naarCsv(f, van, data.naamVan)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${f.titel.replace(/[^\w\- ]+/g, '').trim() || 'formulier'}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const zetStatus = (i: Inzending, status: InzendingStatus, notitie = i.notitie) =>
    void actie.voer(async () => {
      await s.repo.wijzig('inzendingen', i.id, { Status: status, Notitie: notitie })
      herlaad()
      return 'Inzending bijgewerkt.'
    })

  return (
    <Vereist ok={s.heeftErgens('formulieren')}>
      <Link to="/formulieren" className="text-sm text-gedempt hover:text-rood">← Formulieren</Link>
      <PaginaKop titel={f.titel}>
        <div className="flex flex-wrap items-center gap-3 text-sm font-semibold">
          <Badge kleur={STATUS_KLEUR[f.status]}>{f.status}</Badge>
          <Link to={`/formulieren/${f.id}/bewerken`} className="text-rood hover:underline">Bewerken</Link>
          {r.magExporteren(f) && van.length > 0 && <Knop variant="secundair" onClick={exporteer}>Exporteren (CSV)</Knop>}
        </div>
      </PaginaKop>
      <Melding ok={actie.ok} fout={actie.fout} />
      {oud.length > 0 && (
        <Kaart className="mb-4 flex flex-wrap items-center gap-3 text-sm" aria-label="Bewaartermijn">
          <span>{oud.length} antwoorden zijn ouder dan de bewaartermijn.</span>
          <Knop variant="secundair" onClick={() => window.confirm(`${oud.length} oude antwoorden verwijderen?`) && void actie.voer(async () => {
            for (const i of oud) await s.repo.verwijder('inzendingen', i.id)
            herlaad()
            return 'Oude antwoorden verwijderd.'
          })}>Opschonen</Knop>
        </Kaart>
      )}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          {f.soort === 'formulier' && (
            <Kaart className="p-0 md:p-0" aria-label="Inzendingen">
              {!van.length ? <p className="p-5 text-sm text-gedempt">Nog geen inzendingen.</p> : (
                <ul className="divide-y divide-rand">
                  {van.map((i) => (
                    <li key={i.id} className="px-5 py-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <button type="button" className="min-w-0 flex-1 text-left" aria-expanded={open === i.id} onClick={() => setOpen(open === i.id ? null : i.id)}>
                          <span className="block font-semibold">{data.naamVan(i.email)}</span>
                          <span className="block text-xs text-gedempt">{tijdKort(i.ingediend)}</span>
                        </button>
                        <select aria-label={`Status inzending ${data.naamVan(i.email)} ${tijdKort(i.ingediend)}`} className="veld" style={{ width: 160 }} value={i.status} onChange={(e) => zetStatus(i, e.target.value as InzendingStatus)}>
                          {INZENDING_STATUSSEN.map((x) => <option key={x} value={x}>{hoofdletter(String(x))}</option>)}
                        </select>
                      </div>
                      {open === i.id && <Inzendingdetail f={f} i={i} bewaar={(notitie) => zetStatus(i, i.status, notitie)} />}
                    </li>
                  ))}
                </ul>
              )}
            </Kaart>
          )}
          {f.vragen.map((q) => <VraagResultaat key={q.id} q={q} inzendingen={van} />)}
        </div>
        {rs && (
          <Kaart aria-label="Respons" className="h-fit space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-kop text-2xl font-bold">Respons</h2>
              <span className="text-sm font-semibold">{rs.ingevuld.length} van {rs.totaal} ingevuld</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-papier"><div className="h-full bg-emerald-600" style={{ width: `${rs.totaal ? (rs.ingevuld.length / rs.totaal) * 100 : 0}%` }} /></div>
            {rs.open.length > 0 && (
              <>
                <h3 className="text-sm font-semibold">Nog niet ingevuld</h3>
                <ul aria-label="Nog niet ingevuld" className="space-y-1 text-sm">{rs.open.map((x) => <li key={x.persoon.id}>{volledigeNaam(x.persoon)}</li>)}</ul>
                {f.status === 'open' && (
                  <div className="flex flex-wrap gap-2">
                    {mailto && <a href={mailto} className="inline-flex items-center gap-1.5 rounded-xl bg-inkt px-3 py-2 text-sm font-semibold text-white hover:bg-rood">Herinnering via Outlook</a>}
                    <Knop variant="secundair" onClick={() => void actie.voer(async () => { await navigator.clipboard.writeText(rs.open.map((x) => x.email).join('; ')); return 'Adressen gekopieerd.' })}>Adressen kopiëren</Knop>
                  </div>
                )}
              </>
            )}
          </Kaart>
        )}
      </div>
    </Vereist>
  )
}

function Inzendingdetail({ f, i, bewaar }: { f: Formulier; i: Inzending; bewaar: (notitie: string) => void }) {
  const [notitie, setNotitie] = useState(i.notitie)
  return (
    <div className="mt-3 space-y-2 rounded-xl bg-papier p-3 text-sm">
      <dl className="space-y-1.5">
        {f.vragen.map((q) => {
          const a = i.antwoorden[q.id]
          return (
            <div key={q.id}>
              <dt className="text-xs font-semibold text-gedempt">{q.vraag}</dt>
              <dd className="whitespace-pre-wrap">{Array.isArray(a) ? a.join(', ') : q.soort === 'datum' && a ? datumNl(a) : a || '-'}</dd>
            </div>
          )
        })}
      </dl>
      <label className="label" htmlFor={`n-${i.id}`}>Notitie voor de indiener</label>
      <div className="flex gap-2">
        <input id={`n-${i.id}`} className="veld" value={notitie} onChange={(e) => setNotitie(e.target.value)} />
        <Knop variant="secundair" onClick={() => bewaar(notitie.trim())}>Bewaren</Knop>
      </div>
    </div>
  )
}

// ---------------------------------------------------------- dashboard

/** Enquêtes die ik nog moet invullen (niets als er geen zijn) */
export function TeBeantwoorden() {
  const s = useSessie()
  const mag = s.heeftErgens('formulieren')
  const { data } = useLaden(async () => (mag ? laad(s) : null), [s, mag])
  if (!mag || !data) return null
  const lijst = teBeantwoorden(data.formulieren, data.ik, data.inzendingen, vandaag())
  if (!lijst.length) return null
  return (
    <section aria-label="Te beantwoorden">
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="font-kop text-2xl font-bold">In te vullen</h2>
        <Link to="/formulieren" className="text-sm text-gedempt hover:text-rood">formulieren</Link>
      </div>
      <ul className="space-y-2">
        {lijst.slice(0, 3).map((f) => (
          <li key={f.id}>
            <Link to={`/formulieren/${f.id}`} className="flex items-center gap-3 rounded-2xl border border-rand bg-kaart px-3 py-2.5 hover:border-inkt">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{f.titel}</span>
                <span className="block truncate text-xs text-gedempt">{data.naamVan(f.door)}{f.tot && ` · tot ${datumNl(f.tot)}`}</span>
              </span>
              <Badge kleur="rood">enquête</Badge>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
