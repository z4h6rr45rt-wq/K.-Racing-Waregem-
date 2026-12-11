import { useCallback, useEffect, useState } from 'react'
import {
  DEEL_NAAM,
  bestandNieuwer,
  autoActie,
  bewaarGreep,
  gemaaktVan,
  haalGreep,
  laatsteWijziging,
  leesGesynct,
  magLezen,
  magSchrijven,
  nietOpgeslagen,
  vergeetGreep,
  vraagToegang,
  zetGesynct,
  type Bestandsgreep,
} from './data/deelbestand'
import { DemoStore } from './data/store'

type Kiezer = (o: object) => Promise<Bestandsgreep | Bestandsgreep[]>
const venster = window as unknown as { showSaveFilePicker?: Kiezer; showOpenFilePicker?: Kiezer }
const TYPES = [{ description: 'Gegevens RAC ONE', accept: { 'application/json': ['.json'] } }]
async function schrijf(g: Bestandsgreep, tekst: string) {
  const w = await g.createWritable()
  await w.write(new Blob([tekst], { type: 'application/json' }))
  await w.close()
}
const tijd = (iso: string) => new Date(iso).toLocaleString('nl-BE', { dateStyle: 'short', timeStyle: 'short' })

/**
 * Dezelfde gegevens op elk toestel via één bestand in een gedeelde map (bv. de SharePoint-map van de club).
 * Opslaan en ophalen gebeurt door de gebruiker; op een computer onthoudt de app het bestand.
 */
