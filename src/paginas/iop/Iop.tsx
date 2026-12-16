import { hoofdletter } from '../../data/tekst'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map, volledigeNaam, type Persoon } from '../../data/repo'
import { RUBRIEKEN, RUBRIEK_NAAM, formulierenVoor, magZien as magEvalZien, vorigeEvaluatie, type Formulier } from '../../data/evaluaties'
import { DOEL_STATUSSEN, achterstallig, doelenUitSjabloon, keuzesUitFormulier, nieuwId, sjabloonUitDoelen, sjablonenVoor, stand, APP_SJABLONEN, BASIS_SJABLOON, STANDAARD_SJABLOON, voorstellenUitEvaluatie, voorstellenUitJaarplan, type Doel, type DoelStatus, type Iop, type IopSjabloon } from '../../data/iop'
import { useSjabloonRecht } from './sjabloonRecht'
import { geenSpelersUitleg } from '../../data/teamleden'
import { WordKnoppen } from '../Sjablonen'
import { popWaarden } from '../../data/sjabloonvelden'
import { sjablonenVoor as wordSjablonenVoor } from '../../data/wordsjabloon'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'

const zonderFictief = (t: string) => t.replace(/\s*\(fictief\)/, '')

const STATUS_STIJL: Record<DoelStatus, string> = {
  open: 'border-rand bg-kaart text-gedempt',
  loopt: 'border-[#f0d36b] bg-[#fff4c2] text-[#5c4300]',
  bereikt: 'border-[#a7d7b8] bg-[#e7f4ec] text-[#14532d]',
  'niet bereikt': 'border-[#f1a9b4] bg-[#fbe4e7] text-[#8a0b20]',
}

export function useIopRecht() {
  const s = useSessie()
  return (teamId: string) => ({
    zien: s.heeft('iop', 'B', teamId),
    bewerken: s.heeft('iop', 'A', teamId) || s.heeft('iop', 'W', teamId),
    afronden: s.heeft('iop', 'W', teamId),
    verwijderen: s.heeft('iop', 'V', teamId),
  })
}

/** Voortgangsbalk: bereikt / totaal */
function Voortgang({ iop }: { iop: Iop }) {
  const st = stand(iop, vandaag())
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-28 overflow-hidden rounded-full bg-papier"><div className="h-full rounded-full bg-emerald-600" style={{ width: `${st.procent}%` }} /></div>
      <span className="text-xs text-gedempt">{st.bereikt}/{st.totaal} bereikt</span>
    </div>
  )
}

// ---------------------------------------------------------- overzicht

