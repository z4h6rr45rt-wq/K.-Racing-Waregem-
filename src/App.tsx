import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { useSessie } from './sessie'
import { Logo, cn } from './ui'
import { config } from './config'
import { Start } from './paginas/Start'
import { Spelers, SpelerDetail } from './paginas/Spelers'
import { Medisch } from './paginas/Medisch'
import { AdminLayout, AdminOverzicht } from './paginas/admin/Layout'
import { Gebruikers, GebruikerDetail } from './paginas/admin/Gebruikers'
import { Rollen, RolDetail } from './paginas/admin/Rollen'
import { Structuur } from './paginas/admin/Structuur'
import { Modules } from './paginas/admin/Modules'
import { Import, ImportDetail } from './paginas/admin/Import'
import { Audit } from './paginas/admin/Audit'

export function App() {
  const s = useSessie()
  const items = [{ naar: '/', label: 'Start' }]
  if (s.heeftErgens('spelers')) items.push({ naar: '/spelers', label: 'Spelers' })
  if (s.heeftErgens('medisch')) items.push({ naar: '/medisch', label: 'Medisch' })
  const admin = s.heeft('clubadministratie') || s.heeft('admin', 'W') || s.heeft('audit')
  if (admin) items.push({ naar: '/admin', label: 'Administration Center' })
  const later = s.modules.filter((m) => m.nummer !== null && !m.actief).slice(0, 6)

  return (
    <HashRouter>
      <div className="flex min-h-screen flex-col md:flex-row">
        <aside className="flex shrink-0 flex-col bg-rood text-white md:sticky md:top-0 md:h-screen md:w-64">
          <NavLink to="/" className="flex items-center gap-3 px-5 py-4">
            <Logo />
            <div>
              <div className="font-extrabold leading-tight tracking-tight">K. Racing Waregem</div>
              <div className="text-[11px] text-white/75">1 club, 1 DNA</div>
            </div>
          </NavLink>
          <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible">
            {items.map((i) => (
              <NavLink
                key={i.naar}
                to={i.naar}
                end={i.naar === '/'}
                className={({ isActive }) =>
                  cn('whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium', isActive ? 'bg-geel text-zinc-900' : 'hover:bg-white/10')
                }
              >
                {i.label}
              </NavLink>
            ))}
            {later.length > 0 && (
              <div className="mt-4 hidden md:block">
                <div className="px-3 pb-1 text-[11px] uppercase tracking-wide text-white/60">Volgt later</div>
                {later.map((m) => (
                  <div key={m.code} className="flex justify-between px-3 py-1 text-xs text-white/60">
                    <span>{m.naam}</span>
                    <span>fase {m.fase}</span>
                  </div>
                ))}
              </div>
            )}
          </nav>
          <div className="mt-auto hidden border-t border-white/15 px-5 py-4 text-xs md:block">
            <div className="font-semibold">{s.persoon.voornaam} {s.persoon.achternaam}</div>
            <div className="truncate text-white/70">{s.email}</div>
            {config.demo && <div className="mt-1 font-semibold text-geel">Demomodus</div>}
            <button onClick={s.afmelden} className="mt-3 rounded border border-white/40 px-2 py-1 hover:bg-white hover:text-rood">
              Afmelden
            </button>
          </div>
        </aside>
        <main className="min-w-0 flex-1 p-5 md:p-8">
          {config.demo && (
            <div className="mb-4 rounded-md border border-geel bg-geel/15 px-4 py-2 text-xs md:hidden">
              Demomodus · {s.email} · <button onClick={s.afmelden} className="font-semibold text-rood">wissel</button>
            </div>
          )}
          <Routes>
            <Route path="/" element={<Start />} />
            <Route path="/spelers" element={<Spelers />} />
            <Route path="/spelers/:id" element={<SpelerDetail />} />
            <Route path="/medisch" element={<Medisch />} />
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminOverzicht />} />
              <Route path="gebruikers" element={<Gebruikers />} />
              <Route path="gebruikers/:id" element={<GebruikerDetail />} />
              <Route path="rollen" element={<Rollen />} />
              <Route path="rollen/:id" element={<RolDetail />} />
              <Route path="structuur" element={<Structuur />} />
              <Route path="modules" element={<Modules />} />
              <Route path="import" element={<Import />} />
              <Route path="import/:id" element={<ImportDetail />} />
              <Route path="audit" element={<Audit />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </HashRouter>
  )
}

