import { hoofdletter } from '../../data/tekst'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useSessie, type Sessie } from '../../sessie'
import { map } from '../../data/repo'
import {
  NIVEAUS,
  ONDERDELEN,
  ONDERDEEL_CODES,
  leerplanSamenvoegen,
  leesLeerplan,
  onderdeelVan,
  type LeerplanDoel,
  type Onderdeel,
  THEMAS,
  THEMA_CODES,
  leerdoelenVoor,
  metNiveau,
  nieuwIn,
  sorteerLeerdoelen,
  volgendNiveau,
  type Leerdoel,
  type Niveau,
  type Thema,
} from '../../data/opleiding'
import { Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, useActie, useLaden } from '../../ui'

/** Rechten in het opleidingsplan */
export function opleidingRechten(s: Sessie) {
  const teamsVan = (leeftijdId: string) => s.teams.filter((t) => t.leeftijdId === leeftijdId)
  const opLeeftijd = (leeftijdId: string, h: 'B' | 'A' | 'W') => s.heeft('opleidingsplan', h) || teamsVan(leeftijdId).some((t) => s.heeft('opleidingsplan', h, t.id))
  return {
    zien: s.heeftErgens('opleidingsplan'),
    aanmaken: s.heeft('opleidingsplan', 'A'),
    wijzigen: s.heeft('opleidingsplan', 'W'),
    verwijderen: s.heeft('opleidingsplan', 'V'),
    jaarplanZien: (leeftijdId: string) => opLeeftijd(leeftijdId, 'B'),
    jaarplanWijzigen: (leeftijdId: string) => opLeeftijd(leeftijdId, 'W') || opLeeftijd(leeftijdId, 'A'),
  }
}

export function NiveauBadge({ n, klein }: { n: Niveau; klein?: boolean }) {
  const stijl = { a: 'bg-sky-100 text-sky-800 border-sky-300', i: 'bg-amber-100 text-amber-800 border-amber-300', b: 'bg-emerald-600 text-white border-emerald-700' }[n]
  return (
    <span title={NIVEAUS[n].naam} className={cn('inline-flex items-center justify-center rounded border font-bold', klein ? 'h-5 w-5 text-[10px]' : 'h-6 min-w-6 px-1 text-xs', stijl)}>
      {NIVEAUS[n].kort}
    </span>
  )
}

export function ThemaLabel({ thema }: { thema: Thema | '' }) {
  if (!thema) return null
  return (
    <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold text-white" style={{ background: THEMAS[thema].kleur }}>
      {THEMAS[thema].naam}
    </span>
  )
}

function Legende() {
  return (
    <div className="flex flex-wrap gap-3 text-xs text-gedempt">
      {(Object.keys(NIVEAUS) as Niveau[]).map((n) => (
        <span key={n} className="flex items-center gap-1">
          <NiveauBadge n={n} klein /> <span><strong className="text-tekst">{NIVEAUS[n].naam}</strong>: {NIVEAUS[n].uitleg.toLowerCase()}</span>
        </span>
      ))}
    </div>
  )
}

type Form = { id?: string; titel: string; thema: Thema; omschrijving: string; onderdeel: Onderdeel }