export function GedeeldeMap({ sleutel }: { sleutel: string }) {
  const [open, setOpen] = useState(false)
  const [greep, setGreep] = useState<Bestandsgreep | null>(null)
  const [teBewaren, setTeBewaren] = useState(false)
  const [nieuwer, setNieuwer] = useState<string | null>(null)
  const [melding, setMelding] = useState<string | null>(null)
  const [bezig, setBezig] = useState(false)
  // Automatisch: een onthouden bestand waarvoor de browser toestemming gaf (computer, Chrome of Edge)
  const [auto, setAuto] = useState<'aan' | 'toestemming' | 'uit'>('uit')
  const [conflict, setConflict] = useState(false)
  // Nieuw toestel: bevestigen in het paneel zelf. Een venster (confirm) vóór de bestandskiezer laat de browser
  // de kiezer niet meer openen ("Must be handling a user gesture").
  const [bevestig, setBevestig] = useState(false)

  const kijk = useCallback(
    async (ophalenMag = false) => {
      const gesynct = leesGesynct(sleutel)
      const teBewarenNu = nietOpgeslagen(laatsteWijziging(sleutel), gesynct)
      setTeBewaren(teBewarenNu)
      const g = await haalGreep(sleutel)
      setGreep(g)
      if (!g) return setAuto('uit')
      if (!(await magSchrijven(g))) {
        setAuto('toestemming')
        if (await magLezen(g)) {
          const gemaakt = gemaaktVan(await (await g.getFile()).text().catch(() => ''))
          setNieuwer(bestandNieuwer(gemaakt, gesynct) ? gemaakt : null)
        }
        return
      }
      setAuto('aan')
      const tekstBestand = await (await g.getFile()).text().catch(() => '')
      const gemaakt = gemaaktVan(tekstBestand)
      const nieuwerNu = bestandNieuwer(gemaakt, gesynct)
      setNieuwer(nieuwerNu ? gemaakt : null)
      const actie = autoActie({ teBewaren: teBewarenNu, nieuwer: nieuwerNu, ophalenMag })
      setConflict(actie === 'conflict')
      if (actie === 'ophalen') {
        // Enkel bij het openen of terugkeren naar de app: niet midden in het werk herladen
        if (DemoStore.terugzetten(tekstBestand, sleutel) === null) {
          zetGesynct(sleutel, gemaakt!)
          location.reload()
        }
      } else if (actie === 'opslaan') {
        const tekst = DemoStore.backupUitOpslag(sleutel)
        if (!tekst) return
        await schrijf(g, tekst)
        zetGesynct(sleutel, gemaaktVan(tekst)!)
        setTeBewaren(false)
      }
    },
    [sleutel],
  )

  useEffect(() => {
    let bezigMet = false
    const eenKeer = (ophalenMag: boolean) => async () => {
      if (bezigMet || document.visibilityState !== 'visible') return
      bezigMet = true
      try {
        await kijk(ophalenMag)
      } catch {
        // bestand tijdelijk niet bereikbaar (bv. OneDrive synchroniseert): volgende keer opnieuw
      } finally {
        bezigMet = false
      }
    }
    const bijOpenen = eenKeer(true)
    const tussendoor = eenKeer(false)
    const eerst = window.setTimeout(() => void bijOpenen(), 0)
    const t = window.setInterval(() => void tussendoor(), 5000)
    document.addEventListener('visibilitychange', bijOpenen)
    return () => {
      window.clearTimeout(eerst)
      window.clearInterval(t)
      document.removeEventListener('visibilitychange', bijOpenen)
    }
  }, [kijk])

  async function aanzetten() {
    if (!greep) return
    if (await vraagToegang(greep, 'readwrite')) {
      setMelding(null)
      await kijk(true)
    } else setMelding('Zonder toestemming kan de app niet automatisch synchroniseren.')
  }

  async function opslaan(bevestigd = false) {
    setMelding(null)
    const tekst = DemoStore.backupUitOpslag(sleutel)
    if (!tekst) return setMelding('Er staan nog geen gegevens in de app om op te slaan.')
    const gemaakt = gemaaktVan(tekst)!
    // Nieuw toestel: niet per ongeluk de gegevens van de anderen overschrijven met een (bijna) lege omgeving
    if (!leesGesynct(sleutel) && !bevestigd) return setBevestig(true)
    setBevestig(false)
    setBezig(true)
    try {
      let g = greep
      if (g) {
        if (!(await vraagToegang(g, 'readwrite'))) return setMelding('Geen toestemming om het bestand te wijzigen.')
        const inBestand = gemaaktVan(await (await g.getFile()).text().catch(() => ''))
        if (
          bestandNieuwer(inBestand, leesGesynct(sleutel)) &&
          !window.confirm(`In de gedeelde map staan nieuwere gegevens (opgeslagen ${tijd(inBestand!)}), van een ander toestel of iemand anders. Toch overschrijven? Haal ze anders eerst op.`)
        )
          return
      } else if (venster.showSaveFilePicker) {
        g = (await venster.showSaveFilePicker({ suggestedName: DEEL_NAAM, types: TYPES })) as Bestandsgreep
        await bewaarGreep(sleutel, g).catch(() => {})
      }
      const bestand = new File([tekst], DEEL_NAAM, { type: 'application/json' })
      if (g) {
        await schrijf(g, tekst)
        setConflict(false)
        setMelding(`Opgeslagen in ${g.name}. Vanaf nu synchroniseert de app automatisch.`)
      } else if (navigator.canShare?.({ files: [bestand] })) {
        // iPhone en iPad: kies "Bewaar in Bestanden" en dan de map in OneDrive of SharePoint
        await navigator.share({ files: [bestand] })
        setMelding('Kies "Bewaar in Bestanden" en de gedeelde map. Vervang het bestaande bestand.')
      } else {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(bestand)
        a.download = DEEL_NAAM
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
        setMelding(`${DEEL_NAAM} is gedownload. Zet het in de gedeelde map (vervang het bestaande bestand).`)
      }
      zetGesynct(sleutel, gemaakt)
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setMelding(`Opslaan lukte niet: ${(e as Error).message}`)
    } finally {
      setBezig(false)
      void kijk()
    }
  }

  async function terugzetten(tekst: string) {
    const gesynct = leesGesynct(sleutel)
    const gemaakt = gemaaktVan(tekst)
    if (nietOpgeslagen(laatsteWijziging(sleutel), gesynct) && !window.confirm('Op dit toestel zijn er wijzigingen die nog niet in de gedeelde map staan. Ze gaan verloren als je ophaalt. Toch ophalen?'))
      return
    if (gemaakt && gesynct && gemaakt < gesynct.gemaakt && !window.confirm(`Dit bestand (${tijd(gemaakt)}) is ouder dan wat je laatst uitwisselde (${tijd(gesynct.gemaakt)}). Toch ophalen?`))
      return
    const fout = DemoStore.terugzetten(tekst, sleutel)
    if (fout) return setMelding(fout)
    zetGesynct(sleutel, gemaakt ?? new Date().toISOString())
    location.reload()
  }

  async function ophalen() {
    setMelding(null)
    setBezig(true)
    try {
      let g = greep
      if (g) {
        if (!(await vraagToegang(g, 'read'))) return setMelding('Geen toestemming om het bestand te lezen.')
      } else if (venster.showOpenFilePicker) {
        ;[g] = (await venster.showOpenFilePicker({ types: TYPES, multiple: false })) as Bestandsgreep[]
        await bewaarGreep(sleutel, g).catch(() => {})
      }
      if (g) await terugzetten(await (await g.getFile()).text())
      else document.getElementById('gedeelde-map-bestand')?.click()
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setMelding(`Ophalen lukte niet: ${(e as Error).message}`)
    } finally {
      setBezig(false)
    }
  }

  const aandacht = auto === 'aan' ? conflict : auto === 'toestemming' || teBewaren || Boolean(nieuwer)
  const nooit = !leesGesynct(sleutel)
  const knopTekst = conflict ? 'Conflict' : auto === 'toestemming' ? 'Synchroniseren' : nieuwer ? 'Nieuwere gegevens' : nooit ? 'Nog niet gedeeld' : 'Niet opgeslagen'
  return (
    <div className="niet-afdrukken fixed bottom-20 right-3 z-40 flex flex-col items-end gap-2 md:bottom-4" style={{ marginBottom: 'env(safe-area-inset-bottom)' }}>
      {open && (
        <section aria-label="Gedeelde map" className="w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-rand bg-kaart p-4 text-sm shadow-xl">
          <h2 className="mb-1 font-semibold">Gedeelde map</h2>
          <p className="mb-3 text-xs text-gedempt">
            Zo zijn de gegevens op elk toestel gelijk: sla ze op in het bestand <code>{DEEL_NAAM}</code> in de gedeelde map (bv. in SharePoint) en haal ze op een ander toestel
            op. Wie het laatst opslaat, overschrijft de rest: haal dus eerst op voor je begint.
          </p>
          {auto === 'aan' && !conflict && (
            <p className="mb-2 rounded-lg bg-[#E3F4E8] p-2 text-xs">Automatisch: de app haalt nieuwere gegevens op bij het openen en slaat je wijzigingen meteen op in {greep?.name}.</p>
          )}
          {auto === 'toestemming' && (
            <div className="mb-2 rounded-lg bg-[#FFF4CC] p-2 text-xs">
              <p className="mb-2">De browser vraagt opnieuw toestemming om {greep?.name} te gebruiken. Kies daarna best <em>Toestaan bij elk bezoek</em>.</p>
              <button type="button" onClick={() => void aanzetten()} className="rounded-lg bg-inkt px-3 py-1.5 font-semibold text-white">
                Automatisch synchroniseren
              </button>
            </div>
          )}
          {conflict && (
            <p className="mb-2 rounded-lg bg-[#FDE2E2] p-2 text-xs">
              Iemand anders sloeg nieuwere gegevens op terwijl je hier wijzigingen had. Kies zelf: <strong>Ophalen</strong> (jouw wijzigingen gaan verloren) of <strong>Opslaan</strong> (hun wijzigingen gaan verloren).
            </p>
          )}
          {auto !== 'aan' && nieuwer && <p className="mb-2 rounded-lg bg-[#FFF4CC] p-2 text-xs">In de gedeelde map staan nieuwere gegevens (opgeslagen {tijd(nieuwer)}).</p>}
          {nooit && (
            <p className="mb-2 rounded-lg bg-[#FFF4CC] p-2 text-xs">
              Dit toestel wisselde nog niets uit. Staan je gegevens al in de gedeelde map (van een ander toestel)? Kies dan eerst <strong>Ophalen</strong>. Is dit het eerste toestel, kies dan <strong>Opslaan</strong>.
            </p>
          )}
          {!nooit && auto !== 'aan' && teBewaren && <p className="mb-2 rounded-lg bg-[#FDE2E2] p-2 text-xs">Er zijn wijzigingen op dit toestel die nog niet in de gedeelde map staan.</p>}
          <p className="mb-3 text-xs text-gedempt">
            {(() => {
              const g = leesGesynct(sleutel)
              return g ? `Laatst uitgewisseld: ${tijd(g.op)} (bestand van ${tijd(g.gemaakt)}).` : 'Nog niets uitgewisseld op dit toestel.'
            })()}
            {greep && ` Bestand: ${greep.name}.`}
          </p>
          {bevestig && (
            <div role="alertdialog" aria-label="Toch opslaan?" className="mb-3 rounded-lg border border-rood/40 bg-[#FDE2E2] p-2 text-xs">
              <p className="mb-2">
                Dit toestel haalde nog nooit gegevens op uit de gedeelde map. Staat daar al <code>{DEEL_NAAM}</code> van een ander toestel, dan overschrijf je die met wat hier staat: kies dan
                eerst <strong>Ophalen</strong>. Is dit het eerste toestel, kies dan <strong>Ja, opslaan</strong>.
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setBevestig(false)} className="flex-1 rounded-lg border border-rand bg-kaart px-2 py-1.5 font-semibold">Annuleren</button>
                <button type="button" disabled={bezig} onClick={() => void opslaan(true)} className="flex-1 rounded-lg bg-rood px-2 py-1.5 font-semibold text-white">Ja, opslaan</button>
              </div>
            </div>
          )}
          <div className="flex gap-2">
            <button type="button" disabled={bezig} onClick={() => void ophalen()} className="flex-1 rounded-xl border border-rand px-3 py-2 font-semibold">
              Ophalen
            </button>
            <button type="button" disabled={bezig} onClick={() => void opslaan()} className="flex-1 rounded-xl bg-rood px-3 py-2 font-semibold text-white">
              Opslaan
            </button>
          </div>
          <input
            id="gedeelde-map-bestand"
            type="file"
            accept=".json,application/json"
            aria-label="Bestand uit de gedeelde map"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) await terugzetten(await f.text())
            }}
          />
          {greep && (
            <button
              type="button"
              className="mt-2 text-xs text-gedempt underline"
              onClick={async () => {
                await vergeetGreep(sleutel)
                setGreep(null)
                setNieuwer(null)
              }}
            >
              Ander bestand kiezen
            </button>
          )}
          {melding && <p role="status" className="mt-2 text-xs">{melding}</p>}
        </section>
      )}
      <button
        type="button"
        aria-expanded={open}
        aria-label={aandacht ? 'Gedeelde map (actie nodig)' : 'Gedeelde map'}
        onClick={() => setOpen((o) => !o)}
        title="Gedeelde map"
        className={`flex h-9 items-center justify-center gap-1.5 rounded-full text-xs font-semibold shadow-lg ${aandacht ? 'bg-[#FFD100] px-3 text-inkt' : 'w-9 border border-rand bg-kaart text-inkt opacity-80'}`}
      >
        <span aria-hidden>⇅</span>
        {aandacht && knopTekst}
      </button>
    </div>
  )
}
