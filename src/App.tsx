import { Backup } from './paginas/admin/Backup'
import { TrainingVeld } from './paginas/training/Veld'
import { Leerlijnen } from './paginas/opleiding/Leerlijnen'
import { Afsprakenkader } from './paginas/opleiding/Afsprakenkader'
import { JaarplanDetail, Jaarplannen } from './paginas/opleiding/Jaarplannen'
import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { useSessie } from './sessie'
import { Logo, cn } from './ui'
import { useState } from 'react'
import { Icoon, MODULE_ICOON } from './iconen'
import { config } from './config'
import { Start } from './paginas/Start'
import { Spelers, SpelerDetail } from './paginas/Spelers'
import { Medisch, MedischDetail } from './paginas/Medisch'
import { Planning } from './paginas/Planning'
import { WedstrijdDetail, Wedstrijden } from './paginas/wedstrijden/Wedstrijden'
import { EvaluatieDetail, Evaluaties, FormulierDetail } from './paginas/evaluaties/Evaluaties'
import { StafEvaluatieDetail } from './paginas/evaluaties/Staf'
import { Trainersdossier, Trainersevaluatie } from './paginas/trainersevaluatie/Trainersevaluatie'
import { TrainersevaluatieDetail } from './paginas/trainersevaluatie/Detail'
import { LeegFormulier } from './paginas/trainersevaluatie/Template'
import { IopDetail, Iops } from './paginas/iop/Iop'
import { IopSjablonen } from './paginas/iop/Sjablonen'
import { IopOverzicht } from './paginas/iop/Overzicht'
import { Huiswerk, HuiswerkDetail } from './paginas/huiswerk/Huiswerk'
import { Portaal, PortaalVoorbeeld } from './paginas/huiswerk/Portaal'
import { Performance, SpelerPerformance, TestmomentDetail } from './paginas/performance/Performance'
import { NieuweFiche, ScoutingImport, ScoutDossier, Scouting, Snelverslag } from './paginas/scouting/Scouting'
import { TestVandaag, TesttrainingPagina } from './paginas/scouting/Testtraining'
import { Rekrutering, RekruteringDossier } from './paginas/rekrutering/Rekrutering'
import { Video, VideoAnalyse } from './paginas/video/Video'
import { Communicatie, MededelingDetail, NieuweMededeling } from './paginas/communicatie/Communicatie'
import { EvenementDetail, Evenementen, NieuwEvenement } from './paginas/evenementen/Evenementen'
import { NieuwTornooi, TornooiDetail, Tornooien } from './paginas/tornooien/Tornooien'
import { Afrekening, FinInstellingen, Financieel, Tarieven } from './paginas/financieel/Financieel'
import { Rapportage, TeamRapport } from './paginas/rapportage/Rapportage'
import { AanvragenPagina, DefectenPagina, MateriaalPagina, OnderhoudPagina } from './paginas/infrastructuur/Infrastructuur'
import { DiplomaLijst, TrainersfichePagina } from './paginas/staf/Trainersfiche'
import { TekeningDetail, Tekentool } from './paginas/tekentool/Tekentool'
import { FormulierBewerken, FormulierInvullen, FormulierResultaten, Formulieren, NieuwFormulier } from './paginas/formulieren/Formulieren'
import { Trainingen, TrainingDetail } from './paginas/training/Training'
import { Oefeningen, OefeningDetail } from './paginas/training/Oefeningen'
import { AdminLayout, AdminOverzicht } from './paginas/admin/Layout'
import { ClubLayout } from './paginas/admin/Club'
import { Cluboverzicht } from './paginas/Cluboverzicht'
import { Gebruikers, GebruikerDetail } from './paginas/admin/Gebruikers'
import { Rollen, RolDetail } from './paginas/admin/Rollen'
import { Functies } from './paginas/admin/Functies'
import { Structuur } from './paginas/admin/Structuur'
import { Modules } from './paginas/admin/Modules'
import { Import, ImportDetail } from './paginas/admin/Import'
import { Audit } from './paginas/admin/Audit'

export function App() {
  const s = useSessie()
  // Spelers en ouders zien enkel het spelersportaal (Huiswerk), nooit de app van de staf
  if (s.portaal) return <Portaal />
  return <StafApp />
}

