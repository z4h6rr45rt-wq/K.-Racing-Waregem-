// POP/PAP-templates: de club maakt templates waarmee trainers een nieuwe fiche starten.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map } from '../../data/repo'
import { RUBRIEKEN, RUBRIEK_NAAM } from '../../data/evaluaties'
import { APP_SJABLONEN, isAppSjabloon, leesSjabloonDoelen, type IopSjabloon, type SjabloonDoel } from '../../data/iop'
import { hoofdletter } from '../../data/tekst'
import { useSjabloonRecht } from './sjabloonRecht'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, datumNl, useActie, useLaden, vandaag } from '../../ui'
import { SjablonenBeheer } from '../Sjablonen'
import { POP_VELDEN, popVeldnamen, popWaarden } from '../../data/sjabloonvelden'

const leegDoel = (): SjabloonDoel => ({ titel: '', rubriek: 'techniek', toelichting: '', acties: '', weken: 8 })

export function IopSjablonen() {
  const s = useSessie()
  const recht = useSjabloonRecht()
  const actie = useActie()
  const { data, fout, herlaad } = useLaden(() => s.repo.lijst('iopSjablonen', map.iopSjabloon).catch(() => []), [s])
  const [bewerk, setBewerk] = useState<IopSjabloon | null>(null)
  const leeftijd = (id: string) => s.leeftijden.find((l) => l.id === id)?.code ?? ''

  function opslaan(x: IopSjabloon) {
    void actie.voer(async () => {
      const titel = x.titel.trim()
      if (!titel) throw new Error('Geef de template een naam.')
      const doelen = leesSjabloonDoelen(JSON.stringify(x.doelen))
      if (!doelen.length) throw new Error('Geef minstens één doel een titel.')
      const velden = { Title: titel, Omschrijving: x.omschrijving.trim(), LeeftijdId: x.leeftijdId, Doelen: JSON.stringify(doelen), Afspraken: x.afspraken.trim() }
      if (x.id) await s.repo.wijzig('iopSjablonen', x.id, velden)
      else await s.repo.maak('iopSjablonen', { ...velden, Door: s.email })
      setBewerk(null)
      herlaad()
      return `Template "${titel}" opgeslagen.`
    })
  }
  function verwijderen(x: IopSjabloon) {
    if (!window.confirm(`Template "${x.titel}" verwijderen? Fiches die ermee gestart zijn, blijven zoals ze zijn.`)) return
    void actie.voer(async () => {
      await s.repo.verwijder('iopSjablonen', x.id)
      setBewerk(null)
      herlaad()
      return `Template "${x.titel}" verwijderd.`
    })
  }

  return (
    <Vereist ok={s.heeftErgens('iop')}>
      <Link to="/iop" className="text-sm text-gedempt hover:text-rood">← POP/PAP</Link>
      <PaginaKop titel="POP/PAP-templates" uitleg="Een eerste aanzet voor een nieuwe POP/PAP-fiche: doelen met wat we willen zien, de aanpak en het aantal weken tot de deadline. De trainer kiest een template bij Nieuwe POP/PAP-fiche en werkt verder op de fiche van de speler. Een template bevat geen spelersgegevens." />
      <Melding ok={actie.ok} fout={actie.fout} />
      {bewerk ? (
        <Bewerker key={bewerk.id || 'nieuw'} start={bewerk} bezig={actie.bezig} opslaan={opslaan} annuleren={() => setBewerk(null)} />
      ) : (
        recht.maken && (
          <div className="mb-4 flex flex-wrap gap-2">
            <Knop onClick={() => setBewerk({ id: '', titel: '', omschrijving: '', leeftijdId: '', doelen: [leegDoel(), leegDoel()], afspraken: '', door: s.email })}>Nieuwe template</Knop>
          </div>
        )
      )}
      {fout ? (
        <p className="text-sm text-rood">{fout}</p>
      ) : !data ? (
        <Laden />
      ) : (
        <div className="grid gap-4 md:grid-cols-2" aria-label="Templates">
          {[...APP_SJABLONEN, ...[...data].sort((a, b) => a.titel.localeCompare(b.titel))].map((x) => (
            <Kaart key={x.id} aria-label={`Template ${x.titel}`}>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold">{x.titel}</h2>
                <Badge>{x.leeftijdId ? leeftijd(x.leeftijdId) || 'leeftijd' : 'alle leeftijden'}</Badge>
                {isAppSjabloon(x.id) && <Badge>van de app</Badge>}
              </div>
              {x.omschrijving && <p className="mt-1 text-sm text-gedempt">{x.omschrijving}</p>}
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
                {x.doelen.map((d, i) => (
                  <li key={i}>
                    <b>{d.titel}</b> ({RUBRIEK_NAAM[d.rubriek]}{d.weken ? `, ${d.weken} weken` : ''}){d.toelichting && `: ${d.toelichting}`}
                    {d.acties && <span className="block text-gedempt">Aanpak: {d.acties}</span>}
                  </li>
                ))}
              </ol>
              {x.afspraken && <p className="mt-2 text-sm"><i>Afspraken:</i> {x.afspraken}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                {recht.maken && (
                  <Knop variant="secundair" aria-label={`Kopie maken van ${x.titel}`} onClick={() => setBewerk({ ...x, id: '', titel: `${isAppSjabloon(x.id) ? 'Eigen template' : x.titel} (kopie)`, door: s.email })}>Kopie maken</Knop>
                )}
                {recht.beheren(x) && (
                  <>
                    <Knop variant="secundair" aria-label={`${x.titel} wijzigen`} onClick={() => setBewerk(x)}>Wijzigen</Knop>
                    <Knop variant="stil" aria-label={`${x.titel} verwijderen`} onClick={() => verwijderen(x)}>Verwijderen</Knop>
                  </>
                )}
              </div>
            </Kaart>
          ))}
        </div>
      )}
      {(s.heeftErgens('iop', 'V') || s.superAdmin) && (
        <div className="mt-6">
          <SjablonenBeheer doel="pop" velden={POP_VELDEN} veldnamen={popVeldnamen}
            leeg={() => popWaarden(null, { speler: '', team: '', seizoen: s.actiefSeizoen?.naam ?? '', datum: datumNl, naam: (x) => x, vandaag: vandaag(), opvolging: false })} />
        </div>
      )}
    </Vereist>
  )
}

function Bewerker({ start, bezig, opslaan, annuleren }: { start: IopSjabloon; bezig: boolean; opslaan: (x: IopSjabloon) => void; annuleren: () => void }) {
  const s = useSessie()
  const [x, setX] = useState(start)
  const zetDoel = (i: number, v: Partial<SjabloonDoel>) => setX({ ...x, doelen: x.doelen.map((d, k) => (k === i ? { ...d, ...v } : d)) })
  return (
    <Kaart className="mb-4" aria-label="Template bewerken">
      <h2 className="mb-3 text-lg font-bold">{start.id ? 'Template wijzigen' : 'Nieuwe template'}</h2>
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_200px]">
        <div>
          <label className="label" htmlFor="t-titel">Naam van de template</label>
          <input id="t-titel" className="veld" value={x.titel} onChange={(e) => setX({ ...x, titel: e.target.value })} placeholder="bv. Middenvelder U12" />
        </div>
        <div>
          <label className="label" htmlFor="t-leeftijd">Leeftijd</label>
          <select id="t-leeftijd" className="veld" value={x.leeftijdId} onChange={(e) => setX({ ...x, leeftijdId: e.target.value })}>
            <option value="">Alle leeftijden</option>
            {s.leeftijden.map((l) => <option key={l.id} value={l.id}>{hoofdletter(String(l.code))}</option>)}
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="label" htmlFor="t-omschrijving">Omschrijving (voor wie, wanneer gebruiken)</label>
          <input id="t-omschrijving" className="veld" value={x.omschrijving} onChange={(e) => setX({ ...x, omschrijving: e.target.value })} />
        </div>
      </div>
      <h3 className="mt-4 mb-2 font-semibold">Doelen</h3>
      <div className="space-y-3">
        {x.doelen.map((d, i) => (
          <fieldset key={i} aria-label={`Templatedoel ${i + 1}`} className="rounded-xl border border-rand p-3">
            <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_160px_110px_auto]">
              <input aria-label={`Templatedoel ${i + 1} titel`} className="veld font-semibold" placeholder="Wat moet de speler bereiken?" value={d.titel} onChange={(e) => zetDoel(i, { titel: e.target.value })} />
              <select aria-label={`Templatedoel ${i + 1} rubriek`} className="veld" value={d.rubriek} onChange={(e) => zetDoel(i, { rubriek: e.target.value as SjabloonDoel['rubriek'] })}>
                {RUBRIEKEN.map((rb) => <option key={rb} value={rb}>{hoofdletter(String(RUBRIEK_NAAM[rb]))}</option>)}
              </select>
              <input aria-label={`Templatedoel ${i + 1} weken`} title="Aantal weken tot de deadline (0 = geen deadline)" type="number" min={0} max={104} className="veld" value={d.weken} onChange={(e) => zetDoel(i, { weken: Number(e.target.value) || 0 })} />
              <Knop variant="stil" aria-label={`Templatedoel ${i + 1} verwijderen`} onClick={() => setX({ ...x, doelen: x.doelen.filter((_, k) => k !== i) })}>×</Knop>
              <input aria-label={`Templatedoel ${i + 1} toelichting`} className="veld md:col-span-4" placeholder="Wat willen we zien?" value={d.toelichting} onChange={(e) => zetDoel(i, { toelichting: e.target.value })} />
              <textarea aria-label={`Templatedoel ${i + 1} acties`} rows={2} className="veld md:col-span-4" placeholder="Hoe werken we eraan? (training, thuis, extra sessie)" value={d.acties} onChange={(e) => zetDoel(i, { acties: e.target.value })} />
            </div>
          </fieldset>
        ))}
      </div>
      <p className="mt-1 text-xs text-gedempt">Het getal naast de rubriek is het aantal weken tot de deadline, gerekend vanaf de dag dat de fiche aangemaakt wordt (0 = geen deadline).</p>
      <Knop variant="secundair" className="mt-2" onClick={() => setX({ ...x, doelen: [...x.doelen, leegDoel()] })}>Templatedoel toevoegen</Knop>
      <label className="label mt-4" htmlFor="t-afspraken">Afspraken met speler en ouders (voorbeeld)</label>
      <textarea id="t-afspraken" rows={2} className="veld" value={x.afspraken} onChange={(e) => setX({ ...x, afspraken: e.target.value })} />
      <div className="mt-4 flex flex-wrap gap-2">
        <Knop disabled={bezig} onClick={() => opslaan(x)}>Template opslaan</Knop>
        <Knop variant="secundair" onClick={annuleren}>Annuleren</Knop>
      </div>
    </Kaart>
  )
}
