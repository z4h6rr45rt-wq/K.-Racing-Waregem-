import { useEffect, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map, volledigeNaam, type Persoon } from '../../data/repo'
import { dagNaam, plusDagen, type Activiteit } from '../../data/planning'
import {
  AANWEZIGHEID,
  FASEN,
  FASE_CODES,
  isFase,
  minutenTussen,
  voegBlokToe,
  telAanwezig,
  totaleDuur,
  verplaats,
  type Aanwezigheid,
  type Blok,
  type Categorie,
  type Fase,
  type Oefening,
  type Opbouw,
} from '../../data/training'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'
import { bibliotheekRechten } from './Oefeningen'
import { heeftInhoud } from '../../data/schets'
import { SchetsSpeler } from '../tekentool/schets/Speler'
import {
  ONDERDELEN,
  ONDERDEEL_CODES,
  THEMAS,
  THEMA_CODES,
  focusPerOnderdeel,
  isOnderdeel,
  periodeOp,
  sorteerLeerdoelen,
  type Leerdoel,
  type Onderdeel,
} from '../../data/opleiding'
import { opleidingRechten, NiveauBadge } from '../opleiding/Leerlijnen'
import { FaseLabel, WeekInhoud } from '../opleiding/JaarplanWeken'
import { weekOp } from '../../data/jaarplanWeken'
import { carrouselTekst, opbouwVoor } from '../../data/kader'
import { download } from '../tekentool/schets/export'
import { TekenPaneel } from './TekenPaneel'
import { Icoon } from '../../iconen'

/** Welke oefeningcategorieën passen bij een onderdeel (eerst voorgesteld) */
const CATEGORIE_PER_ONDERDEEL: Record<Onderdeel, string[]> = {
  basics: ['techniek', 'passing', 'afwerking', 'opwarming'],
  teamtactics: ['positiespel', 'verdedigen', 'spelvorm'],
  fysiek: ['conditie', 'opwarming', 'cooling-down'],
  mentaal: ['spelvorm', 'positiespel'],
  keeper: ['keeper'],
}
const onderdeelVoorCategorie = (c: string): Onderdeel | '' =>
  c === 'opwarming' || c === 'cooling-down' ? '' : (ONDERDEEL_CODES.find((o) => CATEGORIE_PER_ONDERDEEL[o].includes(c)) ?? '')

const kort = (d: string) => `${dagNaam(d).slice(0, 2)} ${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}`

/** Recht voor alle teams van de training (bekijken of voorbereiden/aanwezigheden invullen) */
export function useTrainingRecht() {
  const s = useSessie()
  return {
    zien: (a: Activiteit) => a.teamIds.length > 0 && a.teamIds.some((t) => s.heeft('training', 'B', t)),
    invullen: (a: Activiteit) =>
      a.teamIds.length > 0 && a.teamIds.every((t) => s.heeft('training', 'A', t) || s.heeft('training', 'W', t)),
  }
}

// ---------------------------------------------------------------- overzicht

