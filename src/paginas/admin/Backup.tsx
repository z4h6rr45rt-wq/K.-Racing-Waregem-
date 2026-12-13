import { useEffect, useState } from 'react'
import { AUTO_BEWAREN, AUTO_DOWNLOAD, AUTO_LAATSTE, AUTO_UUR, haalAuto, lijstAuto, type AutoBackup } from '../../data/autoBackup'
import { useSessie } from '../../sessie'
import { LIJSTEN } from '../../data/schema'
import { DemoStore, LAATSTE_BACKUP, backupNaam, backupVergelijking, type Verschil } from '../../data/store'
import { Kaart, Knop, Melding, Vereist, datumNl } from '../../ui'
import { useAdminRechten } from './Layout'

/** Back-up van de proefomgeving: alles wat in deze browser staat downloaden of terugzetten */
export function Backup() {
  const s = useSessie()
  const r = useAdminRechten()
  const store = s.repo.store
  const [laatste, setLaatste] = useState(() => localStorage.getItem(LAATSTE_BACKUP))
  const [verschil, setVerschil] = useState<{ naam: string; fout?: string; rijen?: Verschil[]; info?: string } | null>(null)
  const [fout, setFout] = useState<string | null>(null)
  const [auto, setAuto] = useState<AutoBackup[] | null>(null)
  const [ookDownload, setOokDownload] = useState(() => localStorage.getItem(AUTO_DOWNLOAD) === '1')
  const sleutel = store instanceof DemoStore ? store.opslagSleutel : ''
  useEffect(() => {
    if (sleutel) lijstAuto(sleutel).then(setAuto, () => setAuto([]))
  }, [sleutel])
  if (!(store instanceof DemoStore))
    return <Kaart className="text-sm text-gedempt">De gegevens staan in SharePoint. Daar zorgt Microsoft 365 voor versies en back-ups.</Kaart>
  const demo = store
  const tel = demo.tellingen()
  async function vergelijken(f: File) {
    setVerschil(null)
    const tekst = await f.text()
    const r = demo.vergelijk(tekst)
    setVerschil(typeof r === 'string' ? { naam: f.name, fout: r } : { naam: f.name, rijen: r, info: backupVergelijking(tekst, totaal) })
  }
  const totaal = Object.values(tel).reduce((a, b) => a + b, 0)

  function download(tekst = demo.backup(), naam = backupNaam()) {
    const blob = new Blob([tekst], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = naam
    a.click()
    URL.revokeObjectURL(a.href)
    const nu = new Date().toISOString()
    localStorage.setItem(LAATSTE_BACKUP, nu)
    setLaatste(nu)
  }
  async function autoTerugzetten(b: AutoBackup) {
    setFout(null)
    const tijd = new Date(b.gemaakt).toLocaleString('nl-BE', { dateStyle: 'short', timeStyle: 'short' })
    const tekst = await haalAuto(b.id)
    if (!window.confirm(`Alles wat nu in deze browser staat, vervangen door de automatische back-up van ${tijd}? Wat je daarna invoerde, gaat verloren.\n\n${tekst ? backupVergelijking(tekst, totaal) : ''}`)) return
    const melding = tekst ? DemoStore.terugzetten(tekst, demo.opslagSleutel) : 'Deze back-up is niet meer gevonden.'
    if (melding) setFout(melding)
    else location.reload()
  }
  async function autoDownload(b: AutoBackup) {
    const tekst = await haalAuto(b.id)
    if (tekst) download(tekst, backupNaam(new Date(b.gemaakt)))
  }
  async function terugzetten(f: File) {
    setFout(null)
    const tekst = await f.text()
    if (!window.confirm(`Alles wat nu in deze browser staat, vervangen door de back-up "${f.name}"? Wat je na die back-up invoerde, gaat verloren.\n\n${backupVergelijking(tekst, totaal)}`)) return
    const melding = DemoStore.terugzetten(tekst, demo.opslagSleutel)
    if (melding) setFout(melding)
    else location.reload()
  }

  return (
    <Vereist ok={r.beheer}>
      <Kaart className="mb-4">
        <h2 className="mb-1 font-semibold">Back-up downloaden</h2>
        <p className="mb-3 text-sm text-gedempt">
          De proefomgeving bewaart alles alleen in deze browser op deze computer. Download regelmatig een back-up (een .json-bestand) en bewaar het veilig, bv. na elke grote invoer of
          import. Zo raak je niets kwijt als de browsergegevens gewist worden, en kan je de gegevens op een andere computer terugzetten.
        </p>
        <p className="mb-3 text-sm">
          {totaal} items in {Object.values(tel).filter(Boolean).length} lijsten.{' '}
          <span className="text-gedempt">Laatste back-up: {laatste ? `${datumNl(laatste.slice(0, 10))} om ${laatste.slice(11, 16)} (UTC)` : 'nog nooit'}.</span>
        </p>
        <Knop onClick={() => download()}>Back-up downloaden</Knop>
      </Kaart>
      <Kaart className="mb-4" aria-label="Automatische back-up">
        <h2 className="mb-1 font-semibold">Automatische back-up (elke dag om {AUTO_UUR}u00)</h2>
        <p className="mb-3 text-sm text-gedempt">
          Elke dag om {AUTO_UUR}u00 maakt de app zelf een back-up, als ze op dat moment open staat; anders bij het eerste openen daarna. De laatste {AUTO_BEWAREN} blijven
          bewaard in deze browser. Ze beschermen tegen een vergissing in de app, maar niet tegen het wissen van de browsergegevens: download daarom af en toe een back-up
          of zet de download hieronder aan.
        </p>
        <label className="mb-3 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={ookDownload}
            onChange={(e) => {
              setOokDownload(e.target.checked)
              localStorage.setItem(AUTO_DOWNLOAD, e.target.checked ? '1' : '0')
            }}
          />
          Ook als bestand downloaden (op een computer komt het dan elke dag in de map Downloads; op een iPhone of iPad werkt dit niet)
        </label>
        <p className="mb-2 text-sm text-gedempt">
          Laatste automatische back-up: {(() => { const l = localStorage.getItem(`${AUTO_LAATSTE}|${demo.opslagSleutel}`); return l ? new Date(l).toLocaleString('nl-BE', { dateStyle: 'short', timeStyle: 'short' }) : 'nog geen' })()}.
        </p>
        {auto && auto.length > 0 && (
          <ul className="divide-y divide-rand text-sm" aria-label="Automatische back-ups">
            {auto.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>{new Date(b.gemaakt).toLocaleString('nl-BE', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} <span className="text-gedempt">({Math.max(1, Math.round(b.grootte / 1024))} kB)</span></span>
                <span className="flex gap-2">
                  <Knop variant="secundair" onClick={() => void autoDownload(b)}>Downloaden</Knop>
                  <Knop variant="stil" onClick={() => void autoTerugzetten(b)}>Terugzetten</Knop>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Kaart>
      <Kaart className="mb-4" aria-label="Back-up vergelijken">
        <h2 className="mb-1 font-semibold">Back-up vergelijken</h2>
        <p className="mb-3 text-sm text-gedempt">
          Toont per lijst wat verschilt tussen een back-up (of het bestand racone-gegevens.json) en wat nu in deze browser staat. Er verandert niets. Handig om na te gaan of een
          bestand de nieuwste gegevens bevat, bv. als er na het ophalen spelers ontbreken.
        </p>
        <label className="label" htmlFor="vergelijk-bestand">Bestand om te vergelijken (.json)</label>
        <input id="vergelijk-bestand" type="file" accept=".json,application/json" className="text-sm" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void vergelijken(f) }} />
        {verschil && (
          <div className="mt-3 text-sm">
            {verschil.fout ? (
              <p className="text-rood">{verschil.fout}</p>
            ) : (
              <>
                <p className="mb-2">{verschil.info}</p>
                {verschil.rijen!.length === 0 ? (
                  <p className="font-semibold">"{verschil.naam}" is gelijk aan wat in deze browser staat.</p>
                ) : (
                  <table className="w-full text-sm">
                    <caption className="mb-1 text-left font-semibold">Verschillen met "{verschil.naam}"</caption>
                    <thead>
                      <tr className="border-b border-rand text-left text-xs text-gedempt">
                        <th className="py-1 pr-3">Lijst</th>
                        <th className="py-1 pr-3">In het bestand</th>
                        <th className="py-1 pr-3">In deze browser</th>
                        <th className="py-1 pr-3">Enkel in het bestand</th>
                        <th className="py-1 pr-3">Enkel in deze browser</th>
                        <th className="py-1">Anders</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rand">
                      {verschil.rijen!.map((v) => (
                        <tr key={v.lijst}>
                          <td className="py-1 pr-3">{LIJSTEN[v.lijst as keyof typeof LIJSTEN]?.naam ?? v.lijst}</td>
                          <td className="py-1 pr-3">{v.inBackup}</td>
                          <td className="py-1 pr-3">{v.hier}</td>
                          <td className="py-1 pr-3">{v.enkelInBackup}</td>
                          <td className="py-1 pr-3">{v.enkelHier}</td>
                          <td className="py-1">{v.anders}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </>
            )}
          </div>
        )}
      </Kaart>
      <Kaart>
        <h2 className="mb-1 font-semibold">Back-up terugzetten</h2>
        <p className="mb-3 text-sm text-gedempt">Vervangt alles in deze browser door de inhoud van een back-up. Het bestand wordt eerst gecontroleerd; bij een fout verandert er niets.</p>
        <Melding fout={fout} />
        <label className="label" htmlFor="backup-bestand">Back-upbestand (.json)</label>
        <input id="backup-bestand" type="file" accept=".json,application/json" className="text-sm" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void terugzetten(f) }} />
      </Kaart>
    </Vereist>
  )
}
