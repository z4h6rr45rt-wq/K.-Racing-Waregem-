import { hoofdletter } from '../../data/tekst'
import { useEffect, useState } from 'react'
import { useSessie } from '../../sessie'
import { CATEGORIEEN, type Categorie, type Oefening } from '../../data/training'
import { leegSchets, schetsNaarTekst, type Schets } from '../../data/schets'
import { ONDERDELEN, type Onderdeel } from '../../data/opleiding'
import { Kaart, Knop, Melding, useActie } from '../../ui'
import { SchetsEditor } from '../tekentool/schets/Editor'

export type Getekend = { oefening: Pick<Oefening, 'id' | 'titel' | 'duur'>; nieuw: boolean }

/**
 * Tekentool rechtstreeks vanuit de trainingsfiche: een nieuwe oefening tekenen
 * (komt in de bibliotheek en meteen in de training) of de tekening van een
 * bestaande oefening aanpassen.
 */
export function TekenPaneel(p: {
  oefening?: Oefening
  onderdeel?: Onderdeel | ''
  categorie?: Categorie
  leeftijd: string
  magGoedkeuren: boolean
  sluit: () => void
  klaar: (g: Getekend) => Promise<string>
}) {
  const s = useSessie()
  const actie = useActie()
  const [titel, setTitel] = useState(p.oefening?.titel ?? '')
  const [categorie, setCategorie] = useState<Categorie>(p.oefening?.categorie ?? p.categorie ?? 'spelvorm')
  const [duur, setDuur] = useState(p.oefening?.duur ?? 15)
  const [doel, setDoel] = useState(p.oefening?.doel ?? '')
  const [schets, setSchets] = useState<Schets>(p.oefening?.schets ?? leegSchets())

  useEffect(() => {
    const oud = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = oud
    }
  }, [])

  function opslaan() {
    void actie.voer(async () => {
      if (!titel.trim()) throw new Error('Geef de oefening een titel.')
      const velden = { Title: titel.trim(), Categorie: categorie, Duur: Math.max(1, Math.round(duur) || 1), Doel: doel.trim(), Schets: schetsNaarTekst(schets) }
      if (p.oefening) {
        await s.repo.wijzig('oefeningen', p.oefening.id, velden)
        return p.klaar({ oefening: { id: p.oefening.id, titel: velden.Title, duur: velden.Duur }, nieuw: false })
      }
      const item = await s.repo.maak('oefeningen', {
        ...velden,
        Leeftijden: p.leeftijd,
        Status: p.magGoedkeuren ? 'goedgekeurd' : 'concept',
        Door: s.email,
      })
      return p.klaar({ oefening: { id: item.id, titel: velden.Title, duur: velden.Duur }, nieuw: true })
    })
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Tekentool" className="niet-afdrukken fixed inset-0 z-50 overflow-y-auto bg-black/50 p-2 sm:p-4">
      <Kaart className="mx-auto max-w-[1500px]">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            opslaan()
          }}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">
              {p.oefening ? `Tekening aanpassen: ${p.oefening.titel}` : 'Nieuwe oefening tekenen'}
              {p.onderdeel && <span className="ml-2 text-sm" style={{ color: ONDERDELEN[p.onderdeel].kleur }}>{ONDERDELEN[p.onderdeel].naam}</span>}
            </h2>
            <span className="flex gap-2">
              <Knop type="button" variant="secundair" onClick={p.sluit}>Annuleren</Knop>
              <Knop type="submit" disabled={actie.bezig}>{p.oefening ? 'Opslaan' : 'Opslaan en toevoegen aan training'}</Knop>
            </span>
          </div>
          <Melding ok={actie.ok} fout={actie.fout} />
          <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_8rem_3fr]">
            <div>
              <label className="label" htmlFor="tp-titel">Titel</label>
              <input id="tp-titel" value={titel} onChange={(e) => setTitel(e.target.value)} className="veld" autoFocus placeholder="bv. Rondo 5 tegen 2" />
            </div>
            <div>
              <label className="label" htmlFor="tp-cat">Categorie</label>
              <select id="tp-cat" value={categorie} onChange={(e) => setCategorie(e.target.value as Categorie)} className="veld">
                {CATEGORIEEN.map((c) => <option key={c} value={c}>{hoofdletter(String(c))}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="tp-duur">Duur (min)</label>
              <input id="tp-duur" type="number" min={1} max={240} value={duur} onChange={(e) => setDuur(Number(e.target.value))} className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="tp-doel">Doel</label>
              <input id="tp-doel" value={doel} onChange={(e) => setDoel(e.target.value)} className="veld" />
            </div>
          </div>
          <SchetsEditor waarde={schets} onChange={setSchets} />
          {!p.oefening && (
            <p className="mt-2 text-xs text-gedempt">
              De oefening komt ook in de oefeningenbibliotheek{p.magGoedkeuren ? '' : ' (als concept, tot een coördinator of de TVJO ze goedkeurt)'}. Beschrijving en coachingspunten vul je later aan in de bibliotheek.
            </p>
          )}
        </form>
      </Kaart>
    </div>
  )
}
