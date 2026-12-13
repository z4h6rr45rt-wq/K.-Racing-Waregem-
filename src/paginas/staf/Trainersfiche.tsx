// Trainersfiche: persoonlijke gegevens, trainersdiploma's en bijscholing, historiek binnen de club.
// Te zien voor de clubadministratie, de beheerder van de trainersevaluatie (bv. de TVJO) en de trainer zelf.
// Diploma's en bijscholing komen uit de lijsten van de vroegere module Trainersontwikkeling (per e-mailadres).

import { hoofdletter } from '../../data/tekst'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useSessie, type Sessie } from '../../sessie'
import { map, volledigeNaam, type Persoon } from '../../data/repo'
import { controleerBijscholing, controleerDiploma, geldigheid, keuzeGebruikt, voorMij, zelfde, type Bijscholing, type Diploma, type Geldigheid, type Keuze } from '../../data/trainers'
import { ficheToegang, historiek, jarenBijClub } from '../../data/trainersfiche'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'

const GELDIG: Record<Geldigheid, [string, 'groen' | 'geel' | 'rood']> = {
  geldig: ['geldig', 'groen'],
  verloopt: ['verloopt binnenkort', 'geel'],
  verlopen: ['verlopen', 'rood'],
}
const uur = (n: number) => `${n.toLocaleString('nl-BE')} u`

function toegangVoor(s: Sessie, p: Pick<Persoon, 'id' | 'email'>) {
  return ficheToegang({
    beheer: s.heeft('clubadministratie', 'B') || s.heeft('admin', 'W'),
    schrijven: s.heeft('clubadministratie', 'W') || s.heeft('admin', 'W'),
    opvolging: s.heeft('trainersevaluatie', 'G'),
    eigen: p.id === s.persoon.id || zelfde(p.email, s.email),
  })
}

async function laad(s: Sessie) {
  const [ps, gr, sz, diplomas, bijscholingen, keuzes] = await Promise.all([
    s.repo.lijst('personen', map.persoon),
    s.repo.lijst('gebruikerRollen', map.gebruikerRol),
    s.repo.lijst('seizoenen', map.seizoen).catch(() => []),
    s.repo.lijst('trainerDiplomas', map.trainerDiploma).catch(() => []),
    s.repo.lijst('trainerBijscholingen', map.trainerBijscholing).catch(() => []),
    s.repo.lijst('trainerKeuzes', map.trainerKeuze).catch(() => []),
  ])
  keuzes.sort((a, b) => a.volgorde - b.volgorde || a.naam.localeCompare(b.naam))
  return { ps, gr, sz, diplomas, bijscholingen, keuzes }
}

export function TrainersfichePagina() {
  const { id = '' } = useParams()
  const s = useSessie()
  const { data } = useLaden(() => s.repo.lijst('personen', map.persoon), [s, id])
  if (!data) return <Laden />
  const p = data.find((x) => x.id === id)
  if (!p || !toegangVoor(s, p).zien) return <p className="text-sm text-rood">Fiche niet gevonden of geen toegang.</p>
  const t = toegangVoor(s, p)
  return (
    <>
      <PaginaKop titel={`Trainersfiche ${volledigeNaam(p)}`} uitleg="Persoonlijke gegevens, trainersdiploma's en bijscholing, en de historiek binnen de club.">
        {t.rollen && <Link to={`/admin/gebruikers/${p.id}`} className="text-sm text-gedempt hover:text-rood">Rollen en toegang</Link>}
      </PaginaKop>
      <TrainersficheInhoud persoonId={p.id} />
    </>
  )
}

