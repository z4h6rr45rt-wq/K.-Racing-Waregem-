import { StrictMode, useMemo, useState, type ReactNode } from 'react'
import { AutoBackupDienst } from './AutoBackupDienst'
import { GedeeldeMap } from './GedeeldeMap'
import { NieuweVersie } from './NieuweVersie'
import { createRoot } from 'react-dom/client'
import './index.css'
import './afdrukken'
import { config, locaties, microsoftIngesteld } from './config'
import { DEMO_SLEUTEL, DemoStore, backupInfo, backupVergelijking, GraphStore, LEEG_SLEUTEL, type Store } from './data/store'
import { demoStartgegevens, DEMO_GEBRUIKERS, DEMO_PORTAAL } from './data/demo'
import { SessieProvider } from './sessie'
import { App } from './App'
import { AuthKader, Inrichten } from './paginas/Inrichten'
import { Inactiviteit } from './onderdelen/Inactiviteit'
import { Knop } from './ui'
import { aanmelden, afmelden, startMicrosoft, token } from './auth'

function GeenToegang({ reden, afmelden }: { reden: string; afmelden: () => void }) {
  return (
    <AuthKader titel="Geen toegang">
      <p className="mb-4 text-sm">{reden}</p>
      <Knop variant="secundair" onClick={afmelden}>Afmelden</Knop>
    </AuthKader>
  )
}

function Omhulsel({ store, email, uit, children }: { store: Store; email: string; uit: () => void; children: ReactNode }) {
  return (
    <SessieProvider
      store={store}
      email={email}
      afmelden={uit}
      inrichten={(klaar) => <Inrichten store={store} email={email} klaar={klaar} afmelden={uit} />}
      geenToegang={(reden) => <GeenToegang reden={reden} afmelden={uit} />}
    >
      <Inactiviteit minuten={config.afmeldenNaMinuten} afmelden={uit} />
      {children}
    </SessieProvider>
  )
}

// ------------------------------------------------------------- demomodus

const DEMO_KEUZE = 'racone-demo-gebruiker'

function Demo() {
  const [email, setEmail] = useState(() => sessionStorage.getItem(DEMO_KEUZE))
  const store = useMemo(() => new DemoStore(demoStartgegevens), [])
  const uit = useMemo(
    () => () => {
      sessionStorage.removeItem(DEMO_KEUZE)
      setEmail(null)
    },
    [],
  )
  if (!email)
    return (
      <AuthKader titel="Demomodus">
        <p className="mb-4 text-sm text-gedempt">
          Fictieve gegevens, bewaard in deze browser. Kies met welke rol u wil rondkijken.
        </p>
        <div className="space-y-2">
          {DEMO_GEBRUIKERS.map((g) => (
            <Knop
              key={g.email}
              variant="secundair"
              className="w-full justify-between"
              onClick={() => {
                sessionStorage.setItem(DEMO_KEUZE, g.email)
                setEmail(g.email)
              }}
            >
              <span>{g.voornaam} {g.achternaam}</span>
              <span className="text-xs text-gedempt">{g.rol}{g.team ? ` · ${g.team}` : ''}</span>
            </Knop>
          ))}
        </div>
        <p className="mt-5 mb-2 text-xs font-semibold tracking-wide text-gedempt uppercase">Spelersportaal (Huiswerk)</p>
        <div className="space-y-2">
          {DEMO_PORTAAL.map((g) => (
            <Knop
              key={g.email}
              variant="secundair"
              className="w-full justify-between"
              onClick={() => {
                sessionStorage.setItem(DEMO_KEUZE, g.email)
                setEmail(g.email)
              }}
            >
              <span>{g.naam}</span>
              <span className="text-xs text-gedempt">{g.rol}</span>
            </Knop>
          ))}
        </div>
        <button
          className="mt-5 text-xs text-gedempt hover:text-rood"
          onClick={() => {
            DemoStore.wissen()
            location.reload()
          }}
        >
          Demogegevens terugzetten
        </button>
      </AuthKader>
    )
  return (
    <Omhulsel store={store} email={email} uit={uit}>
      <App />
    </Omhulsel>
  )
}

