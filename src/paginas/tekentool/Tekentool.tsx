import { hoofdletter } from '../../data/tekst'
import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useSessie, type Sessie } from '../../sessie'
import { map } from '../../data/repo'
import { heeftInhoud, isAnimatie, leegSchets, schetsNaarTekst, type Schets } from '../../data/schets'
import { SOORTEN, filter, isEigen, kopieTitel, magVerwijderen, magWijzigen, magZien, type Filter, type Soort, type TekenRecht, type Tekening } from '../../data/tekentool'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden } from '../../ui'
import { SchetsEditor } from './schets/Editor'
import { SchetsSpeler } from './schets/Speler'
import { SchetsSvg } from './schets/Teken'
import { bestandsnaam, download, extensie, maakAfbeelding, maakVideo, videoFormaat } from './schets/export'

function tekenRecht(s: Sessie): TekenRecht {
  return { email: s.email, heeft: (h) => s.heeftErgens('tekentool', h) }
}

const laad = (s: Sessie) => s.repo.lijst('tekeningen', map.tekening)
const nu = () => new Date().toISOString()

function Keuze<T extends string>({ label, opties, waarde, kies }: { label: string; opties: [T, string][]; waarde: T; kies: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex overflow-hidden rounded-xl border border-rand text-sm">
      {opties.map(([v, naam]) => (
        <button key={v} type="button" role="radio" aria-checked={waarde === v} onClick={() => kies(v)} className={cn('px-3 py-2', waarde === v ? 'bg-inkt font-semibold text-white' : 'bg-kaart hover:bg-papier')}>
          {hoofdletter(naam)}
        </button>
      ))}
    </div>
  )
}

// ------------------------------------------------------------ bibliotheek

