import { hoofdletter } from '../data/tekst'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSessie } from '../sessie'
import { map } from '../data/repo'
import {
  SOORTEN,
  conflicten,
  dagNaam,
  dagenVanWeek,
  naarIcs,
  plusDagen,
  standaardTitel,
  weekStart,
  weeknummer,
  wekelijks,
  zichtbaar,
  type Activiteit,
  type Soort,
} from '../data/planning'
import { KalenderImport } from './KalenderImport'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../ui'

type Concept = Omit<Activiteit, 'id' | 'reeksId' | 'door'> & { id?: string; reeksId: string; door: string; herhaalTot: string }

const KLEUR: Record<Soort, string> = {
  training: 'border-l-geel bg-geel/15',
  wedstrijd: 'border-l-rood bg-rood/10',
  tornooi: 'border-l-rood bg-rood/10',
  activiteit: 'border-l-emerald-500 bg-emerald-500/10',
  vergadering: 'border-l-zinc-400 bg-zinc-500/10',
}

const kort = (d: string) => `${dagNaam(d).slice(0, 2)} ${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}`

export function Planning() {
  const s = useSessie()
  const actie = useActie()
  const [maandag, setMaandag] = useState(() => weekStart(vandaag()))
  const [team, setTeam] = useState('')
  const [weergave, setWeergave] = useState<'week' | 'lijst'>('week')
  const [concept, setConcept] = useState<Concept | null>(null)
  const [importeren, setImporteren] = useState(false)

  const { data, fout, herlaad } = useLaden(async () => {
    const [act, ter] = await Promise.all([s.repo.lijst('activiteiten', map.activiteit), s.repo.lijst('terreinen', map.terrein)])
    return { activiteiten: act, terreinen: ter }
  }, [s])

  const seizoenTeams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && t.actief)
  const teamNaam = useMemo(() => new Map(s.teams.map((t) => [t.id, t.naam])), [s.teams])
  const naamVan = (id: string) => teamNaam.get(id) ?? '?'
  const magTeam = (h: 'B' | 'A' | 'W' | 'V', t: string) => s.heeft('planning', h, t)
  const zichtbareTeams = seizoenTeams.filter((t) => magTeam('B', t.id))
  const aanmaakTeams = seizoenTeams.filter((t) => magTeam('A', t.id))
  const magClubbreed = s.heeft('planning', 'A')
  const magAanmaken = aanmaakTeams.length > 0 || magClubbreed
  const magExport = s.heeftErgens('planning', 'E')
  const magTerreinen = s.heeft('planning', 'W')

  // Wijzigen/verwijderen: enkel met het recht voor alle teams van de activiteit
  // (standaard: coordinatoren, TVJO en administratoren)
  /** Trainingen openen in trainingsmanagement (trainingsfiche), wedstrijden in wedstrijdmanagement (wedstrijdfiche) */
  const fiche = (a: Activiteit) =>
    a.soort === 'training' && a.teamIds.some((t) => s.heeft('training', 'B', t))
      ? `/training/${a.id}`
      : a.soort === 'wedstrijd' && a.teamIds.some((t) => s.heeft('wedstrijden', 'B', t))
        ? `/wedstrijden/${a.id}`
        : undefined

  function mag(a: Activiteit, h: 'W' | 'V') {
    return a.teamIds.length ? a.teamIds.every((t) => magTeam(h, t)) : s.heeft('planning', h)
  }

  const alle = (data?.activiteiten ?? []).filter((a) => zichtbaar(a, (t) => magTeam('B', t)))
  const gefilterd = alle
    .filter((a) => !team || a.teamIds.length === 0 || a.teamIds.includes(team))
    .sort((a, b) => (a.datum + a.start).localeCompare(b.datum + b.start))
  const dagen = dagenVanWeek(maandag)
  const terreinen = (data?.terreinen ?? []).filter((t) => t.actief)

  function nieuw(datum = vandaag()) {
    const standaardTeam = team && aanmaakTeams.some((t) => t.id === team) ? team : aanmaakTeams.length === 1 ? aanmaakTeams[0].id : ''
    setConcept({
      titel: '',
      soort: 'training',
      datum,
      start: '18:00',
      einde: '19:30',
      teamIds: standaardTeam ? [standaardTeam] : [],
      locatie: '',
      tegenstander: '',
      thuisUit: '',
      status: 'gepland',
      notitie: '',
      reeksId: '',
      door: s.email,
      herhaalTot: '',
    })
  }

  function velden(c: Concept, datum: string, reeksId: string) {
    return {
      Title: c.titel.trim() || standaardTitel(c, naamVan),
      Soort: c.soort,
      Datum: datum,
      Start: c.start,
      Einde: c.einde,
      TeamIds: c.teamIds.join(','),
      Locatie: c.locatie.trim(),
      Tegenstander: c.soort === 'wedstrijd' ? c.tegenstander.trim() : '',
      ThuisUit: c.soort === 'wedstrijd' ? c.thuisUit : '',
      Status: c.status,
      Notitie: c.notitie.trim(),
      ReeksId: reeksId,
      Door: c.door,
    }
  }

  function opslaan() {
    const c = concept!
    void actie.voer(async () => {
      if (c.einde <= c.start) throw new Error('Het einduur moet na het startuur liggen.')
      if (c.teamIds.length === 0 && !magClubbreed) throw new Error('Kies minstens één team.')
      if (c.teamIds.some((t) => !magTeam('A', t) && !(c.id && magTeam('W', t))))
        throw new Error('U mag niet plannen voor een van de gekozen teams.')
      if (c.id) {
        await s.repo.wijzig('activiteiten', c.id, velden(c, c.datum, c.reeksId))
        setConcept(null)
        herlaad()
        return 'Activiteit bijgewerkt.'
      }
      const datums = c.herhaalTot ? wekelijks(c.datum, c.herhaalTot) : [c.datum]
      if (datums.length === 0) throw new Error('De einddatum van de reeks ligt voor de startdatum.')
      const reeksId = datums.length > 1 ? crypto.randomUUID() : ''
      for (const d of datums) await s.repo.maak('activiteiten', velden(c, d, reeksId))
      setMaandag(weekStart(c.datum))
      setConcept(null)
      herlaad()
      return datums.length > 1 ? `${datums.length} activiteiten ingepland (wekelijks).` : 'Activiteit ingepland.'
    })
  }

  function verwijderen(a: Activiteit) {
    const reeks = a.reeksId ? alle.filter((x) => x.reeksId === a.reeksId && x.datum >= a.datum && mag(x, 'V')) : [a]
    const ookReeks = reeks.length > 1 && window.confirm(`Ook de ${reeks.length - 1} volgende activiteiten van deze reeks verwijderen?\n(OK = hele reeks, Annuleren = enkel deze)`)
    if (!ookReeks && !window.confirm(`"${a.titel}" op ${datumNl(a.datum)} verwijderen?`)) return
    void actie.voer(async () => {
      for (const x of ookReeks ? reeks : [a]) await s.repo.verwijder('activiteiten', x.id, `${x.titel} ${x.datum}`)
      setConcept(null)
      herlaad()
      return ookReeks ? `${reeks.length} activiteiten verwijderd.` : 'Activiteit verwijderd.'
    })
  }

  function exporteren() {
    const vanaf = maandag
    const lijst = gefilterd.filter((a) => a.datum >= vanaf && a.datum < plusDagen(vanaf, 26 * 7))
    const url = URL.createObjectURL(new Blob([naarIcs(lijst)], { type: 'text/calendar;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `planning-${team ? naamVan(team).replace(/\s+/g, '') : 'club'}.ics`
    link.click()
    URL.revokeObjectURL(url)
  }

  const conflictLijst = concept ? conflicten({ ...concept, id: concept.id ?? '' }, data?.activiteiten ?? []) : []
  const zetC = (v: Partial<Concept>) => setConcept((c) => (c ? { ...c, ...v } : c))

  return (
    <Vereist ok={s.heeftErgens('planning')}>
      <PaginaKop titel="Planning en kalender" uitleg="Trainingen, wedstrijden en activiteiten van de teams waarvoor u bevoegd bent. Klik op een training of wedstrijd om de fiche te openen.">
        <div className="flex flex-wrap gap-2">
          {magExport && (
            <Knop variant="secundair" onClick={exporteren} title="Komende 26 weken als agenda-bestand (Outlook, Google, gsm)">
              Naar agenda (.ics)
            </Knop>
          )}
          {aanmaakTeams.length > 0 && (
            <Knop variant="secundair" onClick={() => setImporteren(true)} title="Speelkalender van een team inlezen (.ics, Excel, CSV of zip van Voetbal Vlaanderen)">
              Kalender importeren
            </Knop>
          )}
          {magAanmaken && <Knop onClick={() => nieuw()}>Nieuwe activiteit</Knop>}
        </div>
      </PaginaKop>
      <Melding ok={actie.ok} fout={actie.fout} />

      {importeren && data && (
        <KalenderImport
          teams={aanmaakTeams}
          activiteiten={data.activiteiten}
          naamVan={naamVan}
          actie={actie}
          sluit={() => setImporteren(false)}
          klaar={() => {
            setImporteren(false)
            setWeergave('lijst')
            herlaad()
          }}
        />
      )}

      {concept && (
        <Kaart className="mb-5 border-geel">
          <h2 className="mb-3 font-semibold">{concept.id ? 'Activiteit wijzigen' : 'Nieuwe activiteit'}</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              opslaan()
            }}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div>
              <label className="label" htmlFor="soort">Soort</label>
              <select id="soort" value={concept.soort} onChange={(e) => zetC({ soort: e.target.value as Soort })} className="veld">
                {SOORTEN.map((x) => <option key={x} value={x}>{hoofdletter(String(x))}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="datum">Datum</label>
              <input id="datum" type="date" required value={concept.datum} onChange={(e) => zetC({ datum: e.target.value })} className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="start">Van</label>
              <input id="start" type="time" required value={concept.start} onChange={(e) => zetC({ start: e.target.value })} className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="einde">Tot</label>
              <input id="einde" type="time" required value={concept.einde} onChange={(e) => zetC({ einde: e.target.value })} className="veld" />
            </div>

            <fieldset className="sm:col-span-2">
              <legend className="label">Teams {magClubbreed && <span className="font-normal text-gedempt">(geen = clubbreed)</span>}</legend>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {seizoenTeams
                  .filter((t) => magTeam('A', t.id) || concept.teamIds.includes(t.id))
                  .map((t) => (
                    <label key={t.id} className="flex items-center gap-1.5 text-sm">
                      <input
                        type="checkbox"
                        checked={concept.teamIds.includes(t.id)}
                        onChange={(e) =>
                          zetC({ teamIds: e.target.checked ? [...concept.teamIds, t.id] : concept.teamIds.filter((x) => x !== t.id) })
                        }
                      />
                      {t.naam}
                    </label>
                  ))}
              </div>
            </fieldset>
            <div>
              <label className="label" htmlFor="locatie">Terrein of locatie</label>
              <input id="locatie" list="terreinen" value={concept.locatie} onChange={(e) => zetC({ locatie: e.target.value })} className="veld" />
              <datalist id="terreinen">
                {terreinen.map((t) => <option key={t.id} value={t.naam} />)}
              </datalist>
            </div>
            <div>
              <label className="label" htmlFor="titel">Titel <span className="font-normal text-gedempt">(optioneel)</span></label>
              <input
                id="titel"
                value={concept.titel}
                placeholder={standaardTitel(concept, naamVan)}
                onChange={(e) => zetC({ titel: e.target.value })}
                className="veld"
              />
            </div>

            {concept.soort === 'wedstrijd' && (
              <>
                <div>
                  <label className="label" htmlFor="tegenstander">Tegenstander</label>
                  <input id="tegenstander" value={concept.tegenstander} onChange={(e) => zetC({ tegenstander: e.target.value })} className="veld" />
                </div>
                <div>
                  <label className="label" htmlFor="thuisuit">Thuis of uit</label>
                  <select id="thuisuit" value={concept.thuisUit} onChange={(e) => zetC({ thuisUit: e.target.value as Concept['thuisUit'] })} className="veld">
                    <option value="">-</option>
                    <option value="thuis">Thuis</option>
                    <option value="uit">Uit</option>
                  </select>
                </div>
              </>
            )}
            {concept.id ? (
              <div>
                <label className="label" htmlFor="status">Status</label>
                <select id="status" value={concept.status} onChange={(e) => zetC({ status: e.target.value as Concept['status'] })} className="veld">
                  <option value="gepland">Gepland</option>
                  <option value="afgelast">Afgelast</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="label" htmlFor="herhaal">Wekelijks herhalen tot <span className="font-normal text-gedempt">(optioneel)</span></label>
                <input id="herhaal" type="date" min={concept.datum} value={concept.herhaalTot} onChange={(e) => zetC({ herhaalTot: e.target.value })} className="veld" />
              </div>
            )}
            <div className="sm:col-span-2 lg:col-span-4">
              <label className="label" htmlFor="notitie">Notitie</label>
              <textarea id="notitie" rows={2} value={concept.notitie} onChange={(e) => zetC({ notitie: e.target.value })} className="veld" />
            </div>

            {conflictLijst.length > 0 && (
              <div role="alert" className="rounded-md border border-geel bg-geel/15 px-3 py-2 text-sm sm:col-span-2 lg:col-span-4">
                <strong>Let op, overlapt met:</strong>{' '}
                {conflictLijst.map((x) => `${x.titel} (${x.start}-${x.einde}${x.locatie ? `, ${x.locatie}` : ''})`).join('; ')}
                {concept.herhaalTot && ' (enkel de eerste datum gecontroleerd)'}
              </div>
            )}
            <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
              <Knop type="submit" disabled={actie.bezig}>{concept.id ? 'Opslaan' : 'Inplannen'}</Knop>
              <Knop type="button" variant="secundair" onClick={() => setConcept(null)}>Annuleren</Knop>
              {concept.id && mag(concept as Activiteit, 'V') && (
                <Knop type="button" variant="gevaar" className="ml-auto" onClick={() => verwijderen(concept as Activiteit)}>
                  Verwijderen
                </Knop>
              )}
            </div>
          </form>
        </Kaart>
      )}

      <Kaart className="mb-4 flex flex-wrap items-end gap-3">
        <div className="flex items-center gap-1">
          <Knop variant="secundair" aria-label="Vorige week" onClick={() => setMaandag(plusDagen(maandag, -7))}>←</Knop>
          <Knop variant="secundair" onClick={() => setMaandag(weekStart(vandaag()))}>Vandaag</Knop>
          <Knop variant="secundair" aria-label="Volgende week" onClick={() => setMaandag(plusDagen(maandag, 7))}>→</Knop>
        </div>
        <div className="text-sm font-semibold">
          Week {weeknummer(maandag)} · {datumNl(maandag)} – {datumNl(plusDagen(maandag, 6))}
        </div>
        <div className="ml-auto">
          <label className="label" htmlFor="pteam">Team</label>
          <select id="pteam" value={team} onChange={(e) => setTeam(e.target.value)} className="veld min-w-36">
            <option value="">Alle teams</option>
            {zichtbareTeams.map((t) => <option key={t.id} value={t.id}>{hoofdletter(String(t.naam))}</option>)}
          </select>
        </div>
        <div className="flex overflow-hidden rounded-md border border-rand text-sm">
          {(['week', 'lijst'] as const).map((w) => (
            <button
              key={w}
              onClick={() => setWeergave(w)}
              className={cn('px-3 py-2 capitalize', weergave === w ? 'bg-rood text-white' : 'hover:text-rood')}
            >
              {w}
            </button>
          ))}
        </div>
      </Kaart>

      {fout ? (
        <p className="text-sm text-rood">Planning kon niet geladen worden: {fout}</p>
      ) : !data ? (
        <Laden />
      ) : weergave === 'week' ? (
        <div className="grid gap-2 md:grid-cols-7">
          {dagen.map((d) => {
            const vandaagDag = d === vandaag()
            const vanDag = gefilterd.filter((a) => a.datum === d)
            return (
              <section
                key={d}
                aria-label={`${dagNaam(d)} ${datumNl(d)}`}
                className={cn('min-h-28 rounded-lg border bg-kaart p-2', vandaagDag ? 'border-rood' : 'border-rand')}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className={cn('text-xs font-semibold uppercase', vandaagDag ? 'text-rood' : 'text-gedempt')}>{kort(d)}</span>
                  {magAanmaken && (
                    <button aria-label={`Activiteit toevoegen op ${datumNl(d)}`} className="text-gedempt hover:text-rood" onClick={() => nieuw(d)}>
                      +
                    </button>
                  )}
                </div>
                <div className="space-y-1.5">
                  {vanDag.map((a) => (
                    <Blok key={a.id} a={a} teams={a.teamIds.map(naamVan)} naar={fiche(a)} klik={mag(a, 'W') ? () => setConcept({ ...a, herhaalTot: '' }) : undefined} />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      ) : (
        <Lijst
          activiteiten={gefilterd.filter((a) => a.datum >= maandag && a.datum < plusDagen(maandag, 8 * 7))}
          naamVan={naamVan}
          naar={fiche}
          klik={(a) => (mag(a, 'W') ? () => setConcept({ ...a, herhaalTot: '' }) : undefined)}
        />
      )}

      {magTerreinen && data && <Terreinen terreinen={data.terreinen} klaar={herlaad} />}
    </Vereist>
  )
}

function Blok({ a, teams, klik, naar }: { a: Activiteit; teams: string[]; klik?: () => void; naar?: string }) {
  const inhoud = (
    <>
      <div className="text-[11px] text-gedempt">
        {a.start}–{a.einde}
      </div>
      <div className={cn('text-sm font-medium leading-snug [overflow-wrap:anywhere]', a.status === 'afgelast' && 'line-through opacity-60')}>{a.titel}</div>
      <div className="truncate text-[11px] text-gedempt">
        {a.status === 'afgelast' ? 'AFGELAST · ' : ''}
        {a.locatie || (teams.length ? '' : 'clubbreed')}
      </div>
    </>
  )
  const klas = cn('block w-full rounded border-l-4 px-2 py-1 text-left', KLEUR[a.soort])
  if (naar)
    return (
      <div className="relative">
        <Link to={naar} className={cn(klas, 'hover:ring-1 hover:ring-rood')} title={`${a.soort === 'wedstrijd' ? 'Wedstrijdfiche' : 'Trainingsfiche'}: ${a.titel}`} aria-label={`${a.soort === 'wedstrijd' ? 'Wedstrijdfiche' : 'Trainingsfiche'} ${a.titel} ${a.start}`}>
          {inhoud}
        </Link>
        {klik && (
          <button onClick={klik} className="absolute top-0.5 right-1 rounded px-1 text-xs text-gedempt hover:bg-kaart hover:text-rood" title={`${a.titel} wijzigen`} aria-label={`${a.titel} ${a.start} wijzigen`}>
            ✎
          </button>
        )}
      </div>
    )
  return klik ? (
    <button onClick={klik} className={cn(klas, 'hover:ring-1 hover:ring-rood')} title={`${a.titel} wijzigen`}>
      {inhoud}
    </button>
  ) : (
    <div className={klas}>{inhoud}</div>
  )
}

function Lijst({
  activiteiten,
  naamVan,
  klik,
  naar,
}: {
  activiteiten: Activiteit[]
  naamVan: (id: string) => string
  naar: (a: Activiteit) => string | undefined
  klik: (a: Activiteit) => (() => void) | undefined
}) {
  if (activiteiten.length === 0) return <Kaart className="text-sm text-gedempt">Geen activiteiten in de komende 8 weken.</Kaart>
  return (
    <Kaart className="overflow-x-auto p-0">
      <table className="tabel">
        <thead>
          <tr><th>Datum</th><th>Uur</th><th>Activiteit</th><th>Team</th><th>Locatie</th><th /></tr>
        </thead>
        <tbody>
          {activiteiten.map((a) => {
            const k = klik(a)
            return (
              <tr key={a.id} className={a.status === 'afgelast' ? 'opacity-60' : ''}>
                <td className="whitespace-nowrap">{kort(a.datum)}</td>
                <td className="whitespace-nowrap">{a.start}–{a.einde}</td>
                <td className={a.status === 'afgelast' ? 'line-through' : ''}>
                  {naar(a) ? <Link to={naar(a)!} className="font-medium hover:text-rood">{a.titel}</Link> : a.titel} {a.status === 'afgelast' && <Badge kleur="rood">afgelast</Badge>}
                </td>
                <td>{a.teamIds.map(naamVan).join(', ') || 'clubbreed'}</td>
                <td>{a.locatie}</td>
                <td className="text-right">{k && <Knop variant="stil" onClick={k}>Wijzigen</Knop>}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </Kaart>
  )
}

function Terreinen({ terreinen, klaar }: { terreinen: { id: string; naam: string; actief: boolean }[]; klaar: () => void }) {
  const s = useSessie()
  const actie = useActie()
  const [hernoem, setHernoem] = useState<{ id: string; naam: string } | null>(null)
  const magWeg = s.heeft('planning', 'V')
  return (
    <Kaart className="mt-6">
      <h2 className="mb-2 font-semibold">Terreinen en zalen</h2>
      <Melding ok={actie.ok} fout={actie.fout} />
      <p className="mb-2 text-xs text-gedempt">Een verborgen terrein kan je niet meer kiezen bij nieuwe activiteiten. Activiteiten die al gepland zijn, behouden hun locatie.</p>
      <ul className="mb-3 divide-y divide-rand rounded-xl border border-rand" aria-label="Terreinen">
        {terreinen.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
            {hernoem?.id === t.id ? (
              <form
                className="flex flex-1 flex-wrap items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  const naam = hernoem.naam.trim()
                  void actie.voer(async () => {
                    if (!naam) throw new Error('Geef een naam.')
                    if (terreinen.some((x) => x.id !== t.id && x.naam.toLowerCase() === naam.toLowerCase())) throw new Error('Dit terrein bestaat al.')
                    await s.repo.wijzig('terreinen', t.id, { Title: naam })
                    setHernoem(null)
                    klaar()
                    return `${t.naam} heet nu ${naam}.`
                  })
                }}
              >
                <input aria-label={`Nieuwe naam voor ${t.naam}`} className="veld max-w-60" value={hernoem.naam} onChange={(e) => setHernoem({ ...hernoem, naam: e.target.value })} autoFocus />
                <Knop type="submit" className="px-3 py-1.5 text-xs" disabled={actie.bezig}>Opslaan</Knop>
                <Knop type="button" variant="stil" className="px-2 py-1.5 text-xs" onClick={() => setHernoem(null)}>Annuleren</Knop>
              </form>
            ) : (
              <>
                <span className="font-semibold">{t.naam}</span>
                <Badge kleur={t.actief ? 'groen' : 'grijs'}>{t.actief ? 'in gebruik' : 'verborgen'}</Badge>
                <span className="ml-auto flex flex-wrap gap-1">
                  <Knop variant="stil" className="px-2 py-1 text-xs" aria-label={`${t.naam} hernoemen`} onClick={() => setHernoem({ id: t.id, naam: t.naam })}>Hernoemen</Knop>
                  <Knop
                    variant="stil"
                    className="px-2 py-1 text-xs"
                    aria-label={`${t.naam} ${t.actief ? 'verbergen' : 'terug tonen'}`}
                    onClick={() =>
                      void actie.voer(async () => {
                        await s.repo.wijzig('terreinen', t.id, { Actief: !t.actief })
                        klaar()
                        return `${t.naam} ${t.actief ? 'verborgen' : 'terug getoond'}.`
                      })
                    }
                  >
                    {t.actief ? 'Verbergen' : 'Tonen'}
                  </Knop>
                  {magWeg && (
                    <Knop
                      variant="stil"
                      className="px-2 py-1 text-xs text-rood"
                      aria-label={`${t.naam} verwijderen`}
                      onClick={() => {
                        if (!window.confirm(`${t.naam} verwijderen? Geplande activiteiten behouden hun locatie.`)) return
                        void actie.voer(async () => {
                          await s.repo.verwijder('terreinen', t.id)
                          klaar()
                          return `${t.naam} verwijderd.`
                        })
                      }}
                    >
                      Verwijderen
                    </Knop>
                  )}
                </span>
              </>
            )}
          </li>
        ))}
      </ul>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          const veld = e.currentTarget.elements.namedItem('terrein') as HTMLInputElement
          const naam = veld.value.trim()
          void actie.voer(async () => {
            if (!naam) throw new Error('Geef een naam.')
            if (terreinen.some((t) => t.naam.toLowerCase() === naam.toLowerCase())) throw new Error('Dit terrein bestaat al.')
            await s.repo.maak('terreinen', { Title: naam, Actief: true })
            veld.value = ''
            klaar()
            return `${naam} toegevoegd.`
          })
        }}
      >
        <div>
          <label className="label" htmlFor="terrein">Nieuw terrein of zaal</label>
          <input id="terrein" name="terrein" className="veld" />
        </div>
        <Knop type="submit" variant="secundair" disabled={actie.bezig}>Toevoegen</Knop>
      </form>
    </Kaart>
  )
}
