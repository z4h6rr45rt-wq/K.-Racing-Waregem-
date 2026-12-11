import { hoofdletter } from '../data/tekst'
import { POSITIES } from '../data/scouting'
import { verborgenVelden, type SpelersFiche } from '../data/spelersfiche'

const opt = <span className="font-normal text-gedempt">(optioneel)</span>
const sectie = 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3'

/**
 * De optionele velden van de spelersfiche, als gewone formuliervelden (met name).
 * Lees ze uit met ficheUitFormulier. `pre` maakt de id's uniek op de pagina.
 */
export function SpelersFicheVelden({ f, pre, uit, seizoenen }: { f: SpelersFiche; pre: string; uit: boolean; seizoenen: string[] }) {
  const id = (k: string) => `${pre}-${k}`
  const tekst = (k: keyof SpelersFiche, label: string, extra: Record<string, unknown> = {}) => (
    <div>
      <label className="label" htmlFor={id(k)}>{label} {opt}</label>
      <input id={id(k)} name={k} defaultValue={String(f[k] ?? '')} disabled={uit} className="veld" {...extra} />
    </div>
  )
  const keuze = (k: keyof SpelersFiche, label: string, opties: readonly string[], namen: Record<string, string> = {}) => (
    <div>
      <label className="label" htmlFor={id(k)}>{label} {opt}</label>
      <select id={id(k)} name={k} defaultValue={String(f[k] ?? '')} disabled={uit} className="veld">
        <option value="">–</option>
        {[...new Set([...opties, String(f[k] ?? '')].filter(Boolean))].map((o) => <option key={o} value={o}>{namen[o] ?? hoofdletter(o)}</option>)}
      </select>
    </div>
  )
  return (
    <div className="space-y-5">
      <fieldset aria-label="Persoonlijk">
        <legend className="mb-2 font-semibold">Persoonlijk</legend>
        <div className={sectie}>
          {keuze('geslacht', 'Man of Vrouw', ['jongen', 'meisje'], { jongen: 'Man', meisje: 'Vrouw' })}
          {tekst('nationaliteit', 'Nationaliteit')}
          {tekst('lidnummer', 'Lidnummer voetbalbond')}
          {tekst('woonplaats', 'Woonplaats (gemeente)')}
        </div>
      </fieldset>
      <fieldset aria-label="Sportief">
        <legend className="mb-2 font-semibold">Sportief</legend>
        <div className={sectie}>
          {keuze('positie', 'Positie', POSITIES)}
          {keuze('positie2', 'Tweede positie', POSITIES)}
          {keuze('positie3', 'Derde positie', POSITIES)}
          {keuze('voet', 'Voet', ['links', 'rechts', 'beide'])}
        </div>
      </fieldset>
      <fieldset aria-label="Contactgegevens">
        <legend className="mb-2 font-semibold">Contactgegevens</legend>
        <div className={sectie}>
          {tekst('contactNaam', 'Naam en voornaam mama of papa')}
          {tekst('contactTelefoon', 'GSM mama of papa', { type: 'tel', inputMode: 'tel' })}
          {tekst('contactEmail', 'E-mailadres mama of papa', { type: 'email', inputMode: 'email' })}
          <div>
            <label className="label" htmlFor={id('toestemming')}>Toestemming gegevens bewaren (datum) {opt}</label>
            <input id={id('toestemming')} name="toestemming" type="date" defaultValue={f.toestemming} disabled={uit} className="veld" />
          </div>
        </div>
      </fieldset>
      {/* Niet meer getoond (adres, school, tweede contact, lengte, gewicht, parcours), wel bewaard bij opslaan */}
      {verborgenVelden(f, seizoenen).map(([naam, waarde]) => <input key={naam} type="hidden" name={naam} defaultValue={waarde} disabled={uit} />)}
      <div>
        <label className="label" htmlFor={id('notitie')}>Notitie {opt}</label>
        <textarea id={id('notitie')} name="notitie" rows={2} defaultValue={f.notitie} disabled={uit} className="veld" />
      </div>
      <p className="text-xs text-gedempt">
        Enkel voornaam en achternaam zijn verplicht. Vul enkel in wat nodig is, en enkel fictieve gegevens tot de DPIA en de toestemmingen in orde zijn.
        Geen medische gegevens hier: die horen in Medisch.
      </p>
    </div>
  )
}
