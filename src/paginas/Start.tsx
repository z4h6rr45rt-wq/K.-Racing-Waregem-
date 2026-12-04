import { Link } from 'react-router-dom'
import { useSessie } from '../sessie'
import { map } from '../data/repo'
import { Badge, Kaart, Logo, PaginaKop, useLaden, vandaag } from '../ui'
import { dagNaam, zichtbaar } from '../data/planning'

export function Start() {
  const s = useSessie()
  const teamsDitSeizoen = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && t.actief)
  const { data: aantalSpelers } = useLaden(async () => {
    if (!s.heeftErgens('spelers')) return null
    const st = (await s.repo.store.alle('spelerTeams')).map(map.spelerTeam)
    const ids = new Set(teamsDitSeizoen.map((t) => t.id))
    return st.filter((x) => ids.has(x.teamId) && !x.tot && magTeam(x.teamId)).length
  }, [s])

  const { data: komend } = useLaden(async () => {
    if (!s.heeftErgens('planning')) return null
    const nu = vandaag()
    return (await s.repo.lijst('activiteiten', map.activiteit))
      .filter((a) => a.datum >= nu && zichtbaar(a, (t) => s.heeft('planning', 'B', t)))
      .sort((a, b) => (a.datum + a.start).localeCompare(b.datum + b.start))
      .slice(0, 6)
  }, [s])
  const teamNaam = new Map(s.teams.map((t) => [t.id, t.naam]))

  function magTeam(teamId: string) {
    return s.heeft('spelers', 'B', teamId)
  }

  const tegels: { titel: string; waarde: string; naar?: string }[] = [
    { titel: 'Actief seizoen', waarde: s.actiefSeizoen?.naam ?? 'geen' },
    { titel: 'Teams dit seizoen', waarde: String(teamsDitSeizoen.length) },
  ]
  if (aantalSpelers !== null && aantalSpelers !== undefined)
    tegels.push({ titel: 'Spelers die u ziet', waarde: String(aantalSpelers), naar: '/spelers' })

  return (
    <>
      <PaginaKop titel={`Welkom, ${s.persoon.voornaam}`} uitleg="Intern platform van K. Racing Waregem. Fase 1: fundament.">
        <div className="hidden sm:block"><Logo grootte={56} /></div>
      </PaginaKop>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {tegels.map((t) => (
          <Kaart key={t.titel}>
            <div className="text-xs uppercase tracking-wide text-gedempt">{t.titel}</div>
            <div className="mt-1 text-3xl font-bold">
              {t.naar ? <Link to={t.naar} className="hover:text-rood">{t.waarde}</Link> : t.waarde}
            </div>
          </Kaart>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {komend && (
          <Kaart>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Komende activiteiten</h2>
              <Link to="/planning" className="text-sm text-rood hover:underline">Planning</Link>
            </div>
            {komend.length === 0 ? (
              <p className="text-sm text-gedempt">Niets gepland.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {komend.map((a) => (
                  <li key={a.id} className="flex justify-between gap-3">
                    <span className={a.status === 'afgelast' ? 'line-through opacity-60' : ''}>
                      <span className="text-gedempt">{dagNaam(a.datum).slice(0, 2)} {Number(a.datum.slice(8, 10))}/{Number(a.datum.slice(5, 7))} · {a.start}</span>{' '}
                      {a.titel}
                    </span>
                    <span className="shrink-0 text-xs text-gedempt">{a.locatie || a.teamIds.map((t) => teamNaam.get(t)).join(', ')}</span>
                  </li>
                ))}
              </ul>
            )}
          </Kaart>
        )}
      <Kaart className="h-fit">
        <h2 className="mb-3 font-semibold">Mijn rollen</h2>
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
        <p className="mt-4 text-xs text-gedempt">De modules vindt u in de zijbalk. Grijze modules volgen in een latere fase.</p>
      </Kaart>
      </div>
    </>
  )
}
