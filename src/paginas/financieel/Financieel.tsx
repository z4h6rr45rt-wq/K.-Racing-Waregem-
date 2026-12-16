import { hoofdletter } from '../../data/tekst'
import { useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useSessie, type Sessie } from '../../sessie'
import { map, volledigeNaam } from '../../data/repo'
import { mailtoHerinnering } from '../../data/communicatie'
import {
  SOORTEN,
  STANDAARD,
  activiteitenVoor,
  afrekening,
  afronden,
  agendaHerinnering,
  deadline,
  euro,
  geldigeDag,
  herinnering,
  inHerinnering,
  isBeheerder,
  leesBedrag,
  maandNaam,
  maandVan,
  naarCsv,
  nietIngevuld,
  open,
  plusMaanden,
  soortVan,
  tel,
  teAfsluiten,
  zelfde,
  controle,
  isPersoonSleutel,
  samenvoegen,
  sleutelVan,
  stafPrestaties,
  type FinRecht,
  type Instellingen,
  type PrestatieSoort,
  type Tarief,
} from '../../data/financieel'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'
import { laadStaf } from '../communicatie/staf'

const M = 'financieel'
const finRecht = (s: Sessie): FinRecht => ({ email: s.email, heeft: (h) => s.heeftErgens(M, h) })
const appLink = () => `${location.origin}${location.pathname}#/financieel`

/** Wat iedereen met toegang mag lezen (map Gegevens): instellingen, prestaties, afsluitingen, planning, stafaanwezigheid */
async function laadBasis(s: Sessie) {
  const [inst, eigen, afsluitingen, activiteiten, staf, aanw, personen, toekenningen] = await Promise.all([
    s.repo.lijst('finInstellingen', map.finInstellingen),
    s.repo.lijst('prestaties', map.prestatie),
    s.repo.lijst('maandafsluitingen', map.afsluiting),
    s.repo.lijst('activiteiten', map.activiteit),
    laadStaf(s, M),
    s.repo.lijst('aanwezigheden', map.aanwezigheden),
    s.repo.lijst('personen', map.persoon),
    s.repo.lijst('gebruikerRollen', map.gebruikerRol),
  ])
  const instellingen: Instellingen = inst[0] ?? { id: '', ...STANDAARD }
  const persoon = new Map(personen.map((p) => [p.id, p]))
  // Wat het team bij de trainingen en wedstrijden aanduidde (blok Staf), telt mee naast wat de trainer zelf meldde
  const vanTeam = stafPrestaties(aanw, activiteiten, persoon)
  const prestaties = samenvoegen(eigen, vanTeam, persoon)
  const eigenGenormaliseerd = prestaties.filter((p) => p.bron !== 'staf')
  const metStaf = new Set(aanw.filter((x) => Object.keys(x.staf).length).map((x) => x.activiteitId))
  // wie een vergoeding kan krijgen: rollen met recht A (prestaties invullen) maar zonder beheer
  const codes = new Set(s.rollen.filter((r) => r.rechten.has(`${M}:A`) && !r.rechten.has(`${M}:W`) && !r.isSuper).map((r) => r.code))
  const trainers = staf.staf.filter((x) => [...x.profiel.rolCodes].some((c) => codes.has(c))).map((x) => ({ email: x.email.toLowerCase(), naam: staf.naamVan(x.email), teamIds: [...x.profiel.teamIds] }))
  // Stafleden zonder e-mailadres met zo'n rol: hun prestaties hangen aan de persoon
  const rolCode = new Map(s.rollen.map((r) => [r.id, r.code]))
  const seizoenId = s.actiefSeizoen?.id ?? null
  for (const p of personen.filter((x) => !x.email && !x.gearchiveerd)) {
    const mijn = toekenningen.filter((t) => t.persoonId === p.id && codes.has(rolCode.get(t.rolId) ?? '') && (!t.seizoenId || t.seizoenId === seizoenId))
    if (mijn.length) trainers.push({ email: sleutelVan(p), naam: volledigeNaam(p), teamIds: [...new Set(mijn.map((t) => t.teamId).filter((x): x is string => !!x))] })
  }
  const naamVan = (sleutel: string) => {
    if (isPersoonSleutel(sleutel)) {
      const id = sleutel.slice(8).toLowerCase()
      const p = personen.find((x) => x.id.toLowerCase() === id)
      return p ? volledigeNaam(p) : 'Onbekend staflid'
    }
    return staf.naamVan(sleutel)
  }
  return { instellingen, prestaties, eigen: eigenGenormaliseerd, vanTeam, metStaf, afsluitingen, activiteiten, staf, trainers, naamVan }
}
type Basis = Awaited<ReturnType<typeof laadBasis>>
const isAfgesloten = (b: Basis, maand: string) => b.afsluitingen.some((a) => a.maand === maand)

