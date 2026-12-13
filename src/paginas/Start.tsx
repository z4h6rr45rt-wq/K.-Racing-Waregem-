import { HuiswerkTeBeoordelen } from './huiswerk/Huiswerk'
import { EvaluatieHerinnering } from './evaluaties/Evaluaties'
import { TrainersevaluatieMeldingen } from './trainersevaluatie/Trainersevaluatie'
import { hoofdletter } from '../data/tekst'
import { Link } from 'react-router-dom'
import { useSessie } from '../sessie'
import { map, volledigeNaam, type Persoon } from '../data/repo'
import { Badge, Kaart, cn, datumNl, useLaden, vandaag } from '../ui'
import { dagNaam, plusDagen, weekStart, weeknummer, zichtbaar, type Activiteit } from '../data/planning'
import { periodeOp } from '../data/opleiding'
import { totaleDuur, type Blok } from '../data/training'
import { Icoon, type IcoonNaam } from '../iconen'
import { OngelezenMededelingen } from './communicatie/Communicatie'
import { TeBeantwoorden } from './formulieren/Formulieren'
import { MijnEvenementTaken } from './evenementen/Evenementen'
import { MijnTrainersontwikkeling } from './trainers/Trainers'
import { InfrastructuurTeDoen } from './infrastructuur/Infrastructuur'
import { FinancieelHerinnering } from './financieel/Financieel'
import { MijnTesttrainingen, ScoutingOpvolging } from './scouting/Testtraining'

const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december']
const langeDatum = (d: string) => `${dagNaam(d)} ${Number(d.slice(8, 10))} ${MAANDEN[Number(d.slice(5, 7)) - 1]}`
const minuten = (u: string) => Number(u.slice(0, 2)) * 60 + Number(u.slice(3, 5))

function wanneer(a: Activiteit, nu: Date, vandaagIso: string) {
  if (a.datum === vandaagIso) {
    const over = minuten(a.start) - (nu.getHours() * 60 + nu.getMinutes())
    if (over <= 0) return 'nu bezig'
    return `vandaag · over ${over >= 60 ? `${Math.floor(over / 60)} u ` : ''}${over % 60 ? `${over % 60} min` : ''}`.trim()
  }
  if (a.datum === plusDagen(vandaagIso, 1)) return `morgen · ${a.start}`
  return `${dagNaam(a.datum)} ${Number(a.datum.slice(8, 10))}/${Number(a.datum.slice(5, 7))}`
}

