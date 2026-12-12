import { hoofdletter } from '../../data/tekst'
import { useEffect, useState } from 'react'
import { useSessie } from '../../sessie'
import { CATEGORIEEN, type Categorie, type Oefening } from '../../data/training'
import { bewaarVideo, fotoVerkleinen, haalVideo, isLokaleVideo, videoFout } from '../../data/media'
import { Kaart, Knop, Melding, useActie } from '../../ui'
import type { Getekend } from './TekenPaneel'

export type MediaSoort = 'foto' | 'video'

/**
 * Vanuit de trainingsfiche: een foto van een tekening op papier, of een kort filmpje van de vorm,
 * als nieuwe oefening (komt in de bibliotheek en meteen in de training).
 * Op een gsm opent de knop rechtstreeks de camera.
 */
export function MediaPaneel(p: {
  soort: MediaSoort
  deel?: string
  categorie?: Categorie
  leeftijd: string
  magGoedkeuren: boolean
  sluit: () => void
  klaar: (g: Getekend) => Promise<string>
}) {
  const s = useSessie()
  const actie = useActie()
  const foto = p.soort === 'foto'
  const [titel, setTitel] = useState(p.deel ? `${p.deel}${foto ? '' : ' (filmpje)'}` : '')
  const [categorie, setCategorie] = useState<Categorie>(p.categorie ?? 'spelvorm')
  const [duur, setDuur] = useState(15)
  const [doel, setDoel] = useState('')
  const [beeld, setBeeld] = useState<string>('') // foto (data-URL)
  const [film, setFilm] = useState<File | null>(null)
  const [filmUrl, setFilmUrl] = useState('')
  const [verwerken, setVerwerken] = useState(false)

  useEffect(() => {
    const oud = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = oud
    }
  }, [])
  useEffect(() => () => {
    if (filmUrl) URL.revokeObjectURL(filmUrl)
  }, [filmUrl])

  async function kies(bestand: File | undefined) {
    actie.setFout(null)
    if (!bestand) return
    if (foto) {
      setVerwerken(true)
      try {
        setBeeld(await fotoVerkleinen(bestand))
      } catch (e) {
        actie.setFout((e as Error).message)
      } finally {
        setVerwerken(false)
      }
    } else {
      const fout = videoFout(bestand)
      if (fout) return actie.setFout(fout)
      setFilm(bestand)
      setFilmUrl(URL.createObjectURL(bestand))
    }
  }

  function opslaan() {
    void actie.voer(async () => {
      if (!titel.trim()) throw new Error('Geef de oefening een titel.')
      if (foto && !beeld) throw new Error('Neem eerst een foto van de tekening (of kies er een).')
      if (!foto && !film) throw new Error('Neem eerst een filmpje (of kies er een).')
      const velden: Record<string, unknown> = {
        Title: titel.trim(),
        Categorie: categorie,
        Duur: Math.max(1, Math.round(duur) || 1),
        Doel: doel.trim(),
        Leeftijden: p.leeftijd,
        Status: p.magGoedkeuren ? 'goedgekeurd' : 'concept',
        Door: s.email,
      }
      if (foto) velden.Foto = beeld
      else velden.Video = await bewaarVideo(film!)
      let item
      try {
        item = await s.repo.maak('oefeningen', velden)
      } catch (e) {
        if ((e as Error).name === 'QuotaExceededError') throw new Error('De opslag in deze browser is vol. Verwijder oude oefeningen of neem een kleinere foto.')
        throw e
      }
      return p.klaar({ oefening: { id: item.id, titel: titel.trim(), duur: Number(velden.Duur) }, nieuw: true })
    })
  }

  const naam = foto ? 'Foto van een tekening' : 'Filmpje van de vorm'
  return (
    <div role="dialog" aria-modal="true" aria-label={naam} className="niet-afdrukken fixed inset-0 z-50 overflow-y-auto bg-black/50 p-2 sm:p-4">
      <Kaart className="mx-auto max-w-2xl">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            opslaan()
          }}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">{foto ? '📷' : '🎥'} {naam}{p.deel && <span className="ml-2 text-sm text-gedempt">{p.deel}</span>}</h2>
            <span className="flex gap-2">
              <Knop type="button" variant="secundair" onClick={p.sluit}>Annuleren</Knop>
              <Knop type="submit" disabled={actie.bezig || verwerken}>Opslaan en toevoegen aan training</Knop>
            </span>
          </div>
          <Melding ok={actie.ok} fout={actie.fout} />
          <div className="mb-3">
            <label className="label" htmlFor="md-bestand">{foto ? 'Foto nemen of kiezen' : 'Filmpje opnemen of kiezen'}</label>
            <input
              id="md-bestand"
              type="file"
              accept={foto ? 'image/*' : 'video/*'}
              capture="environment"
              className="veld"
              onChange={(e) => void kies(e.target.files?.[0])}
            />
            <p className="mt-1 text-xs text-gedempt">
              {foto
                ? 'Op een gsm of tablet opent de camera: fotografeer de tekening recht van boven, met goed licht.'
                : 'Op een gsm of tablet opent de camera om te filmen. Hou het kort (enkele seconden tot een minuut).'}
            </p>
          </div>
          {verwerken && <p className="mb-3 text-sm text-gedempt">Foto verwerken...</p>}
          {beeld && <img src={beeld} alt={`Foto: ${titel || 'tekening'}`} className="mb-3 max-h-80 w-full rounded border border-rand object-contain" />}
          {filmUrl && <video src={filmUrl} controls playsInline aria-label={`Filmpje: ${titel || 'vorm'}`} className="mb-3 max-h-80 w-full rounded bg-black" />}
          <div className="mb-3 grid gap-3 sm:grid-cols-[2fr_1fr_6rem]">
            <div>
              <label className="label" htmlFor="md-titel">Titel</label>
              <input id="md-titel" value={titel} onChange={(e) => setTitel(e.target.value)} className="veld" placeholder="bv. Rondo 5 tegen 2" />
            </div>
            <div>
              <label className="label" htmlFor="md-cat">Categorie</label>
              <select id="md-cat" value={categorie} onChange={(e) => setCategorie(e.target.value as Categorie)} className="veld">
                {CATEGORIEEN.map((c) => <option key={c} value={c}>{hoofdletter(String(c))}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="md-duur">Duur (min)</label>
              <input id="md-duur" type="number" min={1} max={240} value={duur} onChange={(e) => setDuur(Number(e.target.value))} className="veld" />
            </div>
          </div>
          <div className="mb-3">
            <label className="label" htmlFor="md-doel">Doel</label>
            <input id="md-doel" value={doel} onChange={(e) => setDoel(e.target.value)} className="veld" />
          </div>
          <p className="text-xs text-gedempt">
            De oefening komt ook in de oefeningenbibliotheek{p.magGoedkeuren ? '' : ' (als concept, tot een coördinator of de TVJO ze goedkeurt)'}.
            {foto
              ? ' De foto wordt verkleind en bewaard bij de oefening.'
              : ' Het filmpje blijft enkel op dit toestel: het gaat niet mee in de back-up of de gedeelde map.'}
          </p>
          {!foto && (
            <p className="mt-2 rounded-lg bg-[#FFF4CC] p-2 text-xs">
              Een filmpje met spelers bevat persoonsgegevens (beeldrecht). Film enkel na akkoord in de DPIA en met toestemming van de ouders; tot dan enkel zonder herkenbare spelers.
            </p>
          )}
        </form>
      </Kaart>
    </div>
  )
}

