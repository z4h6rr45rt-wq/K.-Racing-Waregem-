import { Leerlijnen } from './paginas/opleiding/Leerlijnen'
import { JaarplanDetail, Jaarplannen } from './paginas/opleiding/Jaarplannen'
import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { useSessie } from './sessie'
import { Logo, cn } from './ui'
import { config } from './config'
import { Start } from './paginas/Start'
import { Spelers, SpelerDetail } from './paginas/Spelers'
import { Medisch } from './paginas/Medisch'
import { Planning } from './paginas/Planning'
import { Trainingen, TrainingDetail } from './paginas/training/Training'
import { Oefeningen, OefeningDetail } from './paginas/training/Oefeningen'
import { AdminLayout, AdminOverzicht } from './paginas/admin/Layout'
import { Gebruikers, GebruikerDetail } from './paginas/admin/Gebruikers'
import { Rollen, RolDetail } from './paginas/admin/Rollen'
import { Structuur } from './paginas/admin/Structuur'
import { Modules } from './paginas/admin/Modules'
import { Import, ImportDetail } from './paginas/admin/Import'
import { Audit } from './paginas/admin/Audit'

export function App() {
  const s = useSessie()
  const admin = s.heeft('clubadministratie') || s.heeft('admin', 'W') || s.heeft('audit')
  // Waar een actieve module naartoe gaat, als de gebruiker er recht op heeft
  const routes: Record<string, { naar: string; ok: boolean }> = {
    dashboard: { naar: '/', ok: true },
    clubadministratie: { naar: '/admin/structuur', ok: s.heeft('clubadministratie') || s.heeft('admin', 'W') },
    spelers: { naar: '/spelers', ok: s.heeftErgens('spelers') },
    planning: { naar: '/planning', ok: s.heeftErgens('planning') },
    training: { naar: '/training', ok: s.heeftErgens('training') },
    opleidingsplan: { naar: '/opleiding', ok: s.heeftErgens('opleidingsplan') },
    medisch: { naar: '/medisch', ok: s.heeftErgens('medisch') },
  }
  const modules = s.modules.filter((m) => m.nummer !== null)
  const linkKlas = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex items-center gap-2 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium',
      isActive ? 'bg-geel text-zinc-900' : 'hover:bg-white/10',
    )
  const nr = (n: number | null) => <span className="w-5 shrink-0 text-xs opacity-70">{String(n).padStart(2, '0')}</span>

  return (
    <HashRouter>
      <div className="flex min-h-screen flex-col md:flex-row">
        <aside className="niet-afdrukken flex shrink-0 flex-col bg-rood text-white md:sticky md:top-0 md:h-screen md:w-64">
          <NavLink to="/" className="flex items-center gap-3 px-5 py-4">
            <Logo />
            <div>
              <div className="font-extrabold leading-tight tracking-tight">K. Racing Waregem</div>
              <div className="text-[11px] text-white/75">1 club, 1 DNA</div>
            </div>
          </NavLink>
          <nav aria-label="Modules" className="flex min-h-0 gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col md:overflow-y-auto md:overflow-x-visible">
            <div className="hidden px-3 pb-1 text-[11px] uppercase tracking-wide text-white/60 md:block">Modules</div>
            {modules
              .filter((m) => m.actief && routes[m.code]?.ok)
              .map((m) => (
                <NavLink key={m.code} to={routes[m.code].naar} end={routes[m.code].naar === '/'} className={linkKlas}>
                  {nr(m.nummer)}
                  <span>{m.naam}</span>
                </NavLink>
              ))}
            {admin && (
              <NavLink
                to="/admin"
                // Seizoenen en teams hoort bij Clubadministratie: dan enkel die markeren
                className={({ isActive }) => linkKlas({ isActive: isActive && !window.location.hash.startsWith('#/admin/structuur') })}
              >
                <span className="w-5 shrink-0 text-xs opacity-70">⚙</span>
                <span>Administration Center</span>
              </NavLink>
            )}
            <div className="hidden px-3 pb-1 pt-4 text-[11px] uppercase tracking-wide text-white/60 md:block">Volgt later</div>
            {modules
              .filter((m) => !m.actief)
              .map((m) => (
                <div
                  key={m.code}
                  title={`${m.naam}: volgt in fase ${m.fase}`}
                  className="hidden items-center gap-2 px-3 py-1 text-xs text-white/55 md:flex"
                >
                  {nr(m.nummer)}
                  <span className="truncate">{m.naam}</span>
                  <span className="ml-auto shrink-0 text-[10px]">fase {m.fase}</span>
                </div>
              ))}
          </nav>
          <div className="hidden shrink-0 border-t border-white/15 px-5 py-4 text-xs md:block">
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
            <Route path="/planning" element={<Planning />} />
            <Route path="/training" element={<Trainingen />} />
            <Route path="/training/oefeningen" element={<Oefeningen />} />
            <Route path="/training/oefeningen/:id" element={<OefeningDetail />} />
            <Route path="/training/:id" element={<TrainingDetail />} />
            <Route path="/opleiding" element={<Leerlijnen />} />
            <Route path="/opleiding/jaarplannen" element={<Jaarplannen />} />
            <Route path="/opleiding/jaarplannen/:leeftijdId" element={<JaarplanDetail />} />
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

