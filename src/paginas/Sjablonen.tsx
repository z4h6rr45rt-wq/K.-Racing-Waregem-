// Word-sjablonen van de club: opladen, controleren en gebruiken om een evaluatie als Word-bestand te maken.
// Het sjabloon (met de teksten, het logo en de opmaak van de club) staat in de gegevens, niet in de code.

import { useState } from 'react'
import { useSessie } from '../sessie'
import { map } from '../data/repo'
import {
  DOEL_NAAM,
  SJABLOON_MAX_BYTES,
  docxBlob,
  naarDataUrl,
  onbekendeVelden,
  uitDataUrl,
  veiligeNaam,
  veldenIn,
  vulSjabloon,
  type Doel,
  type Sjabloon,
  type VeldUitleg,
  type Waarden,
} from '../data/wordsjabloon'
import { bewaarOpToestel, haalVanToestel, isLokaleVideo } from '../data/media'
import { Badge, Kaart, Knop, Melding, useActie, useLaden } from '../ui'

/** Een sjabloon op dit toestel (proefomgeving) of in de gegevens van de club */
async function bytesVan(sj: Sjabloon): Promise<Uint8Array> {
  if (!isLokaleVideo(sj.bestand)) return uitDataUrl(sj.bestand)
  const b = await haalVanToestel(sj.bestand)
  if (!b) throw new Error(`Het sjabloon "${sj.naam}" staat op een ander toestel. Laad het hier opnieuw op (Word-sjablonen).`)
  return new Uint8Array(await b.arrayBuffer())
}

const laadSjablonen = (s: ReturnType<typeof useSessie>) => s.repo.lijst('sjablonen', map.sjabloon).catch(() => [] as Sjabloon[])