/** Foto en filmpje van een oefening tonen (filmpje enkel op het toestel waar het opgenomen werd) */
export function OefeningMedia({ o, klein = false }: { o: Pick<Oefening, 'titel' | 'foto' | 'video'>; klein?: boolean }) {
  const [url, setUrl] = useState('')
  const [weg, setWeg] = useState(false)
  useEffect(() => {
    if (!isLokaleVideo(o.video)) return
    let u = ''
    let actief = true
    haalVideo(o.video!)
      .then((b) => {
        if (!actief) return
        if (b) setUrl((u = URL.createObjectURL(b)))
        else setWeg(true)
      })
      .catch(() => actief && setWeg(true))
    return () => {
      actief = false
      if (u) URL.revokeObjectURL(u)
    }
  }, [o.video])
  if (!o.foto && !o.video) return null
  return (
    <div className="space-y-2">
      {o.foto && <img src={o.foto} alt={`Foto van de tekening: ${o.titel}`} className={klein ? 'block aspect-[100/64] w-full rounded bg-white object-contain' : 'block max-h-[70vh] w-full rounded bg-white object-contain'} />}
      {o.video && url && <video src={url} controls playsInline aria-label={`Filmpje: ${o.titel}`} className={klein ? 'block aspect-[100/64] w-full rounded bg-black' : 'block max-h-[70vh] w-full rounded bg-black'} />}
      {o.video && weg && <p className="rounded bg-zinc-500/10 p-2 text-xs text-gedempt">🎥 Er hoort een filmpje bij deze oefening, maar het staat op een ander toestel.</p>}
    </div>
  )
}