// ------------------------------------------------- lege proefomgeving

const BEHEERDER = 'beheerder@racone.test'

/** Demo zonder voorbeelden: start leeg, enkel de basisinrichting. Wie in het Administration Center een rol krijgt, staat in de lijst. */
function LegeDemo() {
  const [email, setEmail] = useState(() => sessionStorage.getItem(DEMO_KEUZE))
  const store = useMemo(() => new DemoStore(() => ({}), globalThis.localStorage ?? null, LEEG_SLEUTEL), [])
  const uit = useMemo(
    () => () => {
      sessionStorage.removeItem(DEMO_KEUZE)
      setEmail(null)
    },
    [],
  )
  if (!email) {
    const metRol = new Set(store.nu('gebruikerRollen').map((t) => String(t.PersoonId)))
    const mensen = store
      .nu('personen')
      .filter((p) => metRol.has(p.id) && typeof p.Email === 'string' && p.Email && !p.Gearchiveerd)
      .sort((a, b) => (String(a.Email).toLowerCase() === BEHEERDER ? -1 : String(b.Email).toLowerCase() === BEHEERDER ? 1 : String(a.Title).localeCompare(String(b.Title))))
    const kies = (e: string) => {
      sessionStorage.setItem(DEMO_KEUZE, e)
      setEmail(e)
    }
    // Spelersportaal: ouders melden zich aan met het contact-e-mailadres van de spelersfiche
    const stafMails = new Set(mensen.map((p) => String(p.Email).toLowerCase()))
    const ouders = [
      ...new Set(
        store
          .nu('personen')
          .filter((p) => !p.Gearchiveerd)
          .flatMap((p) => [p.ContactEmail, p.Contact2Email])
          .filter((e): e is string => typeof e === 'string' && e.includes('@'))
          .map((e) => e.trim().toLowerCase())
          .filter((e) => !stafMails.has(e)),
      ),
    ].sort()
    return (
      <AuthKader titel="Proefomgeving">
        <p className="mb-4 text-sm text-gedempt">
          Een lege omgeving om de app uit te proberen, bewaard in deze browser. Gebruik geen echte gegevens van spelers of ouders zolang de DPIA, de verwerkersovereenkomsten en de toestemmingen niet rond zijn.
        </p>
        <div className="space-y-2">
          {mensen.length ? (
            mensen.map((p) => (
              <Knop key={p.id} variant="secundair" className="w-full justify-between" onClick={() => kies(String(p.Email))}>
                <span>{String(p.Title)}</span>
                <span className="text-xs text-gedempt">{String(p.Email)}</span>
              </Knop>
            ))
          ) : (
            <Knop className="w-full" onClick={() => kies(BEHEERDER)}>Starten als beheerder</Knop>
          )}
        </div>
        {ouders.length > 0 && (
          <details className="mt-4">
            <summary className="cursor-pointer text-xs font-semibold text-gedempt">Spelersportaal (Huiswerk) als ouder bekijken ({ouders.length})</summary>
            <div className="mt-2 space-y-2">
              {ouders.map((e) => (
                <Knop key={e} variant="secundair" className="w-full justify-between" onClick={() => kies(e)}>
                  <span>Ouder</span>
                  <span className="text-xs text-gedempt">{e}</span>
                </Knop>
              ))}
            </div>
          </details>
        )}
        <div className="mt-5 border-t border-rand pt-3">
          <label className="text-xs text-gedempt" htmlFor="backup-start">Back-up terugzetten (.json)</label>
          <input
            id="backup-start"
            type="file"
            accept=".json,application/json"
            className="mt-1 block text-xs"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              const tekst = await f.text()
              const nu = DemoStore.backupUitOpslag(LEEG_SLEUTEL)
              const vergelijking = backupVergelijking(tekst, nu ? (backupInfo(nu)?.items ?? 0) : 0)
              if (mensen.length && !window.confirm(`Alles wat nu in deze browser staat, vervangen door de back-up "${f.name}"?\n\n${vergelijking}`)) return
              const fout = DemoStore.terugzetten(tekst, LEEG_SLEUTEL)
              if (fout) window.alert(fout)
              else {
                sessionStorage.removeItem(DEMO_KEUZE)
                location.reload()
              }
            }}
          />
        </div>
        <button
          className="mt-3 text-xs text-gedempt hover:text-rood"
          onClick={() => {
            if (!window.confirm('Alles wat in deze proefomgeving staat, wissen en opnieuw beginnen? Maak eerst een back-up in Administration Center → Back-up.')) return
            DemoStore.wissen(LEEG_SLEUTEL)
            sessionStorage.removeItem(DEMO_KEUZE)
            location.reload()
          }}
        >
          Alles wissen en opnieuw beginnen
        </button>
      </AuthKader>
    )
  }
  return (
    <Omhulsel store={store} email={email} uit={uit}>
      <App />
    </Omhulsel>
  )
}

