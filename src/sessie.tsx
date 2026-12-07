import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { menuPlaats } from './data/startgegevens'
import type { Store } from './data/store'
import { GeenToegangFout } from './data/store'
import { Repo, map, type Leeftijd, type Module, type Persoon, type Rol, type Seizoen, type Team } from './data/repo'
import { heeftRecht, heeftRechtErgens, isSuper, type Context, type Handeling } from './data/rechten'

export type Sessie = {
  repo: Repo
  email: string
  persoon: Persoon
  superAdmin: boolean
  modules: Module[]
  rollen: Rol[]
  mijnRollen: { rol: string; scope: string }[]
  teams: Team[]
  leeftijden: Leeftijd[]
  actiefSeizoen: Seizoen | null
  heeft: (module: string, h?: Handeling, teamId?: string | null) => boolean
  heeftErgens: (module: string, h?: Handeling) => boolean
  herlaad: () => void
  afmelden: () => void
}

type Stand =
  | { soort: 'laden' }
  | { soort: 'inrichten' }
  | { soort: 'geen-toegang'; reden: string }
  | { soort: 'fout'; bericht: string }
  | { soort: 'ok'; sessie: Sessie }

const SessieContext = createContext<Sessie | null>(null)

export function useSessie(): Sessie {
  const s = useContext(SessieContext)
  if (!s) throw new Error('Geen sessie')
  return s
}

export async function laadSessie(store: Store, email: string, afmelden: () => void, herlaad: () => void): Promise<Stand> {
  const repo = new Repo(store, email)
  let lijsten
  try {
    lijsten = await Promise.all([
      store.alle('modules'),
      store.alle('rollen'),
      store.alle('gebruikerRollen'),
      store.alle('seizoenen'),
      store.alle('teams'),
      store.alle('personen'),
      store.alle('leeftijden'),
    ])
  } catch (e) {
    if (e instanceof GeenToegangFout)
      return { soort: 'geen-toegang', reden: 'U heeft geen toegang tot de map van de app in SharePoint. Vraag de beheerder van Microsoft 365 om toegang.' }
    const status = (e as { status?: number }).status
    if (status === 404) return { soort: 'inrichten' }
    return { soort: 'fout', bericht: (e as Error).message }
  }
  const [mod, rol, gr, sz, tm, ps, lf] = lijsten
  const modules = mod.map(map.module).sort((a, b) => menuPlaats(a) - menuPlaats(b))
  if (modules.length === 0) return { soort: 'inrichten' }
  const rollen = rol.map(map.rol)
  const toekenningen = gr.map(map.gebruikerRol)
  const seizoenen = sz.map(map.seizoen)
  const teams = tm.map(map.team).sort((a, b) => a.naam.localeCompare(b.naam))
  const leeftijden = lf.map(map.leeftijd).sort((a, b) => a.volgorde - b.volgorde)
  const persoon = ps
    .map(map.persoon)
    .find((p) => !p.gearchiveerd && p.email && p.email.toLowerCase() === email.toLowerCase())
  if (!persoon)
    return {
      soort: 'geen-toegang',
      reden: `Er is geen actieve persoon met het e-mailadres ${email} in de app. Vraag de clubadministratie u toe te voegen.`,
    }

  const actiefSeizoen = seizoenen.find((s) => s.status === 'actief') ?? null
  const mijn = toekenningen.filter((t) => t.persoonId === persoon.id)
  const ctx: Context = {
    rollen: new Map(rollen.map((r) => [r.id, { id: r.id, naam: r.naam, isSuper: r.isSuper, rechten: r.rechten }])),
    toekenningen: mijn,
    actieveModules: new Set(modules.filter((m) => m.actief || ['admin', 'audit', 'clubadministratie'].includes(m.code)).map((m) => m.code)),
    actiefSeizoenId: actiefSeizoen?.id ?? null,
    teamLeeftijd: new Map(teams.map((t) => [t.id, t.leeftijdId])),
  }
  const teamNaam = new Map(teams.map((t) => [t.id, t.naam]))
  const leeftijdCode = new Map(leeftijden.map((l) => [l.id, l.code]))

  return {
    soort: 'ok',
    sessie: {
      repo,
      email,
      persoon,
      superAdmin: isSuper(ctx),
      modules,
      rollen,
      mijnRollen: mijn.map((t) => ({
        rol: rollen.find((r) => r.id === t.rolId)?.naam ?? '?',
        scope: (t.teamId && teamNaam.get(t.teamId)) || (t.leeftijdId && leeftijdCode.get(t.leeftijdId)) || 'clubbreed',
      })),
      teams,
      leeftijden,
      actiefSeizoen,
      heeft: (m, h = 'B', team) => heeftRecht(ctx, m, h, team),
      heeftErgens: (m, h = 'B') => heeftRechtErgens(ctx, m, h),
      herlaad,
      afmelden,
    },
  }
}

export function SessieProvider({
  store,
  email,
  afmelden,
  children,
  inrichten,
  geenToegang,
}: {
  store: Store
  email: string
  afmelden: () => void
  children: ReactNode
  inrichten: (klaar: () => void) => ReactNode
  geenToegang: (reden: string) => ReactNode
}) {
  const [stand, setStand] = useState<Stand>({ soort: 'laden' })
  const [teller, setTeller] = useState(0)
  const herlaad = useCallback(() => setTeller((t) => t + 1), [])

  useEffect(() => {
    let weg = false
    laadSessie(store, email, afmelden, herlaad).then((s) => !weg && setStand(s))
    return () => {
      weg = true
    }
  }, [store, email, afmelden, herlaad, teller])

  if (stand.soort === 'laden') return <div className="p-8 text-sm text-gedempt">K. Racing Waregem wordt geladen...</div>
  if (stand.soort === 'inrichten') return <>{inrichten(herlaad)}</>
  if (stand.soort === 'geen-toegang') return <>{geenToegang(stand.reden)}</>
  if (stand.soort === 'fout')
    return <div className="p-8 text-sm text-rood">Fout bij het laden van de app: {stand.bericht}</div>
  return <SessieContext.Provider value={stand.sessie}>{children}</SessieContext.Provider>
}
