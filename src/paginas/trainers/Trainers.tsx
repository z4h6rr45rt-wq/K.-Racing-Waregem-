import { hoofdletter } from '../../data/tekst'
import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useSessie, type Sessie } from '../../sessie'
import { map } from '../../data/repo'
import {
  BEOORDELINGEN,
  TRAINER_ROLLEN,
  controleerBijscholing,
  controleerDiploma,
  geldigheid,
  isBegeleider,
  keuzeGebruikt,
  magBezoekWijzigen,
  magBezoekZien,
  magDossierAanvullen,
  magDossierZien,
  magReageren,
  naarCsv,
  samenvatting,
  voorMij,
  zelfde,
  type Beoordeling,
  type Bezoek,
  type BezoekPunt,
  type Bijscholing,
  type Diploma,
  type Geldigheid,
  type Keuze,
  type TrRecht,
} from '../../data/trainers'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'
import { laadStaf } from '../communicatie/staf'

const M = 'trainersontwikkeling'
const trRecht = (s: Sessie): TrRecht => ({ email: s.email, heeft: (h) => s.heeftErgens(M, h) })

async function laad(s: Sessie) {
  const [keuzes, diplomas, bijscholingen, bezoeken, staf] = await Promise.all([
    s.repo.lijst('trainerKeuzes', map.trainerKeuze),
    s.repo.lijst('trainerDiplomas', map.trainerDiploma),
    s.repo.lijst('trainerBijscholingen', map.trainerBijscholing),
    s.repo.lijst('trainingsbezoeken', map.trainingsbezoek),
    laadStaf(s, M),
  ])
  const rolNaam = new Map(s.rollen.map((r) => [r.code, r.naam]))
  const trainers = staf.staf
    .filter((x) => TRAINER_ROLLEN.some((c) => x.profiel.rolCodes.has(c)))
    .map((x) => ({
      email: x.email,
      naam: staf.naamVan(x.email),
      rollen: TRAINER_ROLLEN.filter((c) => x.profiel.rolCodes.has(c)).map((c) => rolNaam.get(c) ?? c).join(', '),
      teamIds: [...x.profiel.teamIds],
    }))
  keuzes.sort((a, b) => a.volgorde - b.volgorde || a.naam.localeCompare(b.naam))
  return { keuzes, diplomas, bijscholingen, bezoeken, naamVan: staf.naamVan, trainers }
}
type Data = Awaited<ReturnType<typeof laad>>

const GELDIG: Record<Geldigheid | 'geen', [string, 'groen' | 'geel' | 'rood']> = {
  geldig: ['geldig', 'groen'],
  verloopt: ['verloopt binnenkort', 'geel'],
  verlopen: ['verlopen', 'rood'],
  geen: ['geen diploma', 'rood'],
}
const BEOORDELING_KLEUR = { sterk: 'groen', 'in orde': 'grijs', werkpunt: 'geel' } as const
const uur = (n: number) => `${n.toLocaleString('nl-BE')} u`
const teamNamen = (s: Sessie, ids: string[]) => ids.map((id) => s.teams.find((t) => t.id === id)?.naam).filter(Boolean).join(', ')

// ------------------------------------------------------------ overzicht

export function Trainersontwikkeling() {
  const s = useSessie()
  const r = trRecht(s)
  if (!r.heeft('B')) return <Vereist ok={false}>{null}</Vereist>
  return isBegeleider(r) ? <Overzicht /> : <Dossier email={s.email} />
}