function download(naam: string, inhoud: string, type: string) {
  const url = URL.createObjectURL(new Blob([inhoud], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = naam
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function agenda(s: Sessie, i: Instellingen) {
  download('herinnering-prestaties.ics', agendaHerinnering(i, vandaag(), appLink(), `prestaties-${s.email}`), 'text/calendar;charset=utf-8')
}

function MaandKeuze({ maand, kies, maanden, b }: { maand: string; kies: (m: string) => void; maanden: string[]; b: Basis }) {
  const nu = vandaag()
  const status = isAfgesloten(b, maand) ? <Badge kleur="grijs">afgesloten</Badge>
    : open(maand, nu, b.instellingen.afsluitdag, false) ? <Badge kleur="groen">open tot {datumNl(deadline(maand, b.instellingen.afsluitdag))}</Badge>
    : <Badge kleur="geel">afsluitdag voorbij</Badge>
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div>
        <label className="label" htmlFor="f-maand">Maand</label>
        <select id="f-maand" className="veld" value={maand} onChange={(e) => kies(e.target.value)}>
          {maanden.map((m) => <option key={m} value={m}>{hoofdletter(String(maandNaam(m)))}</option>)}
        </select>
      </div>
      <span className="pb-2.5">{status}</span>
    </div>
  )
}

// ------------------------------------------------------------ voor de trainer

export function Financieel() {
  const s = useSessie()
  const r = finRecht(s)
  if (!r.heeft('B')) return <Vereist ok={false}>{null}</Vereist>
  if (isBeheerder(r)) return <Afrekening />
  if (!r.heeft('A'))
    return (
      <>
        <PaginaKop titel="Vergoedingen" uitleg="De clubadministratie beheert de vergoedingen van de trainers." />
        <p className="text-sm text-gedempt">U heeft geen prestaties in te vullen. Voor de afrekening en de bedragen: neem contact op met de clubadministratie.</p>
      </>
    )
  return <MijnPrestaties />
}

export function MijnPrestaties() {
  const s = useSessie()
  const r = finRecht(s)
  const actie = useActie()
  const { data, fout, herlaad } = useLaden(() => laadBasis(s), [s])
  const [maandKeuze, setMaand] = useState('')
  const [extra, setExtra] = useState({ datum: '', soort: 'training' as PrestatieSoort, omschrijving: '' })
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const nu = vandaag()
  const i = data.instellingen
  const standaard = teAfsluiten(nu, i.afsluitdag)
  const maand = maandKeuze || standaard
  const maanden = [maandVan(nu), plusMaanden(maandVan(nu), -1), plusMaanden(maandVan(nu), -2), plusMaanden(maandVan(nu), -3)]
  const teamIds = [...data.staf.ik.teamIds]
  const afgesloten = isAfgesloten(data, maand)
  const kan = r.heeft('A') && open(maand, nu, i.afsluitdag, afgesloten)
  const mijn = data.prestaties.filter((p) => zelfde(p.trainer, s.email) && maandVan(p.datum) === maand)
  const perActiviteit = new Map(mijn.filter((p) => p.activiteitId && p.bron !== 'staf').map((p) => [p.activiteitId, p]))
  // Door het team aangeduid (blok Staf bij de training of wedstrijd) en niet zelf gemeld
  const doorTeam = new Set(mijn.filter((p) => p.bron === 'staf').map((p) => p.activiteitId))
  const activiteiten = activiteitenVoor(teamIds, maand, nu, data.activiteiten)
  const losse = mijn.filter((p) => !p.activiteitId || !activiteiten.some((a) => a.id === p.activiteitId)).sort((a, b) => a.datum.localeCompare(b.datum))
  const t = tel(mijn)
  const ontbreekt = nietIngevuld(s.email, teamIds, maand, nu, data.activiteiten, data.prestaties).length
  const venster = inHerinnering(nu, i)

  function wissel(a: (typeof activiteiten)[number], aan: boolean) {
    void actie.voer(async () => {
      if (aan) {
        await s.repo.maak('prestaties', {
          Title: a.titel, Trainer: s.email, Datum: a.datum, Soort: soortVan(a.soort), ActiviteitId: a.id, TeamId: a.teamIds.find((x) => teamIds.includes(x)) ?? '', Omschrijving: '', Gemeld: nu, Door: s.email,
        })
      } else {
        const p = perActiviteit.get(a.id)
        if (p) await s.repo.verwijder('prestaties', p.id, `prestatie ${a.titel} ${a.datum}`)
      }
      herlaad()
      return aan ? 'Prestatie opgeslagen.' : 'Prestatie geschrapt.'
    })
  }
  function toevoegen() {
    void actie.voer(async () => {
      if (maandVan(extra.datum) !== maand || extra.datum > nu) throw new Error(`Kies een datum in ${maandNaam(maand)}, niet in de toekomst.`)
      if (!extra.omschrijving.trim()) throw new Error('Zeg kort wat u deed (bv. invallen bij een ander team).')
      await s.repo.maak('prestaties', { Title: extra.omschrijving.trim(), Trainer: s.email, Datum: extra.datum, Soort: extra.soort, ActiviteitId: '', TeamId: '', Omschrijving: extra.omschrijving.trim(), Gemeld: nu, Door: s.email })
      setExtra({ ...extra, omschrijving: '' })
      herlaad()
      return 'Prestatie toegevoegd.'
    })
  }
  function weg(id: string, wat: string) {
    void actie.voer(async () => {
      await s.repo.verwijder('prestaties', id, `prestatie ${wat}`)
      herlaad()
      return 'Prestatie geschrapt.'
    })
  }

  return (
    <>
      <PaginaKop titel="Mijn prestaties" uitleg={`Duid aan op welke trainingen en wedstrijden u er was. Enkel wat ingevuld is op de afsluitdag (de ${geldigeDag(i.afsluitdag)}de van de volgende maand) wordt uitbetaald.`}>
        <Knop variant="secundair" onClick={() => agenda(s, i)}>Herinnering in mijn agenda</Knop>
      </PaginaKop>
      <Melding ok={actie.ok} fout={actie.fout} />
      {venster && (
        <Kaart className="mb-4 border-rood" aria-label="Afsluiting nadert">
          <p className="font-semibold">Afsluiting van {maandNaam(venster)} op {datumNl(deadline(venster, i.afsluitdag))}</p>
          <p className="text-sm">Vul uw prestaties van {maandNaam(venster)} in. Wat dan niet ingevuld is, wordt niet uitbetaald.</p>
        </Kaart>
      )}
      <Kaart className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <MaandKeuze maand={maand} kies={setMaand} maanden={maanden} b={data} />
        <p className="pb-2 text-sm" aria-label="Samenvatting">
          <strong>{t.training}</strong> training(en) · <strong>{t.wedstrijd}</strong> wedstrijd(en){t.andere ? <> · <strong>{t.andere}</strong> andere</> : null}
          {kan && ontbreekt > 0 && <span className="ml-2 font-semibold text-rood">{ontbreekt} nog niet aangeduid</span>}
        </p>
      </Kaart>

      <Kaart className="mb-4 p-0 md:p-0" aria-label="Uit de planning">
        <h2 className="px-5 pt-4 font-semibold md:px-6">Trainingen en wedstrijden van uw team(s)</h2>
        {activiteiten.length === 0 ? (
          <p className="px-5 pt-1 pb-4 text-sm text-gedempt md:px-6">Er staan in {maandNaam(maand)} (tot vandaag) geen trainingen of wedstrijden van uw team(s) in de planning.</p>
        ) : (
          <ul className="mt-2 divide-y divide-rand" aria-label="Activiteiten">
            {activiteiten.map((a) => {
              const team = doorTeam.has(a.id)
              const aan = perActiviteit.has(a.id) || team
              return (
                <li key={a.id} className={cn('flex flex-wrap items-center gap-3 px-5 py-2.5 md:px-6', aan && 'bg-groen/5')}>
                  <input
                    type="checkbox"
                    id={`p-${a.id}`}
                    aria-label={`Aanwezig: ${a.titel} ${datumNl(a.datum)}`}
                    checked={aan}
                    disabled={!kan || actie.bezig || team}
                    onChange={(e) => wissel(a, e.target.checked)}
                    className="h-5 w-5"
                  />
                  <label htmlFor={`p-${a.id}`} className="min-w-48 flex-1 text-sm">
                    <span className="font-semibold">{datumNl(a.datum)}</span> · {a.titel}
                    <span className="block text-xs text-gedempt">{SOORTEN[soortVan(a.soort)]}{a.start ? ` · ${a.start}` : ''}{team ? ' · aangeduid door het team' : ''}</span>
                  </label>
                </li>
              )
            })}
          </ul>
        )}
      </Kaart>

      <Kaart aria-label="Andere prestaties">
        <h2 className="mb-1 font-semibold">Andere prestaties</h2>
        <p className="mb-2 text-sm text-gedempt">Iets dat niet in de planning van uw team staat, bv. invallen bij een ander team of een stage.</p>
        {losse.length > 0 && (
          <ul className="mb-3 divide-y divide-rand text-sm">
            {losse.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                <span><span className="font-semibold">{datumNl(p.datum)}</span> · {SOORTEN[p.soort]}{p.omschrijving ? ` · ${p.omschrijving}` : ''}</span>
                {p.bron === 'staf' ? <span className="text-xs text-gedempt">aangeduid door het team</span> : kan && <Knop variant="stil" className="px-2 py-1 text-xs text-rood" aria-label={`Schrappen: ${p.omschrijving || p.datum}`} onClick={() => weg(p.id, p.omschrijving || p.datum)}>Schrappen</Knop>}
              </li>
            ))}
          </ul>
        )}
        {kan ? (
          <div className="grid gap-2 sm:grid-cols-[auto_auto_1fr_auto]">
            <input aria-label="Datum prestatie" type="date" min={`${maand}-01`} max={nu} className="veld" value={extra.datum} onChange={(e) => setExtra({ ...extra, datum: e.target.value })} />
            <select aria-label="Soort prestatie" className="veld" value={extra.soort} onChange={(e) => setExtra({ ...extra, soort: e.target.value as PrestatieSoort })}>
              {Object.entries(SOORTEN).map(([v, n]) => <option key={v} value={v}>{hoofdletter(String(n))}</option>)}
            </select>
            <input aria-label="Wat deed u?" placeholder="Wat deed u?" className="veld" value={extra.omschrijving} onChange={(e) => setExtra({ ...extra, omschrijving: e.target.value })} />
            <Knop onClick={toevoegen} disabled={actie.bezig}>Prestatie toevoegen</Knop>
          </div>
        ) : (
          <p className="text-sm text-gedempt">{afgesloten ? 'Deze maand is afgesloten.' : 'De afsluitdag van deze maand is voorbij.'} Vragen? Neem contact op met de clubadministratie.</p>
        )}
      </Kaart>
      <p className="mt-3 text-xs text-gedempt">Wat de hoofdtrainer of coördinator bij een training of wedstrijd onder Staf aanduidde, telt vanzelf mee. Klopt het niet? Vraag hen het aan te passen. U ziet hier enkel uw eigen prestaties. Bedragen beheert de clubadministratie in een afgeschermde map.</p>
    </>
  )
}

