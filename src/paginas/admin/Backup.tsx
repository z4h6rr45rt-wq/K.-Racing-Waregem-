import { useState } from 'react'
import { useSessie } from '../../sessie'
import { DemoStore, LAATSTE_BACKUP, backupNaam } from '../../data/store'
import { Kaart, Knop, Melding, Vereist, datumNl } from '../../ui'
import { useAdminRechten } from './Layout'

/** Back-up van de proefomgeving: alles wat in deze browser staat downloaden of terugzetten */
export function Backup() {
  const s = useSessie()
  const r = useAdminRechten()
  const store = s.repo.store
  const [laatste, setLaatste] = useState(() => localStorage.getItem(LAATSTE_BACKUP))
  const [fout, setFout] = useState<string | null>(null)
  if (!(store instanceof DemoStore))
    return <Kaart className="text-sm text-gedempt">De gegevens staan in SharePoint. Daar zorgt Microsoft 365 voor versies en back-ups.</Kaart>
  const demo = store
  const tel = demo.tellingen()
  const totaal = Object.values(tel).reduce((a, b) => a + b, 0)

  function download() {
    const blob = new Blob([demo.backup()], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = backupNaam()
    a.click()
    URL.revokeObjectURL(a.href)
    const nu = new Date().toISOString()
    localStorage.setItem(LAATSTE_BACKUP, nu)
    setLaatste(nu)
  }
  async function terugzetten(f: File) {
    setFout(null)
    if (!window.confirm(`Alles wat nu in deze browser staat, vervangen door de back-up "${f.name}"? Wat je na die back-up invoerde, gaat verloren.`)) return
    const melding = DemoStore.terugzetten(await f.text(), demo.opslagSleutel)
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
        <Knop onClick={download}>Back-up downloaden</Knop>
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