function Overzicht() {
  const s = useSessie()
  const r = trRecht(s)
  const { data, fout } = useLaden(() => laad(s), [s])
  const [zoek, setZoek] = useState('')
  const [aandacht, setAandacht] = useState(false)
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const nu = vandaag()
  const seizoen = s.actiefSeizoen ? { start: s.actiefSeizoen.start, einde: s.actiefSeizoen.einde } : null
  const rijen = data.trainers.map((t) => ({ ...t, sv: samenvatting(t.email, data.diplomas, data.bijscholingen, data.bezoeken, nu, seizoen) }))
  const lijst = rijen.filter((t) => (!aandacht || t.sv.aandacht) && (!zoek || t.naam.toLowerCase().includes(zoek.toLowerCase())))
  const naamKeuze = new Map(data.keuzes.map((k) => [k.id, k.naam]))
  const concepten = data.bezoeken.filter((b) => !b.gedeeld && zelfde(b.bezoeker, s.email))

  function exporteer() {
    const csv = naarCsv(
      rijen.map((t) => ({
        naam: t.naam,
        email: t.email,
        rollen: t.rollen,
        diplomas: data!.diplomas
          .filter((d) => zelfde(d.trainer, t.email))
          .map((d) => `${naamKeuze.get(d.diplomaId) ?? '?'}${d.geldigTot ? ` (tot ${d.geldigTot})` : ''}`)
          .join(', '),
        uren: t.sv.uren,
        bezoeken: t.sv.bezoeken,
      })),
    )
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `trainers-${nu}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <>
      <PaginaKop titel="Trainersontwikkeling" uitleg={`Diploma's, bijscholing en trainingsbezoeken van de trainers${s.actiefSeizoen ? ` · seizoen ${s.actiefSeizoen.naam}` : ''}. Een trainer ziet enkel het eigen dossier.`}>
        <div className="flex flex-wrap gap-2">
          {r.heeft('E') && <Knop variant="secundair" onClick={exporteer}>Exporteren (CSV)</Knop>}
          <Link to="/trainers/instellingen" className="rounded-xl border border-rand px-4 py-2.5 text-sm font-medium hover:border-inkt">Diploma's en aandachtspunten</Link>
        </div>
      </PaginaKop>
      {concepten.length > 0 && (
        <Kaart aria-label="Nog niet gedeeld" className="mb-4 border-geel">
          <h2 className="mb-1 font-semibold">Nog niet gedeeld met de trainer</h2>
          <ul className="text-sm">
            {concepten.map((b) => (
              <li key={b.id}><Link to={`/trainers/bezoek/${b.id}`} className="hover:text-rood">Bezoek bij {data.naamVan(b.trainer)} op {datumNl(b.datum)}</Link></li>
            ))}
          </ul>
        </Kaart>
      )}
      <Kaart className="mb-4 flex flex-wrap items-end gap-3">
        <div><label className="label" htmlFor="tr-zoek">Naam</label><input id="tr-zoek" className="veld" value={zoek} onChange={(e) => setZoek(e.target.value)} placeholder="Zoeken..." /></div>
        <label className="flex items-center gap-2 pb-2.5 text-sm"><input type="checkbox" checked={aandacht} onChange={(e) => setAandacht(e.target.checked)} /> Enkel wie aandacht nodig heeft (geen, verlopen of bijna verlopen diploma)</label>
      </Kaart>
      <Kaart className="overflow-x-auto p-0">
        {lijst.length === 0 ? (
          <p className="p-5 text-sm text-gedempt">Geen trainers gevonden.</p>
        ) : (
          <table className="tabel" aria-label="Trainers">
            <thead>
              <tr><th>Naam</th><th>Rol</th><th className="hidden md:table-cell">Team</th><th>Diploma</th><th>Bijscholing</th><th>Bezoeken</th><th className="hidden sm:table-cell">Laatste bezoek</th></tr>
            </thead>
            <tbody>
              {lijst.map((t) => (
                <tr key={t.email}>
                  <td><Link to={`/trainers/t/${encodeURIComponent(t.email)}`} className="font-medium hover:text-rood">{t.naam}</Link></td>
                  <td className="text-sm">{t.rollen}</td>
                  <td className="hidden text-sm md:table-cell">{teamNamen(s, t.teamIds)}</td>
                  <td><Badge kleur={GELDIG[t.sv.diploma][1]}>{GELDIG[t.sv.diploma][0]}</Badge></td>
                  <td className="text-sm">{uur(t.sv.uren)}</td>
                  <td className="text-sm">{t.sv.bezoeken}</td>
                  <td className="hidden text-sm sm:table-cell">{t.sv.laatsteBezoek ? datumNl(t.sv.laatsteBezoek) : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Kaart>
      <p className="mt-3 text-xs text-gedempt">Uren en bezoeken tellen voor het actieve seizoen. Een diploma "verloopt binnenkort" als het binnen 90 dagen afloopt.</p>
    </>
  )
}

// ------------------------------------------------------------ dossier van een trainer

export function TrainerDossierPagina() {
  const { email = '' } = useParams()
  return <Dossier email={decodeURIComponent(email)} />
}

type DiplomaConcept = Pick<Diploma, 'diplomaId' | 'behaald' | 'geldigTot' | 'notitie'> & { id: string }
type BijscholingConcept = Pick<Bijscholing, 'titel' | 'datum' | 'organisator' | 'notitie'> & { id: string; uren: string }

function Dossier({ email }: { email: string }) {
  const s = useSessie()
  const r = trRecht(s)
  const actie = useActie()
  const { data, fout, herlaad } = useLaden(() => laad(s), [s, email])
  const [dip, setDip] = useState<DiplomaConcept | null>(null)
  const [bij, setBij] = useState<BijscholingConcept | null>(null)
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  if (!magDossierZien(email, r)) return <p className="text-sm text-rood">Dit dossier is niet gevonden of u heeft geen toegang.</p>
  const nu = vandaag()
  const eigen = zelfde(email, s.email)
  const begeleider = isBegeleider(r)
  const aanvullen = magDossierAanvullen(email, r)
  const trainer = data.trainers.find((t) => zelfde(t.email, email))
  const naamKeuze = new Map(data.keuzes.map((k) => [k.id, k.naam]))
  const diplomaKeuzes = data.keuzes.filter((k) => k.soort === 'diploma')
  const diplomas = data.diplomas.filter((d) => zelfde(d.trainer, email)).sort((a, b) => b.behaald.localeCompare(a.behaald))
  const bijscholingen = data.bijscholingen.filter((b) => zelfde(b.trainer, email)).sort((a, b) => b.datum.localeCompare(a.datum))
  const bezoeken = data.bezoeken.filter((b) => zelfde(b.trainer, email) && magBezoekZien(b, r)).sort((a, b) => b.datum.localeCompare(a.datum))
  const seizoen = s.actiefSeizoen
  const urenSeizoen = bijscholingen.filter((b) => !seizoen || (b.datum >= seizoen.start && (!seizoen.einde || b.datum <= seizoen.einde))).reduce((t, b) => t + b.uren, 0)
  const naam = trainer?.naam ?? data.naamVan(email)

  const klaar = (tekst: string) => {
    setDip(null)
    setBij(null)
    herlaad()
    return tekst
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

  return (
    <>
      {begeleider && <Link to="/trainers" className="text-sm text-gedempt hover:text-rood">← Trainers</Link>}
      <PaginaKop
        titel={eigen && !begeleider ? 'Mijn ontwikkeling' : naam}
        uitleg={[trainer?.rollen, trainer && teamNamen(s, trainer.teamIds)].filter(Boolean).join(' · ') || 'Trainersdossier'}
      >
        {begeleider && !eigen && <Link to={`/trainers/bezoek/nieuw?trainer=${encodeURIComponent(email)}`} className="rounded-xl bg-rood px-4 py-2.5 text-sm font-semibold text-white hover:bg-rood-donker">Nieuw trainingsbezoek</Link>}
      </PaginaKop>
      <Melding ok={actie.ok} fout={actie.fout} />
      {eigen && !begeleider && <p className="mb-4 max-w-3xl text-sm text-gedempt">Enkel u, de TVJO en de coördinatoren zien dit dossier. Andere trainers zien het niet.</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        <Kaart aria-label="Diploma's">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="font-semibold">Diploma's</h2>
            {aanvullen && !dip && diplomaKeuzes.some((k) => k.actief) && (
              <Knop variant="secundair" onClick={() => setDip({ id: '', diplomaId: '', behaald: '', geldigTot: '', notitie: '' })}>Diploma toevoegen</Knop>
            )}
          </div>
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
          {diplomas.length === 0 ? (
            <p className="text-sm text-gedempt">Nog geen diploma's ingevuld.</p>
          ) : (
            <ul className="divide-y divide-rand text-sm" aria-label="Behaalde diploma's">
              {diplomas.map((d) => {
                const g = geldigheid(d, nu)
                const titel = naamKeuze.get(d.diplomaId) ?? 'Onbekend diploma'
                return (
                  <li key={d.id} className="flex flex-wrap items-center gap-2 py-2">
                    <span className="min-w-40 flex-1">
                      <span className="font-semibold">{titel}</span>
                      <span className="block text-xs text-gedempt">
                        {d.behaald ? `behaald ${datumNl(d.behaald)}` : 'datum onbekend'}{d.geldigTot ? ` · geldig tot ${datumNl(d.geldigTot)}` : ' · onbeperkt geldig'}{d.notitie ? ` · ${d.notitie}` : ''}
                      </span>
                    </span>
                    <Badge kleur={GELDIG[g][1]}>{GELDIG[g][0]}</Badge>
                    {aanvullen && (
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
          {aanvullen && !diplomaKeuzes.some((k) => k.actief) && <p className="mt-2 text-xs text-gedempt">De TVJO stelt eerst de lijst van diploma's op.</p>}
        </Kaart>

        <Kaart aria-label="Bijscholing">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold">Bijscholing</h2>
              <p className="text-xs text-gedempt">{urenSeizoen.toLocaleString('nl-BE')} uur dit seizoen</p>
            </div>
            {aanvullen && !bij && <Knop variant="secundair" onClick={() => setBij({ id: '', titel: '', datum: '', uren: '', organisator: '', notitie: '' })}>Bijscholing toevoegen</Knop>}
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
          {bijscholingen.length === 0 ? (
            <p className="text-sm text-gedempt">Nog geen bijscholing ingevuld.</p>
          ) : (
            <ul className="divide-y divide-rand text-sm" aria-label="Gevolgde bijscholingen">
              {bijscholingen.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center gap-2 py-2">
                  <span className="min-w-40 flex-1">
                    <span className="font-semibold">{b.titel}</span>
                    <span className="block text-xs text-gedempt">{datumNl(b.datum)} · {uur(b.uren)}{b.organisator ? ` · ${b.organisator}` : ''}{b.notitie ? ` · ${b.notitie}` : ''}</span>
                  </span>
                  {aanvullen && (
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

        <Kaart aria-label="Trainingsbezoeken" className="lg:col-span-2">
          <h2 className="mb-2 font-semibold">Trainingsbezoeken</h2>
          {bezoeken.length === 0 ? (
            <p className="text-sm text-gedempt">{eigen ? 'Nog geen gedeelde feedback van een trainingsbezoek.' : 'Nog geen bezoeken.'}</p>
          ) : (
            <ul className="divide-y divide-rand text-sm" aria-label="Bezoeken">
              {bezoeken.map((b) => {
                const werk = b.punten.filter((p) => p.beoordeling === 'werkpunt').length
                return (
                  <li key={b.id} className="flex flex-wrap items-center gap-2 py-2">
                    <Link to={`/trainers/bezoek/${b.id}`} className="min-w-40 flex-1 hover:text-rood">
                      <span className="font-semibold">Bezoek van {datumNl(b.datum)}</span>
                      <span className="block text-xs text-gedempt">door {data.naamVan(b.bezoeker)}{b.teamId ? ` · ${teamNamen(s, [b.teamId])}` : ''}{werk ? ` · ${werk} werkpunt(en)` : ''}</span>
                    </Link>
                    {!b.gedeeld && <Badge kleur="grijs">concept</Badge>}
                    {b.gedeeld && (b.reactie ? <Badge kleur="groen">gereageerd</Badge> : <Badge kleur="geel">{eigen ? 'nieuw' : 'gedeeld'}</Badge>)}
                  </li>
                )
              })}
            </ul>
          )}
        </Kaart>
      </div>
    </>
  )
}

// ------------------------------------------------------------ trainingsbezoek

export function BezoekPagina() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const s = useSessie()
  const { data, fout, herlaad } = useLaden(() => laad(s), [s, id])
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  if (id === 'nieuw') {
    const trainer = params.get('trainer') ?? ''
    const r = trRecht(s)
    if (!isBegeleider(r) || !trainer || zelfde(trainer, s.email)) return <p className="text-sm text-rood">U kan hier geen bezoek aanmaken.</p>
    const leeg: Bezoek = { id: '', trainer, bezoeker: s.email, datum: vandaag(), teamId: '', punten: [], algemeen: '', gedeeld: false, reactie: '', reactieOp: '' }
    return <BezoekFormulier key="nieuw" data={data} bezoek={leeg} herlaad={herlaad} />
  }
  const b = data.bezoeken.find((x) => x.id === id)
  if (!b || !magBezoekZien(b, trRecht(s))) return <p className="text-sm text-rood">Bezoek niet gevonden of geen toegang.</p>
  return magBezoekWijzigen(b, trRecht(s)) ? <BezoekFormulier key={b.id} data={data} bezoek={b} herlaad={herlaad} /> : <BezoekLezen data={data} bezoek={b} herlaad={herlaad} />
}

/** Punten van het bezoek, aangevuld met de actieve aandachtspunten die er nog niet in staan */
function allePunten(b: Bezoek, keuzes: Keuze[]): BezoekPunt[] {
  const extra = keuzes.filter((k) => k.soort === 'aandachtspunt' && k.actief && !b.punten.some((p) => p.puntId === k.id))
  return [...b.punten, ...extra.map((k) => ({ puntId: k.id, beoordeling: '' as Beoordeling, feedback: '' }))]
}

function BezoekKop({ data, bezoek }: { data: Data; bezoek: Bezoek }) {
  return (
    <>
      <Link to={`/trainers/t/${encodeURIComponent(bezoek.trainer)}`} className="text-sm text-gedempt hover:text-rood">← {data.naamVan(bezoek.trainer)}</Link>
      <PaginaKop titel={`Trainingsbezoek bij ${data.naamVan(bezoek.trainer)}`} uitleg={bezoek.id ? `Door ${data.naamVan(bezoek.bezoeker)} · ${bezoek.gedeeld ? 'gedeeld met de trainer' : 'concept: de trainer ziet dit nog niet'}` : 'Nieuw bezoek'} />
    </>
  )
}

function BezoekFormulier({ data, bezoek, herlaad }: { data: Data; bezoek: Bezoek; herlaad: () => void }) {
  const s = useSessie()
  const nav = useNavigate()
  const actie = useActie()
  const melding = (useLocation().state as { melding?: string } | null)?.melding
  const [b, setB] = useState<Bezoek>({ ...bezoek, punten: allePunten(bezoek, data.keuzes) })
  const naam = new Map(data.keuzes.map((k) => [k.id, k]))
  const trainer = data.trainers.find((t) => zelfde(t.email, b.trainer))
  const teams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && (trainer?.teamIds.includes(t.id) || t.id === b.teamId))
  const zetPunt = (puntId: string, v: Partial<BezoekPunt>) => setB({ ...b, punten: b.punten.map((p) => (p.puntId === puntId ? { ...p, ...v } : p)) })

  function opslaan(delen: boolean) {
    void actie.voer(async () => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(b.datum)) throw new Error('Kies de datum van het bezoek.')
      // lege punten van niet-actieve keuzes niet bewaren
      const punten = b.punten.filter((p) => p.beoordeling || p.feedback.trim() || naam.get(p.puntId)?.actief)
      const velden = {
        Title: `Bezoek ${b.datum}`, Datum: b.datum, TeamId: b.teamId, Punten: JSON.stringify(punten.map((p) => ({ ...p, feedback: p.feedback.trim() }))),
        Algemeen: b.algemeen.trim(), Gedeeld: delen || b.gedeeld,
      }
      if (!b.id) {
        const item = await s.repo.maak('trainingsbezoeken', { ...velden, Trainer: b.trainer, Bezoeker: s.email, Reactie: '', ReactieOp: '' })
        nav(`/trainers/bezoek/${item.id}`, { replace: true, state: { melding: delen ? 'Bezoek opgeslagen en gedeeld met de trainer.' : 'Bezoek opgeslagen als concept.' } })
        return
      }
      await s.repo.wijzig('trainingsbezoeken', b.id, velden)
      if (delen) setB({ ...b, gedeeld: true })
      herlaad()
      return delen && !bezoek.gedeeld ? 'Bezoek gedeeld met de trainer.' : 'Bezoek opgeslagen.'
    })
  }
  function nietMeerDelen() {
    void actie.voer(async () => {
      await s.repo.wijzig('trainingsbezoeken', b.id, { Gedeeld: false })
      setB({ ...b, gedeeld: false })
      herlaad()
      return 'De trainer ziet dit bezoek niet meer.'
    })
  }
  function verwijderen() {
    if (!window.confirm('Dit trainingsbezoek met alle feedback verwijderen?')) return
    void actie.voer(async () => {
      await s.repo.verwijder('trainingsbezoeken', b.id, `trainingsbezoek bij ${data.naamVan(b.trainer)}`)
      nav(`/trainers/t/${encodeURIComponent(b.trainer)}`)
      return 'Bezoek verwijderd.'
    })
  }

  return (
    <>
      <BezoekKop data={data} bezoek={b} />
      <Melding ok={actie.ok ?? melding} fout={actie.fout} />
      <Kaart className="mb-4 grid gap-3 sm:grid-cols-3">
        <div><label className="label" htmlFor="bz-datum">Datum van het bezoek</label><input id="bz-datum" type="date" className="veld" value={b.datum} onChange={(e) => setB({ ...b, datum: e.target.value })} /></div>
        <div><label className="label" htmlFor="bz-team">Team</label>
          <select id="bz-team" className="veld" value={b.teamId} onChange={(e) => setB({ ...b, teamId: e.target.value })}>
            <option value="">-</option>
            {teams.map((t) => <option key={t.id} value={t.id}>{hoofdletter(String(t.naam))}</option>)}
          </select>
        </div>
      </Kaart>
      <Kaart className="mb-4" aria-label="Aandachtspunten">
        <h2 className="mb-1 font-semibold">Aandachtspunten</h2>
        {b.punten.length === 0 && <p className="text-sm text-gedempt">Er zijn nog geen aandachtspunten. Voeg ze toe bij Diploma's en aandachtspunten.</p>}
        <div className="divide-y divide-rand">
          {b.punten.map((p) => {
            const k = naam.get(p.puntId)
            const titel = k?.naam ?? 'Verwijderd aandachtspunt'
            return (
              <fieldset key={p.puntId} className="grid gap-2 py-3 md:grid-cols-[1fr_auto]">
                <legend className="sr-only">{titel}</legend>
                <div>
                  <p className="font-semibold">{titel}</p>
                  {k?.omschrijving && <p className="text-xs text-gedempt">{k.omschrijving}</p>}
                </div>
                <div role="radiogroup" aria-label={`Beoordeling ${titel}`} className="flex overflow-hidden rounded-xl border border-rand text-sm">
                  {([['', 'Niet bekeken'], ...Object.entries(BEOORDELINGEN)] as [Beoordeling, string][]).map(([v, n]) => (
                    <button key={v || 'geen'} type="button" role="radio" aria-checked={p.beoordeling === v} onClick={() => zetPunt(p.puntId, { beoordeling: v })} className={cn('px-3 py-1.5', p.beoordeling === v ? 'bg-inkt font-semibold text-white' : 'bg-kaart hover:bg-papier')}>
                      {hoofdletter(n)}
                    </button>
                  ))}
                </div>
                <textarea aria-label={`Feedback ${titel}`} rows={2} className="veld md:col-span-2" placeholder="Wat zag je? Concreet en in de eigen woorden van de club." value={p.feedback} onChange={(e) => zetPunt(p.puntId, { feedback: e.target.value })} />
              </fieldset>
            )
          })}
        </div>
      </Kaart>
      <Kaart className="mb-4">
        <label className="label" htmlFor="bz-algemeen">Algemene feedback</label>
        <textarea id="bz-algemeen" rows={4} className="veld" value={b.algemeen} onChange={(e) => setB({ ...b, algemeen: e.target.value })} />
        <p className="mt-1 text-xs text-gedempt">Over de training en de trainer, niet over spelers. Geen gezondheidsgegevens.</p>
      </Kaart>
      {b.reactie && (
        <Kaart className="mb-4" aria-label="Reactie van de trainer">
          <h2 className="mb-1 font-semibold">Reactie van de trainer</h2>
          <p className="text-sm whitespace-pre-line">{b.reactie}</p>
          {b.reactieOp && <p className="mt-1 text-xs text-gedempt">{datumNl(b.reactieOp)}</p>}
        </Kaart>
      )}
      <div className="flex flex-wrap gap-2">
        {!b.gedeeld && <Knop onClick={() => opslaan(true)} disabled={actie.bezig}>Opslaan en delen met de trainer</Knop>}
        <Knop variant={b.gedeeld ? 'primair' : 'secundair'} onClick={() => opslaan(false)} disabled={actie.bezig}>{b.gedeeld ? 'Opslaan' : 'Opslaan als concept'}</Knop>
        {b.id && b.gedeeld && <Knop variant="secundair" onClick={nietMeerDelen} disabled={actie.bezig}>Niet meer delen</Knop>}
        {b.id && <Knop variant="gevaar" onClick={verwijderen} disabled={actie.bezig}>Verwijderen</Knop>}
      </div>
    </>
  )
}

function BezoekLezen({ data, bezoek, herlaad }: { data: Data; bezoek: Bezoek; herlaad: () => void }) {
  const s = useSessie()
  const actie = useActie()
  const [reactie, setReactie] = useState(bezoek.reactie)
  const naam = new Map(data.keuzes.map((k) => [k.id, k]))
  const kan = magReageren(bezoek, trRecht(s))
  function reageer() {
    void actie.voer(async () => {
      await s.repo.wijzig('trainingsbezoeken', bezoek.id, { Reactie: reactie.trim(), ReactieOp: vandaag() })
      herlaad()
      return 'Reactie opgeslagen.'
    })
  }
  return (
    <>
      <BezoekKop data={data} bezoek={bezoek} />
      <Melding ok={actie.ok} fout={actie.fout} />
      <p className="mb-4 text-sm text-gedempt">{datumNl(bezoek.datum)}{bezoek.teamId ? ` · ${teamNamen(s, [bezoek.teamId])}` : ''}</p>
      <Kaart className="mb-4" aria-label="Aandachtspunten">
        <h2 className="mb-1 font-semibold">Aandachtspunten</h2>
        <ul className="divide-y divide-rand">
          {bezoek.punten.filter((p) => p.beoordeling || p.feedback).map((p) => (
            <li key={p.puntId} className="py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{naam.get(p.puntId)?.naam ?? 'Verwijderd aandachtspunt'}</span>
                {p.beoordeling && <Badge kleur={BEOORDELING_KLEUR[p.beoordeling]}>{BEOORDELINGEN[p.beoordeling]}</Badge>}
              </div>
              {p.feedback && <p className="mt-1 text-sm whitespace-pre-line">{p.feedback}</p>}
            </li>
          ))}
        </ul>
      </Kaart>
      {bezoek.algemeen && (
        <Kaart className="mb-4"><h2 className="mb-1 font-semibold">Algemene feedback</h2><p className="text-sm whitespace-pre-line">{bezoek.algemeen}</p></Kaart>
      )}
      <Kaart aria-label="Reactie van de trainer">
        <h2 className="mb-1 font-semibold">{kan ? 'Uw reactie' : 'Reactie van de trainer'}</h2>
        {kan ? (
          <>
            <textarea aria-label="Uw reactie" rows={3} className="veld" value={reactie} onChange={(e) => setReactie(e.target.value)} placeholder="Wat neemt u mee? Waar wilt u hulp bij?" />
            <Knop className="mt-2" onClick={reageer} disabled={actie.bezig}>Reactie opslaan</Knop>
          </>
        ) : (
          <p className="text-sm whitespace-pre-line">{bezoek.reactie || <span className="text-gedempt">Nog geen reactie.</span>}</p>
        )}
      </Kaart>
    </>
  )
}

// ------------------------------------------------------------ keuzelijsten

export function TrainerKeuzes() {
  const s = useSessie()
  const r = trRecht(s)
  const actie = useActie()
  const { data, herlaad } = useLaden(() => laad(s), [s])
  const [nieuw, setNieuw] = useState({ diploma: '', aandachtspunt: '' })
  const [bewerk, setBewerk] = useState<Keuze | null>(null)
  if (!isBegeleider(r)) return <Vereist ok={false}>{null}</Vereist>
  if (!data) return <Laden />

  function toevoegen(soort: Keuze['soort']) {
    void actie.voer(async () => {
      const naam = nieuw[soort].trim()
      if (!naam) throw new Error('Geef een naam.')
      if (data!.keuzes.some((k) => k.soort === soort && k.naam.toLowerCase() === naam.toLowerCase())) throw new Error(`${naam} staat al in de lijst.`)
      const volgorde = Math.max(0, ...data!.keuzes.filter((k) => k.soort === soort).map((k) => k.volgorde)) + 1
      await s.repo.maak('trainerKeuzes', { Title: naam, Soort: soort, Omschrijving: '', Actief: true, Volgorde: volgorde })
      setNieuw({ ...nieuw, [soort]: '' })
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

  const blok = (soort: Keuze['soort'], titel: string, uitleg: string, enkel: string) => (
    <Kaart aria-label={titel}>
      <h2 className="font-semibold">{titel}</h2>
      <p className="mb-3 text-sm text-gedempt">{uitleg}</p>
      <ul className="mb-3 divide-y divide-rand text-sm" aria-label={`Lijst ${titel.toLowerCase()}`}>
        {data!.keuzes.filter((k) => k.soort === soort).map((k) =>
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
              {!keuzeGebruikt(k, data!.diplomas, data!.bezoeken) && r.heeft('W') && (
                <Knop variant="stil" className="px-2 py-1 text-xs text-rood" aria-label={`Verwijderen: ${k.naam}`} onClick={() => weg(k)}>Verwijderen</Knop>
              )}
            </li>
          ),
        )}
      </ul>
      <div className="flex gap-2">
        <input aria-label={enkel} className="veld" value={nieuw[soort]} onChange={(e) => setNieuw({ ...nieuw, [soort]: e.target.value })} placeholder={enkel} />
        <Knop onClick={() => toevoegen(soort)} disabled={actie.bezig}>Toevoegen</Knop>
      </div>
    </Kaart>
  )

  return (
    <>
      <Link to="/trainers" className="text-sm text-gedempt hover:text-rood">← Trainers</Link>
      <PaginaKop titel="Diploma's en aandachtspunten" uitleg="De club stelt deze lijsten zelf op. Wat al gebruikt is, kan je niet verwijderen, wel verbergen." />
      <Melding ok={actie.ok} fout={actie.fout} />
      <div className="grid gap-4 lg:grid-cols-2">
        {blok('diploma', "Diploma's", 'De diploma\'s en attesten die de club opvolgt. Vul de namen in zoals de club ze gebruikt.', 'Nieuw diploma')}
        {blok('aandachtspunt', 'Aandachtspunten', 'Waar een begeleider op let bij een trainingsbezoek. Elk bezoek start met alle zichtbare punten.', 'Nieuw aandachtspunt')}
      </div>
    </>
  )
}

// ------------------------------------------------------------ startscherm

export function MijnTrainersontwikkeling() {
  const s = useSessie()
  const aan = s.heeftErgens(M)
  const { data } = useLaden(
    async () => (aan ? Promise.all([s.repo.lijst('trainerDiplomas', map.trainerDiploma), s.repo.lijst('trainingsbezoeken', map.trainingsbezoek), s.repo.lijst('trainerKeuzes', map.trainerKeuze)]) : null),
    [s, aan],
  )
  if (!data) return null
  const m = voorMij(s.email, data[0], data[1], vandaag())
  if (!m.nieuweFeedback.length && !m.diplomas.length) return null
  const naam = new Map(data[2].map((k) => [k.id, k.naam]))
  return (
    <Kaart aria-label="Trainersontwikkeling">
      <h2 className="mb-2 font-semibold">Trainersontwikkeling</h2>
      <ul className="divide-y divide-rand text-sm">
        {m.nieuweFeedback.map((b) => (
          <li key={b.id} className="py-2"><Link to={`/trainers/bezoek/${b.id}`} className="font-semibold hover:text-rood">Feedback van het trainingsbezoek van {datumNl(b.datum)}</Link></li>
        ))}
        {m.diplomas.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-2 py-2">
            <Link to="/trainers" className="hover:text-rood">{naam.get(d.diplomaId) ?? 'Diploma'}</Link>
            <span className="text-xs font-semibold text-rood">{geldigheid(d, vandaag()) === 'verlopen' ? 'verlopen' : 'verloopt'} {datumNl(d.geldigTot)}</span>
          </li>
        ))}
      </ul>
    </Kaart>
  )
}