export function Trainingen() {
  const s = useSessie()
  const recht = useTrainingRecht()
  const [periode, setPeriode] = useState<'komend' | 'afgelopen'>('komend')
  const [team, setTeam] = useState('')
  const { data, fout } = useLaden(async () => {
    const [act, plannen, aanw] = await Promise.all([
      s.repo.lijst('activiteiten', map.activiteit),
      s.repo.lijst('trainingsplannen', map.trainingsplan),
      s.repo.lijst('aanwezigheden', map.aanwezigheden),
    ])
    return { trainingen: act.filter((a) => a.soort === 'training' && recht.zien(a)), plannen, aanw }
  }, [s])

  const nu = vandaag()
  const teamNaam = new Map(s.teams.map((t) => [t.id, t.naam]))
  const teams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && s.heeft('training', 'B', t.id))
  const lijst = (data?.trainingen ?? [])
    .filter((a) => (!team || a.teamIds.includes(team)) &&
      (periode === 'komend' ? a.datum >= nu && a.datum <= plusDagen(nu, 21) : a.datum < nu && a.datum >= plusDagen(nu, -42)))
    .sort((a, b) => (periode === 'komend' ? 1 : -1) * (a.datum + a.start).localeCompare(b.datum + b.start))

  return (
    <Vereist ok={s.heeftErgens('training')}>
      <PaginaKop titel="Trainingsmanagement" uitleg="Voorbereiding en aanwezigheden van de trainingen uit de planning.">
        <Link to="/training/oefeningen">
          <Knop variant="secundair">Oefeningenbibliotheek</Knop>
        </Link>
      </PaginaKop>
      <Kaart className="mb-4 flex flex-wrap items-end gap-3">
        <div className="flex overflow-hidden rounded-md border border-rand text-sm">
          {(['komend', 'afgelopen'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriode(p)}
              className={cn('px-3 py-2', periode === p ? 'bg-rood text-white' : 'hover:text-rood')}
            >
              {p === 'komend' ? 'Komende 3 weken' : 'Afgelopen 6 weken'}
            </button>
          ))}
        </div>
        <div className="ml-auto">
          <label className="label" htmlFor="t-team">Team</label>
          <select id="t-team" value={team} onChange={(e) => setTeam(e.target.value)} className="veld min-w-36">
            <option value="">Alle teams</option>
            {teams.map((t) => <option key={t.id} value={t.id}>{t.naam}</option>)}
          </select>
        </div>
      </Kaart>
      <Kaart className="overflow-x-auto p-0">
        {fout ? (
          <p className="p-5 text-sm text-rood">{fout}</p>
        ) : !data ? (
          <div className="p-5"><Laden /></div>
        ) : lijst.length === 0 ? (
          <p className="p-5 text-sm text-gedempt">
            Geen trainingen. Trainingen worden ingepland in <Link to="/planning" className="text-rood">Planning en kalender</Link>.
          </p>
        ) : (
          <table className="tabel">
            <thead>
              <tr><th>Datum</th><th>Uur</th><th>Team</th><th>Voorbereiding</th><th>Aanwezig</th></tr>
            </thead>
            <tbody>
              {lijst.map((a) => {
                const plan = data.plannen.find((p) => p.activiteitId === a.id)
                const aanw = data.aanw.find((x) => x.activiteitId === a.id)
                const tel = aanw ? telAanwezig(Object.values(aanw.statussen)) : null
                return (
                  <tr key={a.id} className={a.status === 'afgelast' ? 'opacity-60' : ''}>
                    <td className="whitespace-nowrap">
                      <Link to={`/training/${a.id}`} className="font-medium hover:text-rood">{kort(a.datum)}</Link>
                    </td>
                    <td className="whitespace-nowrap">{a.start}–{a.einde}</td>
                    <td>{a.teamIds.map((t) => teamNaam.get(t)).join(', ')}</td>
                    <td>
                      {a.status === 'afgelast' ? (
                        <Badge kleur="rood">afgelast</Badge>
                      ) : plan ? (
                        <Link to={`/training/${a.id}`} className="hover:text-rood">
                          {plan.thema || 'Voorbereid'} <span className="text-xs text-gedempt">({totaleDuur(plan.blokken)} min)</span>
                        </Link>
                      ) : (
                        <Link to={`/training/${a.id}`} className="text-gedempt hover:text-rood">
                          {recht.invullen(a) ? 'Voorbereiden' : 'nog niet voorbereid'}
                        </Link>
                      )}
                    </td>
                    <td>{tel?.percentage != null ? `${tel.percentage}%` : ''}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Kaart>
    </Vereist>
  )
}

// ------------------------------------------------------------------ detail

const AANW_STIJL: Record<Aanwezigheid, string> = {
  aanwezig: 'border-[#a7d7b8] bg-[#e7f4ec] text-[#14532d]',
  afwezig: 'border-[#f1a9b4] bg-[#fbe4e7] text-[#8a0b20]',
  verontschuldigd: 'border-[#c9c2b1] bg-papier text-[#3d3d44]',
  geblesseerd: 'border-[#f0d36b] bg-[#fff4c2] text-[#5c4300]',
}
const AANW_KORT: Record<Aanwezigheid, string> = { aanwezig: 'aanwezig', afwezig: 'afwezig', verontschuldigd: 'verontschuldigd', geblesseerd: 'blessure' }
const volgendeAanwezigheid = (st?: Aanwezigheid): Aanwezigheid => (st ? AANWEZIGHEID[(AANWEZIGHEID.indexOf(st) + 1) % AANWEZIGHEID.length] : 'aanwezig')

/** Kleur per onderdeel voor de tijdbalk van het verloop */
const kleurOnderdeel = (o?: string) => (o && isOnderdeel(o) ? ONDERDELEN[o].kleur : '#a8a29e')

const kortTekst = (t: string, n = 95) => (t.length > n ? `${t.slice(0, n - 1)}…` : t)

/** Leerdoel uit de leerlijn kiezen voor een onderdeel, eerst die van de leeftijd */
function LeerdoelKiezer(p: { onderdeel: Onderdeel; leerdoelen: Leerdoel[]; code: string; gekozen: Set<string>; kies: (id: string) => void }) {
  const vanOnderdeel = p.leerdoelen.filter((l) => l.onderdeel === p.onderdeel && !p.gekozen.has(l.id))
  const hier = vanOnderdeel.filter((l) => l.niveaus[p.code])
  const lijst = hier.length ? hier : vanOnderdeel
  if (!lijst.length) return null
  return (
    <select
      aria-label={`Leerdoel kiezen voor ${ONDERDELEN[p.onderdeel].naam}`}
      value=""
      onChange={(e) => e.target.value && p.kies(e.target.value)}
      className="veld niet-afdrukken mt-2 text-xs"
    >
      <option value="">+ Leerdoel uit de leerlijn{hier.length ? ` (${p.code})` : ''}...</option>
      {THEMA_CODES.filter((t) => lijst.some((l) => l.thema === t)).map((t) => (
        <optgroup key={t} label={THEMAS[t].naam}>
          {lijst
            .filter((l) => l.thema === t)
            .map((l) => (
              <option key={l.id} value={l.id} title={l.titel}>
                {l.niveaus[p.code] === 'a' ? 'NIEUW · ' : ''}
                {kortTekst(l.titel)}
                {l.subthema ? ` (${l.subthema})` : ''}
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  )
}

type Plan = { thema: string; doel: string; blokken: Blok[]; evaluatie: string; leerdoelIds: string[]; opbouw: Opbouw | '' }

export function TrainingDetail() {
  const { id = '' } = useParams()
  const [zoek, setZoek] = useSearchParams()
  const plaats = useLocation()
  const s = useSessie()
  const recht = useTrainingRecht()
  const bib = bibliotheekRechten(s)
  const opl = opleidingRechten(s)
  const actie = useActie()
  const [pdfBezig, setPdfBezig] = useState(false)
  /** Tekentool open: nieuwe oefening (met onderdeel) of tekening van een blok aanpassen */
  const [teken, setTeken] = useState<{ onderdeel: Onderdeel | ''; blok?: number; fase?: Fase } | null>(null)
  // Snelkoppelingen vanaf Vandaag: ?teken=1 opent de tekentool, #aanwezigheden scrolt
  useEffect(() => {
    if (zoek.get('teken')) {
      setTeken({ onderdeel: '' })
      setZoek({}, { replace: true })
    }
  }, [zoek, setZoek])
  const { data, fout, herlaad } = useLaden(async () => {
    const [act, plannen, aanw, oef, st, ps, bs, jaarplannen, leerdoelen, kaders] = await Promise.all([
      s.repo.lijst('activiteiten', map.activiteit),
      s.repo.lijst('trainingsplannen', map.trainingsplan),
      s.repo.lijst('aanwezigheden', map.aanwezigheden),
      s.repo.lijst('oefeningen', map.oefening),
      s.repo.lijst('spelerTeams', map.spelerTeam),
      s.repo.lijst('personen', map.persoon),
      s.repo.lijst('beschikbaarheid', map.beschikbaarheid),
      opl.zien ? s.repo.lijst('jaarplannen', map.jaarplan).catch(() => []) : Promise.resolve([]),
      opl.zien ? s.repo.lijst('leerdoelen', map.leerdoel).catch(() => []) : Promise.resolve([]),
      s.repo.lijst('afsprakenkader', map.kader).catch(() => []),
    ])
    const a = act.find((x) => x.id === id) ?? null
    // Jaarplan van de leeftijd van het (eerste) team, in het seizoen van dat team
    const team = a ? s.teams.find((t) => a.teamIds.includes(t.id) && t.leeftijdId) : undefined
    const jaarplan = team && opl.jaarplanZien(team.leeftijdId!)
      ? jaarplannen.find((j) => j.leeftijdId === team.leeftijdId && j.seizoenId === team.seizoenId) ?? null
      : null
    const periode = a ? periodeOp(jaarplan, a.datum) : null
    const week = a ? weekOp(jaarplan, a.datum) : null
    const personen = new Map(ps.map((p) => [p.id, p]))
    // Spelers die op de dag van de training in het team zaten
    const spelers: Persoon[] = a
      ? [...new Set(st.filter((x) => a.teamIds.includes(x.teamId) && x.van <= a.datum && (!x.tot || x.tot >= a.datum)).map((x) => x.persoonId))]
          .map((pid) => personen.get(pid))
          .filter((p): p is Persoon => !!p && !p.gearchiveerd)
          .sort((x, y) => x.achternaam.localeCompare(y.achternaam))
      : []
    return {
      a,
      plan: plannen.find((p) => p.activiteitId === id) ?? null,
      aanw: aanw.find((x) => x.activiteitId === id) ?? null,
      oefeningen: oef.filter(bib.zien),
      spelers,
      niet: new Set(bs.filter((b) => b.status === 'niet beschikbaar').map((b) => b.persoonId)),
      // functionele beperking van het medisch team (zonder diagnose)
      beperkt: new Map(bs.filter((b) => b.status === 'beperkt beschikbaar').map((b) => [b.persoonId, b.beperking || 'beperkt beschikbaar'])),
      jaarplan,
      periode,
      week,
      focus: focusPerOnderdeel(periode, leerdoelen),
      leeftijdId: team?.leeftijdId ?? null,
      kader: kaders.find((k) => team?.leeftijdId && k.leeftijdId === team.leeftijdId) ?? null,
      code: s.leeftijden.find((l) => l.id === team?.leeftijdId)?.code ?? '',
      leerdoelen: sorteerLeerdoelen(leerdoelen),
    }
  }, [s, id])
  useEffect(() => {
    if (data && plaats.hash === '#aanwezigheden') document.getElementById('aanwezigheden')?.scrollIntoView({ behavior: 'smooth' })
  }, [data, plaats.hash])
  const [concept, setConcept] = useState<Plan | null>(null)
  const [statussen, setStatussen] = useState<Record<string, Aanwezigheid> | null>(null)

  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const { a, plan, aanw, oefeningen, spelers, niet, beperkt, periode, week, focus, jaarplan, leeftijdId, code, leerdoelen, kader } = data
  const doelMap = new Map(leerdoelen.map((l) => [l.id, l]))
  if (!a || a.soort !== 'training' || !recht.zien(a)) return <p className="text-sm text-rood">Training niet gevonden of geen toegang.</p>
  const magInvullen = recht.invullen(a)
  const teamNaam = a.teamIds.map((t) => s.teams.find((x) => x.id === t)?.naam).join(', ')
  const beschikbaar = minutenTussen(a.start, a.einde)
  const oefMap = new Map(oefeningen.map((o) => [o.id, o]))
  const huidig: Plan =
    concept ??
    (plan
      ? { thema: plan.thema, doel: plan.doel, blokken: plan.blokken, evaluatie: plan.evaluatie, leerdoelIds: plan.leerdoelIds, opbouw: plan.opbouw }
      : { thema: '', doel: '', blokken: [], evaluatie: '', leerdoelIds: [], opbouw: '' })
  // Van U6 tot U13 standaard in carrousel; de trainer kan per training wisselen
  const opbouw: Opbouw = huidig.opbouw || opbouwVoor(kader, code)
  const carrousel = opbouw === 'carrousel'
  /** Leerdoelen van een onderdeel: uit het jaarplan en zelf gekozen */
  const doelenVan = (o: Onderdeel) => {
    const uitPlan = focus.find((f) => f.onderdeel === o)?.leerdoelen ?? []
    const gekozen = huidig.leerdoelIds.map((id) => doelMap.get(id)).filter((l): l is Leerdoel => !!l && l.onderdeel === o && !uitPlan.includes(l))
    return { uitPlan, gekozen }
  }
  const zetPlan = (v: Partial<Plan>) => setConcept({ ...huidig, ...v })
  const zetBlok = (i: number, v: Partial<Blok>) => zetPlan({ blokken: huidig.blokken.map((b, k) => (k === i ? { ...b, ...v } : b)) })
  const leeftijdCodes = new Set(
    a.teamIds.map((t) => s.leeftijden.find((l) => l.id === s.teams.find((x) => x.id === t)?.leeftijdId)?.code).filter(Boolean),
  )
  const passend = (o: Oefening) => o.status === 'goedgekeurd' && (o.leeftijden.length === 0 || o.leeftijden.some((l) => leeftijdCodes.has(l)))
  const keuze = [...oefeningen.filter(passend), ...oefeningen.filter((o) => o.status === 'goedgekeurd' && !passend(o))]
  const voegToe = (o: Oefening, onderdeel?: Onderdeel | '', fase?: Fase) => {
    const ond = onderdeel ?? onderdeelVoorCategorie(o.categorie)
    // In carrousel: een opwarmingsoefening komt vanzelf bij de opwarming; anders kiest de trainer de fase
    const f = fase ?? (carrousel && o.categorie === 'opwarming' ? 'opwarming' : undefined)
    zetPlan({ blokken: voegBlokToe(huidig.blokken, { oefeningId: o.id, titel: o.titel, duur: o.duur, notitie: '', ...(ond ? { onderdeel: ond } : {}), ...(f ? { fase: f } : {}) }) })
  }
  // Onderdelen die getoond worden: Basics, Teamtactics, Fysiek en Mentaal altijd, Keeper als er iets is
  const getoond = ONDERDEEL_CODES.filter(
    (o) => o !== 'keeper' || focus.some((f) => f.onderdeel === o) || huidig.blokken.some((b) => b.onderdeel === o) || doelenVan(o).gekozen.length > 0,
  )
  const fiche = () => ({
    titel: a.titel,
    datum: `${dagNaam(a.datum)} ${datumNl(a.datum)}`,
    uur: `${a.start}–${a.einde}`,
    team: teamNaam,
    locatie: a.locatie,
    thema: huidig.thema,
    doel: huidig.doel,
    focus: {
      titel: periode && !periode.rust ? `Focus volgens jaarplan: ${periode.titel}` : 'Doelen van deze training',
      onderdelen: getoond
        .map((o) => {
          const d = doelenVan(o)
          return { onderdeel: o, tekst: focus.find((f) => f.onderdeel === o)?.tekst ?? '', leerdoelen: [...d.uitPlan, ...d.gekozen].map((l) => l.titel) }
        })
        .filter((x) => x.tekst || x.leerdoelen.length),
    },
    blokken: huidig.blokken.map((b) => ({ ...b, oefening: oefMap.get(b.oefeningId) })),
    evaluatie: huidig.evaluatie,
  })
  async function pdf(afdrukken: boolean) {
    setPdfBezig(true)
    actie.setFout(null)
    try {
      const { maakTrainingsPdf } = await import('./pdf')
      const blob = await maakTrainingsPdf(fiche())
      if (!afdrukken) return download(blob, `training-${a!.datum}-${teamNaam.replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase()}.pdf`)
      const url = URL.createObjectURL(blob)
      const frame = document.createElement('iframe')
      frame.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'
      frame.src = url
      frame.onload = () => {
        try {
          frame.contentWindow?.focus()
          frame.contentWindow?.print()
        } catch {
          window.open(url, '_blank')
        }
        setTimeout(() => { frame.remove(); URL.revokeObjectURL(url) }, 60_000)
      }
      document.body.append(frame)
    } catch (e) {
      actie.setFout(`PDF maken mislukt: ${(e as Error).message}`)
    } finally {
      setPdfBezig(false)
    }
  }

  const huidigeStatus: Record<string, Aanwezigheid> = statussen ?? aanw?.statussen ?? {}
  const tel = telAanwezig(spelers.map((p) => huidigeStatus[p.id] ?? ''))

  function planOpslaan() {
    void actie.voer(() => bewaarPlan(huidig))
  }
  async function bewaarPlan(huidig: Plan) {
    {
      const velden = {
        Title: huidig.thema.trim(),
        Doel: huidig.doel.trim(),
        Blokken: JSON.stringify(huidig.blokken),
        LeerdoelIds: JSON.stringify(huidig.leerdoelIds),
        Evaluatie: huidig.evaluatie.trim(),
        Opbouw: huidig.opbouw || opbouw,
      }
      if (plan) await s.repo.wijzig('trainingsplannen', plan.id, velden)
      else await s.repo.maak('trainingsplannen', { ...velden, ActiviteitId: a!.id, Door: s.email })
      setConcept(null)
      herlaad()
      return 'Voorbereiding opgeslagen.'
    }
  }
  const magTekenen = magInvullen && bib.aanmaken
  const tekenKnop = (onderdeel: Onderdeel | '', label = '✎ Oefening tekenen', klas = '', fase?: Fase) =>
    magTekenen && (
      <Knop type="button" variant="secundair" className={cn('niet-afdrukken', klas)} onClick={() => setTeken({ onderdeel, fase })} aria-label={`Oefening tekenen${fase ? ` voor ${FASEN[fase].naam}` : onderdeel ? ` voor ${ONDERDELEN[onderdeel].naam}` : ''}`}>
        {label}
      </Knop>
    )

  function aanwezighedenOpslaan() {
    void actie.voer(async () => {
      const tekst = JSON.stringify(huidigeStatus)
      if (aanw) await s.repo.wijzig('aanwezigheden', aanw.id, { Statussen: tekst })
      else await s.repo.maak('aanwezigheden', { Title: 'Aanwezigheden', ActiviteitId: a!.id, Statussen: tekst })
      setStatussen(null)
      herlaad()
      return 'Aanwezigheden opgeslagen.'
    })
  }

  return (
    <Vereist ok={s.heeftErgens('training')}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link to="/training" className="niet-afdrukken text-sm text-gedempt hover:text-rood">← Trainingen</Link>
          <h1 className="mt-1 font-kop text-4xl leading-none font-extrabold md:text-[44px]">
            {a.titel} {a.status === 'afgelast' && <Badge kleur="rood">afgelast</Badge>}
          </h1>
          <p className="mt-1.5 text-sm text-gedempt">
            {dagNaam(a.datum)} {datumNl(a.datum)} · {a.start}–{a.einde} ({beschikbaar} min) · {teamNaam}
            {a.locatie ? ` · ${a.locatie}` : ''}
          </p>
        </div>
        <div className="niet-afdrukken flex flex-wrap gap-2">
          {concept && <span className="self-center text-xs text-rood">Niet-opgeslagen wijzigingen staan al in de PDF.</span>}
          <Knop variant="secundair" disabled={pdfBezig} onClick={() => void pdf(true)}>Afdrukken</Knop>
          <Knop variant="secundair" disabled={pdfBezig} onClick={() => void pdf(false)}>{pdfBezig ? 'PDF maken...' : 'PDF downloaden'}</Knop>
          {huidig.blokken.length > 0 && (
            <Link to={`/training/${a.id}/veld`} className="inline-flex items-center gap-2 rounded-xl bg-rood px-4 py-2 text-sm font-semibold text-white hover:bg-rood-donker">
              Training starten <Icoon naam="pijl" grootte={16} />
            </Link>
          )}
        </div>
      </div>
      <Melding ok={actie.ok} fout={actie.fout} />

      {week && leeftijdId && (
        <Kaart className="mb-4" aria-label="Jaarplan van deze week">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="flex flex-wrap items-center gap-2 font-semibold">
              Sportief jaarplan: week {week.nr}{week.blok > 0 && <span className="text-sm font-normal text-gedempt">blok {week.blok}</span>} <FaseLabel fase={week.velden.teamfase} />
            </h2>
            <Link to={`/opleiding/jaarplannen/${leeftijdId}?week=${week.nr}`} className="niet-afdrukken text-xs text-gedempt hover:text-rood">Week openen</Link>
          </div>
          <WeekInhoud week={{ ...week, velden: { ...week.velden, teamfase: undefined } }} begrippen={jaarplan?.doelen?.begrippen} compact />
        </Kaart>
      )}

      <Kaart className="mb-4">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold">
            {periode && !periode.rust ? <>Focus volgens jaarplan: <span className="text-rood">{periode.titel}</span></> : 'Opbouw van de training'}
          </h2>
          {jaarplan && leeftijdId ? (
            <Link to={`/opleiding/jaarplannen/${leeftijdId}`} className="niet-afdrukken text-xs text-gedempt hover:text-rood">Jaarplan bekijken</Link>
          ) : opl.zien ? (
            <span className="text-xs text-gedempt">Nog geen jaarplan voor deze leeftijd.</span>
          ) : null}
        </div>
        {periode?.rust && <p className="mb-2 text-sm text-gedempt">Volgens het jaarplan is dit een rustperiode ({periode.titel}).</p>}
        <div className="niet-afdrukken mb-3 flex flex-wrap items-center gap-2" role="group" aria-label="Opbouw van de training">
          <span className="text-sm text-gedempt">Opbouw:</span>
          {([['carrousel', 'Carrousel (opwarming, tussenvorm, afwerkvorm)'], ['onderdelen', 'Per onderdeel']] as const).map(([w, label]) => (
            <button
              key={w}
              type="button"
              aria-pressed={opbouw === w}
              disabled={!magInvullen}
              onClick={() => zetPlan({ opbouw: w })}
              className={cn('rounded-full border px-3 py-1 text-xs font-medium', opbouw === w ? 'border-inkt bg-inkt text-white' : 'border-rand hover:border-inkt')}
            >
              {label}
            </button>
          ))}
        </div>
        {kader && (kader.spelvorm || kader.training || kader.accent) && (
          <p className="mb-3 text-sm" aria-label="Afsprakenkader van de leeftijd">
            <Link to="/opleiding/kader" className="font-semibold hover:text-rood">Afsprakenkader {code}</Link>
            {[kader.spelvorm, kader.training, kader.accent && `Accent: ${kader.accent}`].filter(Boolean).map((x) => <span key={x} className="text-gedempt"> · {x}</span>)}
          </p>
        )}
        {carrousel && (
          <div className="mb-4 grid gap-3 md:grid-cols-3">
            {FASE_CODES.map((f) => {
              const blokken = huidig.blokken.map((b, i) => [b, i] as const).filter(([b]) => b.fase === f)
              const voorstel = f === 'opwarming' ? [...keuze.filter((x) => x.categorie === 'opwarming' && passend(x)), ...keuze.filter((x) => !(x.categorie === 'opwarming' && passend(x)))] : keuze
              const duur = blokken.reduce((s, [b]) => s + b.duur, 0)
              return (
                <section key={f} aria-label={FASEN[f].naam} className="flex flex-col rounded-md border border-rand p-3" style={{ borderTop: `4px solid ${FASEN[f].kleur}` }}>
                  <h3 className="flex items-baseline justify-between text-sm font-bold" style={{ color: FASEN[f].kleur }}>
                    {FASEN[f].naam}
                    {duur > 0 && <span className="text-xs font-normal text-gedempt">{duur} min</span>}
                  </h3>
                  {f === 'tussenvorm' && carrouselTekst(kader) && <p className="mt-1 text-xs text-gedempt">Oefenvormen in carrousel: {carrouselTekst(kader)}.</p>}
                  <ul className="mt-2 mb-auto space-y-1 text-sm">
                    {blokken.map(([b, i]) => (
                      <li key={i} className="flex items-start justify-between gap-1 rounded bg-zinc-500/5 px-2 py-1">
                        <span><span className="text-xs text-gedempt">{i + 1}.</span> {b.titel || 'Blok'} <span className="text-xs text-gedempt">({b.duur} min)</span></span>
                        {magInvullen && (
                          <button type="button" className="niet-afdrukken px-1 text-gedempt hover:text-rood" aria-label={`${b.titel || 'Blok'} uit ${FASEN[f].naam} halen`} onClick={() => zetPlan({ blokken: huidig.blokken.filter((_, k) => k !== i) })}>×</button>
                        )}
                      </li>
                    ))}
                    {!blokken.length && <li className="text-xs text-gedempt">Nog niets gekozen.</li>}
                  </ul>
                  {tekenKnop('', '✎ Oefening tekenen', 'mt-2 w-full px-2 py-1.5 text-xs', f)}
                  {magInvullen && (
                    <select
                      aria-label={`Oefening toevoegen aan ${FASEN[f].naam}`}
                      value=""
                      onChange={(e) => {
                        const x = oefMap.get(e.target.value)
                        if (x) voegToe(x, undefined, f)
                      }}
                      className="veld niet-afdrukken mt-1 text-xs"
                    >
                      <option value="">+ Oefening toevoegen...</option>
                      {voorstel.map((x) => (
                        <option key={x.id} value={x.id}>{x.titel} ({x.categorie}, {x.duur} min){passend(x) ? '' : ' - andere leeftijd'}</option>
                      ))}
                    </select>
                  )}
                  {magInvullen && (
                    <Knop type="button" variant="stil" className="niet-afdrukken mt-1 text-xs" onClick={() => zetPlan({ blokken: voegBlokToe(huidig.blokken, { oefeningId: '', titel: FASEN[f].naam, duur: 10, notitie: '', fase: f }) })}>
                      + Vrij blok
                    </Knop>
                  )}
                </section>
              )
            })}
          </div>
        )}
        {carrousel && <h3 className="mb-2 text-sm font-semibold">Leerdoelen per onderdeel</h3>}
        <div className={cn('grid gap-3 sm:grid-cols-2', getoond.length > 4 ? 'xl:grid-cols-5' : 'xl:grid-cols-4')}>
          {getoond.map((o) => {
            const f = focus.find((x) => x.onderdeel === o)
            const blokken = huidig.blokken.map((b, i) => [b, i] as const).filter(([b]) => b.onderdeel === o)
            const voorstel = [
              ...keuze.filter((x) => CATEGORIE_PER_ONDERDEEL[o].includes(x.categorie) && passend(x)),
              ...keuze.filter((x) => !(CATEGORIE_PER_ONDERDEEL[o].includes(x.categorie) && passend(x))),
            ]
            return (
              <section key={o} aria-label={ONDERDELEN[o].naam} className="flex flex-col rounded-md border border-rand p-3" style={{ borderTop: `4px solid ${ONDERDELEN[o].kleur}` }}>
                <h3 className="text-sm font-bold" style={{ color: ONDERDELEN[o].kleur }}>{ONDERDELEN[o].naam}</h3>
                {f?.tekst && <p className="mt-1 text-sm whitespace-pre-line">{f.tekst}</p>}
                {(() => {
                  const d = doelenVan(o)
                  const alle = [...d.uitPlan.map((l) => [l, false] as const), ...d.gekozen.map((l) => [l, true] as const)]
                  if (!f && !alle.length) return <p className="mt-1 text-xs text-gedempt">{ONDERDELEN[o].uitleg}</p>
                  return (
                    alle.length > 0 && (
                      <ul aria-label={`Leerdoelen ${ONDERDELEN[o].naam}`} className="mt-1 space-y-1 text-xs">
                        {alle.map(([l, eigen]) => {
                          const n = l.niveaus[code]
                          return (
                            <li key={l.id} className="flex items-start gap-1">
                              {n ? <NiveauBadge n={n} klein /> : <span className="w-5 shrink-0" />}
                              <span className="flex-1">
                                {l.titel}
                                {l.subthema && <span className="text-gedempt"> · {l.subthema}</span>}
                              </span>
                              {eigen && magInvullen && (
                                <button
                                  type="button"
                                  className="niet-afdrukken px-1 text-gedempt hover:text-rood"
                                  aria-label={`Leerdoel ${l.titel} weghalen`}
                                  onClick={() => zetPlan({ leerdoelIds: huidig.leerdoelIds.filter((x) => x !== l.id) })}
                                >
                                  ×
                                </button>
                              )}
                            </li>
                          )
                        })}
                      </ul>
                    )
                  )
                })()}
                <ul className="mt-2 mb-auto space-y-1 text-sm">
                  {!carrousel && blokken.map(([b, i]) => (
                    <li key={i} className="rounded bg-zinc-500/5 px-2 py-1">
                      <span className="text-xs text-gedempt">{i + 1}.</span> {b.titel || 'Blok'} <span className="text-xs text-gedempt">({b.duur} min)</span>
                    </li>
                  ))}
                </ul>
                {magInvullen && leerdoelen.some((l) => l.onderdeel === o) && (
                  <LeerdoelKiezer
                    onderdeel={o}
                    leerdoelen={leerdoelen}
                    code={code}
                    gekozen={new Set([...huidig.leerdoelIds, ...(f?.leerdoelen.map((l) => l.id) ?? [])])}
                    kies={(id) => zetPlan({ leerdoelIds: [...huidig.leerdoelIds, id] })}
                  />
                )}
                {!carrousel && tekenKnop(o, '✎ Oefening tekenen', 'mt-1 w-full px-2 py-1.5 text-xs')}
                {magInvullen && !carrousel && (
                  <select
                    aria-label={`Oefening toevoegen aan ${ONDERDELEN[o].naam}`}
                    value=""
                    onChange={(e) => {
                      const x = oefMap.get(e.target.value)
                      if (x) voegToe(x, o)
                    }}
                    className="veld niet-afdrukken mt-1 text-xs"
                  >
                    <option value="">+ Oefening toevoegen...</option>
                    {voorstel.map((x) => (
                      <option key={x.id} value={x.id}>{x.titel} ({x.categorie}, {x.duur} min){passend(x) ? '' : ' - andere leeftijd'}</option>
                    ))}
                  </select>
                )}
              </section>
            )
          })}
        </div>
      </Kaart>

      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Kaart>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">Verloop</h2>
            <span className={cn('text-sm', totaleDuur(huidig.blokken) > beschikbaar ? 'font-semibold text-rood' : 'text-gedempt')}>
              {totaleDuur(huidig.blokken)} van {beschikbaar} min
            </span>
          </div>
          {huidig.blokken.length > 0 && (
            <div className="mb-4 flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
              {huidig.blokken.map((b, i) => (
                <span key={i} title={`${b.titel} (${b.duur} min)`} style={{ flex: Math.max(1, b.duur), background: kleurOnderdeel(b.onderdeel || onderdeelVoorCategorie(oefMap.get(b.oefeningId)?.categorie ?? '')) }} />
              ))}
              {beschikbaar > totaleDuur(huidig.blokken) && <span className="bg-papier" style={{ flex: beschikbaar - totaleDuur(huidig.blokken) }} />}
            </div>
          )}
          {magInvullen ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                planOpslaan()
              }}
              className="space-y-3"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="thema">Thema</label>
                  <input id="thema" value={huidig.thema} onChange={(e) => zetPlan({ thema: e.target.value })} className="veld" placeholder="bv. Balbezit" />
                </div>
                <div>
                  <label className="label" htmlFor="pdoel">Doel van de training</label>
                  <input id="pdoel" value={huidig.doel} onChange={(e) => zetPlan({ doel: e.target.value })} className="veld" />
                </div>
              </div>
              <ol className="space-y-2">
                {huidig.blokken.map((b, i) => {
                  const o = oefMap.get(b.oefeningId)
                  return (
                    <li key={i} className="rounded-md border border-rand p-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="w-5 text-xs text-gedempt">{i + 1}.</span>
                        <input
                          aria-label={`Blok ${i + 1} titel`}
                          value={b.titel}
                          onChange={(e) => zetBlok(i, { titel: e.target.value })}
                          className="veld w-auto! min-w-40 flex-1"
                        />
                        <input
                          aria-label={`Blok ${i + 1} duur`}
                          type="number"
                          min={0}
                          max={240}
                          value={b.duur}
                          onChange={(e) => zetBlok(i, { duur: Math.max(0, Number(e.target.value)) })}
                          className="veld w-20!"
                        />
                        <span className="text-xs text-gedempt">min</span>
                        <select
                          aria-label={`Blok ${i + 1} onderdeel`}
                          value={b.onderdeel && isOnderdeel(b.onderdeel) ? b.onderdeel : ''}
                          onChange={(e) => zetBlok(i, { onderdeel: e.target.value || undefined })}
                          className="veld w-auto! py-1 text-xs"
                        >
                          <option value="">geen onderdeel</option>
                          {ONDERDEEL_CODES.map((o) => <option key={o} value={o}>{ONDERDELEN[o].naam}</option>)}
                        </select>
                        {(carrousel || b.fase) && (
                          <select
                            aria-label={`Blok ${i + 1} fase`}
                            value={b.fase ?? ''}
                            onChange={(e) => {
                              const f = e.target.value
                              const { fase: _oud, ...rest } = b
                              void _oud
                              const nieuw: Blok = isFase(f) ? { ...rest, fase: f } : rest
                              zetPlan({ blokken: f ? voegBlokToe(huidig.blokken.filter((_, k) => k !== i), nieuw) : huidig.blokken.map((x, k) => (k === i ? nieuw : x)) })
                            }}
                            className="veld w-auto! py-1 text-xs"
                          >
                            <option value="">geen fase</option>
                            {FASE_CODES.map((f) => <option key={f} value={f}>{FASEN[f].naam}</option>)}
                          </select>
                        )}
                        <span className="niet-afdrukken flex">
                          <Knop type="button" variant="stil" className="px-2" aria-label="Omhoog" onClick={() => zetPlan({ blokken: verplaats(huidig.blokken, i, i - 1) })}>↑</Knop>
                          <Knop type="button" variant="stil" className="px-2" aria-label="Omlaag" onClick={() => zetPlan({ blokken: verplaats(huidig.blokken, i, i + 1) })}>↓</Knop>
                          <Knop type="button" variant="stil" className="px-2" aria-label={`Blok ${i + 1} verwijderen`} onClick={() => zetPlan({ blokken: huidig.blokken.filter((_, k) => k !== i) })}>×</Knop>
                        </span>
                      </div>
                      <input
                        aria-label={`Blok ${i + 1} notitie`}
                        value={b.notitie}
                        placeholder="notitie (groepen, aanpassing...)"
                        onChange={(e) => zetBlok(i, { notitie: e.target.value })}
                        className="veld mt-2 text-xs"
                      />
                      {o && bib.wijzigen(o) && (
                        <button type="button" onClick={() => setTeken({ onderdeel: '', blok: i })} className="niet-afdrukken mt-1 mr-3 inline-block text-xs text-rood hover:underline">
                          ✎ Tekening aanpassen
                        </button>
                      )}
                      {!o && magTekenen && (
                        <button type="button" onClick={() => setTeken({ onderdeel: (b.onderdeel as Onderdeel) || '', blok: i })} className="niet-afdrukken mt-1 mr-3 inline-block text-xs text-rood hover:underline">
                          ✎ Tekenen
                        </button>
                      )}
                      {o && (
                        <Link to={`/training/oefeningen/${o.id}`} className="mt-1 inline-block text-xs text-rood hover:underline">
                          Oefening bekijken
                        </Link>
                      )}
                    </li>
                  )
                })}
              </ol>
              <div className="niet-afdrukken flex flex-wrap items-end gap-2">
                <div className="min-w-56 flex-1">
                  <label className="label" htmlFor="uitbib">Oefening uit de bibliotheek toevoegen</label>
                  <select
                    id="uitbib"
                    value=""
                    onChange={(e) => {
                      const o = oefMap.get(e.target.value)
                      if (o) voegToe(o)
                    }}
                    className="veld"
                  >
                    <option value="">Kies een oefening...</option>
                    {keuze.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.titel} ({o.categorie}, {o.duur} min){passend(o) ? '' : ' - andere leeftijd'}
                      </option>
                    ))}
                  </select>
                </div>
                <Knop type="button" variant="secundair" onClick={() => zetPlan({ blokken: [...huidig.blokken, { oefeningId: '', titel: '', duur: 10, notitie: '' }] })}>
                  Vrij blok
                </Knop>
                {tekenKnop('', '✎ Nieuwe oefening tekenen')}
              </div>
              <div>
                <label className="label" htmlFor="evaluatie">Evaluatie na de training</label>
                <textarea id="evaluatie" rows={2} value={huidig.evaluatie} onChange={(e) => zetPlan({ evaluatie: e.target.value })} className="veld" />
              </div>
              <div className="niet-afdrukken flex gap-2">
                <Knop type="submit" disabled={actie.bezig || (!concept && !!plan)}>Voorbereiding opslaan</Knop>
                {concept && <Knop type="button" variant="secundair" onClick={() => setConcept(null)}>Wijzigingen annuleren</Knop>}
                {plan && (
                  <Knop
                    type="button"
                    variant="stil"
                    className="ml-auto text-rood"
                    disabled={actie.bezig}
                    onClick={() => {
                      if (!window.confirm('De voorbereiding van deze training wissen? De oefeningen blijven in de bibliotheek.')) return
                      void actie.voer(async () => {
                        await s.repo.verwijder('trainingsplannen', plan.id)
                        setConcept(null)
                        herlaad()
                        return 'Voorbereiding gewist.'
                      })
                    }}
                  >
                    Voorbereiding wissen
                  </Knop>
                )}
              </div>
            </form>
          ) : !plan ? (
            <p className="text-sm text-gedempt">Deze training is nog niet voorbereid.</p>
          ) : (
            <div className="space-y-2 text-sm">
              {plan.thema && <p><strong>Thema:</strong> {plan.thema}</p>}
              {plan.doel && <p><strong>Doel:</strong> {plan.doel}</p>}
              <ol className="space-y-1">
                {plan.blokken.map((b, i) => (
                  <li key={i}>
                    {i + 1}. {b.titel} <span className="text-gedempt">({b.duur} min){b.notitie ? ` · ${b.notitie}` : ''}</span>
                  </li>
                ))}
              </ol>
              {plan.evaluatie && <p><strong>Evaluatie:</strong> {plan.evaluatie}</p>}
            </div>
          )}
          {/* Schetsen van de gekozen oefeningen (ook op papier) */}
          {huidig.blokken.some((b) => (oefMap.get(b.oefeningId)?.schets.items.length ?? 0) > 0) && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {huidig.blokken.map((b, i) => {
                const o = oefMap.get(b.oefeningId)
                return o && heeftInhoud(o.schets) ? (
                  <figure key={i}>
                    <SchetsSpeler schets={o.schets} titel={o.titel} compact />
                    <figcaption className="mt-1 text-xs text-gedempt">{i + 1}. {o.titel}</figcaption>
                  </figure>
                ) : null
              })}
            </div>
          )}
        </Kaart>

        <Kaart className="h-fit scroll-mt-4" id="aanwezigheden">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">Aanwezigheden</h2>
            <span className="text-sm text-gedempt">
              {tel.aanwezig}/{spelers.length}
              {tel.percentage != null ? ` · ${tel.percentage}%` : ''}
            </span>
          </div>
          {spelers.length === 0 ? (
            <p className="text-sm text-gedempt">Geen spelers in dit team.</p>
          ) : (
            <>
              {magInvullen && (
                <div className="niet-afdrukken mb-2 flex flex-wrap gap-2">
                  <Knop
                    type="button"
                    variant="secundair"
                    className="px-2 py-1 text-xs"
                    onClick={() =>
                      setStatussen(Object.fromEntries(spelers.map((p) => [p.id, huidigeStatus[p.id] ?? (niet.has(p.id) ? 'geblesseerd' : 'aanwezig')])))
                    }
                  >
                    Rest aanwezig
                  </Knop>
                </div>
              )}
              <div role="group" aria-label="Aanwezigheden per speler" className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-2">
                {spelers.map((p) => {
                  const st = huidigeStatus[p.id]
                  const stijl = st ? AANW_STIJL[st] : niet.has(p.id) ? 'border-[#f0d36b] bg-[#fffbea] text-[#5c4300]' : 'border-rand bg-achtergrond text-gedempt'
                  const label = st ? AANW_KORT[st] : niet.has(p.id) ? 'niet beschikbaar' : '–'
                  const inhoud = (
                    <>
                      <span className="block truncate text-sm font-semibold text-tekst">{p.voornaam}</span>
                      <span className="block truncate text-[11px]">{p.achternaam.replace(/\s*\(fictief\)/, '')}</span>
                      <span className="mt-1 block text-[11px] font-semibold">{label}</span>
                      {beperkt.has(p.id) && <span className="mt-0.5 block truncate text-[11px] text-[#8a6100]" title={beperkt.get(p.id)}>⚠ {beperkt.get(p.id)}</span>}
                    </>
                  )
                  return magInvullen ? (
                    <button
                      key={p.id}
                      type="button"
                      aria-label={`${volledigeNaam(p)}: ${st ?? 'nog niet ingevuld'}`}
                      title="Tik om te wisselen"
                      onClick={() => setStatussen({ ...huidigeStatus, [p.id]: volgendeAanwezigheid(st) })}
                      className={cn('rounded-xl border px-2.5 py-2 text-left', stijl)}
                    >
                      {inhoud}
                    </button>
                  ) : (
                    <div key={p.id} className={cn('rounded-xl border px-2.5 py-2', stijl)}>{inhoud}</div>
                  )
                })}
              </div>
              {magInvullen && <p className="niet-afdrukken mt-2 text-xs text-gedempt">Tik op een speler: aanwezig, afwezig, verontschuldigd, blessure.</p>}
              {magInvullen && (
                <Knop className="niet-afdrukken mt-3" onClick={aanwezighedenOpslaan} disabled={actie.bezig || !statussen}>
                  Aanwezigheden opslaan
                </Knop>
              )}
            </>
          )}
        </Kaart>
      </div>
      {teken && (() => {
        const blok = teken.blok !== undefined ? huidig.blokken[teken.blok] : undefined
        const bestaand = blok ? oefMap.get(blok.oefeningId) : undefined
        return (
          <TekenPaneel
            oefening={bestaand}
            onderdeel={teken.onderdeel || ((blok?.onderdeel as Onderdeel | undefined) ?? '')}
            categorie={teken.onderdeel ? (CATEGORIE_PER_ONDERDEEL[teken.onderdeel][0] as Categorie) : teken.fase === 'opwarming' ? 'opwarming' : undefined}
            leeftijd={[...leeftijdCodes].join(',')}
            magGoedkeuren={bib.goedkeuren}
            sluit={() => setTeken(null)}
            klaar={async ({ oefening, nieuw }) => {
              setTeken(null)
              void actie.voer(async () => {
              if (!nieuw) {
                herlaad()
                return 'Tekening opgeslagen.'
              }
              const ond = teken.onderdeel || blok?.onderdeel || ''
              const fase = teken.fase ?? blok?.fase
              const nieuwBlok: Blok = { oefeningId: oefening.id, titel: oefening.titel, duur: oefening.duur, notitie: blok?.notitie ?? '', ...(ond ? { onderdeel: ond } : {}), ...(fase ? { fase } : {}) }
              const blokken = teken.blok !== undefined ? huidig.blokken.map((b, k) => (k === teken.blok ? nieuwBlok : b)) : voegBlokToe(huidig.blokken, nieuwBlok)
              await bewaarPlan({ ...huidig, blokken })
              return `Oefening "${oefening.titel}" getekend en toegevoegd aan de training.`
              })
              return ''
            }}
          />
        )
      })()}
    </Vereist>
  )
}
