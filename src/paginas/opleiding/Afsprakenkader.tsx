import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map } from '../../data/repo'
import { carrouselTekst, leesKaderImport, perThema, type Kader, type KaderImport, type KaderLeeftijd } from '../../data/kader'
import { FASEN } from '../../data/training'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, useActie, useLaden } from '../../ui'
import { opleidingRechten } from './Leerlijnen'

const OPBOUW_NAAM = { carrousel: 'Carrousel', onderdelen: 'Per onderdeel' } as const
const zelfde = (a: KaderLeeftijd, b: KaderLeeftijd) =>
  (['titel', 'spelvorm', 'training', 'wedstrijd', 'opvolging', 'accent', 'opbouw', 'groepen', 'wissel'] as const).every((k) => a[k] === b[k])

/** Afsprakenkader van één leeftijd (of een reeks leeftijden met dezelfde afspraken) */
export function KaderKaart({ k, codes, compact }: { k: KaderLeeftijd; codes: string; compact?: boolean }) {
  const rij = (label: string, w: string) =>
    w && (
      <div>
        <dt className="text-xs font-semibold tracking-wide text-gedempt uppercase">{label}</dt>
        <dd className="text-sm whitespace-pre-line">{w}</dd>
      </div>
    )
  const carrousel = carrouselTekst(k)
  return (
    <section aria-label={`Afsprakenkader ${codes}`} className="flex flex-col gap-2 rounded-md border border-rand p-3">
      <h3 className="flex flex-wrap items-center gap-2 font-semibold">
        {codes}
        {k.titel && <span className="font-normal text-gedempt">{k.titel}</span>}
        {k.spelvorm && <Badge>{k.spelvorm}</Badge>}
        {k.opbouw && <Badge kleur={k.opbouw === 'carrousel' ? 'geel' : 'grijs'}>{OPBOUW_NAAM[k.opbouw]}{k.opbouw === 'carrousel' && carrousel ? `: ${carrousel}` : ''}</Badge>}
      </h3>
      <dl className={compact ? 'grid gap-2 sm:grid-cols-2 lg:grid-cols-4' : 'space-y-2'}>
        {rij('Training', k.training)}
        {rij('Wedstrijd', k.wedstrijd)}
        {rij('Spelersopvolging', k.opvolging)}
        {rij('Accent', k.accent)}
      </dl>
    </section>
  )
}