export function Tekentool() {
  const s = useSessie()
  const r = tekenRecht(s)
  const { data, fout } = useLaden(() => laad(s), [s])
  const [f, setF] = useState<Filter>({ wie: 'alle', soort: '', zoek: '' })
  const lijst = data ? filter(data, r, f) : []

  return (
    <Vereist ok={r.heeft('B')}>
      <PaginaKop titel="Tekentool" uitleg="Teken tactiek, standaardsituaties, opstellingen en oefeningen, met animaties. Persoonlijke tekeningen ziet enkel u; gedeelde ziet de hele staf met toegang.">
        {(r.heeft('A') || r.heeft('W')) && (
          <Link to="/tekentool/nieuw" className="rounded-xl bg-rood px-4 py-2.5 text-sm font-semibold text-white hover:bg-rood-donker">
            Nieuwe tekening
          </Link>
        )}
      </PaginaKop>
      <Kaart className="mb-4 flex flex-wrap items-end gap-3 p-4 md:p-4">
        <Keuze label="Welke tekeningen" opties={[['alle', 'Alle'], ['mijn', 'Mijn tekeningen'], ['gedeeld', 'Gedeeld']]} waarde={f.wie} kies={(wie) => setF({ ...f, wie })} />
        <div>
          <label className="label" htmlFor="tk-soort">Soort</label>
          <select id="tk-soort" className="veld min-w-44" value={f.soort} onChange={(e) => setF({ ...f, soort: e.target.value as Soort | '' })}>
            <option value="">Alle soorten</option>
            {Object.entries(SOORTEN).map(([v, n]) => <option key={v} value={v}>{hoofdletter(String(n))}</option>)}
          </select>
        </div>
        <div className="min-w-52 flex-1">
          <label className="label" htmlFor="tk-zoek">Zoeken</label>
          <input id="tk-zoek" type="search" className="veld" placeholder="titel of omschrijving" value={f.zoek} onChange={(e) => setF({ ...f, zoek: e.target.value })} />
        </div>
      </Kaart>
      {fout ? (
        <p className="text-sm text-rood">{fout}</p>
      ) : !data ? (
        <Laden />
      ) : lijst.length === 0 ? (
        <Kaart><p className="text-sm text-gedempt">{data.length ? 'Geen tekeningen voor deze filter.' : 'Nog geen tekeningen. Begin met een nieuwe tekening.'}</p></Kaart>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Tekeningen">
          {lijst.map((t) => (
            <li key={t.id}>
              <Link to={`/tekentool/${t.id}`} className="group block overflow-hidden rounded-2xl border border-rand bg-kaart transition-shadow hover:shadow-md" aria-label={t.titel}>
                <SchetsSvg schets={t.schets} metSporen className="block w-full" label={`Tekening: ${t.titel}`} />
                <div className="space-y-1 p-3">
                  <p className="font-semibold group-hover:text-rood">{t.titel}</p>
                  <p className="flex flex-wrap items-center gap-1.5 text-xs text-gedempt">
                    <Badge>{SOORTEN[t.soort]}</Badge>
                    {isAnimatie(t.schets) && <Badge kleur="geel">animatie, {t.schets.stappen.length} stappen</Badge>}
                    {!t.gedeeld && <Badge kleur="grijs">persoonlijk</Badge>}
                    <span>{isEigen(t, r) ? 'door u' : t.door}{t.gewijzigd && ` · ${datumNl(t.gewijzigd.slice(0, 10))}`}</span>
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Vereist>
  )
}

// ------------------------------------------------------------ tekening

type Concept = Omit<Tekening, 'id' | 'door' | 'gewijzigd'>
const LEEG: Concept = { titel: '', soort: 'tactiek', omschrijving: '', schets: leegSchets(), gedeeld: true }

export function TekeningDetail() {
  const { id = '' } = useParams()
  const s = useSessie()
  const r = tekenRecht(s)
  const nav = useNavigate()
  const actie = useActie()
  const loc = useLocation().state as { melding?: string; kopie?: Concept } | null
  const nieuw = id === 'nieuw'
  const { data, fout, herlaad } = useLaden(() => laad(s), [s, id])
  const [concept, setConcept] = useState<Concept | null>(null)
  const [export_, setExport] = useState<string | null>(null)

  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const t = nieuw ? null : data.find((x) => x.id === id)
  if (!nieuw && (!t || !magZien(t, r))) return <p className="text-sm text-rood">Tekening niet gevonden of geen toegang.</p>
  if (nieuw && !(r.heeft('A') || r.heeft('W'))) return <p className="text-sm text-rood">U mag geen tekeningen maken.</p>
  const mag = nieuw || magWijzigen(t!, r)
  const huidig: Concept = concept ?? (t ? { titel: t.titel, soort: t.soort, omschrijving: t.omschrijving, schets: t.schets, gedeeld: t.gedeeld } : (loc?.kopie ?? LEEG))
  const zet = (v: Partial<Concept>) => setConcept({ ...huidig, ...v })
  const gewijzigd = concept !== null
  const naarBibliotheek = s.heeftErgens('training', 'A')

  function opslaan() {
    void actie.voer(async () => {
      if (!huidig.titel.trim()) throw new Error('Geef de tekening een titel.')
      const velden = { Title: huidig.titel.trim(), Soort: huidig.soort, Omschrijving: huidig.omschrijving.trim(), Schets: schetsNaarTekst(huidig.schets), Gedeeld: huidig.gedeeld, Gewijzigd: nu() }
      if (nieuw) {
        const item = await s.repo.maak('tekeningen', { ...velden, Door: s.email })
        setConcept(null)
        nav(`/tekentool/${item.id}`, { replace: true, state: { melding: 'Tekening opgeslagen.' } })
        return 'Tekening opgeslagen.'
      }
      await s.repo.wijzig('tekeningen', t!.id, velden)
      setConcept(null)
      herlaad()
      return 'Tekening opgeslagen.'
    })
  }
  function dupliceren() {
    const kopie: Concept = { ...huidig, titel: kopieTitel(huidig.titel || 'tekening', data!.map((x) => x.titel)), gedeeld: false }
    setConcept(null)
    nav('/tekentool/nieuw', { state: { kopie } })
  }
  function verwijderen() {
    if (!window.confirm(`De tekening ${t!.titel} verwijderen?`)) return
    void actie.voer(async () => {
      await s.repo.verwijder('tekeningen', t!.id)
      nav('/tekentool')
      return 'Tekening verwijderd.'
    })
  }
  function alsOefening() {
    nav('/training/oefeningen/nieuw', {
      state: {
        kopie: {
          titel: huidig.titel, categorie: 'spelvorm', leeftijden: [], duur: 15, spelers: '', materiaal: '', doel: '', beschrijving: huidig.omschrijving,
          coaching: '', schets: huidig.schets, status: 'concept', door: s.email,
        },
      },
    })
  }
  async function exporteer(soort: 'afbeelding' | 'video') {
    const titel = huidig.titel || 'tekening'
    setExport(soort === 'video' ? 'Video opnemen...' : 'Afbeelding maken...')
    actie.setFout(null)
    try {
      const b = soort === 'video' ? await maakVideo(huidig.schets, titel, (d) => setExport(`Video opnemen... ${Math.round(d * 100)}%`)) : await maakAfbeelding(huidig.schets, titel)
      download(b, `${bestandsnaam(titel)}.${extensie(b)}`)
    } catch (e) {
      actie.setFout((e as Error).message)
    } finally {
      setExport(null)
    }
  }

  return (
    <Vereist ok={r.heeft('B')}>
      <Link to="/tekentool" className="text-sm text-gedempt hover:text-rood">← Tekentool</Link>
      <Melding ok={actie.ok ?? (gewijzigd ? null : loc?.melding)} fout={actie.fout} />
      {mag ? (
        <>
          <Kaart className="mt-2 mb-3 p-4 md:p-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-60 flex-[2]">
                <label className="label" htmlFor="tk-titel">Titel</label>
                <input id="tk-titel" className="veld text-lg font-semibold" placeholder="bv. Hoekschop verdedigen zonaal" value={huidig.titel} onChange={(e) => zet({ titel: e.target.value })} autoFocus={nieuw} />
              </div>
              <div>
                <label className="label" htmlFor="tk-soort-t">Soort</label>
                <select id="tk-soort-t" className="veld" value={huidig.soort} onChange={(e) => zet({ soort: e.target.value as Soort })}>
                  {Object.entries(SOORTEN).map(([v, n]) => <option key={v} value={v}>{hoofdletter(String(n))}</option>)}
                </select>
              </div>
              <Keuze label="Zichtbaar voor" opties={[['ja', 'Gedeeld met de staf'], ['nee', 'Enkel ik']]} waarde={huidig.gedeeld ? 'ja' : 'nee'} kies={(v) => zet({ gedeeld: v === 'ja' })} />
              <div className="ml-auto flex flex-wrap items-center gap-2">
                {gewijzigd && <span className="text-xs text-gedempt">Niet opgeslagen</span>}
                <Knop onClick={opslaan} disabled={actie.bezig || (!nieuw && !gewijzigd)}>Opslaan</Knop>
              </div>
            </div>
            <div className="mt-3">
              <label className="label" htmlFor="tk-omschrijving">Omschrijving en coachingspunten</label>
              <textarea id="tk-omschrijving" rows={2} className="veld" value={huidig.omschrijving} onChange={(e) => zet({ omschrijving: e.target.value })} />
            </div>
          </Kaart>
          <SchetsEditor waarde={huidig.schets} onChange={(schets: Schets) => zet({ schets })} />
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-rand pt-4">
            {r.heeft('E') && heeftInhoud(huidig.schets) && (
              <>
                <Knop variant="secundair" disabled={!!export_} onClick={() => void exporteer('afbeelding')}>Afbeelding (PNG)</Knop>
                {isAnimatie(huidig.schets) && videoFormaat() && <Knop variant="secundair" disabled={!!export_} onClick={() => void exporteer('video')}>Video</Knop>}
                {export_ && <span className="text-sm text-gedempt" role="status">{export_}</span>}
              </>
            )}
            {!nieuw && <Knop variant="secundair" onClick={dupliceren}>Dupliceren</Knop>}
            {naarBibliotheek && heeftInhoud(huidig.schets) && <Knop variant="secundair" onClick={alsOefening}>Als oefening in de bibliotheek</Knop>}
            {t && magVerwijderen(t, r) && <Knop variant="gevaar" className="ml-auto" onClick={verwijderen} disabled={actie.bezig}>Verwijderen</Knop>}
          </div>
        </>
      ) : (
        <>
          <PaginaKop titel={t!.titel} uitleg={`${SOORTEN[t!.soort]} · ${t!.door}`}>
            {(r.heeft('A') || r.heeft('W')) && <Knop variant="secundair" onClick={dupliceren}>Kopie maken om aan te passen</Knop>}
          </PaginaKop>
          {t!.omschrijving && <p className="mb-4 max-w-3xl text-sm whitespace-pre-line">{t!.omschrijving}</p>}
          <Kaart>{heeftInhoud(t!.schets) ? <SchetsSpeler schets={t!.schets} titel={t!.titel} /> : <p className="text-sm text-gedempt">Lege tekening.</p>}</Kaart>
        </>
      )}
    </Vereist>
  )
}