type Gegevens = { geboortedatum: string; telefoon: string; adres: string; postcode: string; woonplaats: string; nationaliteit: string; lidnummer: string; clubSinds: string; contactNaam: string; contactRelatie: string; contactTelefoon: string; notitie: string }
const gegevensVan = (p: Persoon): Gegevens => ({
  geboortedatum: p.geboortedatum, telefoon: p.telefoon, adres: p.fiche.adres, postcode: p.fiche.postcode, woonplaats: p.fiche.woonplaats, nationaliteit: p.fiche.nationaliteit,
  lidnummer: p.fiche.lidnummer, clubSinds: p.clubSinds ?? '', contactNaam: p.fiche.contactNaam, contactRelatie: p.fiche.contactRelatie, contactTelefoon: p.fiche.contactTelefoon, notitie: p.fiche.notitie,
})
const KOLOM: Record<keyof Gegevens, string> = {
  geboortedatum: 'Geboortedatum', telefoon: 'Telefoon', adres: 'Adres', postcode: 'Postcode', woonplaats: 'Woonplaats', nationaliteit: 'Nationaliteit',
  lidnummer: 'Lidnummer', clubSinds: 'ClubSinds', contactNaam: 'ContactNaam', contactRelatie: 'ContactRelatie', contactTelefoon: 'ContactTelefoon', notitie: 'Notitie',
}
const LABEL: Record<keyof Gegevens, string> = {
  geboortedatum: 'Geboortedatum', telefoon: 'Telefoon', adres: 'Adres', postcode: 'Postcode', woonplaats: 'Woonplaats', nationaliteit: 'Nationaliteit',
  lidnummer: 'Lidnummer bij de bond', clubSinds: 'Bij de club sinds', contactNaam: 'Noodcontact', contactRelatie: 'Relatie noodcontact', contactTelefoon: 'Telefoon noodcontact', notitie: 'Notitie',
}
const DATUMS = new Set<keyof Gegevens>(['geboortedatum', 'clubSinds'])

type DiplomaConcept = Pick<Diploma, 'diplomaId' | 'behaald' | 'geldigTot' | 'notitie'> & { id: string }
type BijscholingConcept = Pick<Bijscholing, 'titel' | 'datum' | 'organisator' | 'notitie'> & { id: string; uren: string }