export function Afsprakenkader() {
  const s = useSessie()
  const r = opleidingRechten(s)
  const { data, fout, herlaad } = useLaden(() => s.repo.lijst('afsprakenkader', map.kader), [s])
  const [importeren, setImporteren] = useState(false)
  const [melding, setMelding] = useState<string | null>(null)
  const magImporteren = r.aanmaken && r.wijzigen
  const leeftijden = [...s.leeftijden].sort((a, b) => a.volgorde - b.volgorde)

  // Opeenvolgende leeftijden met dezelfde afspraken samen tonen (bv. U8-U9)
  const groepen: { codes: string[]; k: Kader }[] = []
  for (const l of leeftijden) {
    const k = data?.find((x) => x.leeftijdId === l.id)
    if (!k) continue
    const vorige = groepen.at(-1)
    if (vorige && zelfde(vorige.k, k) && leeftijden.indexOf(l) === leeftijden.findIndex((x) => x.code === vorige.codes.at(-1)) + 1) vorige.codes.push(l.code)
    else groepen.push({ codes: [l.code], k })
  }
  const afspraken = perThema(data?.find((x) => !x.leeftijdId)?.afspraken ?? [])

  return (
    <Vereist ok={r.zien}>
      <PaginaKop titel="Afsprakenkader" uitleg="De afspraken van de sportieve werking: per leeftijd, en voor de hele club.">
        <Link to="/opleiding"><Knop variant="secundair">Leerlijnen</Knop></Link>
        <Link to="/opleiding/jaarplannen"><Knop variant="secundair">Jaarplannen</Knop></Link>
        {magImporteren && <Knop variant={importeren ? 'stil' : 'primair'} onClick={() => setImporteren(!importeren)}>{importeren ? 'Import sluiten' : 'Afsprakenkader importeren'}</Knop>}
      </PaginaKop>
      <Melding ok={melding} />
      {importeren && data && (
        <KaderImportKaart
          bestaand={data}
          klaar={(m) => {
            setImporteren(false)
            setMelding(m)
            herlaad()
          }}
        />
      )}
      {fout && <p className="text-sm text-rood">{fout}</p>}
      {!data && !fout && <Laden />}
      {data && !groepen.length && !afspraken.length && (
        <Kaart>
          <p className="text-sm text-gedempt">
            Nog geen afsprakenkader. {magImporteren ? 'Importeer het Excel-bestand van de club met de knop hierboven.' : 'De sportieve cel importeert het.'}
          </p>
        </Kaart>
      )}
      {groepen.length > 0 && (
        <Kaart className="mb-4" aria-label="Afspraken per leeftijd">
          <h2 className="mb-3 font-semibold">Per leeftijd</h2>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {groepen.map((g) => (
              <KaderKaart key={g.codes.join()} k={g.k} codes={g.codes.length > 1 ? `${g.codes[0]}–${g.codes.at(-1)}` : g.codes[0]} />
            ))}
          </div>
          <p className="mt-3 text-xs text-gedempt">
            De opbouw bepaalt met welke onderdelen een nieuwe trainingsfiche start: carrousel = {Object.values(FASEN).map((f) => f.naam.toLowerCase()).join(', ')}; per onderdeel = leeg. De trainer voegt zelf onderdelen toe (bv. shooting, wedstrijdvorm) en past ze per training aan.
          </p>
        </Kaart>
      )}
      {afspraken.length > 0 && (
        <Kaart aria-label="Clubbrede afspraken">
          <h2 className="mb-3 font-semibold">Clubbrede afspraken</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {afspraken.map((a) => (
              <section key={a.thema} aria-label={a.thema || 'Afspraken'} className="rounded-md border border-rand p-3">
                {a.thema && <h3 className="mb-1 font-semibold">{a.thema}</h3>}
                <ul className="list-disc space-y-1 pl-5 text-sm">
                  {a.punten.map((p, i) => <li key={i}>{p}</li>)}
                </ul>
              </section>
            ))}
          </div>
        </Kaart>
      )}
    </Vereist>
  )
}

