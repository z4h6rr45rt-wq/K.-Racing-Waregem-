import { hoofdletter } from '../../data/tekst'
import { useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useSessie, type Sessie } from '../../sessie'
import { map } from '../../data/repo'
import {
  AANVRAAG_STATUSSEN,
  CATEGORIEEN,
  DEFECT_STATUSSEN,
  EENHEDEN,
  PLAATSEN,
  beschikbaar,
  controleerAanvraag,
  controleerOnderhoud,
  controleerUitlening,
  isBeheerder,
  isLopend,
  leverPlan,
  magAanvraagZien,
  magDefectAanpassen,
  magDefectVerwijderen,
  magIntrekken,
  magUitvoeren,
  onderMinimum,
  onderhoudStatus,
  sorteerDefecten,
  teDoen,
  terugbrengen,
  uitgeleend,
  uitgevoerd,
  zelfde,
  type Aanvraag,
  type AanvraagStatus,
  type Categorie,
  type Defect,
  type DefectStatus,
  type Eenheid,
  type InfraRecht,
  type Materiaal,
  type Onderhoud,
  type Plaats,
  type Uitlening,
} from '../../data/infrastructuur'
import { Badge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'
import { laadStaf } from '../communicatie/staf'

const M = 'infrastructuur'
const infraRecht = (s: Sessie): InfraRecht => ({ email: s.email, heeft: (h) => s.heeftErgens(M, h) })

async function laad(s: Sessie) {
  const [materiaal, uitleningen, defecten, aanvragen, onderhoud, terreinen, staf] = await Promise.all([
    s.repo.lijst('materiaal', map.materiaal),
    s.repo.lijst('materiaalUitleningen', map.uitlening),
    s.repo.lijst('defecten', map.defect),
    s.repo.lijst('materiaalAanvragen', map.aanvraag),
    s.repo.lijst('onderhoud', map.onderhoud),
    s.repo.lijst('terreinen', map.terrein).catch(() => []),
    laadStaf(s, M),
  ])
  materiaal.sort((a, b) => a.categorie.localeCompare(b.categorie) || a.naam.localeCompare(b.naam))
  return { materiaal, uitleningen, defecten, aanvragen, onderhoud, terreinen, staf }
}
type Data = Awaited<ReturnType<typeof laad>>

const seizoensTeams = (s: Sessie) => s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && t.actief)
const teamNaam = (s: Sessie, id: string) => s.teams.find((t) => t.id === id)?.naam ?? ''
const geheel = (v: string) => (/^\d+$/.test(v.trim()) ? Number(v.trim()) : NaN)

/** Kop met de vier onderdelen en het laden van de gegevens */
function Infra({ titel, uitleg, knop, children }: { titel: string; uitleg: string; knop?: (d: Data) => ReactNode; children: (d: Data, herlaad: () => void) => ReactNode }) {
  const s = useSessie()
  const r = infraRecht(s)
  const { data, fout, herlaad } = useLaden(() => laad(s), [s])
  const tab = ({ isActive }: { isActive: boolean }) => cn('rounded-xl px-3 py-2 text-sm', isActive ? 'bg-inkt font-semibold text-white' : 'border border-rand bg-kaart hover:border-inkt')
  return (
    <Vereist ok={r.heeft('B')}>
      <PaginaKop titel={titel} uitleg={uitleg}>{data && knop?.(data)}</PaginaKop>
      <nav aria-label="Onderdelen infrastructuur" className="mb-4 flex flex-wrap gap-2">
        <NavLink to="/infrastructuur" end className={tab}>Materiaal</NavLink>
        <NavLink to="/infrastructuur/defecten" className={tab}>Defecten</NavLink>
        <NavLink to="/infrastructuur/aanvragen" className={tab}>Aanvragen</NavLink>
        <NavLink to="/infrastructuur/onderhoud" className={tab}>Onderhoud en controles</NavLink>
      </nav>
      {fout ? <p className="text-sm text-rood">{fout}</p> : !data ? <Laden /> : children(data, herlaad)}
    </Vereist>
  )
}

// ------------------------------------------------------------ materiaal

type MatConcept = { id: string; naam: string; categorie: Categorie; aantal: string; minimum: string; locatie: string; notitie: string }

