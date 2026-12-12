import { hoofdletter } from '../../data/tekst'
import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useSessie, type Sessie } from '../../sessie'
import { map } from '../../data/repo'
import { CATEGORIEEN, filterOefeningen, oefeningZichtbaar, type Oefening } from '../../data/training'
import { heeftInhoud, isAnimatie, leegSchets, schetsNaarTekst, type Schets } from '../../data/schets'
import { magZien, type TekenRecht } from '../../data/tekentool'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, useActie, useLaden } from '../../ui'
import { SchetsEditor } from '../tekentool/schets/Editor'
import { SchetsSpeler } from '../tekentool/schets/Speler'
import { SchetsSvg } from '../tekentool/schets/Teken'
import { OefeningMedia } from './Media'

/** Een tekening uit de module Tekentool overnemen als schets van de oefening */
function UitTekentool({ kies }: { kies: (s: Schets) => void }) {
  const s = useSessie()
  const aan = s.heeftErgens('tekentool')
  const { data } = useLaden(async () => (aan ? s.repo.lijst('tekeningen', map.tekening) : []), [s, aan])
  const r: TekenRecht = { email: s.email, heeft: (h) => s.heeftErgens('tekentool', h) }
  const lijst = (data ?? []).filter((t) => magZien(t, r)).sort((a, b) => a.titel.localeCompare(b.titel))
  if (!aan || !lijst.length) return null
  return (
    <label className="flex items-center gap-2 text-xs">
      <span className="text-gedempt">Overnemen uit de tekentool</span>
      <select
        className="veld w-auto! py-1 text-xs"
        value=""
        onChange={(e) => {
          const t = lijst.find((x) => x.id === e.target.value)
          if (t && window.confirm(`De schets vervangen door de tekening ${t.titel}?`)) kies(t.schets)
        }}
      >
        <option value="">Kies een tekening...</option>
        {lijst.map((t) => <option key={t.id} value={t.id}>{hoofdletter(String(t.titel))}</option>)}
      </select>
    </label>
  )
}

/** Rechten in de bibliotheek. Goedkeuren: standaard coordinatoren en TVJO. */
export function bibliotheekRechten(s: Sessie) {
  const aanmaken = s.heeftErgens('training', 'A')
  const goedkeuren = s.heeftErgens('training', 'G')
  const eigen = (o: Oefening) => o.door.toLowerCase() === s.email.toLowerCase()
  return {
    aanmaken,
    goedkeuren,
    wijzigen: (o: Oefening) => goedkeuren || (eigen(o) && o.status === 'concept' && aanmaken),
    verwijderen: (o: Oefening) => s.heeftErgens('training', 'V') || (eigen(o) && o.status === 'concept'),
    zien: (o: Oefening) => oefeningZichtbaar(o, s.email, goedkeuren),
  }
}