export function Start() {
  const s = useSessie()
  const nuIso = vandaag()
  const teamsDitSeizoen = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && t.actief)
  // Teams waarvoor deze gebruiker zelf trainingen voorbereidt (niet clubbreed)
  const mijnTeams = teamsDitSeizoen.filter((t) => !s.heeft('training', 'B') && (s.heeft('training', 'A', t.id) || s.heeft('training', 'W', t.id)))

  const { data } = useLaden(async () => {
    const lijst = <T,>(p: Promise<T[]>) => p.catch(() => [] as T[])
    const [act, plannen, st, ps, bs, jp] = await Promise.all([
      s.heeftErgens('planning') ? lijst(s.repo.lijst('activiteiten', map.activiteit)) : Promise.resolve([]),
      mijnTeams.length ? lijst(s.repo.lijst('trainingsplannen', map.trainingsplan)) : Promise.resolve([]),
      s.heeftErgens('spelers') ? lijst(s.repo.lijst('spelerTeams', map.spelerTeam)) : Promise.resolve([]),
      mijnTeams.length && s.heeftErgens('spelers') ? lijst(s.repo.lijst('personen', map.persoon)) : Promise.resolve([]),
      mijnTeams.length && s.heeftErgens('spelers') ? lijst(s.repo.lijst('beschikbaarheid', map.beschikbaarheid)) : Promise.resolve([]),
      mijnTeams.length && s.heeftErgens('opleidingsplan') ? lijst(s.repo.lijst('jaarplannen', map.jaarplan)) : Promise.resolve([]),
    ])
    return { act, plannen, st, ps, bs, jp }
  }, [s])

  const nu = new Date()
  const nuMin = nu.getHours() * 60 + nu.getMinutes()
  const zien = (a: Activiteit) => zichtbaar(a, (t) => s.heeft('planning', 'B', t))
  const act = (data?.act ?? []).filter(zien).sort((a, b) => (a.datum + a.start).localeCompare(b.datum + b.start))
  const volgende = act.find(
    (a) => a.soort === 'training' && a.status !== 'afgelast' && a.teamIds.some((t) => mijnTeams.some((m) => m.id === t)) && (a.datum > nuIso || (a.datum === nuIso && minuten(a.einde) > nuMin)),
  )
  const maandag = weekStart(nuIso)
  const week = act.filter((a) => a.datum >= maandag && a.datum <= plusDagen(maandag, 6))
  const teamNaam = new Map(s.teams.map((t) => [t.id, t.naam]))
  const aantalSpelers = data && s.heeftErgens('spelers')
    ? data.st.filter((x) => teamsDitSeizoen.some((t) => t.id === x.teamId) && !x.tot && s.heeft('spelers', 'B', x.teamId)).length
    : null

  return (
    <>
      <div className="mb-6">
        <p className="text-sm font-medium text-gedempt first-letter:uppercase">{langeDatum(nuIso)}</p>
        <h1 className="font-kop text-4xl leading-none font-extrabold md:text-[44px]">Welkom, {s.persoon.voornaam}</h1>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <MijnTesttrainingen />
          <ScoutingOpvolging />
          <OngelezenMededelingen />
          <TeBeantwoorden />
          <EvaluatieHerinnering />
          <TrainersevaluatieMeldingen />
          <HuiswerkTeBeoordelen />
          <MijnEvenementTaken />
          <MijnTrainersontwikkeling />
          <InfrastructuurTeDoen />
          <FinancieelHerinnering />
          {volgende && data && <Volgende a={volgende} data={data} teamNaam={teamNaam} nu={nu} nuIso={nuIso} />}
          {!volgende && mijnTeams.length > 0 && data && (
            <Kaart className="text-sm text-gedempt">Geen trainingen meer gepland voor {mijnTeams.map((t) => t.naam).join(', ')}.</Kaart>
          )}
          {(!mijnTeams.length || !s.heeftErgens('planning')) && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Tegel titel="Actief seizoen" waarde={s.actiefSeizoen?.naam ?? 'geen'} />
              <Tegel titel="Teams dit seizoen" waarde={String(teamsDitSeizoen.length)} />
              {aantalSpelers !== null && <Tegel titel="Spelers die u ziet" waarde={String(aantalSpelers)} naar="/spelers" />}
            </div>
          )}
        </div>

        <div className="space-y-4">
          {s.heeftErgens('planning') && (
            <section aria-label="Deze week">
              <div className="mb-2 flex items-baseline justify-between px-1">
                <h2 className="font-kop text-2xl font-bold">Deze week</h2>
                <Link to="/planning" className="text-sm text-gedempt hover:text-rood">week {weeknummer(maandag)} · kalender</Link>
              </div>
              {!data ? (
                <p className="px-1 text-sm text-gedempt">Laden...</p>
              ) : week.length === 0 ? (
                <Kaart className="text-sm text-gedempt">Niets gepland deze week.</Kaart>
              ) : (
                <ul className="space-y-2">
                  {week.map((a) => {
                    const voorbij = a.datum < nuIso || (a.datum === nuIso && minuten(a.einde) <= nuMin)
                    const status =
                      a.status === 'afgelast' ? ['Afgelast', 'bg-rood/10 text-rood'] :
                      a.datum === nuIso && !voorbij ? ['Vandaag', 'bg-rood text-white'] :
                      voorbij ? ['Gedaan', 'bg-emerald-50 text-emerald-800'] :
                      [hoofdletter(a.soort), 'bg-papier text-[#3d3d44]']
                    const inhoud = (
                      <>
                        <div className="w-11 shrink-0 text-center">
                          <div className="text-[11px] font-semibold text-gedempt uppercase">{dagNaam(a.datum).slice(0, 2)}</div>
                          <div className="font-kop text-2xl leading-none font-bold">{Number(a.datum.slice(8, 10))}</div>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className={cn('truncate text-sm font-semibold', a.status === 'afgelast' && 'line-through')}>{a.titel}</div>
                          <div className="truncate text-xs text-gedempt">
                            {a.start}–{a.einde}{a.locatie ? ` · ${a.locatie}` : a.teamIds.length ? ` · ${a.teamIds.map((t) => teamNaam.get(t)).join(', ')}` : ' · clubbreed'}
                          </div>
                        </div>
                        <span className={cn('shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold', status[1])}>{status[0]}</span>
                      </>
                    )
                    const klas = 'flex items-center gap-3 rounded-2xl border border-rand bg-kaart px-3 py-2.5'
                    const fiche =
                      a.soort === 'training' && a.teamIds.some((t) => s.heeft('training', 'B', t))
                        ? `/training/${a.id}`
                        : a.soort === 'wedstrijd' && a.teamIds.some((t) => s.heeft('wedstrijden', 'B', t))
                          ? `/wedstrijden/${a.id}`
                          : null
                    return (
                      <li key={a.id}>
                        {fiche ? <Link to={fiche} className={cn(klas, 'hover:border-inkt')}>{inhoud}</Link> : <div className={klas}>{inhoud}</div>}
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          )}
          <Kaart>
            <h2 className="mb-3 text-sm font-semibold tracking-wide text-gedempt uppercase">Mijn rollen</h2>
            {s.mijnRollen.length === 0 ? (
              <p className="text-sm text-gedempt">Nog geen rol toegekend.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {s.mijnRollen.map((r, i) => (
                  <li key={i} className="flex justify-between gap-2">
                    <span>{r.rol}</span>
                    <Badge>{r.scope}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Kaart>
        </div>
      </div>
    </>
  )
}

function Tegel({ titel, waarde, naar }: { titel: string; waarde: string; naar?: string }) {
  const inhoud = (
    <>
      <div className="text-xs font-semibold tracking-wide text-gedempt uppercase">{titel}</div>
      <div className="mt-1 font-kop text-4xl font-bold">{waarde}</div>
    </>
  )
  return naar ? (
    <Link to={naar} className="rounded-2xl border border-rand bg-kaart p-4 hover:border-inkt">{inhoud}</Link>
  ) : (
    <div className="rounded-2xl border border-rand bg-kaart p-4">{inhoud}</div>
  )
}

type Gegevens = {
  plannen: { activiteitId: string; blokken: { duur: number }[] }[]
  st: { teamId: string; persoonId: string; van: string; tot: string }[]
  ps: Persoon[]
  bs: { persoonId: string; status: string }[]
  jp: Parameters<typeof periodeOp>[0][]
}

/** Donkere kaart met de volgende eigen training en snelle knoppen */
function Volgende({ a, data, teamNaam, nu, nuIso }: { a: Activiteit; data: Gegevens; teamNaam: Map<string, string>; nu: Date; nuIso: string }) {
  const s = useSessie()
  const plan = data.plannen.find((p) => p.activiteitId === a.id)
  const ids = new Set(data.st.filter((x) => a.teamIds.includes(x.teamId) && x.van <= a.datum && (!x.tot || x.tot >= a.datum)).map((x) => x.persoonId))
  const niet = data.ps.filter((p) => ids.has(p.id) && data.bs.some((b) => b.persoonId === p.id && b.status === 'niet beschikbaar'))
  const team = s.teams.find((t) => a.teamIds.includes(t.id))
  const jaarplan = data.jp.find((j) => j && team && j.leeftijdId === team.leeftijdId && j.seizoenId === team.seizoenId)
  const periode = periodeOp(jaarplan, a.datum)
  const tegels: { naam: string; icoon: IcoonNaam; naar: string }[] = [
    { naam: 'Aanwezigheden', icoon: 'vinkje', naar: `/training/${a.id}#aanwezigheden` },
    { naam: 'Fiche', icoon: 'training', naar: `/training/${a.id}` },
    { naam: 'Tekenen', icoon: 'potlood', naar: `/training/${a.id}?teken=1` },
  ]
  return (
    <>
      <section aria-label="Volgende training" className="rounded-3xl bg-inkt p-5 text-white md:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-semibold tracking-wider text-geel uppercase">Training · {wanneer(a, nu, nuIso)}</div>
            <div className="mt-1.5 font-kop text-5xl leading-none font-extrabold">{a.teamIds.map((t) => teamNaam.get(t)).join(', ')}</div>
            <div className="mt-1 text-sm text-[#c9c9cf]">
              {a.datum !== nuIso && `${datumNl(a.datum)} · `}{a.start}–{a.einde}{a.locatie ? ` · ${a.locatie}` : ''}
            </div>
          </div>
          {ids.size > 0 && (
            <div className="shrink-0 text-right">
              <div className="font-kop text-4xl leading-none font-bold">
                {ids.size - niet.length}<span className="text-2xl text-[#8a8a93]">/{ids.size}</span>
              </div>
              <div className="text-xs text-[#c9c9cf]">beschikbaar</div>
            </div>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {periode && !periode.rust && <span className="rounded-full bg-geel px-3 py-1 text-xs font-semibold text-inkt">Focus: {periode.titel}</span>}
          <span className="rounded-full bg-inkt-2 px-3 py-1 text-xs font-semibold">
            {plan && plan.blokken.length ? `${plan.blokken.length} blokken · ${totaleDuur(plan.blokken as Blok[])} min` : 'nog niet voorbereid'}
          </span>
        </div>
        <Link
          to={plan && plan.blokken.length ? `/training/${a.id}/veld` : `/training/${a.id}`}
          className="mt-4 flex h-13 items-center justify-center gap-2 rounded-2xl bg-rood text-base font-bold text-white hover:bg-rood-donker"
        >
          {plan && plan.blokken.length ? 'Training starten' : 'Training voorbereiden'} <Icoon naam="pijl" grootte={18} />
        </Link>
      </section>
      <div className="grid grid-cols-3 gap-3">
        {tegels.map((t) => (
          <Link key={t.naam} to={t.naar} className="flex h-24 flex-col justify-between rounded-2xl border border-rand bg-kaart p-3 text-[13px] font-semibold sm:text-sm hover:border-inkt">
            <span className="text-rood"><Icoon naam={t.icoon} grootte={22} /></span>
            {t.naam}
          </Link>
        ))}
      </div>
      {niet.length > 0 && (
        <div className="flex items-center gap-3 rounded-2xl bg-[#fff4c2] px-4 py-3 text-sm text-[#4d3a00]">
          <Icoon naam="let" grootte={20} className="shrink-0" />
          <span><strong>{niet.map((p) => volledigeNaam(p)).join(', ')}</strong> {niet.length === 1 ? 'is' : 'zijn'} niet beschikbaar.</span>
        </div>
      )}
    </>
  )
}