/** De fiche zelf (ook getoond bij Medewerkers, onder de rollen) */
export function TrainersficheInhoud({ persoonId }: { persoonId: string }) {
  const s = useSessie()
  const actie = useActie()
  const { data, fout, herlaad } = useLaden(() => laad(s), [s, persoonId])
  const [bewerk, setBewerk] = useState<Gegevens | null>(null)
  const [dip, setDip] = useState<DiplomaConcept | null>(null)
  const [bij, setBij] = useState<BijscholingConcept | null>(null)
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const p = data.ps.find((x) => x.id === persoonId)
  if (!p) return null
  const t = toegangVoor(s, p)
  if (!t.zien) return null
  const nu = vandaag()
  const email = p.email
  const naamKeuze = new Map(data.keuzes.map((k) => [k.id, k.naam]))
  const diplomaKeuzes = data.keuzes.filter((k) => k.soort === 'diploma')
  const diplomas = email ? data.diplomas.filter((d) => zelfde(d.trainer, email)).sort((a, b) => b.behaald.localeCompare(a.behaald)) : []
  const bijscholingen = email ? data.bijscholingen.filter((b) => zelfde(b.trainer, email)).sort((a, b) => b.datum.localeCompare(a.datum)) : []
  const seizoen = s.actiefSeizoen
  const urenSeizoen = bijscholingen.filter((b) => !seizoen || (b.datum >= seizoen.start && (!seizoen.einde || b.datum <= seizoen.einde))).reduce((x, b) => x + b.uren, 0)
  const hist = historiek(p.id, data.gr, s.teams, data.sz, s.rollen)
  const g = gegevensVan(p)
  const jaren = jarenBijClub(g.clubSinds, nu)
  const naam = volledigeNaam(p)
  const dossier = s.modules.some((m) => m.code === 'trainersevaluatie' && m.actief) && (s.heeft('trainersevaluatie', 'G') || p.id === s.persoon.id)

  const klaar = (tekst: string) => {
    setDip(null)
    setBij(null)
    setBewerk(null)
    herlaad()
    return tekst
  }
  function gegevensOpslaan(v: Gegevens) {
    void actie.voer(async () => {
      for (const k of DATUMS) if (v[k] && !/^\d{4}-\d{2}-\d{2}$/.test(v[k])) throw new Error(`${LABEL[k]}: geen geldige datum.`)
      const velden = Object.fromEntries((Object.keys(KOLOM) as (keyof Gegevens)[]).filter((k) => v[k].trim() !== g[k]).map((k) => [KOLOM[k], v[k].trim()]))
      if (Object.keys(velden).length) await s.repo.wijzig('personen', p!.id, velden)
      return klaar('Gegevens bewaard.')
    })
  }
  function diplomaOpslaan() {
    const d = dip!
    void actie.voer(async () => {
      const f = controleerDiploma(d)
      if (f.length) throw new Error(f.join(' '))
      const velden = { Title: naamKeuze.get(d.diplomaId) ?? '', DiplomaId: d.diplomaId, Behaald: d.behaald, GeldigTot: d.geldigTot, Notitie: d.notitie.trim() }
      if (d.id) await s.repo.wijzig('trainerDiplomas', d.id, velden)
      else await s.repo.maak('trainerDiplomas', { ...velden, Trainer: email, Door: s.email })
      return klaar(d.id ? 'Diploma aangepast.' : 'Diploma toegevoegd.')
    })
  }
  function bijscholingOpslaan() {
    const b = bij!
    void actie.voer(async () => {
      const uren = Number(b.uren.replace(',', '.'))
      const f = controleerBijscholing({ titel: b.titel, datum: b.datum, uren })
      if (f.length) throw new Error(f.join(' '))
      const velden = { Title: b.titel.trim(), Datum: b.datum, Uren: uren, Organisator: b.organisator.trim(), Notitie: b.notitie.trim() }
      if (b.id) await s.repo.wijzig('trainerBijscholingen', b.id, velden)
      else await s.repo.maak('trainerBijscholingen', { ...velden, Trainer: email, Door: s.email })
      return klaar(b.id ? 'Bijscholing aangepast.' : 'Bijscholing toegevoegd.')
    })
  }
  function weg(lijst: 'trainerDiplomas' | 'trainerBijscholingen', id: string, wat: string) {
    if (!window.confirm(`${wat} verwijderen?`)) return
    void actie.voer(async () => {
      await s.repo.verwijder(lijst, id, `${wat} van ${naam}`)
      return klaar(`${wat} verwijderd.`)
    })
  }
  const toon = (k: keyof Gegevens) => (g[k] ? (DATUMS.has(k) ? datumNl(g[k]) : g[k]) : '–')

  return (
    <section aria-label="Trainersfiche" className="mt-4">
      <Melding ok={actie.ok} fout={actie.fout} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Kaart aria-label="Persoonlijke gegevens">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="font-semibold">Persoonlijke gegevens</h2>
            {t.gegevens && !bewerk && <Knop variant="secundair" onClick={() => setBewerk(g)}>Gegevens aanpassen</Knop>}
          </div>
          {bewerk ? (
            <form className="grid gap-2 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); gegevensOpslaan(bewerk) }}>
              {(Object.keys(LABEL) as (keyof Gegevens)[]).map((k) => (
                <div key={k} className={cn(k === 'notitie' || k === 'adres' ? 'sm:col-span-2' : '')}>
                  <label className="label" htmlFor={`tf-${k}`}>{LABEL[k]}</label>
                  {k === 'notitie' ? (
                    <textarea id={`tf-${k}`} className="veld" rows={2} value={bewerk[k]} onChange={(e) => setBewerk({ ...bewerk, [k]: e.target.value })} />
                  ) : (
                    <input id={`tf-${k}`} type={DATUMS.has(k) ? 'date' : 'text'} className="veld" value={bewerk[k]} onChange={(e) => setBewerk({ ...bewerk, [k]: e.target.value })} />
                  )}
                </div>
              ))}
              <div className="flex gap-2 sm:col-span-2">
                <Knop type="submit" disabled={actie.bezig}>Gegevens opslaan</Knop>
                <Knop type="button" variant="stil" onClick={() => setBewerk(null)}>Annuleren</Knop>
              </div>
            </form>
          ) : (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-gedempt">E-mailadres</dt><dd>{p.email || '–'}</dd>
              {(Object.keys(LABEL) as (keyof Gegevens)[]).map((k) => (
                <div key={k} className="contents">
                  <dt className="text-gedempt">{LABEL[k]}</dt>
                  <dd className="whitespace-pre-line">{toon(k)}{k === 'clubSinds' && jaren !== null ? ` (${jaren} jaar)` : ''}</dd>
                </div>
              ))}
            </dl>
          )}
          <p className="mt-2 text-xs text-gedempt">Enkel de clubadministratie, de TVJO en {p.voornaam} zelf zien deze fiche.</p>
        </Kaart>

        <Kaart aria-label="Historiek binnen de club">
          <h2 className="mb-2 font-semibold">Historiek binnen de club</h2>
          {hist.length === 0 ? (
            <p className="text-sm text-gedempt">Nog geen functies in de app.</p>
          ) : (
            <table className="tabel">
              <thead><tr><th>Seizoen</th><th>Functie</th><th>Team</th></tr></thead>
              <tbody>
                {hist.map((h) => <tr key={`${h.seizoen}|${h.wat}|${h.waar}`}><td>{h.seizoen || 'doorlopend'}</td><td>{hoofdletter(h.wat)}</td><td>{hoofdletter(h.waar)}</td></tr>)}
              </tbody>
            </table>
          )}
          <p className="mt-2 text-xs text-gedempt">Uit de functies in de app (Medewerkers). Wat vóór de app gebeurde, kan in de notitie.</p>
          {dossier && <Link to={`/trainersevaluatie/trainer/${p.id}`} className="mt-2 inline-block text-sm font-semibold hover:text-rood">Evaluaties (trainersdossier) →</Link>}
        </Kaart>

        <Kaart aria-label="Trainersdiploma's">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="font-semibold">Trainersdiploma's</h2>
            {t.diplomas && email && !dip && diplomaKeuzes.some((k) => k.actief) && (
              <Knop variant="secundair" onClick={() => setDip({ id: '', diplomaId: '', behaald: '', geldigTot: '', notitie: '' })}>Diploma toevoegen</Knop>
            )}
          </div>
          {!email && <p className="text-sm text-gedempt">Vul eerst een e-mailadres in (Medewerkers) om diploma's en bijscholing bij te houden.</p>}
          {dip && (
            <div className="mb-3 grid gap-2 rounded-xl border border-rand p-3 sm:grid-cols-2" role="group" aria-label={dip.id ? 'Diploma aanpassen' : 'Nieuw diploma'}>
              <div className="sm:col-span-2"><label className="label" htmlFor="d-diploma">Diploma</label>
                <select id="d-diploma" className="veld" value={dip.diplomaId} onChange={(e) => setDip({ ...dip, diplomaId: e.target.value })}>
                  <option value="">Kies...</option>
                  {diplomaKeuzes.filter((k) => k.actief || k.id === dip.diplomaId).map((k) => <option key={k.id} value={k.id}>{hoofdletter(String(k.naam))}</option>)}
                </select>
              </div>
              <div><label className="label" htmlFor="d-behaald">Behaald op</label><input id="d-behaald" type="date" className="veld" value={dip.behaald} onChange={(e) => setDip({ ...dip, behaald: e.target.value })} /></div>
              <div><label className="label" htmlFor="d-tot">Geldig tot <span className="font-normal text-gedempt">(leeg = onbeperkt)</span></label><input id="d-tot" type="date" className="veld" value={dip.geldigTot} onChange={(e) => setDip({ ...dip, geldigTot: e.target.value })} /></div>
              <div className="sm:col-span-2"><label className="label" htmlFor="d-notitie">Notitie bij het diploma</label><input id="d-notitie" className="veld" value={dip.notitie} onChange={(e) => setDip({ ...dip, notitie: e.target.value })} /></div>
              <div className="flex gap-2 sm:col-span-2"><Knop onClick={diplomaOpslaan} disabled={actie.bezig}>Diploma opslaan</Knop><Knop variant="stil" onClick={() => setDip(null)}>Annuleren</Knop></div>
            </div>
          )}
          {email && diplomas.length === 0 && <p className="text-sm text-gedempt">Nog geen diploma's ingevuld.</p>}
          {diplomas.length > 0 && (
            <ul className="divide-y divide-rand text-sm" aria-label="Behaalde diploma's">
              {diplomas.map((d) => {
                const gd = geldigheid(d, nu)
                const titel = naamKeuze.get(d.diplomaId) ?? 'Onbekend diploma'
                return (
                  <li key={d.id} className="flex flex-wrap items-center gap-2 py-2">
                    <span className="min-w-40 flex-1">
                      <span className="font-semibold">{titel}</span>
                      <span className="block text-xs text-gedempt">
                        {d.behaald ? `behaald ${datumNl(d.behaald)}` : 'datum onbekend'}{d.geldigTot ? ` · geldig tot ${datumNl(d.geldigTot)}` : ' · onbeperkt geldig'}{d.notitie ? ` · ${d.notitie}` : ''}
                      </span>
                    </span>
                    <Badge kleur={GELDIG[gd][1]}>{GELDIG[gd][0]}</Badge>
                    {t.diplomas && (
                      <span className="flex gap-1">
                        <Knop variant="stil" className="px-2 py-1 text-xs" aria-label={`Aanpassen: ${titel}`} onClick={() => setDip({ id: d.id, diplomaId: d.diplomaId, behaald: d.behaald, geldigTot: d.geldigTot, notitie: d.notitie })}>Aanpassen</Knop>
                        <Knop variant="stil" className="px-2 py-1 text-xs text-rood" aria-label={`Verwijderen: ${titel}`} onClick={() => weg('trainerDiplomas', d.id, `Diploma ${titel}`)}>Verwijderen</Knop>
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
          {t.diplomas && email && !diplomaKeuzes.some((k) => k.actief) && <p className="mt-2 text-xs text-gedempt">Stel eerst de lijst van diploma's van de club op.</p>}
          {(t.rollen || s.heeft('trainersevaluatie', 'G')) && <Link to="/staf/diplomas" className="mt-2 inline-block text-xs text-gedempt hover:text-rood">Lijst van diploma's van de club beheren</Link>}
        </Kaart>

        <Kaart aria-label="Bijscholing">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold">Bijscholing</h2>
              <p className="text-xs text-gedempt">{urenSeizoen.toLocaleString('nl-BE')} uur dit seizoen</p>
            </div>
            {t.diplomas && email && !bij && <Knop variant="secundair" onClick={() => setBij({ id: '', titel: '', datum: '', uren: '', organisator: '', notitie: '' })}>Bijscholing toevoegen</Knop>}
          </div>
          {bij && (
            <div className="mb-3 grid gap-2 rounded-xl border border-rand p-3 sm:grid-cols-2" role="group" aria-label={bij.id ? 'Bijscholing aanpassen' : 'Nieuwe bijscholing'}>
              <div className="sm:col-span-2"><label className="label" htmlFor="b-titel">Naam van de bijscholing</label><input id="b-titel" className="veld" value={bij.titel} onChange={(e) => setBij({ ...bij, titel: e.target.value })} /></div>
              <div><label className="label" htmlFor="b-datum">Datum</label><input id="b-datum" type="date" className="veld" value={bij.datum} onChange={(e) => setBij({ ...bij, datum: e.target.value })} /></div>
              <div><label className="label" htmlFor="b-uren">Uren</label><input id="b-uren" inputMode="decimal" className="veld" value={bij.uren} onChange={(e) => setBij({ ...bij, uren: e.target.value })} /></div>
              <div className="sm:col-span-2"><label className="label" htmlFor="b-org">Organisator</label><input id="b-org" className="veld" value={bij.organisator} onChange={(e) => setBij({ ...bij, organisator: e.target.value })} /></div>
              <div className="sm:col-span-2"><label className="label" htmlFor="b-notitie">Notitie bij de bijscholing</label><input id="b-notitie" className="veld" value={bij.notitie} onChange={(e) => setBij({ ...bij, notitie: e.target.value })} /></div>
              <div className="flex gap-2 sm:col-span-2"><Knop onClick={bijscholingOpslaan} disabled={actie.bezig}>Bijscholing opslaan</Knop><Knop variant="stil" onClick={() => setBij(null)}>Annuleren</Knop></div>
            </div>
          )}
          {email && bijscholingen.length === 0 && <p className="text-sm text-gedempt">Nog geen bijscholing ingevuld.</p>}
          {bijscholingen.length > 0 && (
            <ul className="divide-y divide-rand text-sm" aria-label="Gevolgde bijscholingen">
              {bijscholingen.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center gap-2 py-2">
                  <span className="min-w-40 flex-1">
                    <span className="font-semibold">{b.titel}</span>
                    <span className="block text-xs text-gedempt">{datumNl(b.datum)} · {uur(b.uren)}{b.organisator ? ` · ${b.organisator}` : ''}{b.notitie ? ` · ${b.notitie}` : ''}</span>
                  </span>
                  {t.diplomas && (
                    <span className="flex gap-1">
                      <Knop variant="stil" className="px-2 py-1 text-xs" aria-label={`Aanpassen: ${b.titel}`} onClick={() => setBij({ id: b.id, titel: b.titel, datum: b.datum, uren: String(b.uren), organisator: b.organisator, notitie: b.notitie })}>Aanpassen</Knop>
                      <Knop variant="stil" className="px-2 py-1 text-xs text-rood" aria-label={`Verwijderen: ${b.titel}`} onClick={() => weg('trainerBijscholingen', b.id, `Bijscholing ${b.titel}`)}>Verwijderen</Knop>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Kaart>
      </div>
    </section>
  )
}

// ------------------------------------------------------------ lijst van diploma's van de club

export function DiplomaLijst() {
  const s = useSessie()
  const mag = s.heeft('clubadministratie', 'B') || s.heeft('admin', 'W') || s.heeft('trainersevaluatie', 'G')
  const actie = useActie()
  const { data, herlaad } = useLaden(() => laad(s), [s])
  const [nieuw, setNieuw] = useState('')
  const [bewerk, setBewerk] = useState<Keuze | null>(null)
  if (!mag) return <Vereist ok={false}>{null}</Vereist>
  if (!data) return <Laden />
  const lijst = data.keuzes.filter((k) => k.soort === 'diploma')

  function toevoegen() {
    void actie.voer(async () => {
      const naam = nieuw.trim()
      if (!naam) throw new Error('Geef een naam.')
      if (lijst.some((k) => k.naam.toLowerCase() === naam.toLowerCase())) throw new Error(`${naam} staat al in de lijst.`)
      await s.repo.maak('trainerKeuzes', { Title: naam, Soort: 'diploma', Omschrijving: '', Actief: true, Volgorde: Math.max(0, ...lijst.map((k) => k.volgorde)) + 1 })
      setNieuw('')
      herlaad()
      return `${naam} toegevoegd.`
    })
  }
  const wijzig = (k: Keuze, velden: Record<string, unknown>, ok: string) =>
    void actie.voer(async () => {
      await s.repo.wijzig('trainerKeuzes', k.id, velden)
      setBewerk(null)
      herlaad()
      return ok
    })
  function weg(k: Keuze) {
    if (!window.confirm(`${k.naam} verwijderen?`)) return
    void actie.voer(async () => {
      await s.repo.verwijder('trainerKeuzes', k.id, k.naam)
      herlaad()
      return `${k.naam} verwijderd.`
    })
  }

  return (
    <>
      <PaginaKop titel="Diploma's van de club" uitleg="De trainersdiploma's en attesten die de club opvolgt, zoals de club ze noemt. Wat al gebruikt is, kan je niet verwijderen, wel verbergen." />
      <Melding ok={actie.ok} fout={actie.fout} />
      <Kaart aria-label="Diploma's van de club" className="max-w-2xl">
        <ul className="mb-3 divide-y divide-rand text-sm" aria-label="Lijst diploma's">
          {lijst.map((k) =>
            bewerk?.id === k.id ? (
              <li key={k.id} className="grid gap-2 py-2">
                <input aria-label="Naam" className="veld" value={bewerk.naam} onChange={(e) => setBewerk({ ...bewerk, naam: e.target.value })} />
                <input aria-label="Omschrijving" className="veld" placeholder="Korte uitleg (optioneel)" value={bewerk.omschrijving} onChange={(e) => setBewerk({ ...bewerk, omschrijving: e.target.value })} />
                <span className="flex gap-1">
                  <Knop onClick={() => (bewerk.naam.trim() ? wijzig(k, { Title: bewerk.naam.trim(), Omschrijving: bewerk.omschrijving.trim() }, 'Aangepast.') : actie.setFout('Geef een naam.'))}>Opslaan</Knop>
                  <Knop variant="stil" onClick={() => setBewerk(null)}>Annuleren</Knop>
                </span>
              </li>
            ) : (
              <li key={k.id} className="flex flex-wrap items-center gap-2 py-2">
                <span className={cn('min-w-40 flex-1', !k.actief && 'text-gedempt')}>
                  <span className="font-semibold">{k.naam}</span>
                  {k.omschrijving && <span className="block text-xs text-gedempt">{k.omschrijving}</span>}
                </span>
                {!k.actief && <Badge kleur="grijs">verborgen</Badge>}
                <Knop variant="stil" className="px-2 py-1 text-xs" aria-label={`Aanpassen: ${k.naam}`} onClick={() => setBewerk(k)}>Aanpassen</Knop>
                <Knop variant="stil" className="px-2 py-1 text-xs" aria-label={`${k.actief ? 'Verbergen' : 'Tonen'}: ${k.naam}`} onClick={() => wijzig(k, { Actief: !k.actief }, k.actief ? `${k.naam} verborgen.` : `${k.naam} terug zichtbaar.`)}>{k.actief ? 'Verbergen' : 'Tonen'}</Knop>
                {!keuzeGebruikt(k, data.diplomas, []) && (
                  <Knop variant="stil" className="px-2 py-1 text-xs text-rood" aria-label={`Verwijderen: ${k.naam}`} onClick={() => weg(k)}>Verwijderen</Knop>
                )}
              </li>
            ),
          )}
        </ul>
        <div className="flex gap-2">
          <input aria-label="Nieuw diploma" className="veld" value={nieuw} onChange={(e) => setNieuw(e.target.value)} placeholder="Nieuw diploma" />
          <Knop onClick={toevoegen} disabled={actie.bezig}>Toevoegen</Knop>
        </div>
      </Kaart>
    </>
  )
}

// ------------------------------------------------------------ startpagina

/** Diploma's van de gebruiker die verlopen of binnenkort verlopen */
export function MijnDiplomas() {
  const s = useSessie()
  const { data } = useLaden(
    async () => Promise.all([s.repo.lijst('trainerDiplomas', map.trainerDiploma).catch(() => []), s.repo.lijst('trainerKeuzes', map.trainerKeuze).catch(() => [])]),
    [s],
  )
  if (!data || !s.email) return null
  const m = voorMij(s.email, data[0], [], vandaag())
  if (!m.diplomas.length) return null
  const naam = new Map(data[1].map((k) => [k.id, k.naam]))
  return (
    <Kaart aria-label="Mijn diploma's">
      <h2 className="mb-2 font-semibold">Mijn diploma's</h2>
      <ul className="divide-y divide-rand text-sm">
        {m.diplomas.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-2 py-2">
            <Link to={`/staf/${s.persoon.id}`} className="hover:text-rood">{naam.get(d.diplomaId) ?? 'Diploma'}</Link>
            <span className="text-xs font-semibold text-rood">{geldigheid(d, vandaag()) === 'verlopen' ? 'verlopen' : 'verloopt'} {datumNl(d.geldigTot)}</span>
          </li>
        ))}
      </ul>
    </Kaart>
  )
}