function bewaarBestand(bytes: Uint8Array, naam: string) {
  const url = URL.createObjectURL(docxBlob(bytes))
  const a = document.createElement('a')
  a.href = url
  a.download = `${veiligeNaam(naam)}.docx`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Sjabloon invullen en downloaden */
async function maakWord(sj: Sjabloon, waarden: Waarden, naam: string) {
  bewaarBestand(vulSjabloon(await bytesVan(sj), waarden), naam)
}

/** Knoppen om een evaluatie als Word-bestand te maken met de sjablonen van de club */
export function WordKnoppen({ sjablonen, waarden, naam }: { sjablonen: Sjabloon[]; waarden: () => Waarden; naam: string }) {
  const [fout, setFout] = useState<string | null>(null)
  if (!sjablonen.length) return null
  return (
    <>
      {sjablonen.map((sj) => (
        <Knop key={sj.id} variant="secundair" onClick={() => {
          setFout(null)
          maakWord(sj, waarden(), `${naam} - ${sj.naam}`).catch((e: unknown) => setFout(e instanceof Error ? e.message : String(e)))
        }}>Word: {sj.naam}</Knop>
      ))}
      {fout && <span role="alert" className="text-sm text-rood">{fout}</span>}
    </>
  )
}

type Props = {
  doel: Doel
  /** Gekende veldnamen (voor de controle), per formulier bij spelersevaluaties */
  veldnamen: (formulierId: string) => string[]
  velden: VeldUitleg[]
  /** Waarden voor een leeg formulier */
  leeg: (formulierId: string) => Waarden
  formulieren?: { id: string; naam: string }[]
}

/** Beheer van de Word-sjablonen voor één soort evaluatie */
export function SjablonenBeheer({ doel, veldnamen, velden, leeg, formulieren }: Props) {
  const s = useSessie()
  const actie = useActie()
  const { data: alle, herlaad } = useLaden(() => laadSjablonen(s), [s])
  const [naam, setNaam] = useState('')
  const [formulierId, setFormulierId] = useState('')
  const [bestand, setBestand] = useState<File | null>(null)
  const [sleutel, setSleutel] = useState(0)
  const lijst = (alle ?? []).filter((x) => x.doel === doel).sort((a, b) => a.naam.localeCompare(b.naam))
  const formNaam = (id: string) => formulieren?.find((f) => f.id === id)?.naam ?? 'onbekend formulier'

  function opladen() {
    void actie.voer(async () => {
      if (!naam.trim()) throw new Error('Geef het sjabloon een naam.')
      if (!bestand) throw new Error('Kies een Word-bestand (.docx).')
      if (!/\.docx$/i.test(bestand.name)) throw new Error('Kies een Word-bestand (.docx). Een ouder .doc-bestand eerst in Word bewaren als .docx.')
      if (bestand.size > SJABLOON_MAX_BYTES) throw new Error(`Het bestand is te groot (${Math.round(bestand.size / 1000)} kB, max. ${SJABLOON_MAX_BYTES / 1000} kB). Verklein de afbeeldingen in Word.`)
      const bytes = new Uint8Array(await bestand.arrayBuffer())
      const gevonden = veldenIn(bytes)
      // Proefomgeving: de gegevens staan in de browser (enkele MB). Het sjabloon blijft dan apart op dit toestel.
      const opToestel = s.repo.store.soort === 'demo'
      const inhoud = opToestel ? await bewaarOpToestel(docxBlob(bytes)) : naarDataUrl(bytes)
      await s.repo.maak('sjablonen', { Title: naam.trim(), Doel: doel, FormulierId: formulierId, Bestandsnaam: bestand.name, Bestand: inhoud, Actief: true, Door: s.email })
      setNaam('')
      setBestand(null)
      setSleutel((k) => k + 1)
      herlaad()
      const onbekend = onbekendeVelden(gevonden, veldnamen(formulierId))
      if (!gevonden.length) return 'Sjabloon opgeladen, maar er staan nog geen velden in (zoals {trainer}). Zonder velden blijft het document leeg.'
      return `Sjabloon opgeladen met ${gevonden.length} velden.${onbekend.length ? ` Deze velden kent de app niet en blijven staan: ${onbekend.map((v) => `{${v}}`).join(', ')}.` : ''}`
    })
  }

  return (
    <Kaart aria-label="Word-sjablonen">
      <h2 className="mb-1 text-lg font-bold">Word-sjablonen</h2>
      <p className="mb-3 text-sm text-gedempt">
        Laad een eigen Word-bestand (.docx) op, met de opmaak, het logo en de teksten van de club. Zet op de plaats waar een gegeven moet komen een veld tussen accolades, bv. <code>{'{trainer}'}</code>. De app vult de velden in en maakt een nieuw Word-bestand; de rest van het document blijft zoals het is. Een PDF maak je daarna in Word (Opslaan als PDF).
      </p>
      <Melding ok={actie.ok} fout={actie.fout} />
      {lijst.length > 0 && (
        <ul className="mb-4 divide-y divide-rand rounded-xl border border-rand" aria-label="Sjablonen">
          {lijst.map((sj) => (
            <li key={sj.id} className="flex flex-wrap items-center gap-2 p-3 text-sm">
              <span className="font-semibold">{sj.naam}</span>
              <span className="text-gedempt">{sj.bestandsnaam}</span>
              {formulieren && <Badge>{sj.formulierId ? formNaam(sj.formulierId) : 'alle formulieren'}</Badge>}
              {!sj.actief && <Badge>niet actief</Badge>}
              {isLokaleVideo(sj.bestand) && <Badge kleur="geel">enkel op het toestel waar het opgeladen werd</Badge>}
              <span className="ml-auto flex flex-wrap gap-2">
                <Knop variant="secundair" onClick={() => void actie.voer(async () => {
                  await maakWord(sj, leeg(sj.formulierId), `${DOEL_NAAM[doel]} - leeg - ${sj.naam}`)
                  return 'Leeg formulier gemaakt.'
                })}>Leeg formulier (Word)</Knop>
                <Knop variant="stil" onClick={() => void actie.voer(async () => {
                  const g = veldenIn(await bytesVan(sj))
                  const o = onbekendeVelden(g, veldnamen(sj.formulierId))
                  return g.length ? `Velden in "${sj.naam}": ${g.map((v) => `{${v}}`).join(', ')}.${o.length ? ` Onbekend: ${o.map((v) => `{${v}}`).join(', ')}.` : ' Alle velden zijn gekend.'}` : `Er staan geen velden in "${sj.naam}".`
                })}>Velden nakijken</Knop>
                <Knop variant="stil" disabled={actie.bezig} onClick={() => void actie.voer(async () => {
                  await s.repo.wijzig('sjablonen', sj.id, { Actief: !sj.actief })
                  herlaad()
                  return sj.actief ? 'Sjabloon niet meer actief.' : 'Sjabloon weer actief.'
                })}>{sj.actief ? 'Uitschakelen' : 'Inschakelen'}</Knop>
                <Knop variant="gevaar" disabled={actie.bezig} onClick={() => {
                  if (!window.confirm(`Sjabloon "${sj.naam}" verwijderen? Wat al ingevuld is (evaluaties, POP/PAP), blijft bestaan.`)) return
                  void actie.voer(async () => {
                    await s.repo.verwijder('sjablonen', sj.id, sj.naam)
                    herlaad()
                    return 'Sjabloon verwijderd.'
                  })
                }}>Verwijderen</Knop>
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor={`sj-naam-${doel}`}>Naam van het sjabloon</label>
          <input id={`sj-naam-${doel}`} className="veld" value={naam} onChange={(e) => setNaam(e.target.value)} />
        </div>
        {formulieren && (
          <div>
            <label className="label" htmlFor={`sj-form-${doel}`}>Voor formulier</label>
            <select id={`sj-form-${doel}`} className="veld" value={formulierId} onChange={(e) => setFormulierId(e.target.value)}>
              <option value="">Alle formulieren</option>
              {formulieren.map((f) => <option key={f.id} value={f.id}>{f.naam}</option>)}
            </select>
          </div>
        )}
        <div>
          <label className="label" htmlFor={`sj-bestand-${doel}`}>Word-bestand (.docx)</label>
          <input key={sleutel} id={`sj-bestand-${doel}`} type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="veld" onChange={(e) => setBestand(e.target.files?.[0] ?? null)} />
        </div>
      </div>
      <Knop className="mt-3" disabled={actie.bezig} onClick={opladen}>Sjabloon opladen</Knop>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-semibold">Welke velden kan ik gebruiken?</summary>
        <p className="mt-2 text-gedempt">Typ het veld met accolades in een cel of alinea. Een tabelrij met <code>{'{#lijst}'}</code> … <code>{'{/lijst}'}</code> wordt herhaald voor elk element. Een veld dat de app niet kent, blijft gewoon staan.</p>
        <table className="tabel mt-2">
          <thead><tr><th>Veld</th><th>Wat komt er</th></tr></thead>
          <tbody>
            {velden.map((v) => <tr key={v.veld}><td><code>{`{${v.veld}}`}</code></td><td>{v.uitleg}</td></tr>)}
          </tbody>
        </table>
      </details>
    </Kaart>
  )
}
