import { useState, type ReactNode } from 'react'
import type { Store } from '../data/store'
import { Repo } from '../data/repo'
import { LIJSTEN } from '../data/schema'
import { ROLLEN } from '../data/startgegevens'
import { SUBMAPPEN, config } from '../config'
import { Knop, Logo, foutTekst } from '../ui'

// Kader voor aanmelden en inrichten: smal, gecentreerd, in clubkleuren
export function AuthKader({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-rood to-rood-donker p-4">
      <div className="w-full max-w-md rounded-xl bg-kaart p-7 shadow-xl">
        <div className="mb-6 flex items-center gap-3">
          <Logo grootte={44} />
          <div>
            <div className="text-lg font-extrabold tracking-tight">K. Racing Waregem</div>
            <div className="text-xs text-gedempt">1 club, 1 DNA · intern platform</div>
          </div>
        </div>
        <h1 className="mb-4 text-xl font-bold">{titel}</h1>
        {children}
      </div>
    </main>
  )
}

// Eerste gebruik: maakt de gegevensbestanden aan en zet de startgegevens.
export function Inrichten({ store, email, klaar, afmelden }: { store: Store; email: string; klaar: () => void; afmelden: () => void }) {
  const proef = store.soort === 'demo'
  const [stappen, setStappen] = useState<string[]>([])
  const [fout, setFout] = useState<string | null>(null)
  const [bezig, setBezig] = useState(false)

  async function start(form: FormData) {
    setBezig(true)
    setFout(null)
    try {
      await new Repo(store, email).inrichten(
        { voornaam: String(form.get('voornaam')), achternaam: String(form.get('achternaam')), email },
        (t) => setStappen((s) => [...s, t]),
        { alleModulesAan: proef },
      )
      klaar()
    } catch (e) {
      setFout(foutTekst(e))
    } finally {
      setBezig(false)
    }
  }

  return (
    <AuthKader titel="App inrichten">
      {proef ? (
        <>
          <p className="mb-3 text-sm">
            Een lege proefomgeving: alle modules staan aan, met {ROLLEN.length} rollen, de leeftijdscategorieën en het huidige seizoen. Er staan geen spelers, teams of andere gegevens in. U wordt de eerste Super Administrator.
          </p>
          <p className="mb-4 text-xs text-gedempt">
            Alles wordt enkel in deze browser bewaard. Gebruik geen echte gegevens van spelers of ouders zolang de DPIA, de verwerkersovereenkomsten en de toestemmingen niet rond zijn.
          </p>
        </>
      ) : (
        <>
          <p className="mb-3 text-sm">
            De gegevens van de app bestaan nog niet. Dit maakt {Object.keys(LIJSTEN).length} bestanden aan in de map{' '}
            <code className="text-xs">{config.spMap}</code> (submappen <code className="text-xs">{SUBMAPPEN.hoofd}</code>,{' '}
            <code className="text-xs">{SUBMAPPEN.medisch}</code>, <code className="text-xs">{SUBMAPPEN.sportief}</code> en <code className="text-xs">{SUBMAPPEN.financieel}</code>) op <code className="text-xs">{config.spSite}</code>, met de
            modules, {ROLLEN.length} rollen en leeftijdscategorieën. U wordt de eerste Super Administrator.
          </p>
          <p className="mb-4 text-xs text-gedempt">
            U moet schrijfrecht hebben op die map. Scherm daarna de mappen {SUBMAPPEN.medisch}, {SUBMAPPEN.sportief} en {SUBMAPPEN.financieel} af (zie README). Aangemeld als {email}.
          </p>
        </>
      )}
      <form action={start} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="voornaam">Voornaam</label>
            <input id="voornaam" name="voornaam" required className="veld" />
          </div>
          <div>
            <label className="label" htmlFor="achternaam">Achternaam</label>
            <input id="achternaam" name="achternaam" required className="veld" />
          </div>
        </div>
        <Knop type="submit" disabled={bezig} className="w-full">{bezig ? 'Bezig...' : 'Inrichten'}</Knop>
      </form>
      {stappen.length > 0 && (
        <ul className="mt-4 max-h-40 overflow-auto text-xs text-gedempt">
          {stappen.map((s, i) => <li key={i}>{s}</li>)}
        </ul>
      )}
      {fout && <p role="alert" className="mt-3 text-sm text-rood">{fout}</p>}
      <button onClick={afmelden} className="mt-5 text-xs text-gedempt hover:text-rood">Afmelden</button>
    </AuthKader>
  )
}
