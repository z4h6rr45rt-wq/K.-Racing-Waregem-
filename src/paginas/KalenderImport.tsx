import { useMemo, useState } from 'react'
import Papa from 'papaparse'
import { useSessie } from '../sessie'
import { leesIcs, leesTabel, nieuweWedstrijd, voorstellen, wijzigingen, type KalenderRij, type Voorstel } from '../data/kalenderImport'
import { standaardTitel, type Activiteit } from '../data/planning'
import { Badge, Kaart, Knop, cn, datumNl, vandaag, type useActie } from '../ui'

type Gelezen = { bestanden: string[]; rijen: KalenderRij[]; herkend: Record<string, string>; fouten: string[] }

const SOORT = /\.(ics|ical|csv|txt|xlsx)$/i

/** Tekst als UTF-8, anders als Windows-1252 (oudere CSV-exports) */
function alsTekst(b: Uint8Array): string {
  const utf = new TextDecoder('utf-8').decode(b)
  return utf.includes('�') ? new TextDecoder('windows-1252').decode(b) : utf
}

async function leesEen(naam: string, bytes: Uint8Array, uit: Gelezen) {
  const metReeks = (r: KalenderRij[]) => r.map((x) => ({ ...x, reeks: x.reeks || naam.replace(/^.*\//, '').replace(/\.[^.]+$/, '') }))
  if (/\.(ics|ical)$/i.test(naam)) {
    const r = leesIcs(alsTekst(bytes))
    if (!r.length) uit.fouten.push(`${naam}: geen wedstrijden gevonden.`)
    uit.rijen.push(...metReeks(r))
  } else {
    let tabellen: unknown[][][]
    if (/\.xlsx$/i.test(naam)) {
      const { default: leesXlsx } = await import('read-excel-file/browser')
      tabellen = (await leesXlsx(new Blob([bytes as BlobPart]))).map((b) => b.data as unknown[][])
    } else tabellen = [Papa.parse<string[]>(alsTekst(bytes), { skipEmptyLines: true }).data]
    let gevonden = false
    for (const t of tabellen) {
      const r = leesTabel(t)
      if (!r.rijen.length) continue
      gevonden = true
      uit.rijen.push(...metReeks(r.rijen))
      Object.assign(uit.herkend, r.herkend)
    }
    if (!gevonden) uit.fouten.push(`${naam}: ${leesTabel(tabellen[0] ?? []).fouten[0] ?? 'geen wedstrijden gevonden.'}`)
  }
  uit.bestanden.push(naam)
}

export function KalenderImport({
  teams,
  activiteiten,
  naamVan,
  actie,
  sluit,
  klaar,
}: {
  teams: { id: string; naam: string }[]
  activiteiten: Activiteit[]
  naamVan: (id: string) => string
  actie: ReturnType<typeof useActie>
  sluit: () => void
  klaar: () => void
}) {
  const s = useSessie()
  const [teamId, setTeamId] = useState(teams.length === 1 ? teams[0].id : '')
  const [zoek, setZoek] = useState('Racing Waregem')
  const [duur, setDuur] = useState(90)
  const [enkelKomend, setEnkelKomend] = useState(true)
  const [reeks, setReeks] = useState('')
  const [gelezen, setGelezen] = useState<Gelezen | null>(null)
  const [uit, setUit] = useState<Set<string>>(new Set())

  async function lees(f: File | undefined) {
    if (!f) return
    actie.setFout(null)
    setGelezen(null)
    setReeks('')
    try {
      const bytes = new Uint8Array(await f.arrayBuffer())
      const g: Gelezen = { bestanden: [], rijen: [], herkend: {}, fouten: [] }
      if (/\.zip$/i.test(f.name)) {
        const { unzipSync } = await import('fflate')
        const inhoud = unzipSync(bytes, { filter: (x) => SOORT.test(x.name) && !x.name.startsWith('__MACOSX') })
        if (!Object.keys(inhoud).length) throw new Error('In het zip-bestand staat geen agenda-, Excel- of CSV-bestand.')
        for (const [naam, b] of Object.entries(inhoud)) await leesEen(naam, b, g)
      } else if (SOORT.test(f.name)) await leesEen(f.name, bytes, g)
      else throw new Error('Kies een .ics-, .csv-, .xlsx- of .zip-bestand.')
      if (!g.rijen.length) throw new Error(g.fouten[0] ?? 'Geen wedstrijden gevonden.')
      setGelezen(g)
      setUit(new Set())
    } catch (e) {
      actie.setFout(`Bestand kon niet gelezen worden: ${(e as Error).message}`)
    }
  }

  const reeksen = useMemo(() => [...new Set((gelezen?.rijen ?? []).map((r) => r.reeks).filter(Boolean))].sort(), [gelezen])
  const lijst: Voorstel[] = useMemo(
    () => (gelezen && teamId ? voorstellen(gelezen.rijen, activiteiten, { teamId, zoek, duur, vanaf: enkelKomend ? vandaag() : undefined, reeks: reeks || undefined }) : []),
    [gelezen, activiteiten, teamId, zoek, duur, enkelKomend, reeks],
  )
  const magWijzigen = !!teamId && s.heeft('planning', 'W', teamId)
  const kiesbaar = (v: Voorstel) => v.soort === 'nieuw' || (v.soort === 'gewijzigd' && magWijzigen)
  const gekozen = lijst.filter((v) => kiesbaar(v) && !uit.has(v.sleutel))
  const aantal = (soort: Voorstel['soort']) => lijst.filter((v) => v.soort === soort).length

  function overnemen() {
    void actie.voer(async () => {
      if (!s.heeft('planning', 'A', teamId)) throw new Error('U mag niet plannen voor dit team.')
      let nieuw = 0
      let gewijzigd = 0
      for (const v of gekozen) {
        if (v.soort === 'nieuw') {
          const titel = standaardTitel({ soort: 'wedstrijd', teamIds: [teamId], tegenstander: v.tegenstander, thuisUit: v.thuisUit }, naamVan)
          await s.repo.maak('activiteiten', nieuweWedstrijd(v, teamId, titel, s.email))
          nieuw++
        } else {
          await s.repo.wijzig('activiteiten', v.bestaand!.id, wijzigingen(v))
          gewijzigd++
        }
      }
      klaar()
      return `Speelkalender van ${naamVan(teamId)}: ${nieuw} wedstrijd(en) toegevoegd, ${gewijzigd} bijgewerkt.`
    })
  }

  return (
    <Kaart className="mb-5 border-geel">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold">Speelkalender importeren</h2>
          <p className="max-w-3xl text-sm text-gedempt">
            Laad de kalender van een team in: een agenda-bestand (.ics), een Excel- of CSV-bestand, of het zip-bestand uit de downloads van Voetbal Vlaanderen.
            U ziet eerst wat nieuw of gewijzigd is; er verandert pas iets als u op <em>Overnemen</em> klikt. Eigen notities, selecties en wedstrijdfiches blijven staan.
          </p>
        </div>
        <Knop variant="secundair" onClick={sluit}>Sluiten</Knop>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="label" htmlFor="ki-team">Team in de app</label>
          <select id="ki-team" className="veld" value={teamId} onChange={(e) => setTeamId(e.target.value)}>
            <option value="">Kies een team</option>
            {teams.map((t) => <option key={t.id} value={t.id}>{t.naam}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="ki-zoek">Onze club heet in de kalender</label>
          <input id="ki-zoek" className="veld" value={zoek} onChange={(e) => setZoek(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="ki-duur">Duur in de planning (minuten)</label>
          <input id="ki-duur" type="number" min={30} max={240} className="veld" value={duur} onChange={(e) => setDuur(Math.max(30, Math.min(240, Number(e.target.value) || 90)))} />
        </div>
        <div>
          <label className="label" htmlFor="ki-bestand">Bestand</label>
          <input id="ki-bestand" type="file" accept=".ics,.ical,.csv,.txt,.xlsx,.zip" className="veld" onChange={(e) => void lees(e.target.files?.[0])} />
        </div>
      </div>

      {gelezen && (
        <div className="mt-4">
          <p className="text-sm text-gedempt">
            Gelezen: {gelezen.bestanden.join(', ')} · {gelezen.rijen.length} wedstrijden in het bestand
            {Object.keys(gelezen.herkend).length > 0 && (
              <> · herkende kolommen: {Object.entries(gelezen.herkend).map(([k, v]) => `${v} (${k})`).join(', ')}</>
            )}
          </p>
          {gelezen.fouten.map((f) => <p key={f} className="text-sm text-rood">{f}</p>)}

          <div className="mt-3 flex flex-wrap items-end gap-4">
            {reeksen.length > 1 && (
              <div>
                <label className="label" htmlFor="ki-reeks">Reeks of bestand</label>
                <select id="ki-reeks" className="veld" value={reeks} onChange={(e) => setReeks(e.target.value)}>
                  <option value="">Alle</option>
                  {reeksen.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
            )}
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={enkelKomend} onChange={(e) => setEnkelKomend(e.target.checked)} />
              Enkel wedstrijden vanaf vandaag
            </label>
          </div>

          {!teamId ? (
            <p className="mt-3 text-sm">Kies het team in de app waarvoor deze kalender geldt.</p>
          ) : lijst.length === 0 ? (
            <p className="mt-3 text-sm">Geen wedstrijden van "{zoek}" gevonden. Pas de clubnaam, de reeks of de datumfilter aan.</p>
          ) : (
            <>
              <p className="mt-3 text-sm">
                {aantal('nieuw')} nieuw · {aantal('gewijzigd')} gewijzigd · {aantal('zelfde')} al in de planning
                {aantal('gewijzigd') > 0 && !magWijzigen && <span className="text-gedempt"> (wijzigen van bestaande wedstrijden vraagt het recht Wijzigen op Planning)</span>}
              </p>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full text-left text-sm" aria-label="Voorbeeld speelkalender">
                  <thead className="text-xs text-gedempt">
                    <tr>
                      <th className="p-2">Overnemen</th>
                      <th className="p-2">Datum</th>
                      <th className="p-2">Uur</th>
                      <th className="p-2">Wedstrijd</th>
                      <th className="p-2">Terrein</th>
                      <th className="p-2">In de planning</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lijst.map((v) => (
                      <tr key={v.sleutel} className={cn('border-t border-rand', v.soort === 'zelfde' && 'text-gedempt')}>
                        <td className="p-2">
                          <input
                            type="checkbox"
                            aria-label={`${datumNl(v.rij.datum)} ${v.tegenstander} overnemen`}
                            disabled={!kiesbaar(v)}
                            checked={kiesbaar(v) && !uit.has(v.sleutel)}
                            onChange={(e) =>
                              setUit((x) => {
                                const n = new Set(x)
                                if (e.target.checked) n.delete(v.sleutel)
                                else n.add(v.sleutel)
                                return n
                              })
                            }
                          />
                        </td>
                        <td className="p-2 whitespace-nowrap">{datumNl(v.rij.datum)}</td>
                        <td className="p-2">{v.rij.start || <span className="text-gedempt">onbekend</span>}</td>
                        <td className="p-2">
                          {v.rij.thuis} - {v.rij.uit} <span className="text-xs text-gedempt">({v.thuisUit})</span>
                          {v.rij.afgelast && <> <Badge kleur="rood">afgelast</Badge></>}
                        </td>
                        <td className="p-2">{v.rij.locatie}</td>
                        <td className="p-2">
                          {v.soort === 'nieuw' ? <Badge kleur="groen">nieuw</Badge> : v.soort === 'gewijzigd' ? <><Badge kleur="geel">gewijzigd</Badge> <span className="text-xs">{v.verschillen.join(', ')}</span></> : <Badge>al in de planning</Badge>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Knop className="mt-3" disabled={!gekozen.length || actie.bezig} onClick={overnemen}>
                {gekozen.length} wedstrijd(en) overnemen
              </Knop>
            </>
          )}
        </div>
      )}
    </Kaart>
  )
}