function StafApp() {
  const s = useSessie()
  const admin = s.heeft('clubadministratie') || s.heeft('admin', 'W') || s.heeft('audit')
  const spelersAan = s.modules.some((m) => m.code === 'spelers' && m.actief)
  // Pagina's van Clubadministratie (de adressen bleven dezelfde)
  const inClub = () => /^#\/(spelers|admin\/(structuur|gebruikers))/.test(window.location.hash)
  // Waar een actieve module naartoe gaat, als de gebruiker er recht op heeft
  const routes: Record<string, { naar: string; ok: boolean }> = {
    dashboard: { naar: '/', ok: true },
    // Clubadministratie: spelers, medewerkers en seizoenen en teams; Spelersbeheer heeft geen eigen menu-item meer
    clubadministratie: {
      naar: spelersAan && s.heeftErgens('spelers') ? '/spelers' : '/admin/structuur',
      ok: s.heeft('clubadministratie') || s.heeft('admin', 'W') || (spelersAan && s.heeftErgens('spelers')),
    },
    spelers: { naar: '/spelers', ok: false },
    planning: { naar: '/planning', ok: s.heeftErgens('planning') },
    training: { naar: '/training', ok: s.heeftErgens('training') },
    opleidingsplan: { naar: '/opleiding', ok: s.heeftErgens('opleidingsplan') },
    wedstrijden: { naar: '/wedstrijden', ok: s.heeftErgens('wedstrijden') },
    iop: { naar: '/iop', ok: s.heeftErgens('iop') },
    performance: { naar: '/performance', ok: s.heeftErgens('performance') },
    // scouting en rekrutering is voor de gebruiker één module; vertrekkende spelers zitten erin
    scouting: { naar: s.heeftErgens('scouting') ? '/scouting' : '/rekrutering', ok: s.heeftErgens('scouting') || s.heeftErgens('rekrutering') },
    video: { naar: '/video', ok: s.heeftErgens('video') },
    communicatie: { naar: '/communicatie', ok: s.heeftErgens('communicatie') },
    formulieren: { naar: '/formulieren', ok: s.heeftErgens('formulieren') },
    tekentool: { naar: '/tekentool', ok: s.heeftErgens('tekentool') },
    evenementen: { naar: '/evenementen', ok: s.heeftErgens('evenementen') },
    tornooien: { naar: '/tornooien', ok: s.heeftErgens('tornooien') },
    trainersevaluatie: { naar: '/trainersevaluatie', ok: s.heeftErgens('trainersevaluatie') },
    infrastructuur: { naar: '/infrastructuur', ok: s.heeftErgens('infrastructuur') },
    rapportage: { naar: '/rapportage', ok: s.heeftErgens('rapportage') },
    financieel: { naar: '/financieel', ok: s.heeftErgens('financieel') },
    evaluaties: { naar: '/evaluaties', ok: s.heeftErgens('evaluaties', 'B') || s.heeftErgens('evaluaties', 'A') },
    medisch: { naar: '/medisch', ok: s.heeftErgens('medisch') },
    huiswerk: { naar: '/huiswerk', ok: s.heeftErgens('huiswerk') },
    cluboverzicht: { naar: '/cluboverzicht', ok: s.heeftErgens('cluboverzicht') },
  }
  const modules = s.modules.filter((m) => m.nummer !== null)
  const actief = modules.filter((m) => m.actief && routes[m.code]?.ok)
  const [meer, setMeer] = useState(false)
  const linkKlas = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm whitespace-nowrap',
      isActive ? 'bg-inkt font-semibold text-white' : 'font-medium text-[#3d3d44] hover:bg-papier',
    )
  const menu = (
    <nav aria-label="Modules" className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 pb-3">
      {actief.map((m) => (
        <NavLink
          key={m.code}
          to={routes[m.code].naar}
          end={routes[m.code].naar === '/'}
          className={({ isActive }) => linkKlas({ isActive: m.code === 'clubadministratie' ? inClub() : isActive })}
          onClick={() => setMeer(false)}
        >
          <Icoon naam={MODULE_ICOON[m.code] ?? 'module'} grootte={18} />
          <span>{m.naam}</span>
        </NavLink>
      ))}
      {admin && (
        <NavLink
          to="/admin"
          onClick={() => setMeer(false)}
          // Seizoenen en teams hoort bij Clubadministratie: dan enkel die markeren
          className={({ isActive }) => linkKlas({ isActive: isActive && !inClub() })}
        >
          <Icoon naam="instellingen" grootte={18} />
          <span>Administration Center</span>
        </NavLink>
      )}
      {modules.some((m) => !m.actief) && (
        <details className="mt-4 px-3 text-xs text-gedempt">
          <summary className="cursor-pointer py-1 font-semibold tracking-wide uppercase">Volgt later ({modules.filter((m) => !m.actief).length})</summary>
          <ul className="mt-1 space-y-1">
            {modules
              .filter((m) => !m.actief)
              .map((m) => (
                <li key={m.code} className="flex justify-between gap-2" title={`${m.naam}: volgt in fase ${m.fase}`}>
                  <span className="truncate">{m.naam}</span>
                  <span className="shrink-0">fase {m.fase}</span>
                </li>
              ))}
          </ul>
        </details>
      )}
    </nav>
  )
  const gebruiker = (
    <div className="shrink-0 border-t border-rand px-5 py-4 text-xs">
      <div className="font-semibold">{s.persoon.voornaam} {s.persoon.achternaam}</div>
      <div className="truncate text-gedempt">{s.email}</div>
      {config.demo && <div className="mt-1 inline-block rounded-full bg-geel px-2 py-0.5 font-semibold text-inkt">{config.voorbeelden ? 'Demomodus' : 'Proefomgeving'}</div>}
      <button onClick={s.afmelden} className="mt-3 flex items-center gap-1.5 rounded-lg border border-rand px-2.5 py-1.5 font-medium hover:border-inkt">
        <Icoon naam="afmelden" grootte={14} /> Afmelden
      </button>
    </div>
  )
  // Menubalk onderaan op de gsm: de vaakst gebruikte onderdelen
  const tabs = [
    { naar: '/', naam: 'Vandaag', icoon: 'vandaag' as const, ok: true },
    { naar: '/planning', naam: 'Kalender', icoon: 'kalender' as const, ok: actief.some((m) => m.code === 'planning') },
    // scouts zonder trainingsmodule: scouting rechtstreeks in de balk
    { naar: '/scouting', naam: 'Scouting', icoon: 'scouting' as const, ok: actief.some((m) => m.code === 'scouting') && !actief.some((m) => m.code === 'training') },
    { naar: '/training', naam: 'Trainingen', icoon: 'training' as const, ok: actief.some((m) => m.code === 'training') },
    { naar: '/training/oefeningen', naam: 'Oefeningen', icoon: 'oefeningen' as const, ok: actief.some((m) => m.code === 'training') },
    { naar: '/spelers', naam: 'Spelers', icoon: 'spelers' as const, ok: spelersAan && s.heeftErgens('spelers') },
  ]
    .filter((t) => t.ok)
    .slice(0, 4)

  return (
    <HashRouter>
      <div className="flex min-h-screen flex-col md:flex-row">
        <aside className="niet-afdrukken hidden shrink-0 flex-col border-r border-rand bg-achtergrond md:sticky md:top-0 md:flex md:h-screen md:w-64">
          <NavLink to="/" className="flex items-center gap-3 px-5 pt-6 pb-5">
            <Logo grootte={26} />
            <div>
              <div className="font-kop text-xl leading-none font-extrabold">K. Racing Waregem</div>
              <div className="mt-0.5 text-xs text-gedempt">1 club, 1 DNA</div>
            </div>
          </NavLink>
          {menu}
          {gebruiker}
        </aside>

        {/* Gsm: kop bovenaan, menubalk onderaan, "Meer" opent het volledige menu */}
        {/* iPhone: effen balk achter het uur en de batterij, zodat de inhoud er niet onder doorschuift */}
        <div aria-hidden="true" className="niet-afdrukken fixed inset-x-0 top-0 z-50 h-[env(safe-area-inset-top)] bg-[var(--achtergrond)] md:hidden" />
        <header className="niet-afdrukken flex items-center gap-3 px-4 pt-[calc(1rem+env(safe-area-inset-top))] md:hidden">
          <NavLink to="/" className="flex items-center gap-2.5">
            <Logo grootte={20} />
            <span className="font-kop text-lg leading-none font-extrabold">K. Racing Waregem</span>
          </NavLink>
          {config.demo && (
            <button onClick={s.afmelden} className="ml-auto rounded-full bg-geel px-2.5 py-1 text-[11px] font-semibold text-inkt">
              Demo · wissel
            </button>
          )}
        </header>
        <nav aria-label="Hoofdmenu" className="niet-afdrukken fixed inset-x-0 bottom-0 z-40 grid border-t border-rand bg-kaart pb-[env(safe-area-inset-bottom)] md:hidden" style={{ gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(0, 1fr))` }}>
          {tabs.map((t) => (
            <NavLink
              key={t.naar}
              to={t.naar}
              end
              onClick={() => setMeer(false)}
              className={({ isActive }) => cn('flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold', isActive && !meer ? 'text-rood' : 'text-gedempt')}
            >
              <Icoon naam={t.icoon} grootte={22} />
              {t.naam}
            </NavLink>
          ))}
          <button onClick={() => setMeer(!meer)} aria-expanded={meer} className={cn('flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold', meer ? 'text-rood' : 'text-gedempt')}>
            <Icoon naam="meer" grootte={22} />
            Meer
          </button>
        </nav>
        {meer && (
          <div className="niet-afdrukken fixed inset-0 z-30 bg-inkt/40 md:hidden" onClick={() => setMeer(false)}>
            <div className="absolute inset-x-0 bottom-16 flex max-h-[75vh] flex-col rounded-t-3xl bg-achtergrond pt-4" onClick={(e) => e.stopPropagation()}>
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-rand" />
              {menu}
              {gebruiker}
            </div>
          </div>
        )}

        <main className="min-w-0 flex-1 px-4 pt-4 pb-24 md:px-10 md:pt-8 md:pb-10">
          <TestVandaag />
          <div className="mx-auto max-w-[1500px]">
          {/* Op elke afdruk en PDF: het clublogo rechtsboven */}
          <div className="alleen-afdrukken afdruk-logo" aria-hidden="true">
            <img src={`${import.meta.env.BASE_URL}logo-klein.png`} alt="" />
          </div>
          <Routes>
            <Route path="/" element={<Start />} />
            <Route element={<ClubLayout />}>
              <Route path="/spelers" element={<Spelers />} />
              <Route path="/admin/gebruikers" element={<Gebruikers />} />
              <Route path="/admin/gebruikers/:id" element={<GebruikerDetail />} />
              <Route path="/admin/structuur" element={<Structuur />} />
            </Route>
            <Route path="/spelers/:id" element={<SpelerDetail />} />
            <Route path="/medisch" element={<Medisch />} />
            <Route path="/medisch/:id" element={<MedischDetail />} />
            <Route path="/planning" element={<Planning />} />
            <Route path="/training" element={<Trainingen />} />
            <Route path="/training/oefeningen" element={<Oefeningen />} />
            <Route path="/training/oefeningen/:id" element={<OefeningDetail />} />
            <Route path="/training/:id" element={<TrainingDetail />} />
            <Route path="/training/:id/veld" element={<TrainingVeld />} />
            <Route path="/performance" element={<Performance />} />
            <Route path="/performance/test/:id" element={<TestmomentDetail />} />
            <Route path="/performance/speler/:teamId/:persoonId" element={<SpelerPerformance />} />
            <Route path="/scouting" element={<Scouting />} />
            <Route path="/scouting/verslag" element={<Snelverslag />} />
            <Route path="/scouting/nieuw" element={<NieuweFiche />} />
            <Route path="/scouting/import" element={<ScoutingImport />} />
            <Route path="/testtraining/:id" element={<TesttrainingPagina />} />
            <Route path="/scouting/speler/:id" element={<ScoutDossier />} />
            <Route path="/rekrutering" element={<Rekrutering />} />
            <Route path="/rekrutering/:id" element={<RekruteringDossier />} />
            <Route path="/video" element={<Video />} />
            <Route path="/video/:id" element={<VideoAnalyse />} />
            <Route path="/communicatie" element={<Communicatie />} />
            <Route path="/communicatie/nieuw" element={<NieuweMededeling />} />
            <Route path="/communicatie/:id" element={<MededelingDetail />} />
            <Route path="/evenementen" element={<Evenementen />} />
            <Route path="/evenementen/nieuw" element={<NieuwEvenement />} />
            <Route path="/evenementen/:id" element={<EvenementDetail />} />
            <Route path="/trainersevaluatie" element={<Trainersevaluatie />} />
            <Route path="/trainersevaluatie/leeg" element={<LeegFormulier />} />
            <Route path="/trainersevaluatie/trainer/:persoonId" element={<Trainersdossier />} />
            <Route path="/trainersevaluatie/:id" element={<TrainersevaluatieDetail />} />
            <Route path="/tornooien" element={<Tornooien />} />
            <Route path="/tornooien/nieuw" element={<NieuwTornooi />} />
            <Route path="/tornooien/:id" element={<TornooiDetail />} />
            <Route path="/rapportage" element={<Rapportage />} />
            <Route path="/financieel" element={<Financieel />} />
            <Route path="/financieel/afrekening" element={<Afrekening />} />
            <Route path="/financieel/tarieven" element={<Tarieven />} />
            <Route path="/financieel/instellingen" element={<FinInstellingen />} />
            <Route path="/rapportage/team/:id" element={<TeamRapport />} />
            <Route path="/infrastructuur" element={<MateriaalPagina />} />
            <Route path="/infrastructuur/defecten" element={<DefectenPagina />} />
            <Route path="/infrastructuur/aanvragen" element={<AanvragenPagina />} />
            <Route path="/infrastructuur/onderhoud" element={<OnderhoudPagina />} />
            <Route path="/staf/diplomas" element={<DiplomaLijst />} />
            <Route path="/staf/:id" element={<TrainersfichePagina />} />
            <Route path="/tekentool" element={<Tekentool />} />
            <Route path="/tekentool/:id" element={<TekeningDetail />} />
            <Route path="/formulieren" element={<Formulieren />} />
            <Route path="/formulieren/nieuw" element={<NieuwFormulier />} />
            <Route path="/formulieren/:id" element={<FormulierInvullen />} />
            <Route path="/formulieren/:id/bewerken" element={<FormulierBewerken />} />
            <Route path="/formulieren/:id/resultaten" element={<FormulierResultaten />} />
            <Route path="/iop" element={<Iops />} />
            <Route path="/iop/templates" element={<IopSjablonen />} />
            <Route path="/iop/overzicht" element={<IopOverzicht />} />
            <Route path="/iop/:id" element={<IopDetail />} />
            <Route path="/cluboverzicht" element={<Cluboverzicht />} />
            <Route path="/huiswerk" element={<Huiswerk />} />
            <Route path="/huiswerk/speler/:persoonId" element={<PortaalVoorbeeld />} />
            <Route path="/huiswerk/:id" element={<HuiswerkDetail />} />
            <Route path="/evaluaties" element={<Evaluaties />} />
            <Route path="/evaluaties/nieuw/:teamId/:persoonId" element={<EvaluatieDetail />} />
            <Route path="/evaluaties/formulieren/:id" element={<FormulierDetail />} />
            <Route path="/evaluaties/staf/nieuw/:soort/:persoonId" element={<StafEvaluatieDetail />} />
            <Route path="/evaluaties/staf/:id" element={<StafEvaluatieDetail />} />
            <Route path="/evaluaties/:id" element={<EvaluatieDetail />} />
            <Route path="/wedstrijden" element={<Wedstrijden />} />
            <Route path="/wedstrijden/:id" element={<WedstrijdDetail />} />
            <Route path="/opleiding" element={<Leerlijnen />} />
            <Route path="/opleiding/jaarplannen" element={<Jaarplannen />} />
            <Route path="/opleiding/kader" element={<Afsprakenkader />} />
            <Route path="/opleiding/jaarplannen/:leeftijdId" element={<JaarplanDetail />} />
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminOverzicht />} />
              <Route path="functies" element={<Functies />} />
              <Route path="rollen" element={<Rollen />} />
              <Route path="rollen/:id" element={<RolDetail />} />
              <Route path="modules" element={<Modules />} />
              <Route path="import" element={<Import />} />
              <Route path="import/:id" element={<ImportDetail />} />
              <Route path="audit" element={<Audit />} />
              <Route path="backup" element={<Backup />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </div>
        </main>
      </div>
    </HashRouter>
  )
}

