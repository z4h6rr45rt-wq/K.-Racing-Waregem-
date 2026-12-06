import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map, volledigeNaam } from '../../data/repo'
import {
  actueel,
  doelgroepTekst,
  gelezenOp,
  inhoudGewijzigd,
  isVoor,
  leesstand,
  mailtoHerinnering,
  ongelezen,
  profielVan,
  sorteer,
  type Doelgroep,
  type Ik,
  type Mededeling,
} from '../../data/communicatie'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'

type Sessie = ReturnType<typeof useSessie>

async function laad(s: Sessie) {
  const lijst = <T,>(p: Promise<T[]>) => p.catch(() => [] as T[])
  const [mededelingen, lezingen, tk, ps] = await Promise.all([
    lijst(s.repo.lijst('mededelingen', map.mededeling)),
    lijst(s.repo.lijst('gelezen', map.lezing)),
    s.repo.lijst('gebruikerRollen', map.gebruikerRol),
    s.repo.lijst('personen', map.persoon),
  ])
  const seizoenId = s.actiefSeizoen?.id ?? null
  const rolCode = new Map(s.rollen.map((r) => [r.id, r.code]))
  // Staf die mededelingen kan lezen: een rol in dit seizoen met recht op communicatie
  const leest = new Set(s.rollen.filter((r) => r.isSuper || r.rechten.has('communicatie:B')).map((r) => r.id))
  const staf = ps
    .filter((p) => !p.gearchiveerd && p.email && tk.some((t) => t.persoonId === p.id && leest.has(t.rolId) && (!t.seizoenId || t.seizoenId === seizoenId)))
    .map((p) => ({ persoon: p, email: p.email, profiel: profielVan(p.id, p.email, tk, rolCode, s.teams, seizoenId) }))
    .sort((a, b) => volledigeNaam(a.persoon).localeCompare(volledigeNaam(b.persoon)))
  const ik: Ik = profielVan(s.persoon.id, s.email, tk, rolCode, s.teams, seizoenId)
  const perEmail = new Map(ps.filter((p) => p.email).map((p) => [p.email.toLowerCase(), p]))
  return { mededelingen, lezingen, staf, ik, perEmail }
}
type Data = Awaited<ReturnType<typeof laad>>

const naamVan = (d: Data, email: string) => {
  const p = d.perEmail.get(email.toLowerCase())
  return p ? volledigeNaam(p) : email
}
const ontvangers = (d: Data, m: Mededeling) => d.staf.filter((x) => isVoor(m, x.profiel))

function useRechten() {
  const s = useSessie()
  const clubbreed = s.heeft('communicatie', 'A')
  const teams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && t.actief && s.heeft('communicatie', 'A', t.id))
  const eigen = (m: Mededeling) => m.door.toLowerCase() === s.email.toLowerCase()
  return {
    clubbreed,
    teams,
    kanMaken: clubbreed || teams.length > 0,
    alles: s.heeft('communicatie', 'W'),
    magWijzigen: (m: Mededeling) => s.heeft('communicatie', 'W') || (eigen(m) && s.heeftErgens('communicatie', 'W')),
    magVerwijderen: (m: Mededeling) => s.heeft('communicatie', 'V') || (eigen(m) && s.heeftErgens('communicatie', 'V')),
    magLeesstand: (m: Mededeling) => eigen(m) || s.heeft('communicatie', 'W'),
    eigen,
  }
}

function Kenmerken({ m, gelezen }: { m: Mededeling; gelezen?: boolean }) {
  return (
    <>
      {gelezen === false && <Badge kleur="rood">nieuw</Badge>}
      {m.belangrijk && <Badge kleur="geel">belangrijk</Badge>}
      {m.vastgepind && <Badge>vastgepind</Badge>}
      {!actueel(m, vandaag()) && <Badge>verlopen</Badge>}
    </>
  )
}

// ---------------------------------------------------------- overzicht

type Weergave = 'mij' | 'verstuurd' | 'alle'

