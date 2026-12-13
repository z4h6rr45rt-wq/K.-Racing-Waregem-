// Clubadministratie: spelers, medewerkers (staf) en seizoenen en teams samen op één plaats.
// De adressen (/spelers, /admin/gebruikers, /admin/structuur) en de rechten blijven dezelfde.
import { NavLink, Outlet } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { PaginaKop, Vereist, cn } from '../../ui'
import { useAdminRechten } from './Layout'

export function ClubLayout() {
  const s = useSessie()
  const r = useAdminRechten()
  const spelersAan = s.modules.some((m) => m.code === 'spelers' && m.actief)
  const tabs = [
    { naar: '/spelers', label: 'Spelers', ok: spelersAan && s.heeftErgens('spelers') },
    { naar: '/admin/gebruikers', label: 'Medewerkers', ok: r.club || r.beheer },
    { naar: '/admin/structuur', label: 'Seizoenen en teams', ok: r.club || r.beheer },
  ].filter((t) => t.ok)
  return (
    <Vereist ok={tabs.length > 0}>
      <PaginaKop titel="Clubadministratie" />
      <nav aria-label="Clubadministratie" className="mb-6 flex gap-1 overflow-x-auto border-b border-rand">
        {tabs.map((t) => (
          <NavLink
            key={t.naar}
            to={t.naar}
            className={({ isActive }) =>
              cn('-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium', isActive ? 'border-rood text-rood' : 'border-transparent text-gedempt hover:text-rood')
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </Vereist>
  )
}