export function Iops() {
  const s = useSessie()
  const recht = useIopRecht()
  const nav = useNavigate()
  const actie = useActie()
  const teams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && s.heeft('iop', 'B', t.id))
  const [team, setTeam] = useState('')
  const teamId = team || teams[0]?.id || ''
  const { data, fout } = useLaden(async () => {
    const [iops, st, ps, sj] = await Promise.all([
      s.repo.lijst('iops', map.iop),
      s.repo.lijst('spelerTeams', map.spelerTeam),
      s.repo.lijst('personen', map.persoon),
      s.repo.lijst('iopSjablonen', map.iopSjabloon).catch(() => []),
    ])
    return { iops, st, personen: new Map(ps.map((p) => [p.id, p])), sjablonen: sj }
  }, [s])

  const nu = vandaag()
  const spelers = data
    ? [...new Set(data.st.filter((x) => x.teamId === teamId && x.van <= nu && (!x.tot || x.tot >= nu)).map((x) => x.persoonId))]
        .map((id) => data.personen.get(id))
        .filter((p): p is Persoon => !!p && !p.gearchiveerd)
        .sort((a, b) => a.achternaam.localeCompare(b.achternaam))
    : []
  const r = recht(teamId)
  const seizoen = s.teams.find((t) => t.id === teamId)?.seizoenId ?? ''

  const [kiezen, setKiezen] = useState(false)
  const leeftijdId = s.teams.find((t) => t.id === teamId)?.leeftijdId
  const sjablonen = [...sjablonenVoor(data?.sjablonen ?? [], leeftijdId), ...APP_SJABLONEN]
  const [sjabloonKeuze, setSjabloonKeuze] = useState<string | null>(null)
  const sjabloonId = sjabloonKeuze === '' || sjablonen.some((x) => x.id === sjabloonKeuze) ? (sjabloonKeuze as string) : sjablonen[0].id
  const sjabloon = sjablonen.find((x) => x.id === sjabloonId) ?? null

  function starten(p: Persoon, sj: IopSjabloon | null = null) {
    void actie.voer(async () => {
      const bron = sj ? (sj.id === STANDAARD_SJABLOON.id ? 'Voorbeeld: aanpassen aan de speler' : sj.id === BASIS_SJABLOON.id ? 'Basistemplate: invullen' : `Template: ${sj.titel}`) : ''
      const item = await s.repo.maak('iops', {
        Title: `POP/PAP ${s.actiefSeizoen?.naam ?? ''}`.trim(), PersoonId: p.id, TeamId: teamId, SeizoenId: seizoen,
        Doelen: sj ? JSON.stringify(doelenUitSjabloon(sj.doelen, vandaag(), bron)) : '[]', Opvolging: '[]',
        Afspraken: sj?.afspraken ?? '', Besproken: '', Status: 'actief', Door: s.email,
      })
      nav(`/iop/${item.id}`)
      return 'POP/PAP gestart.'
    })
  }

  return (
    <Vereist ok={s.heeftErgens('iop')}>
      <PaginaKop titel="POP/PAP" uitleg="Persoonlijk ontwikkelingsplan en persoonlijk actieplan. Per speler een paar concrete doelen voor dit seizoen, hoe we eraan werken en hoe het loopt." />
      <Melding ok={actie.ok} fout={actie.fout} />
      <Kaart className="mb-4 flex flex-wrap items-end gap-3">
        {teams.length > 1 && <Link to="/iop/overzicht" className="pb-2.5 text-sm font-semibold text-rood hover:underline">Overzicht per team</Link>}
        <div className="ml-auto">
          <label className="label" htmlFor="i-team">Team</label>
          <select id="i-team" value={teamId} onChange={(e) => setTeam(e.target.value)} className="veld min-w-36">
            {teams.map((t) => <option key={t.id} value={t.id}>{hoofdletter(String(t.naam))}</option>)}
          </select>
        </div>
      </Kaart>
      {!teams.length && (
        <Kaart className="mb-4 text-sm">Er is nog geen team van het actieve seizoen waarvoor u POP/PAP mag bekijken. Vraag de clubadministratie om u als trainer aan een team te koppelen.</Kaart>
      )}
      {data && r.bewerken && (
        <Kaart className="mb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Knop onClick={() => setKiezen(!kiezen)} aria-expanded={kiezen}>+ POP/PAP aanmaken</Knop>
            <Link to="/iop/templates" className="text-sm font-semibold text-rood hover:underline">Templates bekijken en beheren</Link>
          </div>
          {kiezen && (
            <div className="mt-4 border-t border-rand pt-4" role="region" aria-label="Kies een speler voor een POP/PAP">
              <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">Voor wie maak je een POP/PAP?</h2>
                  <p className="text-sm text-gedempt">Klik op een naam om de POP/PAP-fiche te starten. Wie er al een heeft voor dit seizoen, open je met dezelfde klik.</p>
                </div>
                <div className="flex items-end gap-2">
                  <div>
                    <label className="label" htmlFor="i-sjabloon">Starten met</label>
                    <select id="i-sjabloon" value={sjabloonId} onChange={(e) => setSjabloonKeuze(e.target.value)} className="veld min-w-48">
                      {sjablonen.map((x) => <option key={x.id} value={x.id}>{x.titel}</option>)}
                      <option value="">Lege fiche</option>
                    </select>
                  </div>
                  <Knop variant="secundair" onClick={() => setKiezen(false)}>Sluiten</Knop>
                </div>
              </div>
              {spelers.length === 0 ? (
                <p className="text-sm text-gedempt" role="status">{geenSpelersUitleg(data.st, teamId, nu)}</p>
              ) : (
                <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" aria-label="Spelers van het team">
                  {spelers.map((p) => {
                    const iop = data.iops.find((x) => x.persoonId === p.id && x.seizoenId === seizoen)
                    const klas = 'flex w-full items-center justify-between gap-2 rounded-xl border border-rand bg-kaart px-3 py-2.5 text-left hover:border-inkt'
                    const inhoud = (
                      <>
                        <span className="min-w-0">
                          <span className="block truncate font-semibold">{zonderFictief(volledigeNaam(p))}</span>
                          <span className="block truncate text-xs text-gedempt">{iop ? `${iop.doelen.filter((d) => d.status === 'bereikt').length}/${iop.doelen.length} doelen bereikt` : 'nog geen POP/PAP'}</span>
                        </span>
                        {iop ? <Badge kleur="groen">openen</Badge> : <Badge>nieuw</Badge>}
                      </>
                    )
                    return (
                      <li key={p.id}>
                        {iop ? (
                          <Link to={`/iop/${iop.id}`} className={klas}>{inhoud}</Link>
                        ) : (
                          <button type="button" disabled={actie.bezig} onClick={() => starten(p, sjabloon)} className={klas}>{inhoud}</button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          )}
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-semibold text-rood">Hoe pak je een POP/PAP aan? (met voorbeeld)</summary>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li><b>Kijk eerst</b>: gebruik de laatste evaluatie en wat je op training en match ziet.</li>
              <li><b>Gesprek</b> met de speler (en bij jonge spelers de ouders): wat gaat goed, wat wil hij of zij zelf beter doen?</li>
              <li><b>Kies 2 à 3 doelen</b>, niet meer. Maak ze concreet: wat wil je zien gebeuren?</li>
              <li><b>Aanpak</b>: wat doen we op training, wat doet de speler thuis, wie helpt?</li>
              <li><b>Deadline</b> per doel (enkele weken tot een paar maanden).</li>
              <li><b>Opvolgen</b>: om de paar weken een korte notitie, en complimenten voor de inzet.</li>
              <li><b>Bespreken en bijsturen</b>: doel bereikt? Dan een nieuw doel. Niet bereikt? Aanpak aanpassen.</li>
            </ol>
            <p className="mt-2 font-semibold">Voorbeeld (fictief)</p>
            <ul className="mt-1 space-y-1 pl-5" aria-label="Voorbeelddoelen">
              {STANDAARD_SJABLOON.doelen.map((d) => (
                <li key={d.titel} className="list-disc"><b>{d.titel}</b> ({RUBRIEK_NAAM[d.rubriek]}): {d.toelichting} <i>Aanpak:</i> {d.acties}</li>
              ))}
            </ul>
            <p className="mt-1"><i>Afspraken:</i> {STANDAARD_SJABLOON.afspraken}</p>
          </details>
        </Kaart>
      )}
      {fout ? (
        <p className="text-sm text-rood">{fout}</p>
      ) : !data ? (
        <Laden />
      ) : (
        <Kaart className="overflow-x-auto p-0">
          <table className="tabel" aria-label="POP/PAP per speler">
            <thead><tr><th>Speler</th><th>Doelen</th><th>Aandacht</th><th>Laatste opvolging</th><th>Besproken</th><th /></tr></thead>
            <tbody>
              {spelers.length === 0 && <tr><td colSpan={6} className="text-sm text-gedempt">{geenSpelersUitleg(data.st, teamId, nu)}</td></tr>}
              {spelers.map((p) => {
                const iop = data.iops.find((x) => x.persoonId === p.id && x.seizoenId === seizoen)
                const st = iop ? stand(iop, nu) : null
                return (
                  <tr key={p.id}>
                    <td className="font-semibold">{zonderFictief(volledigeNaam(p))}</td>
                    <td>{iop ? <Voortgang iop={iop} /> : <span className="text-gedempt">geen POP/PAP</span>}</td>
                    <td>
                      {st?.achterstallig ? <Badge kleur="rood">{st.achterstallig} over deadline</Badge> : null}
                      {iop?.status === 'afgerond' && <Badge>afgerond</Badge>}
                    </td>
                    <td>{st?.laatsteOpvolging ? datumNl(st.laatsteOpvolging) : ''}</td>
                    <td>{iop?.besproken ? datumNl(iop.besproken) : ''}</td>
                    <td className="text-right">
                      {iop ? (
                        <Link to={`/iop/${iop.id}`} className="font-semibold text-rood hover:underline" aria-label={`POP/PAP van ${volledigeNaam(p)} openen`}>Openen</Link>
                      ) : r.bewerken ? (
                        <Knop variant="secundair" disabled={actie.bezig} onClick={() => starten(p)} aria-label={`POP/PAP starten voor ${volledigeNaam(p)}`}>POP/PAP starten</Knop>
                      ) : null}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Kaart>
      )}
    </Vereist>
  )
}

// ------------------------------------------------------------ detail

type Concept = Pick<Iop, 'doelen' | 'afspraken' | 'besproken'>

export function IopDetail() {
  const { id = '' } = useParams()
  const s = useSessie()
  const rechtVan = useIopRecht()
  const nav = useNavigate()
  const actie = useActie()
  const evalAan = s.heeftErgens('evaluaties', 'B') || s.heeftErgens('evaluaties', 'A')
  const { data, fout, herlaad } = useLaden(async () => {
    const [iops, ps, ev, forms, plannen, wordSjablonen] = await Promise.all([
      s.repo.lijst('iops', map.iop),
      s.repo.lijst('personen', map.persoon),
      evalAan ? s.repo.lijst('evaluaties', map.evaluatie).catch(() => []) : Promise.resolve([]),
      evalAan ? s.repo.lijst('evaluatieformulieren', map.evaluatieformulier).catch(() => []) : Promise.resolve([]),
      // Ontwikkelingsdoelen uit het sportief jaarplan (algemene clubinhoud, geen spelersgegevens)
      s.repo.lijst('jaarplannen', map.jaarplan).catch(() => []),
      s.repo.lijst('sjablonen', map.sjabloon).catch(() => []),
    ])
    const iop = iops.find((x) => x.id === id) ?? null
    const leeftijdId = s.teams.find((t) => t.id === iop?.teamId)?.leeftijdId ?? ''
    const jaarplan = plannen.find((j) => j.leeftijdId === leeftijdId && j.seizoenId === iop?.seizoenId && j.doelen) ?? null
    const evaluaties = iop
      ? ev.filter((e) => e.persoonId === iop.persoonId && magEvalZien(e, { heeft: (h) => s.heeft('evaluaties', h, e.teamId), email: s.email }))
      : []
    const perEmail = new Map(ps.filter((p) => p.email).map((p) => [p.email.toLowerCase(), volledigeNaam(p)]))
    const naamVan = (email: string) => perEmail.get(email.toLowerCase()) ?? email
    return { iop, persoon: ps.find((p) => p.id === iop?.persoonId) ?? null, evaluaties, formulieren: forms, jaarplan, leeftijdId, wordSjablonen: wordSjablonenVoor(wordSjablonen, 'pop'), naamVan }
  }, [s, id])
  const [concept, setConcept] = useState<Concept | null>(null)
  const [notitie, setNotitie] = useState({ tekst: '', doelId: '', datum: vandaag() })
  const sjabloonRecht = useSjabloonRecht()
  const [alsTemplate, setAlsTemplate] = useState<string | null>(null)
  const [profielId, setProfielId] = useState('')
  const [afdruk, setAfdruk] = useState({ opvolging: false, handtekeningen: false })

  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const { iop, persoon, evaluaties, formulieren, jaarplan, leeftijdId, wordSjablonen, naamVan } = data
  if (!iop || !persoon || !rechtVan(iop.teamId).zien) return <p className="text-sm text-rood">POP/PAP niet gevonden of geen toegang.</p>
  const r = rechtVan(iop.teamId)
  const actief = iop.status === 'actief'
  const magBewerken = r.bewerken && actief
  const huidig: Concept = concept ?? iop
  const zet = (v: Partial<Concept>) => setConcept({ ...huidig, ...v })
  const zetDoel = (i: number, v: Partial<Doel>) => zet({ doelen: huidig.doelen.map((d, k) => (k === i ? { ...d, ...v } : d)) })
  const st = stand({ ...iop, doelen: huidig.doelen }, vandaag())
  const team = s.teams.find((t) => t.id === iop.teamId)
  const seizoenNaam = s.actiefSeizoen?.id === iop.seizoenId ? s.actiefSeizoen.naam : 'vorig seizoen'
  const laatsteEval = vorigeEvaluatie(evaluaties, { id: '', persoonId: iop.persoonId, datum: '9999-12-31' })
  const laatsteForm = laatsteEval && formulieren.find((f) => f.id === laatsteEval.formulierId)
  const voorstellen = laatsteEval && laatsteForm ? voorstellenUitEvaluatie(laatsteEval, laatsteForm, huidig.doelen) : []
  const code = s.leeftijden.find((l) => l.id === leeftijdId)?.code ?? ''
  const uitJaarplan = voorstellenUitJaarplan(jaarplan?.doelen, code, huidig.doelen)
  // Zelf een doel kiezen uit een formulier (bv. spelersprofiel): eerst de formulieren van de eigen evaluaties, dan die van de leeftijd
  const eigenEvals = [...evaluaties].sort((a, b) => b.datum.localeCompare(a.datum))
  const profielen = [
    ...new Map(
      [...eigenEvals.map((x) => formulieren.find((f) => f.id === x.formulierId)), ...formulierenVoor(formulieren, code)]
        .filter((f): f is Formulier => !!f)
        .map((f) => [f.id, f]),
    ).values(),
  ]
  const profiel = profielen.find((f) => f.id === profielId) ?? profielen[0]
  const profielEval = profiel && eigenEvals.find((x) => x.formulierId === profiel.id)
  const uitProfiel = profiel ? keuzesUitFormulier(profiel, profielEval, huidig.doelen) : []
  const nieuwDoel = (v: Partial<Doel> = {}): Doel => ({ id: nieuwId('d', huidig.doelen), titel: '', rubriek: 'techniek', toelichting: '', acties: '', deadline: '', status: 'open', bron: '', ...v })

  function opslaan() {
    void actie.voer(async () => {
      const doelen = huidig.doelen.filter((d) => d.titel.trim())
      await s.repo.wijzig('iops', iop!.id, { Doelen: JSON.stringify(doelen), Afspraken: huidig.afspraken.trim(), Besproken: huidig.besproken })
      setConcept(null)
      herlaad()
      return 'POP/PAP opgeslagen.'
    })
  }
  function notitieToevoegen() {
    void actie.voer(async () => {
      const o = { id: nieuwId('o', iop!.opvolging), datum: notitie.datum || vandaag(), door: s.email, tekst: notitie.tekst.trim(), doelId: notitie.doelId }
      await s.repo.wijzig('iops', iop!.id, { Opvolging: JSON.stringify([o, ...iop!.opvolging]) })
      setNotitie({ tekst: '', doelId: '', datum: vandaag() })
      herlaad()
      return 'Opvolging toegevoegd.'
    })
  }
  function bewaarAlsTemplate() {
    void actie.voer(async () => {
      const titel = (alsTemplate ?? '').trim()
      if (!titel) throw new Error('Geef de template een naam.')
      const doelen = sjabloonUitDoelen(huidig.doelen, vandaag())
      if (!doelen.length) throw new Error('Deze fiche heeft nog geen doelen.')
      // Enkel de doelen en de afspraken: geen speler, opvolging of status
      await s.repo.maak('iopSjablonen', { Title: titel, Omschrijving: '', LeeftijdId: leeftijdId ?? '', Doelen: JSON.stringify(doelen), Afspraken: huidig.afspraken.trim(), Door: s.email })
      setAlsTemplate(null)
      return `Template "${titel}" bewaard. Kijk de tekst na: haal er namen en persoonlijke details uit.`
    })
  }
  function zetStatus(status: 'actief' | 'afgerond') {
    void actie.voer(async () => {
      await s.repo.wijzig('iops', iop!.id, { Status: status })
      herlaad()
      return status === 'afgerond' ? 'POP/PAP afgerond.' : 'POP/PAP heropend.'
    })
  }

  return (
    <Vereist ok={s.heeftErgens('iop')}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link to="/iop" className="niet-afdrukken text-sm text-gedempt hover:text-rood">← POP/PAP</Link>
          <h1 className="mt-1 font-kop text-4xl leading-none font-extrabold md:text-[44px]">{zonderFictief(volledigeNaam(persoon))}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-gedempt">
            Persoonlijk ontwikkelingsplan / persoonlijk actieplan · {team?.naam} · {seizoenNaam}
            {!actief && <Badge>afgerond</Badge>}
            {huidig.besproken && <Badge kleur="groen">besproken {datumNl(huidig.besproken)}</Badge>}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-inkt px-5 py-2 text-center text-white" aria-label={`${st.bereikt} van ${st.totaal} doelen bereikt`}>
            <div className="text-[11px] font-semibold tracking-wider text-geel uppercase">Doelen bereikt</div>
            <div className="font-kop text-4xl leading-none font-extrabold">{st.bereikt}<span className="text-lg text-[#A9A9B2]">/{st.totaal}</span></div>
          </div>
          {sjabloonRecht.maken && huidig.doelen.length > 0 && alsTemplate === null && (
            <Knop variant="secundair" className="niet-afdrukken" onClick={() => setAlsTemplate(`Template ${code || team?.naam || ''}`.trim())}>Bewaren als template</Knop>
          )}
        </div>
      </div>
      <Kaart className="niet-afdrukken mb-4 flex flex-wrap items-center gap-3" aria-label="Afdrukken en Word">
        <Knop variant="secundair" onClick={() => window.print()}>Afdrukken / PDF</Knop>
        <WordKnoppen sjablonen={wordSjablonen} naam={`POP-PAP ${zonderFictief(volledigeNaam(persoon))} ${seizoenNaam}`} waarden={() => popWaarden({ ...iop, ...huidig }, {
          speler: zonderFictief(volledigeNaam(persoon)), team: team?.naam ?? '', seizoen: seizoenNaam, datum: datumNl, naam: naamVan, vandaag: vandaag(), opvolging: afdruk.opvolging,
        })} />
        <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={afdruk.opvolging} onChange={(e) => setAfdruk({ ...afdruk, opvolging: e.target.checked })} /> Opvolging meegeven</label>
        <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={afdruk.handtekeningen} onChange={(e) => setAfdruk({ ...afdruk, handtekeningen: e.target.checked })} /> Ruimte voor handtekeningen</label>
        <span className="text-xs text-gedempt">Voor speler en ouders. De opvolging (notities van de staf) gaat enkel mee als je ze aanvinkt.</span>
      </Kaart>
      {alsTemplate !== null && (
        <Kaart className="niet-afdrukken mb-4" aria-label="Bewaren als template">
          <p className="mb-2 text-sm">De doelen, de aanpak en de afspraken van deze fiche worden een template voor andere spelers. De naam van de speler, de opvolging en de status gaan niet mee. Deadlines worden een aantal weken.</p>
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-60 flex-1">
              <label className="label" htmlFor="i-template">Naam van de template</label>
              <input id="i-template" className="veld" value={alsTemplate} onChange={(e) => setAlsTemplate(e.target.value)} />
            </div>
            <Knop disabled={actie.bezig} onClick={bewaarAlsTemplate}>Template bewaren</Knop>
            <Knop variant="secundair" onClick={() => setAlsTemplate(null)}>Annuleren</Knop>
          </div>
        </Kaart>
      )}
      <Melding ok={actie.ok} fout={actie.fout} />

      <PopAfdruk doelen={huidig.doelen} afspraken={huidig.afspraken} besproken={huidig.besproken} opvolging={afdruk.opvolging ? iop.opvolging : []} handtekeningen={afdruk.handtekeningen} naamVan={naamVan} />
      <div className="niet-afdrukken grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          {huidig.doelen.length === 0 && <Kaart><p className="text-sm text-gedempt">Nog geen doelen. Kies twee of drie concrete doelen voor dit seizoen.</p></Kaart>}
          {huidig.doelen.map((d, i) => {
            const laat = achterstallig(d, vandaag())
            return (
              <Kaart key={d.id} aria-label={`Doel ${i + 1}`} className={cn(laat && 'border-rood')}>
                <div className="flex flex-wrap items-start gap-3">
                  <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-inkt font-kop text-lg font-bold text-white">{i + 1}</span>
                  <div className="min-w-48 flex-1">
                    {magBewerken ? (
                      <input aria-label={`Doel ${i + 1} titel`} className="veld text-base font-semibold" placeholder="Wat moet de speler bereiken?" value={d.titel} onChange={(x) => zetDoel(i, { titel: x.target.value })} />
                    ) : (
                      <h2 className="text-lg font-bold">{d.titel}</h2>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gedempt">
                      <span>{RUBRIEK_NAAM[d.rubriek]}</span>
                      {d.deadline && <span className={cn(laat && 'font-semibold text-rood')}>· tegen {datumNl(d.deadline)}{laat ? ' (voorbij)' : ''}</span>}
                      {d.bron && <span>· uit {d.bron}</span>}
                    </div>
                  </div>
                  {magBewerken && (
                    <Knop variant="stil" aria-label={`Doel ${i + 1} verwijderen`} onClick={() => zet({ doelen: huidig.doelen.filter((_, k) => k !== i) })}>×</Knop>
                  )}
                </div>
                <div role="radiogroup" aria-label={`Status doel ${i + 1}`} className="mt-3 flex flex-wrap gap-1.5">
                  {DOEL_STATUSSEN.map((x) => (
                    <button
                      key={x}
                      type="button"
                      role="radio"
                      aria-checked={d.status === x}
                      disabled={!magBewerken}
                      onClick={() => zetDoel(i, { status: x })}
                      className={cn('rounded-full border px-3 py-1 text-xs font-semibold', d.status === x ? STATUS_STIJL[x] + ' ring-2 ring-inkt/20' : 'border-rand text-gedempt', !magBewerken && d.status !== x && 'opacity-50')}
                    >
                      {hoofdletter(x)}
                    </button>
                  ))}
                </div>
                {magBewerken ? (
                  <div className="mt-3 grid gap-2 md:grid-cols-[160px_160px_minmax(0,1fr)]">
                    <select aria-label={`Doel ${i + 1} rubriek`} className="veld" value={d.rubriek} onChange={(x) => zetDoel(i, { rubriek: x.target.value as Doel['rubriek'] })}>
                      {RUBRIEKEN.map((rb) => <option key={rb} value={rb}>{hoofdletter(String(RUBRIEK_NAAM[rb]))}</option>)}
                    </select>
                    <input aria-label={`Doel ${i + 1} deadline`} type="date" className="veld" value={d.deadline} onChange={(x) => zetDoel(i, { deadline: x.target.value })} />
                    <input aria-label={`Doel ${i + 1} toelichting`} className="veld" placeholder="Wat willen we zien?" value={d.toelichting} onChange={(x) => zetDoel(i, { toelichting: x.target.value })} />
                    <textarea aria-label={`Doel ${i + 1} acties`} rows={2} className="veld md:col-span-3" placeholder="Hoe werken we eraan? (training, thuis, extra sessie)" value={d.acties} onChange={(x) => zetDoel(i, { acties: x.target.value })} />
                  </div>
                ) : (
                  <div className="mt-3 space-y-1 text-sm">
                    {d.toelichting && <p>{d.toelichting}</p>}
                    {d.acties && <p><span className="font-semibold">Aanpak:</span> {d.acties}</p>}
                  </div>
                )}
              </Kaart>
            )
          })}
          {magBewerken && (
            <div className="flex flex-wrap items-center gap-2">
              <Knop variant="secundair" onClick={() => zet({ doelen: [...huidig.doelen, nieuwDoel()] })}>Doel toevoegen</Knop>
              {voorstellen.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-sm" role="group" aria-label="Voorstellen uit de laatste evaluatie">
                  <span className="text-gedempt">Uit {laatsteEval?.periode}:</span>
                  {voorstellen.map((v) => (
                    <button key={v.titel} type="button" title={v.bron} onClick={() => zet({ doelen: [...huidig.doelen, nieuwDoel(v)] })} className="rounded-full border border-inkt px-3 py-1 text-xs font-semibold hover:bg-papier">
                      + {v.titel}
                    </button>
                  ))}
                </div>
              )}
              {uitJaarplan.length > 0 && (
                <select
                  aria-label="Doel uit het sportief jaarplan"
                  className="veld w-auto max-w-full text-sm"
                  value=""
                  onChange={(x) => {
                    const v = uitJaarplan.flatMap((g) => g.doelen).find((d) => d.titel === x.target.value)
                    if (v) zet({ doelen: [...huidig.doelen, nieuwDoel(v)] })
                  }}
                >
                  <option value="">+ Doel uit het jaarplan {code}...</option>
                  {uitJaarplan.map((g) => (
                    <optgroup key={g.vak} label={g.naam}>
                      {g.doelen.map((d) => <option key={d.titel} value={d.titel}>{hoofdletter(String(d.titel))}</option>)}
                    </optgroup>
                  ))}
                </select>
              )}
              {profielen.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Doel uit een evaluatieformulier">
                  {profielen.length > 1 && (
                    <select aria-label="Formulier om een doel uit te kiezen" className="veld w-auto max-w-full text-sm" value={profiel?.id ?? ''} onChange={(x) => setProfielId(x.target.value)}>
                      {profielen.map((f) => <option key={f.id} value={f.id}>{hoofdletter(String(f.naam))}</option>)}
                    </select>
                  )}
                  {uitProfiel.length > 0 && (
                    <select
                      aria-label="Doel uit het formulier"
                      className="veld w-auto max-w-full text-sm"
                      value=""
                      onChange={(x) => {
                        const v = uitProfiel.flatMap((g) => g.items).find((d) => d.id === x.target.value)
                        if (v) zet({ doelen: [...huidig.doelen, nieuwDoel({ titel: v.titel, rubriek: v.rubriek, toelichting: v.toelichting, bron: v.bron })] })
                      }}
                    >
                      <option value="">+ Doel uit {profiel?.naam}{profielEval ? ` (scores van ${profielEval.periode || 'de evaluatie'})` : ''}...</option>
                      {uitProfiel.map((g) => (
                        <optgroup key={g.rubriek} label={g.naam}>
                          {g.items.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
                        </optgroup>
                      ))}
                    </select>
                  )}
                </div>
              )}
            </div>
          )}

          <Kaart className="grid gap-3 md:grid-cols-[minmax(0,1fr)_200px]">
            <div>
              <label className="label" htmlFor="i-afspraken">Afspraken met speler en ouders</label>
              <textarea id="i-afspraken" rows={3} className="veld" disabled={!magBewerken} value={huidig.afspraken} onChange={(x) => zet({ afspraken: x.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="i-besproken">Besproken op</label>
              <input id="i-besproken" type="date" className="veld" disabled={!magBewerken} value={huidig.besproken} onChange={(x) => zet({ besproken: x.target.value })} />
            </div>
          </Kaart>
          <div className="niet-afdrukken flex flex-wrap gap-2">
            {magBewerken && <Knop onClick={opslaan} disabled={actie.bezig || !concept}>POP/PAP opslaan</Knop>}
            {r.afronden && (
              <Knop variant="secundair" disabled={actie.bezig || !!concept} onClick={() => zetStatus(actief ? 'afgerond' : 'actief')}>
                {actief ? 'POP/PAP afronden' : 'POP/PAP heropenen'}
              </Knop>
            )}
            {r.verwijderen && (
              <Knop variant="stil" className="ml-auto text-rood" disabled={actie.bezig} onClick={() => {
                if (!window.confirm('Dit POP/PAP met alle doelen en opvolging verwijderen?')) return
                void actie.voer(async () => { await s.repo.verwijder('iops', iop.id, volledigeNaam(persoon)); nav('/iop'); return 'POP/PAP verwijderd.' })
              }}>
                Verwijderen
              </Knop>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <Kaart>
            <h2 className="mb-3 text-lg font-bold">Opvolging</h2>
            {r.bewerken && actief && (
              <div className="niet-afdrukken mb-4 space-y-2 rounded-2xl bg-papier p-3">
                <textarea aria-label="Nieuwe opvolging" rows={2} className="veld" placeholder="Wat zag je, wat spraken jullie af?" value={notitie.tekst} onChange={(x) => setNotitie({ ...notitie, tekst: x.target.value })} />
                <div className="grid grid-cols-2 gap-2">
                  <select aria-label="Over doel" className="veld" value={notitie.doelId} onChange={(x) => setNotitie({ ...notitie, doelId: x.target.value })}>
                    <option value="">Algemeen</option>
                    {iop.doelen.map((d, i) => <option key={d.id} value={d.id}>{i + 1}. {d.titel}</option>)}
                  </select>
                  <input aria-label="Datum opvolging" type="date" className="veld" value={notitie.datum} onChange={(x) => setNotitie({ ...notitie, datum: x.target.value })} />
                </div>
                <Knop disabled={actie.bezig || !notitie.tekst.trim()} onClick={notitieToevoegen}>Opvolging toevoegen</Knop>
              </div>
            )}
            {iop.opvolging.length === 0 ? (
              <p className="text-sm text-gedempt">Nog geen opvolging.</p>
            ) : (
              <ol className="space-y-3" aria-label="Opvolging">
                {iop.opvolging.map((o) => {
                  const d = iop.doelen.find((x) => x.id === o.doelId)
                  return (
                    <li key={o.id} className="border-l-2 border-inkt pl-3 text-sm">
                      <div className="text-xs text-gedempt">{datumNl(o.datum)} · {naamVan(o.door)}{d ? ` · ${d.titel}` : ''}</div>
                      <p className="whitespace-pre-line">{o.tekst}</p>
                    </li>
                  )
                })}
              </ol>
            )}
          </Kaart>
          {jaarplan?.doelen && (
            <Kaart aria-label="Ontwikkelingsdoelen van de leeftijd">
              <h2 className="text-lg font-bold">Jaarplan {code}</h2>
              {jaarplan.doelen.fase && <p className="text-xs font-bold tracking-wide text-rood uppercase">{jaarplan.doelen.fase}</p>}
              {jaarplan.doelen.hoofddoel && <p className="mt-1 text-sm font-semibold">{jaarplan.doelen.hoofddoel}</p>}
              {jaarplan.doelen.accenten.length > 0 && <ul className="mt-1 list-disc pl-5 text-sm">{jaarplan.doelen.accenten.map((a) => <li key={a}>{a}</li>)}</ul>}
              {s.heeftErgens('opleidingsplan') && (
                <Link to={`/opleiding/jaarplannen/${leeftijdId}?tab=doelen`} className="niet-afdrukken mt-2 inline-block text-xs text-gedempt hover:text-rood">Alle ontwikkelingsdoelen bekijken</Link>
              )}
            </Kaart>
          )}
          {evaluaties.length > 0 && (
            <Kaart>
              <h2 className="mb-2 text-lg font-bold">Evaluaties</h2>
              <ul className="space-y-1 text-sm">
                {[...evaluaties].sort((a, b) => b.datum.localeCompare(a.datum)).map((e) => (
                  <li key={e.id} className="flex justify-between gap-2">
                    <Link to={`/evaluaties/${e.id}`} className="hover:text-rood">{e.periode}</Link>
                    <span className="text-gedempt">{datumNl(e.datum)}</span>
                  </li>
                ))}
              </ul>
              {laatsteEval?.werkpunten && <p className="mt-2 text-sm"><span className="font-semibold">Werkpunten:</span> {laatsteEval.werkpunten}</p>}
            </Kaart>
          )}
        </div>
      </div>
    </Vereist>
  )
}

/** Afdruk voor speler en ouders: de doelen in een tabel, de afspraken en (op vraag) de opvolging en handtekeningen */
function PopAfdruk({ doelen, afspraken, besproken, opvolging, handtekeningen, naamVan }: {
  doelen: Doel[]
  afspraken: string
  besproken: string
  opvolging: Iop['opvolging']
  handtekeningen: boolean
  naamVan: (email: string) => string
}) {
  return (
    <div className="alleen-afdrukken text-sm" aria-hidden="true">
      <h2 className="mt-2 mb-1 text-lg font-bold">Doelen</h2>
      {doelen.length === 0 ? (
        <p>Nog geen doelen.</p>
      ) : (
        <table className="tabel w-full">
          <thead><tr><th>#</th><th>Doel</th><th>Wat willen we zien?</th><th>Hoe werken we eraan?</th><th>Tegen</th><th>Status</th></tr></thead>
          <tbody>
            {doelen.map((d, i) => (
              <tr key={d.id}>
                <td>{i + 1}</td>
                <td><b>{d.titel}</b><span className="block text-xs">{RUBRIEK_NAAM[d.rubriek]}</span></td>
                <td className="whitespace-pre-line">{d.toelichting}</td>
                <td className="whitespace-pre-line">{d.acties}</td>
                <td className="whitespace-nowrap">{d.deadline ? datumNl(d.deadline) : ''}</td>
                <td>{hoofdletter(d.status)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <h2 className="mt-4 mb-1 text-lg font-bold">Afspraken met speler en ouders</h2>
      <p className="whitespace-pre-line">{afspraken || '–'}</p>
      {besproken && <p className="mt-1">Besproken op {datumNl(besproken)}.</p>}
      {opvolging.length > 0 && (
        <>
          <h2 className="mt-4 mb-1 text-lg font-bold">Opvolging</h2>
          <ul className="space-y-1">
            {[...opvolging].sort((a, b) => a.datum.localeCompare(b.datum)).map((o) => {
              const i = doelen.findIndex((d) => d.id === o.doelId)
              return <li key={o.id}><b>{datumNl(o.datum)}</b>{o.door ? ` · ${naamVan(o.door)}` : ''}{i >= 0 ? ` · doel ${i + 1}` : ''}: <span className="whitespace-pre-line">{o.tekst}</span></li>
            })}
          </ul>
        </>
      )}
      {handtekeningen && (
        <div className="mt-10 grid grid-cols-3 gap-6">
          {['Speler', 'Ouder', 'Trainer'].map((x) => <div key={x} className="border-t border-inkt pt-1">{x}</div>)}
        </div>
      )}
    </div>
  )
}