export function Leerlijnen() {
  const s = useSessie()
  const r = opleidingRechten(s)
  const actie = useActie()
  const { data, fout, herlaad } = useLaden(() => s.repo.lijst('leerdoelen', map.leerdoel), [s])
  const [weergave, setWeergave] = useState<'matrix' | 'leeftijd'>('matrix')
  const [thema, setThema] = useState<Thema | ''>('')
  const eigenLeeftijd = s.leeftijden.find((l) => s.teams.some((t) => t.leeftijdId === l.id && s.heeft('training', 'B', t.id) && !s.heeft('training', 'B')))
  const [code, setCode] = useState(eigenLeeftijd?.code ?? 'U12')
  const [wijzigingen, setWijzigingen] = useState<Record<string, Record<string, Niveau>>>({})
  const [form, setForm] = useState<Form | null>(null)
  const [onderdeel, setOnderdeel] = useState<Onderdeel | ''>('')
  const [importeren, setImporteren] = useState(false)

  const codes = s.leeftijden.map((l) => l.code)
  const lijst = sorteerLeerdoelen((data ?? []).map((l) => (wijzigingen[l.id] ? { ...l, niveaus: wijzigingen[l.id] } : l)))
  const gefilterd = lijst.filter((l) => (!thema || l.thema === thema) && (!onderdeel || l.onderdeel === onderdeel))
  const aantalGewijzigd = Object.keys(wijzigingen).length

  function klik(l: Leerdoel, c: string) {
    if (!r.wijzigen) return
    setWijzigingen({ ...wijzigingen, [l.id]: metNiveau(l.niveaus, c, volgendNiveau(l.niveaus[c])) })
  }
  function bewaarNiveaus() {
    void actie.voer(async () => {
      for (const [id, n] of Object.entries(wijzigingen)) await s.repo.wijzig('leerdoelen', id, { Niveaus: JSON.stringify(n) })
      setWijzigingen({})
      herlaad()
      return `${aantalGewijzigd} leerdoel(en) bijgewerkt.`
    })
  }
  function bewaarForm() {
    const f = form!
    void actie.voer(async () => {
      if (!f.titel.trim()) throw new Error('Geef het leerdoel een naam.')
      const velden = { Title: f.titel.trim(), Thema: f.thema, Omschrijving: f.omschrijving.trim(), Onderdeel: f.onderdeel }
      if (f.id) await s.repo.wijzig('leerdoelen', f.id, velden)
      else await s.repo.maak('leerdoelen', { ...velden, Niveaus: '{}', Volgorde: Math.max(0, ...lijst.map((l) => l.volgorde)) + 1 })
      setForm(null)
      herlaad()
      return f.id ? 'Leerdoel bijgewerkt.' : 'Leerdoel toegevoegd. Klik in de leerlijn op de leeftijden om het niveau te zetten.'
    })
  }
  function verplaats(l: Leerdoel, richting: -1 | 1) {
    const groep = lijst.filter((x) => x.thema === l.thema)
    const i = groep.findIndex((x) => x.id === l.id)
    const ander = groep[i + richting]
    if (!ander) return
    void actie.voer(async () => {
      await s.repo.wijzig('leerdoelen', l.id, { Volgorde: ander.volgorde })
      await s.repo.wijzig('leerdoelen', ander.id, { Volgorde: l.volgorde === ander.volgorde ? l.volgorde + richting : l.volgorde })
      herlaad()
      return 'Volgorde aangepast.'
    })
  }
  function verwijder(l: Leerdoel) {
    if (!window.confirm(`Leerdoel "${l.titel}" verwijderen? Het verdwijnt ook uit de jaarplannen.`)) return
    void actie.voer(async () => {
      await s.repo.verwijder('leerdoelen', l.id, l.titel)
      herlaad()
      return 'Leerdoel verwijderd.'
    })
  }

  return (
    <Vereist ok={r.zien}>
      <PaginaKop titel="Opleidingsplan en leerlijnen" uitleg="Wat leren onze spelers op welke leeftijd: de leerlijn van de club, en per leeftijd het jaarplan.">
        <div className="niet-afdrukken flex flex-wrap gap-2">
          <Link to="/opleiding/jaarplannen"><Knop variant="secundair">Jaarplannen</Knop></Link>
          <Link to="/opleiding/kader"><Knop variant="secundair">Afsprakenkader</Knop></Link>
          <Knop variant="secundair" onClick={() => window.print()}>Afdrukken</Knop>
          {r.aanmaken && r.wijzigen && <Knop variant="secundair" onClick={() => setImporteren(!importeren)}>Leerplan importeren</Knop>}
          {r.aanmaken && <Knop onClick={() => setForm({ titel: '', thema: thema || 'balbezit', omschrijving: '', onderdeel: onderdeel || onderdeelVan(thema || 'balbezit') })}>Nieuw leerdoel</Knop>}
        </div>
      </PaginaKop>
      <Melding ok={actie.ok} fout={actie.fout} />

      {importeren && data && (
        <LeerplanImport
          bestaand={data}
          klaar={herlaad}
        />
      )}

      {form && (
        <Kaart className="mb-4">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              bewaarForm()
            }}
            className="grid gap-3 md:grid-cols-[2fr_1fr_1fr_2fr_auto] md:items-end"
          >
            <div>
              <label className="label" htmlFor="ld-titel">Leerdoel</label>
              <input id="ld-titel" value={form.titel} onChange={(e) => setForm({ ...form, titel: e.target.value })} className="veld" autoFocus />
            </div>
            <div>
              <label className="label" htmlFor="ld-thema">Thema</label>
              <select id="ld-thema" value={form.thema} onChange={(e) => setForm({ ...form, thema: e.target.value as Thema })} className="veld">
                {THEMA_CODES.map((t) => <option key={t} value={t}>{hoofdletter(String(THEMAS[t].naam))}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="ld-onderdeel">Onderdeel</label>
              <select id="ld-onderdeel" value={form.onderdeel} onChange={(e) => setForm({ ...form, onderdeel: e.target.value as Onderdeel })} className="veld">
                {ONDERDEEL_CODES.map((o) => <option key={o} value={o}>{hoofdletter(String(ONDERDELEN[o].naam))}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="ld-oms">Omschrijving</label>
              <input id="ld-oms" value={form.omschrijving} onChange={(e) => setForm({ ...form, omschrijving: e.target.value })} className="veld" />
            </div>
            <div className="flex gap-2">
              <Knop type="submit" disabled={actie.bezig}>Opslaan</Knop>
              <Knop type="button" variant="secundair" onClick={() => setForm(null)}>Annuleren</Knop>
            </div>
          </form>
        </Kaart>
      )}

      <Kaart className="niet-afdrukken mb-4 flex flex-wrap items-end gap-3">
        <div className="flex overflow-hidden rounded-md border border-rand text-sm">
          {(['matrix', 'leeftijd'] as const).map((w) => (
            <button key={w} onClick={() => setWeergave(w)} aria-pressed={weergave === w} className={cn('px-3 py-2', weergave === w ? 'bg-rood text-white' : 'hover:text-rood')}>
              {w === 'matrix' ? 'Leerlijn (alle leeftijden)' : 'Per leeftijd'}
            </button>
          ))}
        </div>
        <div>
          <label className="label" htmlFor="ll-thema">Thema</label>
          <select id="ll-thema" value={thema} onChange={(e) => setThema(e.target.value as Thema | '')} className="veld min-w-44">
            <option value="">Alle thema's</option>
            {THEMA_CODES.map((t) => <option key={t} value={t}>{hoofdletter(String(THEMAS[t].naam))}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="ll-onderdeel">Onderdeel</label>
          <select id="ll-onderdeel" value={onderdeel} onChange={(e) => setOnderdeel(e.target.value as Onderdeel | '')} className="veld min-w-40">
            <option value="">Alle onderdelen</option>
            {ONDERDEEL_CODES.map((o) => <option key={o} value={o}>{hoofdletter(String(ONDERDELEN[o].naam))}</option>)}
          </select>
        </div>
        {weergave === 'leeftijd' && (
          <div>
            <label className="label" htmlFor="ll-leeftijd">Leeftijd</label>
            <select id="ll-leeftijd" value={code} onChange={(e) => setCode(e.target.value)} className="veld min-w-28">
              {codes.map((c) => <option key={c} value={c}>{hoofdletter(String(c))}</option>)}
            </select>
          </div>
        )}
        <div className="ml-auto"><Legende /></div>
      </Kaart>

      {fout ? (
        <p className="text-sm text-rood">{fout}</p>
      ) : !data ? (
        <Laden />
      ) : lijst.length === 0 ? (
        <Kaart className="text-sm text-gedempt">Nog geen leerdoelen. {r.aanmaken ? 'Begin met Nieuw leerdoel.' : ''}</Kaart>
      ) : weergave === 'matrix' ? (
        <>
          {r.wijzigen && (
            <p className="niet-afdrukken mb-2 text-xs text-gedempt">Klik op een vakje om het niveau te wijzigen: leeg, aanleren, inoefenen, beheersen.</p>
          )}
          <Kaart className="overflow-x-auto p-0">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-rand text-xs text-gedempt">
                  <th className="sticky left-0 z-10 min-w-64 bg-kaart px-3 py-2 text-left font-semibold">Leerdoel</th>
                  {codes.map((c) => <th key={c} className="px-0.5 py-2 text-center font-semibold">{c}</th>)}
                  {(r.wijzigen || r.verwijderen) && <th className="niet-afdrukken px-2" />}
                </tr>
              </thead>
              <tbody>
                {THEMA_CODES.filter((t) => gefilterd.some((l) => l.thema === t)).map((t) => (
                  <ThemaRijen
                    key={t}
                    thema={t}
                    rijen={gefilterd.filter((l) => l.thema === t)}
                    codes={codes}
                    gewijzigd={wijzigingen}
                    magWijzigen={r.wijzigen}
                    magVerwijderen={r.verwijderen}
                    klik={klik}
                    bewerk={(l) => setForm({ id: l.id, titel: l.titel, thema: l.thema, omschrijving: l.omschrijving, onderdeel: l.onderdeel })}
                    verplaats={verplaats}
                    verwijder={verwijder}
                  />
                ))}
              </tbody>
            </table>
          </Kaart>
          {aantalGewijzigd > 0 && (
            <div className="niet-afdrukken sticky bottom-3 mt-3 flex items-center justify-between gap-3 rounded-lg border border-geel bg-kaart p-3 shadow-lg">
              <span className="text-sm">{aantalGewijzigd} leerdoel(en) gewijzigd</span>
              <span className="flex gap-2">
                <Knop variant="secundair" onClick={() => setWijzigingen({})}>Annuleren</Knop>
                <Knop onClick={bewaarNiveaus} disabled={actie.bezig}>Leerlijn opslaan</Knop>
              </span>
            </div>
          )}
        </>
      ) : (
        <PerLeeftijd lijst={gefilterd} code={code} codes={codes} />
      )}
    </Vereist>
  )
}

/** Onderdeel, subthema, spelfasen en omschrijving onder een leerdoel */
export function DoelInfo({ l }: { l: Leerdoel }) {
  const o = ONDERDELEN[l.onderdeel]
  return (
    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-gedempt" title={l.principes.length ? `Teamprincipes:\n${l.principes.join('\n')}` : undefined}>
      <span className="font-semibold" style={{ color: o.kleur }}>{o.naam}{l.subthema ? `: ${l.subthema}` : ''}</span>
      {l.spelfasen.length > 0 && <span>{l.spelfasen.join(' · ')}</span>}
      {l.bron && <span className="italic">{l.bron}</span>}
      {l.omschrijving && <span className="basis-full">{l.omschrijving}</span>}
    </span>
  )
}

/** Leerplan (Excel, bv. van Voetbal Vlaanderen) inlezen en als leerdoelen bewaren */
function LeerplanImport({ bestaand, klaar }: { bestaand: Leerdoel[]; klaar: () => void }) {
  const s = useSessie()
  const actie = useActie()
  const [bron, setBron] = useState('Voetbal Vlaanderen')
  const [gelezen, setGelezen] = useState<{ bestand: string; blad: string; doelen: LeerplanDoel[]; fouten: string[] } | null>(null)

  async function lees(f: File) {
    actie.setFout(null)
    setGelezen(null)
    try {
      const { default: leesXlsx } = await import('read-excel-file/browser')
      const bladen = await leesXlsx(f)
      const resultaten = bladen.map((b) => ({ blad: b.sheet, ...leesLeerplan(b.data as unknown[][], bron.trim() || 'Leerplan') }))
      const beste = resultaten.sort((a, b) => b.doelen.length - a.doelen.length)[0]
      if (!beste?.doelen.length) throw new Error(beste?.fouten[0] ?? 'Geen leerlijnen gevonden in dit bestand.')
      setGelezen({ bestand: f.name, ...beste })
    } catch (e) {
      actie.setFout(`Bestand kon niet gelezen worden: ${(e as Error).message}`)
    }
  }
  const plan = gelezen ? leerplanSamenvoegen(bestaand, gelezen.doelen) : null
  const tel = (o: Onderdeel) => gelezen?.doelen.filter((d) => d.onderdeel === o).length ?? 0

  return (
    <Kaart className="mb-4">
      <h2 className="mb-1 font-semibold">Leerplan importeren</h2>
      <p className="mb-3 text-sm text-gedempt">
        Excel-bestand met één rij per leerlijn en leeftijd, zoals het leerplan van de opleidingsvisie van Voetbal Vlaanderen (tabblad <em>TLeerlijn</em>: Leerlijn, BA/TT, Basic - Thema,
        Categorie, LeerlijnFase, Teamprincipe, Spelfase, Hoofdmoment). Basic wordt <strong>Basics</strong>, Teamtactic <strong>Teamtactics</strong>; <em>Nieuw</em> wordt aanleren, <em>Reeds gekend</em> inoefenen.
        Leerdoelen die al bestaan (zelfde tekst) worden bijgewerkt.
      </p>
      <Melding ok={actie.ok} fout={actie.fout} />
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor="lp-bron">Bron</label>
          <input id="lp-bron" value={bron} onChange={(e) => setBron(e.target.value)} className="veld min-w-52" />
        </div>
        <div>
          <label className="label" htmlFor="lp-bestand">Excel-bestand (.xlsx)</label>
          <input id="lp-bestand" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => e.target.files?.[0] && void lees(e.target.files[0])} className="text-sm" />
        </div>
      </div>
      {gelezen && plan && (
        <div className="mt-3 rounded-md border border-rand p-3 text-sm">
          <p>
            <strong>{gelezen.bestand}</strong>, tabblad {gelezen.blad}: {gelezen.doelen.length} leerdoelen ({tel('basics')} Basics, {tel('teamtactics')} Teamtactics).{' '}
            {plan.nieuw.length} nieuw, {plan.wijzigingen.length} bij te werken.
          </p>
          {gelezen.fouten.length > 0 && <p className="mt-1 text-xs text-rood">{gelezen.fouten.length} rij(en) overgeslagen: {gelezen.fouten.slice(0, 3).join(' ')}</p>}
          <Knop
            className="mt-2"
            disabled={actie.bezig}
            onClick={() =>
              void actie.voer(async () => {
                await s.repo.bulk('leerdoelen', plan.nieuw, plan.wijzigingen, `Leerplan ${gelezen.bestand}`)
                setGelezen(null)
                klaar()
                return `${plan.nieuw.length} leerdoelen toegevoegd, ${plan.wijzigingen.length} bijgewerkt.`
              })
            }
          >
            {gelezen.doelen.length} leerdoelen importeren
          </Knop>
        </div>
      )}
    </Kaart>
  )
}

function ThemaRijen(p: {
  thema: Thema
  rijen: Leerdoel[]
  codes: string[]
  gewijzigd: Record<string, unknown>
  magWijzigen: boolean
  magVerwijderen: boolean
  klik: (l: Leerdoel, c: string) => void
  bewerk: (l: Leerdoel) => void
  verplaats: (l: Leerdoel, r: -1 | 1) => void
  verwijder: (l: Leerdoel) => void
}) {
  const kleur = THEMAS[p.thema].kleur
  return (
    <>
      <tr>
        <td colSpan={p.codes.length + 2} className="sticky left-0 px-3 pt-3 pb-1 text-xs font-bold tracking-wide uppercase" style={{ color: kleur }}>
          {THEMAS[p.thema].naam}
        </td>
      </tr>
      {p.rijen.map((l, i) => (
        <tr key={l.id} className={cn('border-b border-rand/60', p.gewijzigd[l.id] ? 'bg-geel/10' : '')}>
          <td className="sticky left-0 z-10 bg-kaart px-3 py-1.5" style={{ boxShadow: `inset 3px 0 0 ${kleur}` }}>
            <span className="font-medium">{l.titel}</span>
            <DoelInfo l={l} />
          </td>
          {p.codes.map((c) => {
            const n = l.niveaus[c]
            return (
              <td key={c} className="px-0.5 py-1 text-center">
                {p.magWijzigen ? (
                  <button
                    type="button"
                    onClick={() => p.klik(l, c)}
                    aria-label={`${l.titel}, ${c}: ${n ? NIVEAUS[n].naam : 'niet'}`}
                    className="flex h-7 w-full min-w-7 items-center justify-center rounded hover:bg-zinc-500/10"
                  >
                    {n ? <NiveauBadge n={n} klein /> : <span className="text-rand">·</span>}
                  </button>
                ) : n ? (
                  <NiveauBadge n={n} klein />
                ) : null}
              </td>
            )
          })}
          {(p.magWijzigen || p.magVerwijderen) && (
            <td className="niet-afdrukken px-2 whitespace-nowrap">
              {p.magWijzigen && (
                <>
                  <Knop variant="stil" className="px-1.5 py-0.5 text-xs" aria-label={`${l.titel} omhoog`} disabled={i === 0} onClick={() => p.verplaats(l, -1)}>↑</Knop>
                  <Knop variant="stil" className="px-1.5 py-0.5 text-xs" aria-label={`${l.titel} omlaag`} disabled={i === p.rijen.length - 1} onClick={() => p.verplaats(l, 1)}>↓</Knop>
                  <Knop variant="stil" className="px-1.5 py-0.5 text-xs" onClick={() => p.bewerk(l)}>Wijzigen</Knop>
                </>
              )}
              {p.magVerwijderen && (
                <Knop variant="stil" className="px-1.5 py-0.5 text-xs text-rood" aria-label={`${l.titel} verwijderen`} onClick={() => p.verwijder(l)}>×</Knop>
              )}
            </td>
          )}
        </tr>
      ))}
    </>
  )
}

function PerLeeftijd({ lijst, code, codes }: { lijst: Leerdoel[]; code: string; codes: string[] }) {
  const doelen = leerdoelenVoor(lijst, code)
  if (doelen.length === 0) return <Kaart className="text-sm text-gedempt">Geen leerdoelen voor {code}.</Kaart>
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {THEMA_CODES.filter((t) => doelen.some((l) => l.thema === t)).map((t) => (
        <Kaart key={t} className="break-inside-avoid" style={{ borderTop: `4px solid ${THEMAS[t].kleur}` }}>
          <h2 className="mb-2 font-semibold">{THEMAS[t].naam}</h2>
          <ul className="space-y-2 text-sm">
            {doelen.filter((l) => l.thema === t).map((l) => (
              <li key={l.id} className="flex items-start gap-2">
                <NiveauBadge n={l.niveau} />
                <span>
                  {l.titel}
                  {nieuwIn(l, code, codes) && <span className="ml-1 rounded bg-geel/30 px-1 text-[10px] font-semibold">{l.niveau === 'a' ? 'nieuw' : 'stap hoger'}</span>}
                  <DoelInfo l={l} />
                </span>
              </li>
            ))}
          </ul>
        </Kaart>
      ))}
    </div>
  )
}