export function Oefeningen() {
  const s = useSessie()
  const r = bibliotheekRechten(s)
  const { data, fout } = useLaden(() => s.repo.lijst('oefeningen', map.oefening), [s])
  const [zoek, setZoek] = useState('')
  const [categorie, setCategorie] = useState('')
  const [leeftijd, setLeeftijd] = useState('')
  const zichtbaar = (data ?? []).filter(r.zien)
  const lijst = filterOefeningen(zichtbaar, { zoek, categorie, leeftijd }).sort(
    (a, b) => (a.status === b.status ? a.titel.localeCompare(b.titel) : a.status === 'concept' ? -1 : 1),
  )

  return (
    <Vereist ok={s.heeftErgens('training')}>
      <PaginaKop titel="Oefeningenbibliotheek" uitleg="Oefeningen van de club, met schets. Nieuwe oefeningen zijn een concept tot een coördinator of de TVJO ze goedkeurt.">
        <div className="flex gap-2">
          <Link to="/training" className="self-center text-sm text-gedempt hover:text-rood">← Trainingen</Link>
          {r.aanmaken && (
            <Link to="/training/oefeningen/nieuw">
              <Knop>Nieuwe oefening</Knop>
            </Link>
          )}
        </div>
      </PaginaKop>
      <Kaart className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor="o-zoek">Zoeken</label>
          <input id="o-zoek" value={zoek} onChange={(e) => setZoek(e.target.value)} className="veld" placeholder="titel of doel..." />
        </div>
        <div>
          <label className="label" htmlFor="o-cat">Categorie</label>
          <select id="o-cat" value={categorie} onChange={(e) => setCategorie(e.target.value)} className="veld">
            <option value="">Alle</option>
            {CATEGORIEEN.map((c) => <option key={c} value={c}>{hoofdletter(String(c))}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="o-lft">Leeftijd</label>
          <select id="o-lft" value={leeftijd} onChange={(e) => setLeeftijd(e.target.value)} className="veld">
            <option value="">Alle</option>
            {s.leeftijden.map((l) => <option key={l.id} value={l.code}>{hoofdletter(String(l.code))}</option>)}
          </select>
        </div>
        <span className="ml-auto text-xs text-gedempt">{lijst.length} oefening(en)</span>
      </Kaart>
      {fout ? (
        <p className="text-sm text-rood">{fout}</p>
      ) : !data ? (
        <Laden />
      ) : lijst.length === 0 ? (
        <Kaart className="text-sm text-gedempt">Geen oefeningen gevonden.</Kaart>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {lijst.map((o) => (
            <Link key={o.id} to={`/training/oefeningen/${o.id}`} aria-label={o.titel}>
              <Kaart className="h-full p-3 hover:border-rood">
                {heeftInhoud(o.schets) ? (
                  <div className="relative mb-2">
                    <SchetsSvg schets={o.schets} metSporen className="block w-full rounded" label={`Schets: ${o.titel}`} />
                    {isAnimatie(o.schets) && (
                      <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white">
                        ▶ animatie · {o.schets.stappen.length} stappen
                      </span>
                    )}
                  </div>
                ) : o.foto ? (
                  <img src={o.foto} alt={`Foto van de tekening: ${o.titel}`} className="mb-2 block aspect-[100/64] w-full rounded bg-white object-contain" />
                ) : o.video ? (
                  <div className="mb-2 flex aspect-[100/64] items-center justify-center rounded bg-black/80 text-sm text-white">🎥 filmpje</div>
                ) : (
                  <div className="mb-2 flex aspect-[100/64] items-center justify-center rounded bg-zinc-500/10 text-xs text-gedempt">geen schets</div>
                )}
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-semibold leading-snug">{o.titel}</h2>
                  {o.status === 'concept' && <Badge kleur="geel">concept</Badge>}
                </div>
                <p className="mt-1 text-xs text-gedempt">
                  {o.categorie} · {o.duur} min{o.leeftijden.length ? ` · ${o.leeftijden.join(', ')}` : ''}
                </p>
                {o.doel && <p className="mt-1 line-clamp-2 text-sm">{o.doel}</p>}
              </Kaart>
            </Link>
          ))}
        </div>
      )}
    </Vereist>
  )
}

const LEEG: Omit<Oefening, 'id'> = {
  titel: '',
  categorie: 'spelvorm',
  leeftijden: [],
  duur: 15,
  spelers: '',
  materiaal: '',
  doel: '',
  beschrijving: '',
  coaching: '',
  schets: leegSchets(),
  status: 'concept',
  door: '',
}

export function OefeningDetail() {
  const { id = '' } = useParams()
  const s = useSessie()
  const r = bibliotheekRechten(s)
  const navigate = useNavigate()
  const actie = useActie()
  const nieuw = id === 'nieuw'
  const kopieVan = (useLocation().state as { kopie?: Omit<Oefening, 'id'> } | null)?.kopie
  const { data, fout, herlaad } = useLaden(
    async () => (nieuw ? null : ((await s.repo.lijst('oefeningen', map.oefening)).find((o) => o.id === id) ?? false)),
    [s, id],
  )
  const [concept, setConcept] = useState<Omit<Oefening, 'id'> | null>(null)

  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!nieuw && data === null) return <Laden />
  const o = data || null
  if (!nieuw && (!o || !r.zien(o))) return <p className="text-sm text-rood">Oefening niet gevonden of geen toegang.</p>
  if (nieuw && !r.aanmaken) return <p className="text-sm text-rood">U mag geen oefeningen toevoegen.</p>
  const bewerken = concept ?? (nieuw ? (kopieVan ?? { ...LEEG, door: s.email }) : null)
  const zet = (v: Partial<Omit<Oefening, 'id'>>) => setConcept({ ...(bewerken ?? LEEG), ...v })

  function opslaan() {
    const c = bewerken!
    void actie.voer(async () => {
      if (!c.titel.trim()) throw new Error('Geef de oefening een titel.')
      const velden = {
        Title: c.titel.trim(),
        Categorie: c.categorie,
        Leeftijden: c.leeftijden.join(','),
        Duur: Math.max(1, Math.round(c.duur) || 1),
        Spelers: c.spelers.trim(),
        Materiaal: c.materiaal.trim(),
        Doel: c.doel.trim(),
        Beschrijving: c.beschrijving.trim(),
        Coaching: c.coaching.trim(),
        Schets: schetsNaarTekst(c.schets),
        // Wie niet mag goedkeuren, bewaart altijd als concept
        Status: r.goedkeuren ? c.status : 'concept',
      }
      if (nieuw) {
        const item = await s.repo.maak('oefeningen', { ...velden, Door: s.email })
        setConcept(null)
        navigate(`/training/oefeningen/${item.id}`, { replace: true })
        return r.goedkeuren ? 'Oefening toegevoegd.' : 'Oefening toegevoegd als concept; een coördinator of de TVJO keurt ze goed.'
      }
      await s.repo.wijzig('oefeningen', o!.id, velden)
      setConcept(null)
      herlaad()
      return 'Oefening opgeslagen.'
    })
  }

  function goedkeuren() {
    void actie.voer(async () => {
      await s.repo.wijzig('oefeningen', o!.id, { Status: 'goedgekeurd' })
      herlaad()
      return 'Oefening goedgekeurd; ze is nu zichtbaar voor alle trainers.'
    })
  }

  function verwijderen() {
    if (!window.confirm(`Oefening "${o!.titel}" verwijderen?`)) return
    void actie.voer(async () => {
      await s.repo.verwijder('oefeningen', o!.id, o!.titel)
      navigate('/training/oefeningen')
    })
  }

  return (
    <Vereist ok={s.heeftErgens('training')}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/training/oefeningen" className="text-sm text-gedempt hover:text-rood">← Bibliotheek</Link>
          <h1 className="text-2xl font-bold">{nieuw ? (kopieVan ? 'Kopie van een oefening' : 'Nieuwe oefening') : o!.titel}</h1>
          {o && (
            <p className="text-sm text-gedempt">
              {o.status === 'concept' ? <Badge kleur="geel">concept</Badge> : <Badge kleur="groen">goedgekeurd</Badge>} · door {o.door || 'onbekend'}
            </p>
          )}
        </div>
        {o && !bewerken && (
          <div className="flex flex-wrap gap-2">
            {r.goedkeuren && o.status === 'concept' && <Knop onClick={goedkeuren} disabled={actie.bezig}>Goedkeuren</Knop>}
            {r.wijzigen(o) && <Knop variant="secundair" onClick={() => setConcept({ ...o })}>Wijzigen</Knop>}
            {r.aanmaken && (
              <Knop
                variant="secundair"
                onClick={() => {
                  const { id: _id, ...rest } = o
                  void _id
                  navigate('/training/oefeningen/nieuw', { state: { kopie: { ...rest, titel: `${o.titel} (kopie)`, status: 'concept', door: s.email } } })
                }}
              >
                Kopie maken
              </Knop>
            )}
            {r.verwijderen(o) && <Knop variant="gevaar" onClick={verwijderen} disabled={actie.bezig}>Verwijderen</Knop>}
          </div>
        )}
      </div>
      <Melding ok={actie.ok} fout={actie.fout} />

      {bewerken ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            opslaan()
          }}
          className="grid gap-4"
        >
          <Kaart className="grid gap-x-6 gap-y-3 lg:grid-cols-2">
            <div className="space-y-3">
            <div>
              <label className="label" htmlFor="titel">Titel</label>
              <input id="titel" required value={bewerken.titel} onChange={(e) => zet({ titel: e.target.value })} className="veld" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="label" htmlFor="categorie">Categorie</label>
                <select id="categorie" value={bewerken.categorie} onChange={(e) => zet({ categorie: e.target.value as Oefening['categorie'] })} className="veld">
                  {CATEGORIEEN.map((c) => <option key={c} value={c}>{hoofdletter(String(c))}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="duur">Duur (min)</label>
                <input id="duur" type="number" min={1} max={120} value={bewerken.duur} onChange={(e) => zet({ duur: Number(e.target.value) })} className="veld" />
              </div>
              <div>
                <label className="label" htmlFor="spelers">Spelers</label>
                <input id="spelers" value={bewerken.spelers} placeholder="8-12" onChange={(e) => zet({ spelers: e.target.value })} className="veld" />
              </div>
            </div>
            <fieldset>
              <legend className="label">Leeftijden <span className="font-normal text-gedempt">(geen = alle)</span></legend>
              <div className="flex flex-wrap gap-x-3 gap-y-1">
                {s.leeftijden.map((l) => (
                  <label key={l.id} className="flex items-center gap-1 text-sm">
                    <input
                      type="checkbox"
                      checked={bewerken.leeftijden.includes(l.code)}
                      onChange={(e) =>
                        zet({ leeftijden: e.target.checked ? [...bewerken.leeftijden, l.code] : bewerken.leeftijden.filter((x) => x !== l.code) })
                      }
                    />
                    {l.code}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="materiaal">Materiaal</label>
                <input id="materiaal" value={bewerken.materiaal} onChange={(e) => zet({ materiaal: e.target.value })} className="veld" />
              </div>
              <div>
                <label className="label" htmlFor="doel">Doel</label>
                <input id="doel" value={bewerken.doel} onChange={(e) => zet({ doel: e.target.value })} className="veld" />
              </div>
            </div>
            </div>
            <div className="space-y-3">
            <div>
              <label className="label" htmlFor="beschrijving">Beschrijving en organisatie</label>
              <textarea id="beschrijving" rows={5} value={bewerken.beschrijving} onChange={(e) => zet({ beschrijving: e.target.value })} className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="coaching">Coachingspunten <span className="font-normal text-gedempt">(één per lijn)</span></label>
              <textarea id="coaching" rows={4} value={bewerken.coaching} onChange={(e) => zet({ coaching: e.target.value })} className="veld" />
            </div>
            </div>
            <div className="flex flex-wrap items-end gap-3 lg:col-span-2">
            {r.goedkeuren && (
              <div>
                <label className="label" htmlFor="ostatus">Status</label>
                <select id="ostatus" value={bewerken.status} onChange={(e) => zet({ status: e.target.value as Oefening['status'] })} className="veld w-auto! min-w-40">
                  <option value="concept">Concept</option>
                  <option value="goedgekeurd">Goedgekeurd</option>
                </select>
              </div>
            )}
            <div className="flex gap-2">
              <Knop type="submit" disabled={actie.bezig}>Opslaan</Knop>
              <Knop type="button" variant="secundair" onClick={() => (nieuw ? navigate('/training/oefeningen') : setConcept(null))}>
                Annuleren
              </Knop>
            </div>
            </div>
          </Kaart>
          <Kaart>
            <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
              <h2 className="font-semibold">Schets</h2>
              <UitTekentool kies={(schets) => zet({ schets })} />
            </div>
            <SchetsEditor waarde={bewerken.schets} onChange={(v) => zet({ schets: v })} />
          </Kaart>
        </form>
      ) : (
        <OefeningInfo o={o!} />
      )}
    </Vereist>
  )
}

export function OefeningInfo({ o }: { o: Oefening }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.6fr]">
      <Kaart className="space-y-3 text-sm">
        <p className="text-gedempt">
          {o.categorie} · {o.duur} min{o.spelers ? ` · ${o.spelers} spelers` : ''}
          {o.leeftijden.length ? ` · ${o.leeftijden.join(', ')}` : ' · alle leeftijden'}
        </p>
        {o.doel && (
          <div>
            <h2 className="font-semibold">Doel</h2>
            <p>{o.doel}</p>
          </div>
        )}
        {o.materiaal && (
          <div>
            <h2 className="font-semibold">Materiaal</h2>
            <p>{o.materiaal}</p>
          </div>
        )}
        {o.beschrijving && (
          <div>
            <h2 className="font-semibold">Beschrijving en organisatie</h2>
            <p className="whitespace-pre-line">{o.beschrijving}</p>
          </div>
        )}
        {o.coaching && (
          <div>
            <h2 className="font-semibold">Coachingspunten</h2>
            <ul className="list-disc pl-5">
              {o.coaching.split('\n').filter((x) => x.trim()).map((x, i) => <li key={i}>{x}</li>)}
            </ul>
          </div>
        )}
      </Kaart>
      <Kaart>
        {heeftInhoud(o.schets) ? <SchetsSpeler schets={o.schets} titel={o.titel} /> : !o.foto && !o.video && <p className="text-sm text-gedempt">Geen schets.</p>}
        {(o.foto || o.video) && <div className={heeftInhoud(o.schets) ? 'mt-3' : ''}><OefeningMedia o={o} /></div>}
      </Kaart>
    </div>
  )
}