// ----------------------------------------------------- Microsoft 365-modus

function NietIngesteld() {
  return (
    <AuthKader titel="De app is nog niet ingesteld">
      <p className="mb-3 text-sm">De koppeling met Microsoft 365 ontbreekt. Een beheerder vult deze waarden in:</p>
      <ul className="mb-3 list-disc space-y-1 pl-5 font-mono text-xs">
        <li>VITE_CLIENT_ID (verplicht)</li>
        <li>VITE_TENANT_ID, VITE_SP_HOST, VITE_SP_SITE, VITE_SP_MAP (hebben een standaardwaarde)</li>
      </ul>
      <p className="text-sm text-gedempt">Zie README.md, "Instellen in Microsoft 365".</p>
    </AuthKader>
  )
}

async function startMicrosoftApp(root: ReturnType<typeof createRoot>) {
  let account
  try {
    account = await startMicrosoft()
  } catch (e) {
    root.render(
      <AuthKader titel="Aanmelden mislukt">
        <p className="text-sm text-rood">{(e as Error).message}</p>
      </AuthKader>,
    )
    return
  }
  if (!account) {
    root.render(
      <AuthKader titel="Aanmelden">
        <p className="mb-4 text-sm text-gedempt">
          Meld u aan met uw Microsoft 365-account van de club. Enkel staf met toegang kan binnen.
        </p>
        <Knop className="w-full" onClick={() => aanmelden()}>Aanmelden met Microsoft 365</Knop>
      </AuthKader>,
    )
    return
  }
  const store = new GraphStore(token, { host: config.spHost, locaties: locaties() })
  const uit = () => void afmelden()
  root.render(
    <StrictMode>
      <Omhulsel store={store} email={account.username} uit={uit}>
        <App />
      </Omhulsel>
    </StrictMode>,
  )
}

const root = createRoot(document.getElementById('root')!)
// Melding bij een nieuwe versie (los van de app, zodat ze op elk scherm verschijnt)
{
  const plek = document.createElement('div')
  document.body.append(plek)
  createRoot(plek).render(
    <>
      <NieuweVersie />
      {config.demo && <AutoBackupDienst sleutel={config.voorbeelden ? DEMO_SLEUTEL : LEEG_SLEUTEL} />}
      {config.demo && <GedeeldeMap sleutel={config.voorbeelden ? DEMO_SLEUTEL : LEEG_SLEUTEL} />}
    </>,
  )
}
if (config.demo) root.render(<StrictMode>{config.voorbeelden ? <Demo /> : <LegeDemo />}</StrictMode>)
else if (!microsoftIngesteld()) root.render(<NietIngesteld />)
else void startMicrosoftApp(root)