export function MateriaalPagina() {
  const s = useSessie()
  const r = infraRecht(s)
  const beheer = isBeheerder(r)
  const actie = useActie()
  const [cat, setCat] = useState('')
  const [zoek, setZoek] = useState('')
  const [bewerk, setBewerk] = useState<MatConcept | null>(null)
  const [uitlenen, setUitlenen] = useState<{ materiaalId: string; teamId: string; aan: string; aantal: string; notitie: string } | null>(null)
  const [terug, setTerug] = useState<{ id: string; aantal: string; notitie: string } | null>(null)

  return (
    <Infra
      titel="Infrastructuur en materiaal"
      uitleg="Het clubmateriaal, wat waar ligt en wat bij welk team in bruikleen is."
      knop={() => beheer && !bewerk && <Knop onClick={() => setBewerk({ id: '', naam: '', categorie: 'ballen', aantal: '', minimum: '', locatie: '', notitie: '' })}>Nieuw materiaal</Knop>}
    >
      {(data, herlaad) => {
        const klaar = (tekst: string) => {
          setBewerk(null)
          setUitlenen(null)
          setTerug(null)
          herlaad()
          return tekst
        }
        const lijst = data.materiaal.filter((m) => (!cat || m.categorie === cat) && (!zoek || `${m.naam} ${m.locatie}`.toLowerCase().includes(zoek.toLowerCase())))
        const lopend = data.uitleningen.filter(isLopend).sort((a, b) => a.van.localeCompare(b.van))
        const naamVan = (id: string) => data.materiaal.find((m) => m.id === id)?.naam ?? 'Verwijderd materiaal'
        const bij = (u: Uitlening) => (u.teamId ? teamNaam(s, u.teamId) : u.aan)
        const mijnTeams = data.staf.ik.teamIds

        function opslaan() {
          const c = bewerk!
          void actie.voer(async () => {
            const aantal = geheel(c.aantal)
            const minimum = c.minimum.trim() ? geheel(c.minimum) : 0
            if (!c.naam.trim()) throw new Error('Geef het materiaal een naam.')
            if (Number.isNaN(aantal)) throw new Error('Geef het aantal (een geheel getal).')
            if (Number.isNaN(minimum)) throw new Error('Het minimum is een geheel getal.')
            if (c.id) {
              const m = data.materiaal.find((x) => x.id === c.id)!
              if (aantal < uitgeleend(m, data.uitleningen)) throw new Error(`Er zijn er ${uitgeleend(m, data.uitleningen)} uitgeleend: het aantal kan niet lager.`)
            }
            const velden = { Title: c.naam.trim(), Categorie: c.categorie, Aantal: aantal, Minimum: minimum, Locatie: c.locatie.trim(), Notitie: c.notitie.trim() }
            if (c.id) await s.repo.wijzig('materiaal', c.id, velden)
            else await s.repo.maak('materiaal', velden)
            return klaar(c.id ? `${c.naam.trim()} aangepast.` : `${c.naam.trim()} toegevoegd.`)
          })
        }
        function weg(m: Materiaal) {
          if (uitgeleend(m, data.uitleningen)) return actie.setFout(`${m.naam} is nog in bruikleen. Registreer eerst de teruggave.`)
          if (!window.confirm(`${m.naam} verwijderen, met de historiek van de uitleningen?`)) return
          void actie.voer(async () => {
            for (const u of data.uitleningen.filter((x) => x.materiaalId === m.id)) await s.repo.verwijder('materiaalUitleningen', u.id, `uitlening ${m.naam}`)
            await s.repo.verwijder('materiaal', m.id, m.naam)
            return klaar(`${m.naam} verwijderd.`)
          })
        }
        function leenUit() {
          const u = uitlenen!
          const m = data.materiaal.find((x) => x.id === u.materiaalId)!
          void actie.voer(async () => {
            const aantal = geheel(u.aantal)
            const f = controleerUitlening(aantal, m, data.uitleningen, u)
            if (f.length) throw new Error(f.join(' '))
            await s.repo.maak('materiaalUitleningen', { Title: m.naam, MateriaalId: m.id, TeamId: u.teamId, Aan: u.teamId ? '' : u.aan.trim(), Aantal: aantal, Van: vandaag(), TerugOp: '', Terug: 0, Notitie: u.notitie.trim(), Door: s.email })
            return klaar(`${aantal} ${m.naam} uitgeleend aan ${u.teamId ? teamNaam(s, u.teamId) : u.aan.trim()}.`)
          })
        }
        function brengTerug(u: Uitlening) {
          const t = terug!
          const m = data.materiaal.find((x) => x.id === u.materiaalId)
          void actie.voer(async () => {
            const { terug: n, kwijt } = terugbrengen(u, geheel(t.aantal))
            await s.repo.wijzig('materiaalUitleningen', u.id, { TerugOp: vandaag(), Terug: n, Notitie: [u.notitie, t.notitie.trim()].filter(Boolean).join(' · ') })
            if (kwijt && m) await s.repo.wijzig('materiaal', m.id, { Aantal: Math.max(0, m.aantal - kwijt) })
            return klaar(`${n} ${naamVan(u.materiaalId)} terug.` + (kwijt ? ` ${kwijt} stuk of verloren: van het totaal afgetrokken.` : ''))
          })
        }

        return (
          <>
            <Melding ok={actie.ok} fout={actie.fout} />
            {bewerk && (
              <Kaart className="mb-4 grid gap-3 border-geel sm:grid-cols-2 lg:grid-cols-3" role="group" aria-label={bewerk.id ? 'Materiaal aanpassen' : 'Nieuw materiaal'}>
                <div><label className="label" htmlFor="m-naam">Naam</label><input id="m-naam" className="veld" value={bewerk.naam} onChange={(e) => setBewerk({ ...bewerk, naam: e.target.value })} placeholder="bv. Ballen maat 4" /></div>
                <div><label className="label" htmlFor="m-cat">Categorie</label>
                  <select id="m-cat" className="veld" value={bewerk.categorie} onChange={(e) => setBewerk({ ...bewerk, categorie: e.target.value as Categorie })}>{CATEGORIEEN.map((c) => <option key={c} value={c}>{hoofdletter(String(c))}</option>)}</select>
                </div>
                <div><label className="label" htmlFor="m-locatie">Ligt in</label><input id="m-locatie" className="veld" value={bewerk.locatie} onChange={(e) => setBewerk({ ...bewerk, locatie: e.target.value })} placeholder="bv. Materiaalkot 1" /></div>
                <div><label className="label" htmlFor="m-aantal">Aantal (bruikbaar)</label><input id="m-aantal" inputMode="numeric" className="veld" value={bewerk.aantal} onChange={(e) => setBewerk({ ...bewerk, aantal: e.target.value })} /></div>
                <div><label className="label" htmlFor="m-min">Minimum beschikbaar <span className="font-normal text-gedempt">(optioneel)</span></label><input id="m-min" inputMode="numeric" className="veld" value={bewerk.minimum} onChange={(e) => setBewerk({ ...bewerk, minimum: e.target.value })} /></div>
                <div><label className="label" htmlFor="m-notitie">Notitie</label><input id="m-notitie" className="veld" value={bewerk.notitie} onChange={(e) => setBewerk({ ...bewerk, notitie: e.target.value })} /></div>
                <div className="flex gap-2 sm:col-span-2 lg:col-span-3"><Knop onClick={opslaan} disabled={actie.bezig}>Materiaal opslaan</Knop><Knop variant="stil" onClick={() => setBewerk(null)}>Annuleren</Knop></div>
              </Kaart>
            )}
            {uitlenen && (
              <Kaart className="mb-4 grid gap-3 border-geel sm:grid-cols-2 lg:grid-cols-4" role="group" aria-label="Uitlenen">
                <p className="font-semibold sm:col-span-2 lg:col-span-4">{naamVan(uitlenen.materiaalId)} uitlenen <span className="font-normal text-gedempt">({beschikbaar(data.materiaal.find((m) => m.id === uitlenen.materiaalId)!, data.uitleningen)} beschikbaar)</span></p>
                <div><label className="label" htmlFor="u-team">Aan team</label>
                  <select id="u-team" className="veld" value={uitlenen.teamId} onChange={(e) => setUitlenen({ ...uitlenen, teamId: e.target.value })}>
                    <option value="">Ander (vul in)</option>
                    {seizoensTeams(s).map((t) => <option key={t.id} value={t.id}>{hoofdletter(String(t.naam))}</option>)}
                  </select>
                </div>
                {!uitlenen.teamId && <div><label className="label" htmlFor="u-aan">Aan wie</label><input id="u-aan" className="veld" value={uitlenen.aan} onChange={(e) => setUitlenen({ ...uitlenen, aan: e.target.value })} placeholder="bv. jeugdkamp" /></div>}
                <div><label className="label" htmlFor="u-aantal">Aantal</label><input id="u-aantal" inputMode="numeric" className="veld" value={uitlenen.aantal} onChange={(e) => setUitlenen({ ...uitlenen, aantal: e.target.value })} /></div>
                <div><label className="label" htmlFor="u-notitie">Notitie bij de uitlening</label><input id="u-notitie" className="veld" value={uitlenen.notitie} onChange={(e) => setUitlenen({ ...uitlenen, notitie: e.target.value })} /></div>
                <div className="flex gap-2 sm:col-span-2 lg:col-span-4"><Knop onClick={leenUit} disabled={actie.bezig}>Uitlening registreren</Knop><Knop variant="stil" onClick={() => setUitlenen(null)}>Annuleren</Knop></div>
              </Kaart>
            )}
            <Kaart className="mb-4 flex flex-wrap items-end gap-3">
              <div><label className="label" htmlFor="m-filter">Categorie</label>
                <select id="m-filter" className="veld" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Alle</option>{CATEGORIEEN.map((c) => <option key={c} value={c}>{hoofdletter(String(c))}</option>)}</select>
              </div>
              <div><label className="label" htmlFor="m-zoek">Zoeken</label><input id="m-zoek" className="veld" value={zoek} onChange={(e) => setZoek(e.target.value)} placeholder="Naam of plaats..." /></div>
            </Kaart>
            <Kaart className="mb-4 overflow-x-auto p-0">
              {lijst.length === 0 ? (
                <p className="p-5 text-sm text-gedempt">{data.materiaal.length ? 'Niets gevonden.' : 'Nog geen materiaal in de lijst.'}</p>
              ) : (
                <table className="tabel" aria-label="Materiaal">
                  <thead><tr><th>Materiaal</th><th className="hidden sm:table-cell">Categorie</th><th className="hidden md:table-cell">Ligt in</th><th>Totaal</th><th>Uitgeleend</th><th>Beschikbaar</th>{beheer && <th />}</tr></thead>
                  <tbody>
                    {lijst.map((m) => (
                      <tr key={m.id}>
                        <td><span className="font-medium">{m.naam}</span>{m.notitie && <span className="block text-xs text-gedempt">{m.notitie}</span>}</td>
                        <td className="hidden text-sm sm:table-cell">{m.categorie}</td>
                        <td className="hidden text-sm md:table-cell">{m.locatie}</td>
                        <td>{m.aantal}</td>
                        <td>{uitgeleend(m, data.uitleningen) || ''}</td>
                        <td>
                          <span className="flex items-center gap-2">{beschikbaar(m, data.uitleningen)}{onderMinimum(m, data.uitleningen) && <Badge kleur="geel">onder minimum ({m.minimum})</Badge>}</span>
                        </td>
                        {beheer && (
                          <td className="text-right whitespace-nowrap">
                            <Knop variant="stil" className="px-2 py-1 text-xs" aria-label={`Uitlenen: ${m.naam}`} onClick={() => setUitlenen({ materiaalId: m.id, teamId: '', aan: '', aantal: '', notitie: '' })}>Uitlenen</Knop>
                            <Knop variant="stil" className="px-2 py-1 text-xs" aria-label={`Aanpassen: ${m.naam}`} onClick={() => setBewerk({ id: m.id, naam: m.naam, categorie: m.categorie, aantal: String(m.aantal), minimum: m.minimum ? String(m.minimum) : '', locatie: m.locatie, notitie: m.notitie })}>Aanpassen</Knop>
                            {r.heeft('V') && <Knop variant="stil" className="px-2 py-1 text-xs text-rood" aria-label={`Verwijderen: ${m.naam}`} onClick={() => weg(m)}>Verwijderen</Knop>}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Kaart>
            <Kaart aria-label="In bruikleen">
              <h2 className="mb-2 font-semibold">In bruikleen</h2>
              {lopend.length === 0 ? (
                <p className="text-sm text-gedempt">Er is niets uitgeleend.</p>
              ) : (
                <ul className="divide-y divide-rand text-sm">
                  {lopend.map((u) => (
                    <li key={u.id} className="flex flex-wrap items-center gap-2 py-2">
                      <span className="min-w-48 flex-1">
                        <span className="font-semibold">{u.aantal} × {naamVan(u.materiaalId)}</span> bij {bij(u)}
                        {mijnTeams.has(u.teamId) && <span className="ml-2"><Badge kleur="groen">uw team</Badge></span>}
                        <span className="block text-xs text-gedempt">sinds {datumNl(u.van)}{u.notitie ? ` · ${u.notitie}` : ''}</span>
                      </span>
                      {beheer && (terug?.id === u.id ? (
                        <span className="flex flex-wrap items-center gap-2">
                          <input aria-label="Aantal terug" inputMode="numeric" className="veld w-20!" value={terug.aantal} onChange={(e) => setTerug({ ...terug, aantal: e.target.value })} />
                          <input aria-label="Opmerking bij de teruggave" placeholder="Opmerking" className="veld w-48!" value={terug.notitie} onChange={(e) => setTerug({ ...terug, notitie: e.target.value })} />
                          <Knop onClick={() => brengTerug(u)} disabled={actie.bezig}>Teruggave registreren</Knop>
                          <Knop variant="stil" onClick={() => setTerug(null)}>Annuleren</Knop>
                        </span>
                      ) : (
                        <Knop variant="secundair" className="px-3 py-1.5 text-xs" aria-label={`Terugbrengen: ${naamVan(u.materiaalId)} bij ${bij(u)}`} onClick={() => setTerug({ id: u.id, aantal: String(u.aantal), notitie: '' })}>Terugbrengen</Knop>
                      ))}
                    </li>
                  ))}
                </ul>
              )}
              {beheer && <p className="mt-2 text-xs text-gedempt">Bij de teruggave vul je in hoeveel er terugkwam. Wat ontbreekt, telt als stuk of verloren en gaat van het totaal af.</p>}
            </Kaart>
          </>
        )
      }}
    </Infra>
  )
}

// ------------------------------------------------------------ defecten

type DefConcept = { id: string; titel: string; plaats: Plaats; locatie: string; omschrijving: string; dringend: boolean }

export function DefectenPagina() {
  const s = useSessie()
  const r = infraRecht(s)
  const beheer = isBeheerder(r)
  const actie = useActie()
  const [toon, setToon] = useState<'open' | 'opgelost' | 'alle'>('open')
  const [melden, setMelden] = useState<DefConcept | null>(null)
  const [afhandelen, setAfhandelen] = useState<{ id: string; status: DefectStatus; oplossing: string } | null>(null)

  return (
    <Infra
      titel="Defecten"
      uitleg="Meld wat stuk is aan een terrein, een kleedkamer, de verlichting of het materiaal. De materiaalverantwoordelijke volgt op."
      knop={() => r.heeft('A') && !melden && <Knop onClick={() => setMelden({ id: '', titel: '', plaats: 'terrein', locatie: '', omschrijving: '', dringend: false })}>Defect melden</Knop>}
    >
      {(data, herlaad) => {
        const klaar = (tekst: string) => {
          setMelden(null)
          setAfhandelen(null)
          herlaad()
          return tekst
        }
        const lijst = sorteerDefecten(data.defecten.filter((d) => (toon === 'alle' ? true : toon === 'open' ? d.status !== 'opgelost' : d.status === 'opgelost')))
        const plaatsen = [...new Set([...data.terreinen.filter((t) => t.actief).map((t) => t.naam), ...data.materiaal.map((m) => m.naam)])]

        function opslaan() {
          const c = melden!
          void actie.voer(async () => {
            if (!c.titel.trim()) throw new Error('Zeg kort wat er stuk is.')
            const velden = { Title: c.titel.trim(), Plaats: c.plaats, Locatie: c.locatie.trim(), Omschrijving: c.omschrijving.trim(), Dringend: c.dringend }
            if (c.id) await s.repo.wijzig('defecten', c.id, velden)
            else await s.repo.maak('defecten', { ...velden, Status: 'open', Melder: s.email, Gemeld: vandaag(), Opgelost: '', Oplossing: '' })
            return klaar(c.id ? 'Melding aangepast.' : 'Bedankt, uw melding is doorgegeven.')
          })
        }
        function bewaarAfhandeling(d: Defect) {
          const a = afhandelen!
          void actie.voer(async () => {
            if (a.status === 'opgelost' && !a.oplossing.trim()) throw new Error('Schrijf kort wat er gedaan is.')
            await s.repo.wijzig('defecten', d.id, { Status: a.status, Oplossing: a.oplossing.trim(), Opgelost: a.status === 'opgelost' ? d.opgelost || vandaag() : '' })
            return klaar(`${d.titel}: ${a.status}.`)
          })
        }
        function weg(d: Defect) {
          if (!window.confirm(`De melding ${d.titel} verwijderen?`)) return
          void actie.voer(async () => {
            await s.repo.verwijder('defecten', d.id, d.titel)
            return klaar('Melding verwijderd.')
          })
        }

        return (
          <>
            <Melding ok={actie.ok} fout={actie.fout} />
            {melden && (
              <Kaart className="mb-4 grid gap-3 border-geel sm:grid-cols-2" role="group" aria-label={melden.id ? 'Melding aanpassen' : 'Nieuwe melding'}>
                <div className="sm:col-span-2"><label className="label" htmlFor="d-titel">Wat is er stuk?</label><input id="d-titel" className="veld" value={melden.titel} onChange={(e) => setMelden({ ...melden, titel: e.target.value })} placeholder="bv. Net van het kleine doel gescheurd" /></div>
                <div><label className="label" htmlFor="d-plaats">Soort</label>
                  <select id="d-plaats" className="veld" value={melden.plaats} onChange={(e) => setMelden({ ...melden, plaats: e.target.value as Plaats })}>{PLAATSEN.map((p) => <option key={p} value={p}>{hoofdletter(String(p))}</option>)}</select>
                </div>
                <div><label className="label" htmlFor="d-locatie">Waar?</label>
                  <input id="d-locatie" list="d-plaatsen" className="veld" value={melden.locatie} onChange={(e) => setMelden({ ...melden, locatie: e.target.value })} placeholder="bv. Terrein 2" />
                  <datalist id="d-plaatsen">{plaatsen.map((p) => <option key={p} value={p} />)}</datalist>
                </div>
                <div className="sm:col-span-2"><label className="label" htmlFor="d-omschrijving">Meer uitleg</label><textarea id="d-omschrijving" rows={3} className="veld" value={melden.omschrijving} onChange={(e) => setMelden({ ...melden, omschrijving: e.target.value })} /></div>
                <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={melden.dringend} onChange={(e) => setMelden({ ...melden, dringend: e.target.checked })} /> Dringend: gevaarlijk of de training kan niet doorgaan</label>
                <p className="text-xs text-gedempt sm:col-span-2">Raakte er iemand gewond? Meld dat bij het medisch team, niet hier.</p>
                <div className="flex gap-2 sm:col-span-2"><Knop onClick={opslaan} disabled={actie.bezig}>{melden.id ? 'Melding opslaan' : 'Melding versturen'}</Knop><Knop variant="stil" onClick={() => setMelden(null)}>Annuleren</Knop></div>
              </Kaart>
            )}
            <div role="radiogroup" aria-label="Welke meldingen" className="mb-3 flex w-fit overflow-hidden rounded-xl border border-rand text-sm">
              {([['open', 'Open'], ['opgelost', 'Opgelost'], ['alle', 'Alle']] as const).map(([v, n]) => (
                <button key={v} type="button" role="radio" aria-checked={toon === v} onClick={() => setToon(v)} className={cn('px-3 py-2', toon === v ? 'bg-inkt font-semibold text-white' : 'bg-kaart hover:bg-papier')}>{n}</button>
              ))}
            </div>
            <Kaart className="p-0 md:p-0">
              {lijst.length === 0 ? (
                <p className="p-5 text-sm text-gedempt">{toon === 'open' ? 'Er staat niets open.' : 'Geen meldingen.'}</p>
              ) : (
                <ul className="divide-y divide-rand" aria-label="Meldingen">
                  {lijst.map((d) => (
                    <li key={d.id} className="px-5 py-3 md:px-6">
                      <div className="flex flex-wrap items-start gap-2">
                        <div className="min-w-48 flex-1">
                          <p className="font-semibold">{d.titel}</p>
                          <p className="text-xs text-gedempt">{d.plaats}{d.locatie ? ` · ${d.locatie}` : ''} · gemeld door {data.staf.naamVan(d.melder)} op {datumNl(d.gemeld)}{d.opgelost ? ` · opgelost ${datumNl(d.opgelost)}` : ''}</p>
                          {d.omschrijving && <p className="mt-1 text-sm whitespace-pre-line">{d.omschrijving}</p>}
                          {d.oplossing && <p className="mt-1 text-sm"><span className="font-semibold">Gedaan:</span> {d.oplossing}</p>}
                        </div>
                        {d.dringend && d.status !== 'opgelost' && <Badge kleur="rood">dringend</Badge>}
                        <Badge kleur={d.status === 'opgelost' ? 'groen' : d.status === 'in behandeling' ? 'geel' : 'grijs'}>{d.status}</Badge>
                      </div>
                      {afhandelen?.id === d.id ? (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <select aria-label={`Status ${d.titel}`} className="veld w-auto!" value={afhandelen.status} onChange={(e) => setAfhandelen({ ...afhandelen, status: e.target.value as DefectStatus })}>{DEFECT_STATUSSEN.map((x) => <option key={x} value={x}>{hoofdletter(String(x))}</option>)}</select>
                          <input aria-label={`Wat is er gedaan: ${d.titel}`} placeholder="Wat is er gedaan?" className="veld min-w-64 flex-1" value={afhandelen.oplossing} onChange={(e) => setAfhandelen({ ...afhandelen, oplossing: e.target.value })} />
                          <Knop onClick={() => bewaarAfhandeling(d)} disabled={actie.bezig}>Opslaan</Knop>
                          <Knop variant="stil" onClick={() => setAfhandelen(null)}>Annuleren</Knop>
                        </div>
                      ) : (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {beheer && <Knop variant="secundair" className="px-3 py-1.5 text-xs" aria-label={`Afhandelen: ${d.titel}`} onClick={() => setAfhandelen({ id: d.id, status: d.status === 'open' ? 'in behandeling' : d.status, oplossing: d.oplossing })}>Afhandelen</Knop>}
                          {magDefectAanpassen(d, r) && <Knop variant="stil" className="px-2 py-1 text-xs" aria-label={`Aanpassen: ${d.titel}`} onClick={() => setMelden({ id: d.id, titel: d.titel, plaats: d.plaats, locatie: d.locatie, omschrijving: d.omschrijving, dringend: d.dringend })}>Aanpassen</Knop>}
                          {magDefectVerwijderen(d, r) && <Knop variant="stil" className="px-2 py-1 text-xs text-rood" aria-label={`Verwijderen: ${d.titel}`} onClick={() => weg(d)}>{zelfde(d.melder, s.email) && !r.heeft('V') ? 'Intrekken' : 'Verwijderen'}</Knop>}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Kaart>
          </>
        )
      }}
    </Infra>
  )
}

// ------------------------------------------------------------ aanvragen

type AanConcept = { materiaalId: string; titel: string; aantal: string; teamId: string; reden: string; tegen: string }
const AANVRAAG_KLEUR = { aangevraagd: 'grijs', goedgekeurd: 'geel', geweigerd: 'rood', geleverd: 'groen' } as const

export function AanvragenPagina() {
  const s = useSessie()
  const r = infraRecht(s)
  const beheer = isBeheerder(r)
  const actie = useActie()
  const [nieuw, setNieuw] = useState<AanConcept | null>(null)
  const [antwoord, setAntwoord] = useState<Record<string, string>>({})
  const [toon, setToon] = useState<'lopend' | 'alle'>('lopend')
  const teams = seizoensTeams(s).filter((t) => s.heeft(M, 'A', t.id))

  return (
    <Infra
      titel="Materiaal aanvragen"
      uitleg={beheer ? 'Aanvragen van trainers en staf: goedkeuren, weigeren en leveren.' : 'Vraag nieuw of extra materiaal aan. U ziet hier uw eigen aanvragen.'}
      knop={() => r.heeft('A') && !nieuw && <Knop onClick={() => setNieuw({ materiaalId: '', titel: '', aantal: '1', teamId: teams.length === 1 ? teams[0].id : '', reden: '', tegen: '' })}>Materiaal aanvragen</Knop>}
    >
      {(data, herlaad) => {
        const klaar = (tekst: string) => {
          setNieuw(null)
          herlaad()
          return tekst
        }
        const zichtbaar = data.aanvragen
          .filter((a) => magAanvraagZien(a, r) && (toon === 'alle' || a.status === 'aangevraagd' || a.status === 'goedgekeurd'))
          .sort((a, b) => AANVRAAG_STATUSSEN.indexOf(a.status) - AANVRAAG_STATUSSEN.indexOf(b.status) || b.datum.localeCompare(a.datum))

        function indienen() {
          const c = nieuw!
          void actie.voer(async () => {
            const m = data.materiaal.find((x) => x.id === c.materiaalId)
            const titel = m ? m.naam : c.titel
            const aantal = geheel(c.aantal)
            const f = controleerAanvraag({ titel, aantal })
            if (f.length) throw new Error(f.join(' '))
            await s.repo.maak('materiaalAanvragen', { Title: titel.trim(), MateriaalId: c.materiaalId, Aantal: aantal, TeamId: c.teamId, Reden: c.reden.trim(), Tegen: c.tegen, Status: 'aangevraagd', Aanvrager: s.email, Datum: vandaag(), Antwoord: '' })
            return klaar('Aanvraag verstuurd.')
          })
        }
        function zet(a: Aanvraag, status: AanvraagStatus) {
          void actie.voer(async () => {
            const tekst = (antwoord[a.id] ?? a.antwoord).trim()
            if (status === 'geweigerd' && !tekst) throw new Error('Zeg kort waarom de aanvraag geweigerd wordt.')
            let extra = ''
            if (status === 'geleverd') {
              const plan = leverPlan(a, data.materiaal, data.uitleningen)
              if (plan.uitlenen) {
                await s.repo.maak('materiaalUitleningen', { Title: plan.materiaal.naam, MateriaalId: a.materiaalId, TeamId: a.teamId, Aan: '', Aantal: a.aantal, Van: vandaag(), TerugOp: '', Terug: 0, Notitie: 'na aanvraag', Door: s.email })
                extra = ` Geregistreerd als uitlening aan ${teamNaam(s, a.teamId)}.`
              } else if (plan.reden) extra = ` ${plan.reden}`
            }
            await s.repo.wijzig('materiaalAanvragen', a.id, { Status: status, Antwoord: tekst })
            herlaad()
            return `${a.titel}: ${status}.${extra}`
          })
        }
        function weg(a: Aanvraag, intrekken: boolean) {
          if (!window.confirm(`De aanvraag ${a.titel} ${intrekken ? 'intrekken' : 'verwijderen'}?`)) return
          void actie.voer(async () => {
            await s.repo.verwijder('materiaalAanvragen', a.id, a.titel)
            return klaar(intrekken ? 'Aanvraag ingetrokken.' : 'Aanvraag verwijderd.')
          })
        }

        return (
          <>
            <Melding ok={actie.ok} fout={actie.fout} />
            {nieuw && (
              <Kaart className="mb-4 grid gap-3 border-geel sm:grid-cols-2 lg:grid-cols-3" role="group" aria-label="Nieuwe aanvraag">
                <div><label className="label" htmlFor="a-mat">Materiaal</label>
                  <select id="a-mat" className="veld" value={nieuw.materiaalId} onChange={(e) => setNieuw({ ...nieuw, materiaalId: e.target.value })}>
                    <option value="">Iets anders (nieuw)</option>
                    {data.materiaal.map((m) => <option key={m.id} value={m.id}>{hoofdletter(String(m.naam))}</option>)}
                  </select>
                </div>
                {!nieuw.materiaalId && <div><label className="label" htmlFor="a-titel">Wat heeft u nodig?</label><input id="a-titel" className="veld" value={nieuw.titel} onChange={(e) => setNieuw({ ...nieuw, titel: e.target.value })} /></div>}
                <div><label className="label" htmlFor="a-aantal">Aantal</label><input id="a-aantal" inputMode="numeric" className="veld" value={nieuw.aantal} onChange={(e) => setNieuw({ ...nieuw, aantal: e.target.value })} /></div>
                <div><label className="label" htmlFor="a-team">Voor team</label>
                  <select id="a-team" className="veld" value={nieuw.teamId} onChange={(e) => setNieuw({ ...nieuw, teamId: e.target.value })}>
                    <option value="">Geen team (club)</option>
                    {teams.map((t) => <option key={t.id} value={t.id}>{hoofdletter(String(t.naam))}</option>)}
                  </select>
                </div>
                <div><label className="label" htmlFor="a-tegen">Nodig tegen <span className="font-normal text-gedempt">(optioneel)</span></label><input id="a-tegen" type="date" className="veld" value={nieuw.tegen} onChange={(e) => setNieuw({ ...nieuw, tegen: e.target.value })} /></div>
                <div className="sm:col-span-2 lg:col-span-3"><label className="label" htmlFor="a-reden">Waarom?</label><textarea id="a-reden" rows={2} className="veld" value={nieuw.reden} onChange={(e) => setNieuw({ ...nieuw, reden: e.target.value })} /></div>
                <div className="flex gap-2 sm:col-span-2 lg:col-span-3"><Knop onClick={indienen} disabled={actie.bezig}>Aanvraag versturen</Knop><Knop variant="stil" onClick={() => setNieuw(null)}>Annuleren</Knop></div>
              </Kaart>
            )}
            <div role="radiogroup" aria-label="Welke aanvragen" className="mb-3 flex w-fit overflow-hidden rounded-xl border border-rand text-sm">
              {([['lopend', 'Lopend'], ['alle', 'Alle']] as const).map(([v, n]) => (
                <button key={v} type="button" role="radio" aria-checked={toon === v} onClick={() => setToon(v)} className={cn('px-3 py-2', toon === v ? 'bg-inkt font-semibold text-white' : 'bg-kaart hover:bg-papier')}>{n}</button>
              ))}
            </div>
            <Kaart className="p-0 md:p-0">
              {zichtbaar.length === 0 ? (
                <p className="p-5 text-sm text-gedempt">Geen aanvragen.</p>
              ) : (
                <ul className="divide-y divide-rand" aria-label="Aanvragen">
                  {zichtbaar.map((a) => (
                    <li key={a.id} className="px-5 py-3 md:px-6">
                      <div className="flex flex-wrap items-start gap-2">
                        <div className="min-w-48 flex-1">
                          <p className="font-semibold">{a.aantal} × {a.titel}{!a.materiaalId && <span className="ml-2 text-xs font-normal text-gedempt">(nieuw)</span>}</p>
                          <p className="text-xs text-gedempt">{a.teamId ? `${teamNaam(s, a.teamId)} · ` : ''}door {data.staf.naamVan(a.aanvrager)} op {datumNl(a.datum)}{a.tegen ? ` · nodig tegen ${datumNl(a.tegen)}` : ''}</p>
                          {a.reden && <p className="mt-1 text-sm">{a.reden}</p>}
                          {a.antwoord && <p className="mt-1 text-sm"><span className="font-semibold">Antwoord:</span> {a.antwoord}</p>}
                        </div>
                        <Badge kleur={AANVRAAG_KLEUR[a.status]}>{a.status}</Badge>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1">
                        {beheer && (a.status === 'aangevraagd' || a.status === 'goedgekeurd') && (
                          <>
                            <input aria-label={`Antwoord ${a.titel}`} placeholder="Antwoord (optioneel, verplicht bij weigeren)" className="veld min-w-56 flex-1 py-1.5 text-sm" value={antwoord[a.id] ?? a.antwoord} onChange={(e) => setAntwoord({ ...antwoord, [a.id]: e.target.value })} />
                            {a.status === 'aangevraagd' && <Knop variant="secundair" className="px-3 py-1.5 text-xs" aria-label={`Goedkeuren: ${a.titel}`} onClick={() => zet(a, 'goedgekeurd')} disabled={actie.bezig}>Goedkeuren</Knop>}
                            <Knop variant="secundair" className="px-3 py-1.5 text-xs" aria-label={`Geleverd: ${a.titel}`} onClick={() => zet(a, 'geleverd')} disabled={actie.bezig}>Geleverd</Knop>
                            <Knop variant="stil" className="px-2 py-1 text-xs text-rood" aria-label={`Weigeren: ${a.titel}`} onClick={() => zet(a, 'geweigerd')} disabled={actie.bezig}>Weigeren</Knop>
                          </>
                        )}
                        {magIntrekken(a, r) && <Knop variant="stil" className="px-2 py-1 text-xs" aria-label={`Intrekken: ${a.titel}`} onClick={() => weg(a, true)}>Intrekken</Knop>}
                        {r.heeft('V') && !magIntrekken(a, r) && <Knop variant="stil" className="px-2 py-1 text-xs text-rood" aria-label={`Verwijderen: ${a.titel}`} onClick={() => weg(a, false)}>Verwijderen</Knop>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Kaart>
          </>
        )
      }}
    </Infra>
  )
}

// ------------------------------------------------------------ onderhoud en controles

type OndConcept = { id: string; titel: string; locatie: string; om: string; eenheid: Eenheid; volgende: string; verantwoordelijke: string; notitie: string }
const OND_KLEUR = { 'te laat': 'rood', binnenkort: 'geel', gepland: 'groen' } as const

export function OnderhoudPagina() {
  const s = useSessie()
  const r = infraRecht(s)
  const beheer = isBeheerder(r)
  const actie = useActie()
  const [bewerk, setBewerk] = useState<OndConcept | null>(null)
  const [klaarMet, setKlaarMet] = useState<{ id: string; datum: string; opmerking: string } | null>(null)

  return (
    <Infra
      titel="Onderhoud en controles"
      uitleg="Terugkerende taken, zoals de doelen nakijken of de AED controleren. Na elke uitvoering schuift de volgende datum op."
      knop={() => beheer && !bewerk && <Knop onClick={() => setBewerk({ id: '', titel: '', locatie: '', om: '1', eenheid: 'maanden', volgende: vandaag(), verantwoordelijke: s.email, notitie: '' })}>Nieuwe taak</Knop>}
    >
      {(data, herlaad) => {
        const klaar = (tekst: string) => {
          setBewerk(null)
          setKlaarMet(null)
          herlaad()
          return tekst
        }
        const nu = vandaag()
        const lijst = [...data.onderhoud].sort((a, b) => a.volgende.localeCompare(b.volgende))
        const staf = data.staf.staf.map((x) => ({ email: x.email, naam: data.staf.naamVan(x.email) }))

        function opslaan() {
          const c = bewerk!
          void actie.voer(async () => {
            const om = geheel(c.om)
            const f = controleerOnderhoud({ titel: c.titel, om, volgende: c.volgende })
            if (f.length) throw new Error(f.join(' '))
            const velden = { Title: c.titel.trim(), Locatie: c.locatie.trim(), Om: om, Eenheid: c.eenheid, Volgende: c.volgende, Verantwoordelijke: c.verantwoordelijke, Notitie: c.notitie.trim() }
            if (c.id) await s.repo.wijzig('onderhoud', c.id, velden)
            else await s.repo.maak('onderhoud', { ...velden, Historiek: '[]' })
            return klaar(c.id ? 'Taak aangepast.' : 'Taak toegevoegd.')
          })
        }
        function registreer(o: Onderhoud) {
          const k = klaarMet!
          void actie.voer(async () => {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(k.datum) || k.datum > nu) throw new Error('Kies de datum waarop het gedaan is (niet in de toekomst).')
            const u = uitgevoerd(o, k.datum, s.email, k.opmerking)
            await s.repo.wijzig('onderhoud', o.id, { Historiek: JSON.stringify(u.historiek), Volgende: u.volgende })
            return klaar(`${o.titel} uitgevoerd. Volgende keer: ${datumNl(u.volgende)}.`)
          })
        }
        function weg(o: Onderhoud) {
          if (!window.confirm(`De taak ${o.titel} met de historiek verwijderen?`)) return
          void actie.voer(async () => {
            await s.repo.verwijder('onderhoud', o.id, o.titel)
            return klaar('Taak verwijderd.')
          })
        }

        return (
          <>
            <Melding ok={actie.ok} fout={actie.fout} />
            {bewerk && (
              <Kaart className="mb-4 grid gap-3 border-geel sm:grid-cols-2 lg:grid-cols-4" role="group" aria-label={bewerk.id ? 'Taak aanpassen' : 'Nieuwe taak'}>
                <div className="sm:col-span-2"><label className="label" htmlFor="o-titel">Taak</label><input id="o-titel" className="veld" value={bewerk.titel} onChange={(e) => setBewerk({ ...bewerk, titel: e.target.value })} placeholder="bv. AED controleren" /></div>
                <div className="sm:col-span-2"><label className="label" htmlFor="o-locatie">Waar</label><input id="o-locatie" className="veld" value={bewerk.locatie} onChange={(e) => setBewerk({ ...bewerk, locatie: e.target.value })} /></div>
                <div><label className="label" htmlFor="o-om">Om de</label><input id="o-om" inputMode="numeric" className="veld" value={bewerk.om} onChange={(e) => setBewerk({ ...bewerk, om: e.target.value })} /></div>
                <div><label className="label" htmlFor="o-eenheid">Eenheid</label>
                  <select id="o-eenheid" className="veld" value={bewerk.eenheid} onChange={(e) => setBewerk({ ...bewerk, eenheid: e.target.value as Eenheid })}>{EENHEDEN.map((x) => <option key={x} value={x}>{hoofdletter(String(x))}</option>)}</select>
                </div>
                <div><label className="label" htmlFor="o-volgende">Volgende keer</label><input id="o-volgende" type="date" className="veld" value={bewerk.volgende} onChange={(e) => setBewerk({ ...bewerk, volgende: e.target.value })} /></div>
                <div><label className="label" htmlFor="o-wie">Verantwoordelijke</label>
                  <select id="o-wie" className="veld" value={bewerk.verantwoordelijke} onChange={(e) => setBewerk({ ...bewerk, verantwoordelijke: e.target.value })}>
                    <option value="">-</option>
                    {[...new Map([...staf, ...(bewerk.verantwoordelijke ? [{ email: bewerk.verantwoordelijke, naam: data.staf.naamVan(bewerk.verantwoordelijke) }] : [])].map((x) => [x.email.toLowerCase(), x])).values()].map((x) => <option key={x.email} value={x.email}>{hoofdletter(String(x.naam))}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-2 lg:col-span-4"><label className="label" htmlFor="o-notitie">Hoe (werkwijze, contact firma...)</label><input id="o-notitie" className="veld" value={bewerk.notitie} onChange={(e) => setBewerk({ ...bewerk, notitie: e.target.value })} /></div>
                <div className="flex gap-2 sm:col-span-2 lg:col-span-4"><Knop onClick={opslaan} disabled={actie.bezig}>Taak opslaan</Knop><Knop variant="stil" onClick={() => setBewerk(null)}>Annuleren</Knop></div>
              </Kaart>
            )}
            <Kaart className="p-0 md:p-0">
              {lijst.length === 0 ? (
                <p className="p-5 text-sm text-gedempt">Nog geen taken.</p>
              ) : (
                <ul className="divide-y divide-rand" aria-label="Taken">
                  {lijst.map((o) => {
                    const st = onderhoudStatus(o, nu)
                    return (
                      <li key={o.id} className="px-5 py-3 md:px-6">
                        <div className="flex flex-wrap items-start gap-2">
                          <div className="min-w-48 flex-1">
                            <p className="font-semibold">{o.titel}</p>
                            <p className="text-xs text-gedempt">
                              {o.locatie ? `${o.locatie} · ` : ''}om de {o.om} {o.eenheid}{o.verantwoordelijke ? ` · ${data.staf.naamVan(o.verantwoordelijke)}` : ''}{o.historiek[0] ? ` · laatst ${datumNl(o.historiek[0].datum)}` : ''}
                            </p>
                            {o.notitie && <p className="mt-1 text-sm">{o.notitie}</p>}
                          </div>
                          <span className="text-sm">{datumNl(o.volgende)}</span>
                          <Badge kleur={OND_KLEUR[st]}>{st}</Badge>
                        </div>
                        {klaarMet?.id === o.id ? (
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <input aria-label="Gedaan op" type="date" max={nu} className="veld w-auto!" value={klaarMet.datum} onChange={(e) => setKlaarMet({ ...klaarMet, datum: e.target.value })} />
                            <input aria-label="Opmerking bij de uitvoering" placeholder="Opmerking (optioneel)" className="veld min-w-56 flex-1" value={klaarMet.opmerking} onChange={(e) => setKlaarMet({ ...klaarMet, opmerking: e.target.value })} />
                            <Knop onClick={() => registreer(o)} disabled={actie.bezig}>Uitvoering registreren</Knop>
                            <Knop variant="stil" onClick={() => setKlaarMet(null)}>Annuleren</Knop>
                          </div>
                        ) : (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {magUitvoeren(o, r) && <Knop variant="secundair" className="px-3 py-1.5 text-xs" aria-label={`Uitgevoerd: ${o.titel}`} onClick={() => setKlaarMet({ id: o.id, datum: nu, opmerking: '' })}>Uitgevoerd</Knop>}
                            {beheer && <Knop variant="stil" className="px-2 py-1 text-xs" aria-label={`Aanpassen: ${o.titel}`} onClick={() => setBewerk({ id: o.id, titel: o.titel, locatie: o.locatie, om: String(o.om), eenheid: o.eenheid, volgende: o.volgende, verantwoordelijke: o.verantwoordelijke, notitie: o.notitie })}>Aanpassen</Knop>}
                            {r.heeft('V') && <Knop variant="stil" className="px-2 py-1 text-xs text-rood" aria-label={`Verwijderen: ${o.titel}`} onClick={() => weg(o)}>Verwijderen</Knop>}
                          </div>
                        )}
                        {o.historiek.length > 0 && (
                          <details className="mt-1 text-xs text-gedempt">
                            <summary className="cursor-pointer">Historiek ({o.historiek.length})</summary>
                            <ul className="mt-1 space-y-0.5">
                              {o.historiek.map((h, i) => <li key={i}>{datumNl(h.datum)} · {data.staf.naamVan(h.door)}{h.opmerking ? ` · ${h.opmerking}` : ''}</li>)}
                            </ul>
                          </details>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </Kaart>
          </>
        )
      }}
    </Infra>
  )
}

// ------------------------------------------------------------ startscherm

export function InfrastructuurTeDoen() {
  const s = useSessie()
  const r = infraRecht(s)
  const aan = isBeheerder(r)
  const { data } = useLaden(async () => (aan ? laad(s) : null), [s, aan])
  if (!data) return null
  const t = teDoen(data.defecten, data.aanvragen, data.onderhoud, data.materiaal, data.uitleningen, vandaag())
  const regels: [number, string, string][] = (
    [
      [t.dringend, 'dringende defecten', '/infrastructuur/defecten'],
      [t.open - t.dringend, 'andere open defecten', '/infrastructuur/defecten'],
      [t.aanvragen, 'aanvragen te behandelen', '/infrastructuur/aanvragen'],
      [t.teLaat, 'controles te laat', '/infrastructuur/onderhoud'],
      [t.tekort, 'materiaal onder het minimum', '/infrastructuur'],
    ] as [number, string, string][]
  ).filter(([n]) => n > 0)
  if (!regels.length) return null
  return (
    <Kaart aria-label="Infrastructuur en materiaal">
      <h2 className="mb-2 font-semibold">Infrastructuur en materiaal</h2>
      <ul className="divide-y divide-rand text-sm">
        {regels.map(([n, tekst, naar], i) => (
          <li key={tekst} className="py-2">
            <Link to={naar} className={cn('hover:text-rood', i === 0 && t.dringend ? 'font-semibold text-rood' : '')}>{n} {tekst}</Link>
          </li>
        ))}
      </ul>
    </Kaart>
  )
}