function KaderImportKaart({ bestaand, klaar }: { bestaand: Kader[]; klaar: (melding: string) => void }) {
  const s = useSessie()
  const actie = useActie()
  const [gelezen, setGelezen] = useState<(KaderImport & { bestand: string }) | null>(null)

  async function lees(f: File) {
    actie.setFout(null)
    setGelezen(null)
    try {
      const { default: leesXlsx } = await import('read-excel-file/browser')
      const bladen = await leesXlsx(f)
      const uit = leesKaderImport(bladen.map((b) => ({ sheet: b.sheet, data: b.data as unknown[][] })))
      if (uit.fouten.length) throw new Error(uit.fouten[0])
      setGelezen({ bestand: f.name, ...uit })
    } catch (e) {
      actie.setFout(`Bestand kon niet gelezen worden: ${(e as Error).message}`)
    }
  }

  const rijen = [...(gelezen?.perCode ?? new Map<string, KaderLeeftijd>()).entries()].map(([code, k]) => ({ code, k, l: s.leeftijden.find((x) => x.code.toUpperCase() === code) }))
  const onbekend = rijen.filter((x) => !x.l).map((x) => x.code)

  function importeer() {
    if (bestaand.length && !window.confirm('Het bestaande afsprakenkader van deze leeftijden (en de clubbrede afspraken) wordt vervangen door de inhoud van het bestand. Doorgaan?')) return
    void actie.voer(async () => {
      for (const { k, l } of rijen) {
        if (!l) continue
        const velden = {
          Title: k.titel, LeeftijdId: l.id, Spelvorm: k.spelvorm, Training: k.training, Wedstrijd: k.wedstrijd,
          Opvolging: k.opvolging, Accent: k.accent, Opbouw: k.opbouw, Groepen: k.groepen, Wissel: k.wissel, Afspraken: '[]',
        }
        const oud = bestaand.find((x) => x.leeftijdId === l.id)
        if (oud) await s.repo.wijzig('afsprakenkader', oud.id, velden)
        else await s.repo.maak('afsprakenkader', velden)
      }
      if (gelezen!.afspraken.length) {
        const velden = { Title: 'Clubbrede afspraken', LeeftijdId: '', Afspraken: JSON.stringify(gelezen!.afspraken) }
        const oud = bestaand.find((x) => !x.leeftijdId)
        if (oud) await s.repo.wijzig('afsprakenkader', oud.id, velden)
        else await s.repo.maak('afsprakenkader', velden)
      }
      const n = rijen.filter((x) => x.l).length
      const m = `Afsprakenkader geïmporteerd: ${n} leeftijd(en)${gelezen!.afspraken.length ? ` en ${gelezen!.afspraken.length} clubbrede afspraken` : ''}.`
      setGelezen(null)
      klaar(m)
      return m
    })
  }

  return (
    <Kaart className="mb-4">
      <h2 className="mb-1 font-semibold">Afsprakenkader importeren (Excel)</h2>
      <p className="mb-3 text-sm text-gedempt">
        Tabblad <strong>Per leeftijd</strong> (Leeftijd, Titel, Spelvorm, Training, Wedstrijd, Spelersopvolging, Accent, Opbouw, Groepen, Wissel na) en tabblad{' '}
        <strong>Afspraken</strong> (Thema, Afspraak: één rij per punt). Een leeftijd als <em>U8-U9</em> geldt voor beide. Opbouw: <em>carrousel</em> of <em>per onderdeel</em>.
      </p>
      <Melding ok={actie.ok} fout={actie.fout} />
      <label className="label" htmlFor="kader-bestand">Bestand (.xlsx)</label>
      <input id="kader-bestand" type="file" accept=".xlsx" className="veld" onChange={(e) => e.target.files?.[0] && void lees(e.target.files[0])} />
      {gelezen && (
        <div className="mt-4 space-y-3">
          {rijen.length > 0 && (
            <table className="tabel" aria-label="Voorbeeld afsprakenkader">
              <thead><tr><th>Leeftijd</th><th>Titel</th><th>Spelvorm</th><th>Opbouw</th></tr></thead>
              <tbody>
                {rijen.map((x) => (
                  <tr key={x.code} className={x.l ? '' : 'text-gedempt line-through'}>
                    <td>{x.code}</td><td>{x.k.titel}</td><td>{x.k.spelvorm}</td>
                    <td>{x.k.opbouw ? OPBOUW_NAAM[x.k.opbouw] : 'standaard'}{x.k.opbouw === 'carrousel' && carrouselTekst(x.k) ? ` (${carrouselTekst(x.k)})` : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {gelezen.afspraken.length > 0 && <p className="text-sm">{gelezen.afspraken.length} clubbrede afspraken in {perThema(gelezen.afspraken).length} thema's.</p>}
          {[...gelezen.waarschuwingen, ...(onbekend.length ? [`Niet ingerichte leeftijden worden overgeslagen: ${onbekend.join(', ')} (Administration Center → Leeftijden).`] : [])].map((w, i) => (
            <p key={i} className="text-sm text-rood">{w}</p>
          ))}
          <Knop onClick={importeer} disabled={actie.bezig || (!rijen.some((x) => x.l) && !gelezen.afspraken.length)}>Importeren</Knop>
        </div>
      )}
    </Kaart>
  )
}