// ------------------------------------------------------------ voor de clubadministratie

function Beheer({ titel, uitleg, children }: { titel: string; uitleg: string; children: ReactNode }) {
  const s = useSessie()
  const tab = ({ isActive }: { isActive: boolean }) => cn('rounded-xl px-3 py-2 text-sm', isActive ? 'bg-inkt font-semibold text-white' : 'border border-rand bg-kaart hover:border-inkt')
  return (
    <Vereist ok={isBeheerder(finRecht(s))}>
      <PaginaKop titel={titel} uitleg={uitleg} />
      <nav aria-label="Onderdelen vergoedingen" className="mb-4 flex flex-wrap gap-2">
        <NavLink to="/financieel" end className={tab}>Afrekening</NavLink>
        <NavLink to="/financieel/tarieven" className={tab}>Tarieven</NavLink>
        <NavLink to="/financieel/instellingen" className={tab}>Afsluitdag en herinneringen</NavLink>
      </nav>
      {children}
    </Vereist>
  )
}

async function laadBeheer(s: Sessie) {
  const [basis, tarieven, afrekeningen] = await Promise.all([laadBasis(s), s.repo.lijst('tarieven', map.tarief), s.repo.lijst('afrekeningen', map.afrekening)])
  return { ...basis, tarieven, afrekeningen }
}

