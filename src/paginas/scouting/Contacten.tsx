import { useState } from 'react'
import { useSessie } from '../../sessie'
import { map } from '../../data/repo'
import { normaal } from '../../data/kalenderImport'
import { Kaart, Knop, Laden, Melding, datumNl, useActie, useLaden, vandaag } from '../../ui'

type Contact = ReturnType<typeof map.scoutcontact>
type Concept = Omit<Contact, 'id' | 'door' | 'gewijzigd'> & { id?: string }

const LEEG: Concept = { club: '', naam: '', functie: '', telefoon: '', email: '', notitie: '', laatsteContact: '' }
const FUNCTIES = ['TVJO', 'Jeugdcoördinator', 'Sportief coördinator', 'Secretaris', 'Voorzitter', 'Hoofdscout', 'Scout', 'Hoofdtrainer', 'Trainer', 'Afgevaardigde']

/** Externe contacten (andere clubs) voor scouting: een vrije lijst */
export function ExterneContacten({ magAanmaken, magVerwijderen }: { magAanmaken: boolean; magVerwijderen: boolean }) {
  const s = useSessie()
  const actie = useActie()
  const { data, fout, herlaad } = useLaden(() => s.repo.lijst('scoutcontacten', map.scoutcontact), [s])
  const [concept, setConcept] = useState<Concept | null>(null)
  const [zoek, setZoek] = useState('')
  const zet = (v: Partial<Concept>) => setConcept((c) => (c ? { ...c, ...v } : c))

  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const z = normaal(zoek)
  const lijst = data
    .filter((c) => !z || normaal([c.club, c.naam, c.functie, c.notitie, c.telefoon, c.email].join(' ')).includes(z))
    .sort((a, b) => a.club.localeCompare(b.club) || a.naam.localeCompare(b.naam))
  const clubs = [...new Set(data.map((c) => c.club).filter(Boolean))].sort()

  function bewaar() {
    const c = concept!
    void actie.voer(async () => {
      if (!c.club.trim() && !c.naam.trim()) throw new Error('Geef minstens een club of een naam.')
      if (c.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim())) throw new Error(`Het e-mailadres ${c.email.trim()} lijkt niet juist.`)
      const velden = {
        Title: c.club.trim(), Naam: c.naam.trim(), Functie: c.functie.trim(), Telefoon: c.telefoon.trim(), Email: c.email.trim(),
        Notitie: c.notitie.trim(), LaatsteContact: c.laatsteContact, Gewijzigd: vandaag(),
      }
      if (c.id) await s.repo.wijzig('scoutcontacten', c.id, velden)
      else await s.repo.maak('scoutcontacten', { ...velden, Door: s.email })
      setConcept(null)
      herlaad()
      return c.id ? 'Contact bijgewerkt.' : 'Contact toegevoegd.'
    })
  }

  function weg(c: Contact) {
    if (!window.confirm(`Contact ${[c.naam, c.club].filter(Boolean).join(' (') + (c.naam && c.club ? ')' : '')} verwijderen?`)) return
    void actie.voer(async () => {
      await s.repo.verwijder('scoutcontacten', c.id, `${c.club} ${c.naam}`.trim())
      herlaad()
      return 'Contact verwijderd.'
    })
  }

  const veld = (id: string, label: string, k: keyof Concept, extra: Record<string, unknown> = {}) => (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} className="veld" value={String(concept?.[k] ?? '')} onChange={(e) => zet({ [k]: e.target.value } as Partial<Concept>)} {...extra} />
    </div>
  )

  return (
    <div className="space-y-4">
      <Melding ok={actie.ok} fout={actie.fout} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-full max-w-sm">
          <label className="label" htmlFor="ec-zoek">Zoeken</label>
          <input id="ec-zoek" className="veld" placeholder="club, naam, functie, notitie ..." value={zoek} onChange={(e) => setZoek(e.target.value)} />
        </div>
        {magAanmaken && !concept && <Knop onClick={() => setConcept({ ...LEEG })}>Nieuw contact</Knop>}
      </div>

      {concept && (
        <Kaart className="border-geel" aria-label={concept.id ? 'Contact wijzigen' : 'Nieuw contact'}>
          <h2 className="mb-3 font-semibold">{concept.id ? 'Contact wijzigen' : 'Nieuw contact'}</h2>
          <form
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault()
              bewaar()
            }}
          >
            {veld('ec-club', 'Club', 'club', { list: 'ec-clubs' })}
            <datalist id="ec-clubs">{clubs.map((c) => <option key={c} value={c} />)}</datalist>
            {veld('ec-naam', 'Naam', 'naam')}
            {veld('ec-functie', 'Functie', 'functie', { list: 'ec-functies' })}
            <datalist id="ec-functies">{FUNCTIES.map((f) => <option key={f} value={f} />)}</datalist>
            {veld('ec-tel', 'GSM', 'telefoon', { inputMode: 'tel' })}
            {veld('ec-mail', 'E-mail', 'email', { type: 'email', inputMode: 'email' })}
            {veld('ec-laatst', 'Laatste contact', 'laatsteContact', { type: 'date' })}
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="label" htmlFor="ec-notitie">Notitie <span className="font-normal text-gedempt">(vrij: afspraken, wat besproken werd, Messenger, ...)</span></label>
              <textarea id="ec-notitie" rows={3} className="veld" value={concept.notitie} onChange={(e) => zet({ notitie: e.target.value })} />
            </div>
            <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
              <Knop type="submit" disabled={actie.bezig}>Bewaren</Knop>
              <Knop type="button" variant="secundair" onClick={() => setConcept(null)}>Annuleren</Knop>
            </div>
          </form>
        </Kaart>
      )}

      {lijst.length === 0 ? (
        <Kaart className="text-sm">{data.length ? 'Geen contacten gevonden.' : 'Nog geen externe contacten. Voeg er een toe met Nieuw contact.'}</Kaart>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-rand bg-kaart">
          <table className="w-full text-left text-sm" aria-label="Externe contacten">
            <thead className="text-xs text-gedempt">
              <tr><th className="p-3">Club</th><th className="p-3">Naam</th><th className="p-3">Functie</th><th className="p-3">GSM</th><th className="p-3">E-mail</th><th className="p-3">Notitie</th><th className="p-3">Laatste contact</th><th className="p-3"><span className="sr-only">Acties</span></th></tr>
            </thead>
            <tbody>
              {lijst.map((c) => (
                <tr key={c.id} className="border-t border-rand align-top">
                  <td className="p-3 font-semibold">{c.club}</td>
                  <td className="p-3">{c.naam}</td>
                  <td className="p-3">{c.functie}</td>
                  <td className="p-3 whitespace-nowrap">{c.telefoon && /\d{6,}/.test(c.telefoon.replace(/\D/g, '')) ? <a className="hover:text-rood" href={`tel:${c.telefoon.replace(/[^\d+]/g, '')}`}>{c.telefoon}</a> : c.telefoon}</td>
                  <td className="p-3">{c.email && <a className="hover:text-rood" href={`mailto:${c.email}`}>{c.email}</a>}</td>
                  <td className="max-w-xs p-3 whitespace-pre-line">{c.notitie}</td>
                  <td className="p-3 whitespace-nowrap">{c.laatsteContact ? datumNl(c.laatsteContact) : ''}</td>
                  <td className="p-3 whitespace-nowrap">
                    {magAanmaken && <button type="button" className="text-gedempt hover:text-rood" onClick={() => setConcept({ ...c })} aria-label={`${c.club} ${c.naam} wijzigen`.replace(/\s+/g, ' ')}>Wijzigen</button>}
                    {(magVerwijderen || (magAanmaken && c.door.toLowerCase() === s.email.toLowerCase())) && (
                      <button type="button" className="ml-3 text-gedempt hover:text-rood" onClick={() => weg(c)} aria-label={`${c.club} ${c.naam} verwijderen`.replace(/\s+/g, ' ')}>Verwijderen</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
