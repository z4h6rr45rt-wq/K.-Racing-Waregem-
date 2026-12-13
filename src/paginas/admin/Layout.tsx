import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { Kaart, PaginaKop, Vereist, cn } from '../../ui'
import { LAATSTE_BACKUP } from '../../data/store'

export function useAdminRechten() {
  const s = useSessie()
  return {
    beheer: s.heeft('admin', 'W'),
    club: s.heeft('clubadministratie', 'B'),
    clubSchrijven: s.heeft('clubadministratie', 'W') || s.heeft('admin', 'W'),
    audit: s.heeft('audit', 'B'),
    /** gegevens staan in deze browser (proefomgeving of demo) */
    proef: s.repo.store.soort === 'demo',
  }
}

export function AdminLayout() {
  const r = useAdminRechten()
  const tabs = [
    { naar: '/admin', label: 'Overzicht', ok: true },
    { naar: '/admin/functies', label: 'Functies', ok: r.beheer },
    { naar: '/admin/rollen', label: 'Rollen en rechten', ok: r.beheer },
    { naar: '/admin/modules', label: 'Modules', ok: r.beheer },
    { naar: '/admin/import', label: 'Import', ok: r.clubSchrijven },
    { naar: '/admin/audit', label: 'Auditlog', ok: r.audit },
    { naar: '/admin/backup', label: 'Back-up', ok: r.beheer && r.proef },
  ].filter((t) => t.ok)
  return (
    <Vereist ok={r.club || r.beheer || r.audit}>
      <PaginaKop titel="Administration Center" />
      <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-rand">
        {tabs.map((t) => (
          <NavLink
            key={t.naar}
            to={t.naar}
            end={t.naar === '/admin'}
            className={({ isActive }) =>
              cn(
                '-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium',
                isActive ? 'border-rood text-rood' : 'border-transparent text-gedempt hover:text-rood',
              )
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

export function AdminOverzicht() {
  const r = useAdminRechten()
  const blokken = [
    { naar: '/admin/gebruikers', titel: 'Medewerkers', uitleg: 'In Clubadministratie: staf toevoegen, rollen toekennen met scope (team, leeftijd, seizoen).', ok: r.club || r.beheer },
    { naar: 'functies', titel: 'Functies', uitleg: 'Eigen functies aanmaken (per team of clubbreed) en hun rechten instellen; ze verschijnen bij Medewerkers.', ok: r.beheer },
    { naar: 'rollen', titel: 'Rollen en rechten', uitleg: 'Rechtenmatrix per rol: bekijken, aanmaken, wijzigen, ...', ok: r.beheer },
    { naar: '/admin/structuur', titel: 'Seizoenen en teams', uitleg: 'In Clubadministratie: seizoenen, leeftijdscategorieen en teams.', ok: r.club || r.beheer },
    { naar: 'modules', titel: 'Modules', uitleg: 'Modules aan- of uitzetten per fase.', ok: r.beheer },
    { naar: 'import', titel: 'Import', uitleg: 'Spelers inladen uit CSV met voorbeeld en terugdraaien.', ok: r.clubSchrijven },
    { naar: 'audit', titel: 'Auditlog', uitleg: 'Wie deed wat en wanneer.', ok: r.audit },
    { naar: 'backup', titel: 'Back-up', uitleg: 'Alle gegevens van de proefomgeving downloaden of terugzetten.', ok: r.beheer && r.proef },
  ].filter((b) => b.ok)
  const laatste = r.beheer && r.proef ? localStorage.getItem(LAATSTE_BACKUP) : null
  const [nu] = useState(() => Date.now())
  const backupNodig = r.beheer && r.proef && (!laatste || nu - Date.parse(laatste) > 7 * 86400000)
  return (
    <>
      {backupNodig && (
        <Kaart className="mb-4 flex flex-wrap items-center justify-between gap-3 border-geel bg-geel/10 text-sm">
          <span>{laatste ? 'Je laatste back-up is meer dan een week oud.' : 'Je hebt nog geen back-up gemaakt.'} De proefomgeving bewaart alles alleen in deze browser.</span>
          <Link to="backup" className="font-semibold text-rood hover:underline">Back-up maken</Link>
        </Kaart>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {blokken.map((b) => (
          <Link key={b.naar} to={b.naar}>
            <Kaart className="h-full hover:border-rood">
              <h2 className="font-semibold">{b.titel}</h2>
              <p className="mt-1 text-sm text-gedempt">{b.uitleg}</p>
            </Kaart>
          </Link>
        ))}
      </div>
      <Kaart className="mt-6 border-geel bg-geel/10 text-sm">
        <h2 className="mb-1 font-semibold">Toegang tot SharePoint</h2>
        <p>
          Een rol in de app bepaalt wat iemand in de app ziet. Wie de gegevens echt mag openen, bepaalt de beheerder van
          Microsoft 365 via de rechten op de map <em>Soccer app</em> in SharePoint (submap <em>Gegevens</em> voor alle staf,
          submap <em>Medisch</em> enkel voor het medisch team). Voeg nieuwe stafleden dus ook daar toe.
        </p>
      </Kaart>
    </>
  )
}
