import { hoofdletter } from '../data/tekst'
import { POSITIES } from '../data/scouting'
import { CATEGORIEEN, ONDERWIJSVORMEN, RELATIES, type SpelersFiche } from '../data/spelersfiche'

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
  const getal = (k: 'lengte' | 'gewicht', label: string) => (
    <div>
      <label className="label" htmlFor={id(k)}>{label} {opt}</label>
      <input id={id(k)} name={k} type="number" min={0} step="any" defaultValue={f[k] ?? ''} disabled={uit} className="veld" />
    </div>
  )
  const contact = (n: '' | '2', titel: string) => (
    <>
      {tekst(`contact${n}Naam` as keyof SpelersFiche, `Naam ${titel}`)}
      {keuze(`contact${n}Relatie` as keyof SpelersFiche, `Relatie ${titel}`, RELATIES)}
      {tekst(`contact${n}Telefoon` as keyof SpelersFiche, `Telefoon ${titel}`, { type: 'tel' })}
      {tekst(`contact${n}Email` as keyof SpelersFiche, `E-mail ${titel}`, { type: 'email' })}
    </>
  )
  return (
    <div className="space-y-5">
      <fieldset aria-label="Persoonlijk">
        <legend className="mb-2 font-semibold">Persoonlijk</legend>
        <div className={sectie}>
          {keuze('geslacht', 'Man of Vrouw', ['jongen', 'meisje'], { jongen: 'Man', meisje: 'Vrouw' })}
          {tekst('nationaliteit', 'Nationaliteit')}
          {tekst('lidnummer', 'Lidnummer voetbalbond')}
          {tekst('adres', 'Adres (straat en nummer)')}
          {tekst('postcode', 'Postcode', { inputMode: 'numeric' })}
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
          {getal('lengte', 'Lengte (cm)')}
          {getal('gewicht', 'Gewicht (kg)')}
        </div>
      </fieldset>
      <fieldset aria-label="Sportief parcours">
        <legend className="mb-2 font-semibold">Sportief parcours (vorige seizoenen)</legend>
        <div className="space-y-3">
          {seizoenen.map((seizoen) => {
            const p = f.parcours.find((x) => x.seizoen === seizoen)
            const pid = (k: string) => id(`parcours-${seizoen}-${k}`)
            const naam = (k: string) => `parcours|${seizoen}|${k}`
            const cel = (k: 'club' | 'competitie' | 'trainer' | 'coordinator', label: string) => (
              <div>
                <label className="label" htmlFor={pid(k)}>{label}</label>
                <input id={pid(k)} name={naam(k)} defaultValue={p?.[k] ?? ''} disabled={uit} className="veld" />
              </div>
            )
            return (
              <div key={seizoen} role="group" aria-label={`Seizoen ${seizoen}`} className="rounded-xl border border-lijn p-3">
                <p className="mb-2 text-sm font-semibold">{seizoen}</p>
                <div className={sectie}>
                  {cel('club', 'Club')}
                  {cel('competitie', 'Competitie')}
                  <div>
                    <label className="label" htmlFor={pid('categorie')}>Categorie</label>
                    <select id={pid('categorie')} name={naam('categorie')} defaultValue={p?.categorie ?? ''} disabled={uit} className="veld">
                      <option value="">–</option>
                      {[...new Set([...CATEGORIEEN, p?.categorie ?? ''].filter(Boolean))].map((c) => <option key={c} value={c}>{hoofdletter(String(c))}</option>)}
                    </select>
                  </div>
                  {cel('trainer', 'Trainer')}
                  {cel('coordinator', 'Coördinator')}
                </div>
              </div>
            )
          })}
        </div>
      </fieldset>
      <fieldset aria-label="Contactpersonen">
        <legend className="mb-2 font-semibold">Contactpersonen</legend>
        <div className={sectie}>
          {contact('', 'contact 1')}
          {contact('2', 'contact 2')}
          <div>
            <label className="label" htmlFor={id('toestemming')}>Toestemming gegevens bewaren (datum) {opt}</label>
            <input id={id('toestemming')} name="toestemming" type="date" defaultValue={f.toestemming} disabled={uit} className="veld" />
          </div>
        </div>
      </fieldset>
      <fieldset aria-label="School">
        <legend className="mb-2 font-semibold">School</legend>
        <div className={sectie}>
          {tekst('schoolNaam', 'School')}
          {tekst('schoolGemeente', 'Gemeente van de school')}
          {keuze('onderwijsvorm', 'Onderwijsvorm', ONDERWIJSVORMEN)}
          {tekst('leerjaar', 'Leerjaar', { placeholder: 'bv. 2e middelbaar' })}
          {tekst('richting', 'Richting')}
        </div>
      </fieldset>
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
