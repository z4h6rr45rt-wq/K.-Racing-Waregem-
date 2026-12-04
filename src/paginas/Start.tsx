import { Link } from 'react-router-dom'
import { useSessie } from '../sessie'
import { map } from '../data/repo'
import { Badge, Kaart, Logo, PaginaKop, useLaden } from '../ui'

export function Start() {
  const s = useSessie()
  const teamsDitSeizoen = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && t.actief)
  const { data: aantalSpelers } = useLaden(async () => {
    if (!s.heeftErgens('spelers')) return null
    const st = (await s.repo.store.alle('spelerTeams')).map(map.spelerTeam)
    const ids = new Set(teamsDitSeizoen.map((t) => t.id))
    return st.filter((x) => ids.has(x.teamId) && !x.tot && magTeam(x.teamId)).length
  }, [s])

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
      <PaginaKop titel={`Welkom, ${s.persoon.voornaam}`} uitleg="RAC ONE - intern platform van K. Racing Waregem. Fase 1: fundament.">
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
        <Kaart>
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
        </Kaart>
        <Kaart>
          <h2 className="mb-3 font-semibold">Modules</h2>
          <ul className="space-y-1 text-sm">
            {s.modules
              .filter((m) => m.nummer !== null)
              .map((m) => (
                <li key={m.code} className="flex items-center justify-between gap-2">
                  <span className={m.actief ? '' : 'text-gedempt'}>
                    {String(m.nummer).padStart(2, '0')} {m.naam}
                  </span>
                  {m.actief ? <Badge kleur="groen">actief</Badge> : <Badge>fase {m.fase}</Badge>}
                </li>
              ))}
          </ul>
        </Kaart>
      </div>
    </>
  )
}