export function Afrekening() {
  const s = useSessie()
  const r = finRecht(s)
  const actie = useActie()
  const { data, fout, herlaad } = useLaden(() => laadBeheer(s), [s])
  const [maandKeuze, setMaand] = useState('')
  const [correctie, setCorrectie] = useState<Record<string, { bedrag: string; reden: string }>>({})
  const inhoud = () => {
    if (fout) return <p className="text-sm text-rood">{fout}</p>
    if (!data) return <Laden />
    const nu = vandaag()
    const i = data.instellingen
    const maand = maandKeuze || teAfsluiten(nu, i.afsluitdag)
    const maanden = [...new Set([maandVan(nu), ...Array.from({ length: 11 }, (_, k) => plusMaanden(maandVan(nu), -1 - k))])]
    const afgesloten = isAfgesloten(data, maand)
    const naam = (e: string) => data.trainers.find((t) => zelfde(t.email, e))?.naam ?? data.naamVan(e)
    const teamsVan = (e: string) => data.trainers.find((t) => zelfde(t.email, e))?.teamIds ?? []

    if (afgesloten) {
      const rijen = data.afrekeningen.filter((a) => a.maand === maand).sort((a, b) => naam(a.trainer).localeCompare(naam(b.trainer)))
      const som = afronden(rijen.reduce((t, x) => t + x.totaal, 0))
      const af = data.afsluitingen.find((a) => a.maand === maand)!
      function heropenen() {
        if (!window.confirm(`${maandNaam(maand)} heropenen? De afrekening wordt gewist en de trainers kunnen weer invullen tot de afsluitdag.`)) return
        void actie.voer(async () => {
          for (const x of rijen) await s.repo.verwijder('afrekeningen', x.id, `afrekening ${maand} ${x.trainer}`)
          await s.repo.verwijder('maandafsluitingen', af.id, `afsluiting ${maand}`)
          herlaad()
          return `${maandNaam(maand)} is heropend.`
        })
      }
      return (
        <>
          <Kaart className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <MaandKeuze maand={maand} kies={setMaand} maanden={maanden} b={data} />
            <div className="flex flex-wrap gap-2">
              {r.heeft('E') && (
                <Knop variant="secundair" onClick={() => download(`vergoedingen-${maand}.csv`, '﻿' + naarCsv(maand, rijen.map((x) => ({ ...x, naam: naam(x.trainer), email: isPersoonSleutel(x.trainer) ? '' : x.trainer }))), 'text/csv;charset=utf-8')}>
                  Exporteren (CSV)
                </Knop>
              )}
              {r.heeft('V') && <Knop variant="gevaar" onClick={heropenen} disabled={actie.bezig}>Heropenen</Knop>}
            </div>
          </Kaart>
          <Kaart className="overflow-x-auto p-0">
            <table className="tabel" aria-label="Afrekening">
              <thead><tr><th>Trainer</th><th>Trainingen</th><th>Wedstrijden</th><th>Andere</th><th>Berekend</th><th>Correctie</th><th>Totaal</th></tr></thead>
              <tbody>
                {rijen.map((x) => (
                  <tr key={x.id}>
                    <td className="font-medium">{naam(x.trainer)}</td><td>{x.training}</td><td>{x.wedstrijd}</td><td>{x.andere}</td><td>{euro(x.bedrag)}</td>
                    <td>{x.correctie ? <>{euro(x.correctie)}<span className="block text-xs text-gedempt">{x.reden}</span></> : ''}</td>
                    <td className="font-semibold">{euro(x.totaal)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><td colSpan={6} className="text-right font-semibold">Totaal {maandNaam(maand)}</td><td className="font-bold" aria-label="Totaal van de maand">{euro(som)}</td></tr></tfoot>
            </table>
            <p className="px-5 pt-2 pb-4 text-xs text-gedempt md:px-6">Afgesloten op {datumNl(af.op)} door {data.naamVan(af.door)}. De prestaties van deze maand liggen vast.</p>
          </Kaart>
        </>
      )
    }

    const rijen = afrekening(maand, data.trainers.map((t) => t.email), data.prestaties, data.tarieven)
      .map((x) => {
        const c = correctie[x.trainer] ?? { bedrag: '', reden: '' }
        const cor = leesBedrag(c.bedrag)
        const k = controle(maand, x.trainer, data.eigen, data.vanTeam, data.metStaf)
        return { ...x, naam: naam(x.trainer), ontbreekt: nietIngevuld(x.trainer, teamsVan(x.trainer), maand, nu, data.activiteiten, data.prestaties).length, k, c, cor, totaal: afronden(x.bedrag + (cor ?? 0)) }
      })
      .sort((a, b) => a.naam.localeCompare(b.naam))
    const som = afronden(rijen.reduce((t, x) => t + x.totaal, 0))
    const dl = deadline(maand, i.afsluitdag)
    // Herinnering per mail: enkel wie een e-mailadres heeft
    const missend = rijen.filter((x) => x.ontbreekt > 0 && !isPersoonSleutel(x.trainer)).map((x) => x.trainer)
    const mail = mailtoHerinnering(`Prestaties ${maandNaam(maand)}`, missend, appLink(), `je prestaties van ${maandNaam(maand)} die nog niet ingevuld zijn (afsluiting op ${datumNl(dl)}; enkel wat ingevuld is, wordt uitbetaald)`)

    function afsluiten() {
      if (rijen.some((x) => x.cor === null)) return actie.setFout('Een correctie is geen geldig bedrag (bv. -5 of 12,50).')
      if (rijen.some((x) => x.cor && !x.c.reden.trim())) return actie.setFout('Geef een reden bij elke correctie.')
      if (nu <= dl && !window.confirm(`De afsluitdag (${datumNl(dl)}) is nog niet voorbij. Na het afsluiten kunnen de trainers ${maandNaam(maand)} niet meer aanvullen. Toch afsluiten?`)) return
      void actie.voer(async () => {
        await s.repo.maak('maandafsluitingen', { Title: maand, Op: nu, Door: s.email })
        for (const x of rijen.filter((x) => x.bedrag || x.cor || x.telling.training || x.telling.wedstrijd || x.telling.andere))
          await s.repo.maak('afrekeningen', {
            Title: `${maand} ${x.trainer}`, Maand: maand, Trainer: x.trainer, Training: x.telling.training, Wedstrijd: x.telling.wedstrijd, Andere: x.telling.andere,
            Bedrag: x.bedrag, Correctie: x.cor ?? 0, Reden: x.c.reden.trim(), Totaal: x.totaal,
          })
        setCorrectie({})
        herlaad()
        return `${maandNaam(maand)} afgesloten. Totaal ${euro(som)}.`
      })
    }

    return (
      <>
        <Kaart className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <MaandKeuze maand={maand} kies={setMaand} maanden={maanden} b={data} />
          <div className="flex flex-wrap gap-2">
            {mail && missend.length > 0 && <a href={mail} className="rounded-xl border border-rand px-4 py-2.5 text-sm font-medium hover:border-inkt">Herinnering via Outlook ({missend.length})</a>}
            {maand < maandVan(nu) || nu > dl ? <Knop variant={nu > dl ? 'primair' : 'secundair'} onClick={afsluiten} disabled={actie.bezig}>Maand afsluiten</Knop> : null}
          </div>
        </Kaart>
        <Kaart className="overflow-x-auto p-0">
          <table className="tabel" aria-label="Afrekening">
            <thead><tr><th>Trainer</th><th>Trainingen</th><th>Wedstrijden</th><th>Andere</th><th className="hidden lg:table-cell">Niet aangeduid</th><th>Team / zelf</th><th>Berekend</th><th>Correctie</th><th>Totaal</th></tr></thead>
            <tbody>
              {rijen.map((x) => (
                <tr key={x.trainer}>
                  <td className="font-medium">{x.naam}{!x.tarief && (x.telling.training + x.telling.wedstrijd + x.telling.andere > 0) && <span className="block"><Badge kleur="geel">geen tarief</Badge></span>}</td>
                  <td>{x.telling.training}</td><td>{x.telling.wedstrijd}</td><td>{x.telling.andere}</td>
                  <td className="hidden lg:table-cell">{x.ontbreekt ? <span className="text-rood">{x.ontbreekt}</span> : ''}</td>
                  <td>
                    <span aria-label={`Team / zelf ${x.naam}`}>{x.k.team} / {x.k.zelf}</span>
                    {(x.k.enkelTeam.length > 0 || x.k.enkelZelf.length > 0) && (
                      <ul className="mt-1 space-y-0.5 text-xs" aria-label={`Verschillen ${x.naam}`}>
                        {x.k.enkelTeam.map((p) => <li key={p.id}><Badge kleur="geel">enkel team</Badge> {datumNl(p.datum)} · {p.omschrijving}</li>)}
                        {x.k.enkelZelf.map((p) => <li key={p.id}><Badge kleur="rood">enkel zelf</Badge> {datumNl(p.datum)} · {p.omschrijving || data.activiteiten.find((a) => a.id === p.activiteitId)?.titel}</li>)}
                      </ul>
                    )}
                  </td>
                  <td>{euro(x.bedrag)}</td>
                  <td>
                    <span className="flex gap-1">
                      <input aria-label={`Correctie ${x.naam}`} inputMode="decimal" placeholder="0" className={cn('veld w-20! py-1', x.cor === null && 'border-rood')} value={x.c.bedrag} onChange={(e) => setCorrectie({ ...correctie, [x.trainer]: { ...x.c, bedrag: e.target.value } })} />
                      <input aria-label={`Reden ${x.naam}`} placeholder="Reden" className="veld w-36! py-1" value={x.c.reden} onChange={(e) => setCorrectie({ ...correctie, [x.trainer]: { ...x.c, reden: e.target.value } })} />
                    </span>
                  </td>
                  <td className="font-semibold">{euro(x.totaal)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td colSpan={8} className="text-right font-semibold">Totaal {maandNaam(maand)}</td><td className="font-bold">{euro(som)}</td></tr></tfoot>
          </table>
          <p className="px-5 pt-2 pb-4 text-xs text-gedempt md:px-6">
            Berekend = aantal prestaties maal het tarief van de trainer. Niet aangeduid = trainingen en wedstrijden van hun team(s) in de planning waarvoor niets aangeduid is. Team / zelf = prestaties die het team bij de training of wedstrijd onder Staf aanduidde, tegenover wat de trainer zelf meldde; per activiteit telt er één. Enkel team = het team duidde de trainer aan, maar de trainer meldde niets; enkel zelf = de trainer meldde een activiteit waarvoor het team andere staf aanduidde. Trainers vullen in tot {datumNl(dl)}; daarna kan je de maand afsluiten. Een afgesloten maand ligt vast.
          </p>
        </Kaart>
      </>
    )
  }
  return (
    <Beheer titel="Vergoedingen" uitleg="Prestaties van de trainers per maand, het berekende bedrag en de afsluiting.">
      <Melding ok={actie.ok} fout={actie.fout} />
      {inhoud()}
    </Beheer>
  )
}

export function Tarieven() {
  const s = useSessie()
  const r = finRecht(s)
  const actie = useActie()
  const { data, fout, herlaad } = useLaden(() => laadBeheer(s), [s])
  const [invoer, setInvoer] = useState<Record<string, { training: string; wedstrijd: string; andere: string }>>({})
  const inhoud = () => {
    if (fout) return <p className="text-sm text-rood">{fout}</p>
    if (!data) return <Laden />
    const mensen = [...new Map([...data.trainers.map((t) => [t.email.toLowerCase(), t.naam] as const), ...data.tarieven.map((t) => [t.trainer.toLowerCase(), data.naamVan(t.trainer)] as const)]).entries()].sort((a, b) => a[1].localeCompare(b[1]))
    const tarief = (e: string) => data.tarieven.find((t) => zelfde(t.trainer, e))
    const waarde = (e: string, t: Tarief | undefined) => invoer[e] ?? { training: t ? String(t.training).replace('.', ',') : '', wedstrijd: t ? String(t.wedstrijd).replace('.', ',') : '', andere: t ? String(t.andere).replace('.', ',') : '' }
    function opslaan(e: string, naam: string) {
      const t = tarief(e)
      const v = waarde(e, t)
      void actie.voer(async () => {
        const [a, b, c] = [leesBedrag(v.training), leesBedrag(v.wedstrijd), leesBedrag(v.andere)]
        if (a === null || b === null || c === null || a < 0 || b < 0 || c < 0) throw new Error('Geef geldige bedragen (bv. 12,50).')
        const velden = { Title: e, Trainer: e, Training: a, Wedstrijd: b, Andere: c }
        if (t) await s.repo.wijzig('tarieven', t.id, velden)
        else await s.repo.maak('tarieven', { ...velden, Notitie: '' })
        const { [e]: _, ...rest } = invoer
        void _
        setInvoer(rest)
        herlaad()
        return `Tarief van ${naam} opgeslagen.`
      })
    }
    function weg(t: Tarief, naam: string) {
      if (!window.confirm(`Het tarief van ${naam} verwijderen?`)) return
      void actie.voer(async () => {
        await s.repo.verwijder('tarieven', t.id, `tarief ${t.trainer}`)
        herlaad()
        return `Tarief van ${naam} verwijderd.`
      })
    }
    return (
      <Kaart className="overflow-x-auto p-0">
        <table className="tabel" aria-label="Tarieven">
          <thead><tr><th>Trainer</th><th>Per training</th><th>Per wedstrijd</th><th>Per andere prestatie</th><th /></tr></thead>
          <tbody>
            {mensen.map(([e, naam]) => {
              const t = tarief(e)
              const v = waarde(e, t)
              const zet = (k: 'training' | 'wedstrijd' | 'andere', x: string) => setInvoer({ ...invoer, [e]: { ...v, [k]: x } })
              return (
                <tr key={e}>
                  <td className="font-medium">{naam}{!t && <span className="block text-xs text-gedempt">nog geen tarief</span>}</td>
                  {(['training', 'wedstrijd', 'andere'] as const).map((k) => (
                    <td key={k}><span className="flex items-center gap-1">€<input aria-label={`${SOORTEN[k]} ${naam}`} inputMode="decimal" className="veld w-24! py-1" value={v[k]} onChange={(x) => zet(k, x.target.value)} /></span></td>
                  ))}
                  <td className="text-right whitespace-nowrap">
                    <Knop variant="secundair" className="px-3 py-1.5 text-xs" aria-label={`Opslaan: ${naam}`} onClick={() => opslaan(e, naam)} disabled={actie.bezig}>Opslaan</Knop>
                    {t && r.heeft('V') && <Knop variant="stil" className="px-2 py-1 text-xs text-rood" aria-label={`Verwijderen: ${naam}`} onClick={() => weg(t, naam)}>Verwijderen</Knop>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="px-5 pt-2 pb-4 text-xs text-gedempt md:px-6">
          De lijst toont de stafleden met een rol die prestaties mag invullen. Kijk zelf na welke regels voor vergoedingen van vrijwilligers en trainers gelden: de app legt geen grenzen op.
        </p>
      </Kaart>
    )
  }
  return (
    <Beheer titel="Tarieven" uitleg="Bedrag per prestatie per trainer. Enkel de clubadministratie ziet de bedragen.">
      <Melding ok={actie.ok} fout={actie.fout} />
      {inhoud()}
    </Beheer>
  )
}

export function FinInstellingen() {
  const s = useSessie()
  const actie = useActie()
  const { data, herlaad } = useLaden(() => laadBasis(s), [s])
  const [v, setV] = useState<{ dag: string; dagen: string } | null>(null)
  const inhoud = () => {
    if (!data) return <Laden />
    const i = data.instellingen
    const w = v ?? { dag: String(i.afsluitdag), dagen: String(i.herinneringDagen) }
    const nu = vandaag()
    const eerst = teAfsluiten(nu, i.afsluitdag)
    const komend = [0, 1, 2].map((k) => plusMaanden(eerst, k))
    function opslaan() {
      void actie.voer(async () => {
        const dag = Number(w.dag)
        const dagen = Number(w.dagen)
        if (!Number.isInteger(dag) || dag < 1 || dag > 28) throw new Error('Kies een afsluitdag tussen 1 en 28 (die bestaat in elke maand).')
        if (!Number.isInteger(dagen) || dagen < 1 || dagen > 14) throw new Error('De herinnering gaat 1 tot 14 dagen vooraf.')
        if (i.id) await s.repo.wijzig('finInstellingen', i.id, { Afsluitdag: dag, HerinneringDagen: dagen })
        else await s.repo.maak('finInstellingen', { Title: 'Instellingen', Afsluitdag: dag, HerinneringDagen: dagen })
        setV(null)
        herlaad()
        return 'Instellingen opgeslagen.'
      })
    }
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        <Kaart aria-label="Afsluitdag">
          <h2 className="mb-2 font-semibold">Afsluitdag</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="fi-dag">Afsluitdag (dag 1-28)</label><input id="fi-dag" inputMode="numeric" className="veld" value={w.dag} onChange={(e) => setV({ ...w, dag: e.target.value })} /></div>
            <div><label className="label" htmlFor="fi-dagen">Herinnering (dagen vooraf)</label><input id="fi-dagen" inputMode="numeric" className="veld" value={w.dagen} onChange={(e) => setV({ ...w, dagen: e.target.value })} /></div>
          </div>
          <Knop className="mt-3" onClick={opslaan} disabled={actie.bezig}>Opslaan</Knop>
          <ul className="mt-4 divide-y divide-rand text-sm" aria-label="Komende afsluitingen">
            {komend.map((m) => (
              <li key={m} className="flex justify-between gap-2 py-2">
                <span>{maandNaam(m)}</span>
                <span className="text-gedempt">herinnering {datumNl(herinnering(m, i))} · afsluiting {datumNl(deadline(m, i.afsluitdag))}</span>
              </li>
            ))}
          </ul>
        </Kaart>
        <Kaart aria-label="Herinneringen">
          <h2 className="mb-2 font-semibold">Herinneringen naar de trainers</h2>
          <ol className="list-decimal space-y-2 pl-5 text-sm">
            <li><strong>In de agenda</strong>: elke trainer klikt één keer op <em>Herinnering in mijn agenda</em> bij <em>Mijn prestaties</em>. De gsm of Outlook geeft dan elke maand {i.herinneringDagen} dagen vooraf een melding.</li>
            <li><strong>Teams-melding</strong>: een geplande Power Automate-flow leest elke dag <code className="text-xs">Gegevens/RO_FinInstellingen.json</code> en stuurt op de herinneringsdag een bericht in Teams. Dat komt als pushmelding binnen via de Teams-app. De stappen staan in de README (Financieel).</li>
            <li><strong>Gericht</strong>: bij <em>Afrekening</em> stuur je met <em>Herinnering via Outlook</em> een mail naar wie nog trainingen of wedstrijden niet aanduidde.</li>
          </ol>
          <Knop variant="secundair" className="mt-3" onClick={() => agenda(s, i)}>Agenda-herinnering downloaden (om door te sturen)</Knop>
        </Kaart>
      </div>
    )
  }
  return (
    <Beheer titel="Afsluitdag en herinneringen" uitleg="De trainers vullen hun prestaties in tot de afsluitdag van de volgende maand.">
      <Melding ok={actie.ok} fout={actie.fout} />
      {inhoud()}
    </Beheer>
  )
}

// ------------------------------------------------------------ startscherm

export function FinancieelHerinnering() {
  const s = useSessie()
  const r = finRecht(s)
  const aan = r.heeft('B') && (r.heeft('A') || isBeheerder(r))
  const { data } = useLaden(async () => (aan ? laadBasis(s) : null), [s, aan])
  if (!data) return null
  const nu = vandaag()
  const i = data.instellingen
  if (isBeheerder(r)) {
    // vorige maand nog niet afgesloten terwijl de afsluitdag voorbij is
    const vorige = plusMaanden(maandVan(nu), -1)
    const teLaat = nu > deadline(vorige, i.afsluitdag) && !isAfgesloten(data, vorige)
    if (!teLaat) return null
    return (
      <Kaart aria-label="Vergoedingen" className="border-geel">
        <h2 className="mb-1 font-semibold">Vergoedingen</h2>
        <Link to="/financieel" className="text-sm hover:text-rood">{maandNaam(vorige)} afsluiten: de afsluitdag ({datumNl(deadline(vorige, i.afsluitdag))}) is voorbij.</Link>
      </Kaart>
    )
  }
  const maand = inHerinnering(nu, i)
  if (!maand || isAfgesloten(data, maand)) return null
  const ontbreekt = nietIngevuld(s.email, [...data.staf.ik.teamIds], maand, nu, data.activiteiten, data.prestaties).length
  return (
    <Kaart aria-label="Prestaties invullen" className="border-rood">
      <h2 className="mb-1 font-semibold">Prestaties invullen vóór {datumNl(deadline(maand, i.afsluitdag))}</h2>
      <p className="text-sm">
        {ontbreekt > 0 ? <>U duidde in {maandNaam(maand)} nog <strong>{ontbreekt}</strong> training(en) of wedstrijd(en) niet aan. </> : <>Kijk uw prestaties van {maandNaam(maand)} na. </>}
        Enkel wat ingevuld is op de afsluitdag, wordt uitbetaald.
      </p>
      <Link to="/financieel" className="mt-2 inline-block text-sm font-semibold text-rood hover:underline">Naar mijn prestaties</Link>
    </Kaart>
  )
}