export function Communicatie() {
  const s = useSessie()
  const r = useRechten()
  const { data, fout } = useLaden(() => laad(s), [s])
  const [weergave, setWeergave] = useState<Weergave>('mij')
  const teamNaam = (id: string) => s.teams.find((t) => t.id === id)?.naam ?? '?'
  const rolNaam = (code: string) => s.rollen.find((x) => x.code === code)?.naam ?? code

  const keuzes: [Weergave, string][] = [['mij', 'Voor mij'], ...(r.kanMaken ? [['verstuurd', 'Verstuurd'] as [Weergave, string]] : []), ...(r.alles ? [['alle', 'Alle'] as [Weergave, string]] : [])]
  const lijst = !data
    ? []
    : weergave === 'mij'
      ? sorteer(data.mededelingen.filter((m) => actueel(m, vandaag()) && (isVoor(m, data.ik) || r.eigen(m))), s.email, data.lezingen)
      : sorteer(data.mededelingen.filter((m) => weergave === 'alle' || r.eigen(m)), s.email, data.lezingen)

  return (
    <Vereist ok={s.heeftErgens('communicatie')}>
      <PaginaKop titel="Communicatie" uitleg="Mededelingen voor de staf. Bij een belangrijke mededeling bevestigt iedereen dat die gelezen is; de afzender ziet wie nog niet las.">
        {r.kanMaken && (
          <Link to="/communicatie/nieuw" className="inline-flex items-center gap-2 rounded-xl bg-rood px-3 py-2 text-sm font-semibold text-white hover:bg-inkt">
            Nieuwe mededeling
          </Link>
        )}
      </PaginaKop>
      <Melding fout={fout} />
      {keuzes.length > 1 && (
        <div role="radiogroup" aria-label="Weergave" className="mb-4 inline-flex overflow-hidden rounded-xl border border-rand text-sm">
          {keuzes.map(([k, t]) => (
            <button key={k} type="button" role="radio" aria-checked={weergave === k} onClick={() => setWeergave(k)} className={cn('px-3 py-2 font-medium', weergave === k ? 'bg-inkt text-white' : 'bg-kaart hover:bg-papier')}>
              {t}
            </button>
          ))}
        </div>
      )}
      {!data ? (
        <Laden />
      ) : lijst.length === 0 ? (
        <Kaart className="text-sm text-gedempt">{weergave === 'mij' ? 'Er zijn geen mededelingen voor u.' : 'Nog geen mededelingen.'}</Kaart>
      ) : (
        <ul aria-label="Mededelingen" className="space-y-3">
          {lijst.map((m) => {
            const voorMij = isVoor(m, data.ik) && !r.eigen(m)
            const st = r.magLeesstand(m) && weergave !== 'mij' ? leesstand(m, ontvangers(data, m), data.lezingen) : null
            return (
              <li key={m.id}>
                <Link to={`/communicatie/${m.id}`} className={cn('block rounded-2xl border bg-kaart px-4 py-3 hover:border-inkt', m.vastgepind ? 'border-inkt' : 'border-rand')}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{m.titel}</span>
                    <Kenmerken m={m} gelezen={voorMij ? !!gelezenOp(m, s.email, data.lezingen) : undefined} />
                    {st && (
                      <span className="ml-auto text-xs font-semibold text-gedempt">
                        {st.gelezen.length}/{st.totaal} gelezen
                      </span>
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-[#3d3d44]">{m.tekst}</p>
                  <p className="mt-1 text-xs text-gedempt">
                    {naamVan(data, m.door)} · {datumNl(m.datum)} · voor {doelgroepTekst(m.doelgroep, teamNaam, rolNaam)}
                    {m.tot && ` · tot ${datumNl(m.tot)}`}
                  </p>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </Vereist>
  )
}

// ---------------------------------------------------------- formulier

type Invoer = { titel: string; tekst: string; soort: 'iedereen' | 'teams' | 'rollen'; teams: string[]; rollen: string[]; belangrijk: boolean; vastgepind: boolean; tot: string }

const naarInvoer = (m?: Mededeling): Invoer => ({
  titel: m?.titel ?? '',
  tekst: m?.tekst ?? '',
  soort: !m || m.doelgroep.iedereen ? 'iedereen' : m.doelgroep.teams.length ? 'teams' : 'rollen',
  teams: m?.doelgroep.teams ?? [],
  rollen: m?.doelgroep.rollen ?? [],
  belangrijk: m?.belangrijk ?? false,
  vastgepind: m?.vastgepind ?? false,
  tot: m?.tot ?? '',
})

function Formulier({ m, knop, bewaar }: { m?: Mededeling; knop: string; bewaar: (velden: Record<string, unknown>, invoer: Invoer) => Promise<string> }) {
  const s = useSessie()
  const r = useRechten()
  const actie = useActie()
  const [v, setV] = useState<Invoer>(() => {
    const i = naarInvoer(m)
    return !r.clubbreed && i.soort !== 'teams' ? { ...i, soort: 'teams', teams: r.teams.length === 1 ? [r.teams[0].id] : [] } : i
  })
  // Rollen die mededelingen kunnen lezen (spelers, ouders en externen niet)
  const rollen = s.rollen.filter((x) => !x.isSuper && x.rechten.has('communicatie:B'))
  const teams = r.clubbreed ? s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && t.actief) : r.teams
  // een team dat de gebruiker niet (meer) mag kiezen blijft bewaard
  const vreemdeTeams = v.teams.filter((id) => !teams.some((t) => t.id === id))
  const wissel = (lijst: string[], x: string) => (lijst.includes(x) ? lijst.filter((y) => y !== x) : [...lijst, x])

  function opslaan() {
    if (!v.titel.trim()) return actie.setFout('Geef een titel.')
    if (!v.tekst.trim()) return actie.setFout('Schrijf de mededeling.')
    if (v.soort === 'teams' && !v.teams.length) return actie.setFout('Kies minstens één team.')
    if (v.soort === 'rollen' && !v.rollen.length) return actie.setFout('Kies minstens één rol.')
    if (v.tot && v.tot < vandaag()) return actie.setFout('De einddatum ligt in het verleden.')
    if (v.soort !== 'teams' && !r.clubbreed) return actie.setFout('U kan enkel een mededeling sturen aan de staf van uw eigen team.')
    const doelgroep: Doelgroep = { iedereen: v.soort === 'iedereen', teams: v.soort === 'teams' ? v.teams : [], rollen: v.soort === 'rollen' ? v.rollen : [] }
    void actie.voer(() =>
      bewaar(
        { Title: v.titel.trim(), Tekst: v.tekst.trim(), Doelgroep: JSON.stringify(doelgroep), Belangrijk: v.belangrijk, Vastgepind: v.vastgepind, Tot: v.tot },
        v,
      ),
    )
  }

  return (
    <Kaart className="space-y-4" aria-label="Mededeling opstellen">
      <Melding ok={actie.ok} fout={actie.fout} />
      <div>
        <label className="label" htmlFor="c-titel">Titel</label>
        <input id="c-titel" className="veld" maxLength={120} value={v.titel} onChange={(e) => setV({ ...v, titel: e.target.value })} />
      </div>
      <div>
        <label className="label" htmlFor="c-tekst">Mededeling</label>
        <textarea id="c-tekst" className="veld min-h-40" value={v.tekst} onChange={(e) => setV({ ...v, tekst: e.target.value })} />
        <p className="mt-1 text-xs text-gedempt">Alle staf met toegang tot de gegevensmap kan dit bestand lezen: geen medische of andere vertrouwelijke info.</p>
      </div>
      <div>
        <span className="label">Voor wie</span>
        <div role="radiogroup" aria-label="Doelgroep" className="flex flex-wrap gap-1.5">
          {([['iedereen', 'Hele staf'], ['teams', 'Staf van teams'], ['rollen', 'Rollen']] as const)
            .filter(([k]) => r.clubbreed || k === 'teams')
            .map(([k, t]) => (
              <button key={k} type="button" role="radio" aria-checked={v.soort === k} onClick={() => setV({ ...v, soort: k })}
                className={cn('rounded-full border px-3 py-1 text-sm font-semibold', v.soort === k ? 'border-inkt bg-inkt text-white' : 'border-rand bg-kaart hover:border-inkt')}>
                {t}
              </button>
            ))}
        </div>
        {v.soort === 'teams' && (
          <div role="group" aria-label="Teams" className="mt-2 flex flex-wrap gap-1.5">
            {[...teams.map((t) => ({ id: t.id, naam: t.naam })), ...vreemdeTeams.map((id) => ({ id, naam: s.teams.find((t) => t.id === id)?.naam ?? '?' }))].map((t) => (
              <button key={t.id} type="button" aria-pressed={v.teams.includes(t.id)} onClick={() => setV({ ...v, teams: wissel(v.teams, t.id) })}
                className={cn('rounded-full border px-2.5 py-1 text-xs font-semibold', v.teams.includes(t.id) ? 'border-rood bg-rood text-white' : 'border-rand bg-kaart hover:border-inkt')}>
                {t.naam}
              </button>
            ))}
          </div>
        )}
        {v.soort === 'rollen' && (
          <div role="group" aria-label="Rollen" className="mt-2 flex flex-wrap gap-1.5">
            {rollen.map((x) => (
              <button key={x.code} type="button" aria-pressed={v.rollen.includes(x.code)} onClick={() => setV({ ...v, rollen: wissel(v.rollen, x.code) })}
                className={cn('rounded-full border px-2.5 py-1 text-xs font-semibold', v.rollen.includes(x.code) ? 'border-rood bg-rood text-white' : 'border-rand bg-kaart hover:border-inkt')}>
                {x.naam}
              </button>
            ))}
          </div>
        )}
        {v.soort === 'teams' && <p className="mt-1 text-xs text-gedempt">Bereikt de stafleden met een rol in die teams (of in hun leeftijdscategorie).</p>}
      </div>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={v.belangrijk} onChange={(e) => setV({ ...v, belangrijk: e.target.checked })} />
          Belangrijk: lezen bevestigen
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={v.vastgepind} onChange={(e) => setV({ ...v, vastgepind: e.target.checked })} />
          Vastpinnen bovenaan
        </label>
        <div>
          <label className="label" htmlFor="c-tot">Zichtbaar tot (optioneel)</label>
          <input id="c-tot" type="date" className="veld" value={v.tot} onChange={(e) => setV({ ...v, tot: e.target.value })} />
        </div>
      </div>
      <Knop onClick={opslaan} disabled={actie.bezig}>{knop}</Knop>
    </Kaart>
  )
}

export function NieuweMededeling() {
  const s = useSessie()
  const r = useRechten()
  const nav = useNavigate()
  return (
    <Vereist ok={r.kanMaken}>
      <Link to="/communicatie" className="text-sm text-gedempt hover:text-rood">← Communicatie</Link>
      <PaginaKop titel="Nieuwe mededeling" />
      <Formulier
        knop="Publiceren"
        bewaar={async (velden) => {
          const item = await s.repo.maak('mededelingen', { ...velden, Datum: vandaag(), Versie: 1, Door: s.email })
          nav(`/communicatie/${item.id}`)
          return 'Mededeling gepubliceerd.'
        }}
      />
    </Vereist>
  )
}

// ---------------------------------------------------------- detail

export function MededelingDetail() {
  const s = useSessie()
  const r = useRechten()
  const { id } = useParams()
  const nav = useNavigate()
  const { data, fout, herlaad } = useLaden(() => laad(s), [s])
  const actie = useActie()
  const [bewerken, setBewerken] = useState(false)
  const [opgeslagen, setOpgeslagen] = useState<string | null>(null)
  const m = data?.mededelingen.find((x) => x.id === id)
  const voorMij = !!m && !!data && isVoor(m, data.ik) && !r.eigen(m)
  const gelezen = m && data ? gelezenOp(m, s.email, data.lezingen) : ''
  const teamNaam = (t: string) => s.teams.find((x) => x.id === t)?.naam ?? '?'
  const rolNaam = (c: string) => s.rollen.find((x) => x.code === c)?.naam ?? c

  const bevestig = (mm: Mededeling) => s.repo.maak('gelezen', { Title: s.email, MededelingId: mm.id, Email: s.email, Versie: mm.versie, Op: vandaag() })

  // Een gewone mededeling telt als gelezen zodra ze geopend wordt; een belangrijke vraagt een bevestiging
  const gemeld = useRef('')
  useEffect(() => {
    if (!m || !voorMij || gelezen || m.belangrijk || gemeld.current === `${m.id}:${m.versie}`) return
    gemeld.current = `${m.id}:${m.versie}`
    void bevestig(m).then(herlaad, () => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m?.id, m?.versie, voorMij, gelezen])

  if (fout) return <Melding fout={fout} />
  if (!data) return <Laden />
  if (!m || !(voorMij || r.eigen(m) || r.alles)) return <Vereist ok={false}>{null}</Vereist>

  const st = r.magLeesstand(m) ? leesstand(m, ontvangers(data, m), data.lezingen) : null
  const link = `${window.location.origin}${window.location.pathname}#/communicatie/${m.id}`
  const mailto = st ? mailtoHerinnering(m.titel, st.open.map((x) => x.email), link) : null

  return (
    <Vereist ok={s.heeftErgens('communicatie')}>
      <Link to="/communicatie" className="text-sm text-gedempt hover:text-rood">← Communicatie</Link>
      <PaginaKop titel={m.titel}>
        <div className="flex flex-wrap gap-2">
          <Kenmerken m={m} />
        </div>
      </PaginaKop>
      <Melding ok={actie.ok ?? opgeslagen} fout={actie.fout} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Kaart>
            <p className="text-xs text-gedempt">
              {naamVan(data, m.door)} · {datumNl(m.datum)} · voor {doelgroepTekst(m.doelgroep, teamNaam, rolNaam)}
              {m.tot && ` · zichtbaar tot ${datumNl(m.tot)}`}
              {m.versie > 1 && ` · aangepast (versie ${m.versie})`}
            </p>
            <div className="mt-3 text-[15px] leading-relaxed whitespace-pre-wrap">{m.tekst}</div>
            {voorMij && (
              <div className="mt-4 border-t border-rand pt-3">
                {gelezen ? (
                  <p className="text-sm text-emerald-700">Gelezen op {datumNl(gelezen)}.</p>
                ) : m.belangrijk ? (
                  <Knop disabled={actie.bezig} onClick={() => void actie.voer(async () => { await bevestig(m); herlaad(); return 'Bedankt, u heeft bevestigd dat u dit gelezen heeft.' })}>
                    Gelezen
                  </Knop>
                ) : null}
              </div>
            )}
          </Kaart>
          {r.magWijzigen(m) && (
            <div className="flex flex-wrap gap-2">
              <Knop variant="secundair" onClick={() => setBewerken(!bewerken)}>{bewerken ? 'Sluiten' : 'Mededeling aanpassen'}</Knop>
              {r.magVerwijderen(m) && (
                <Knop variant="stil" onClick={() => {
                  if (!window.confirm('Deze mededeling en de leesbevestigingen verwijderen?')) return
                  void actie.voer(async () => {
                    for (const l of data.lezingen.filter((x) => x.mededelingId === m.id)) await s.repo.verwijder('gelezen', l.id)
                    await s.repo.verwijder('mededelingen', m.id, m.titel)
                    nav('/communicatie')
                  })
                }}>
                  Verwijderen
                </Knop>
              )}
            </div>
          )}
          {bewerken && (
            <Formulier
              m={m}
              knop="Opslaan"
              bewaar={async (velden, v) => {
                const nieuweVersie = m.belangrijk && v.belangrijk && inhoudGewijzigd(m, v)
                await s.repo.wijzig('mededelingen', m.id, { ...velden, Versie: nieuweVersie ? m.versie + 1 : m.versie })
                const tekst = nieuweVersie ? 'Opgeslagen. Wie al gelezen had, moet de nieuwe versie opnieuw bevestigen.' : 'Opgeslagen.'
                setOpgeslagen(tekst)
                setBewerken(false)
                herlaad()
                return tekst
              }}
            />
          )}
        </div>

        {st && (
          <Kaart aria-label="Leesstand" className="h-fit space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-kop text-2xl font-bold">Wie las het?</h2>
              <span className="text-sm font-semibold">{st.gelezen.length} van {st.totaal} gelezen</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-papier">
              <div className="h-full bg-emerald-600" style={{ width: `${st.totaal ? (st.gelezen.length / st.totaal) * 100 : 0}%` }} />
            </div>
            {st.open.length > 0 && (
              <>
                <h3 className="text-sm font-semibold">Nog niet gelezen</h3>
                <ul aria-label="Nog niet gelezen" className="space-y-1 text-sm">
                  {st.open.map((x) => <li key={x.persoon.id}>{volledigeNaam(x.persoon)}</li>)}
                </ul>
                <div className="flex flex-wrap gap-2">
                  {mailto ? (
                    <a href={mailto} className="inline-flex items-center gap-1.5 rounded-xl bg-inkt px-3 py-2 text-sm font-semibold text-white hover:bg-rood">Herinnering via Outlook</a>
                  ) : null}
                  <Knop variant="secundair" onClick={() => void actie.voer(async () => { await navigator.clipboard.writeText(st.open.map((x) => x.email).join('; ')); return 'Adressen gekopieerd.' })}>
                    Adressen kopiëren
                  </Knop>
                </div>
                <p className="text-xs text-gedempt">De herinnering vertrekt vanuit uw eigen mailbox; de ontvangers staan in BCC.</p>
              </>
            )}
            {st.gelezen.length > 0 && (
              <>
                <h3 className="text-sm font-semibold">Gelezen</h3>
                <ul aria-label="Gelezen door" className="space-y-1 text-sm">
                  {st.gelezen.map((x) => (
                    <li key={x.persoon.persoon.id} className="flex justify-between gap-2">
                      <span>{volledigeNaam(x.persoon.persoon)}</span>
                      <span className="text-gedempt">{datumNl(x.op)}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {st.totaal === 0 && <p className="text-sm text-gedempt">Niemand anders valt onder deze doelgroep.</p>}
          </Kaart>
        )}
      </div>
    </Vereist>
  )
}

// ---------------------------------------------------------- dashboard

/** Ongelezen mededelingen op het dashboard (niets als er geen zijn) */
export function OngelezenMededelingen() {
  const s = useSessie()
  const mag = s.heeftErgens('communicatie')
  const { data } = useLaden(async () => (mag ? laad(s) : null), [s, mag])
  if (!mag || !data) return null
  const lijst = ongelezen(data.mededelingen, data.ik, data.lezingen, vandaag())
  if (!lijst.length) return null
  return (
    <section aria-label="Ongelezen mededelingen">
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="font-kop text-2xl font-bold">Mededelingen</h2>
        <Link to="/communicatie" className="text-sm text-gedempt hover:text-rood">{lijst.length} ongelezen · alle</Link>
      </div>
      <ul className="space-y-2">
        {lijst.slice(0, 3).map((m) => (
          <li key={m.id}>
            <Link to={`/communicatie/${m.id}`} className="flex items-center gap-3 rounded-2xl border border-rand bg-kaart px-3 py-2.5 hover:border-inkt">
              <span className="size-2 shrink-0 rounded-full bg-rood" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{m.titel}</span>
                <span className="block truncate text-xs text-gedempt">{naamVan(data, m.door)} · {datumNl(m.datum)}</span>
              </span>
              {m.belangrijk && <Badge kleur="geel">bevestigen</Badge>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
