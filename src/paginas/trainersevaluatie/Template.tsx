// Templatebeheer (beheerder) en het lege formulier om af te drukken.
// De inhoud (schaal, competenties, niveaus, spelvormen, werkingen) vult de club zelf in: niets daarvan staat in de code.

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { INVULLERS, MAX_WERKPUNTEN, leesInvuller, type Competentie, type Invuller } from '../../data/trainersevaluatie'
import { templateUitDocument, type TemplateInhoud } from '../../data/wordsjabloon'
import { Kaart, Knop, Laden, Melding, PaginaKop, Vereist, cn, useActie, useLaden } from '../../ui'
import { MODULE, laad, type Data } from './gedeeld'

type Item = Data['template']['items'][number]

function Leeftijden({ waarde, zet, label }: { waarde: string[]; zet: (v: string[]) => void; label: string }) {
  const s = useSessie()
  return (
    <fieldset>
      <legend className="label">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {s.leeftijden.map((l) => {
          const aan = waarde.includes(l.code)
          return (
            <button key={l.id} type="button" aria-pressed={aan} onClick={() => zet(aan ? waarde.filter((x) => x !== l.code) : [...waarde, l.code])}
              className={cn('rounded-full border px-2.5 py-1 text-xs', aan ? 'border-inkt bg-inkt text-white' : 'border-rand')}>{l.code}</button>
          )
        })}
      </div>
    </fieldset>
  )
}

export function TemplateBeheer({ data, herlaad }: { data: Data; herlaad: () => void }) {
  const s = useSessie()
  const actie = useActie()
  const items = data.template.items
  const bewaar = (it: Partial<Item> & { soort: string }, velden: Record<string, unknown>, ok: string) =>
    void actie.voer(async () => {
      if (it.id) await s.repo.wijzig('trainerevalTemplate', it.id, velden)
      else await s.repo.maak('trainerevalTemplate', { Soort: it.soort, ...velden })
      herlaad()
      return ok
    })
  const weg = (it: Item, ok: string) => {
    if (!window.confirm(`${it.naam} verwijderen uit het template? Bestaande evaluaties behouden hun inhoud.`)) return
    void actie.voer(async () => {
      await s.repo.verwijder('trainerevalTemplate', it.id, it.naam)
      herlaad()
      return ok
    })
  }
  const schaal = [1, 2, 3, 4].map((n) => items.find((i) => i.soort === 'schaal' && i.nummer === n) ?? { soort: 'schaal', nummer: n, naam: '', omschrijving: '' })
  const competenties = items.filter((i) => i.soort === 'competentie').sort((a, b) => a.volgorde - b.volgorde || a.nummer - b.nummer)
  const tekstblokken = items.filter((i) => i.soort === 'tekstblok').sort((a, b) => a.volgorde - b.volgorde || a.nummer - b.nummer)
  const volgendNummer = Math.max(0, ...competenties.map((c) => c.nummer), ...tekstblokken.map((b) => b.nummer)) + 1
  const spelvormen = items.filter((i) => i.soort === 'spelvorm').sort((a, b) => a.volgorde - b.volgorde || a.naam.localeCompare(b.naam))
  const werkingen = items.filter((i) => i.soort === 'werking').sort((a, b) => a.volgorde - b.volgorde || a.naam.localeCompare(b.naam))

  return (
    <div className="space-y-4">
      <Melding ok={actie.ok} fout={actie.fout} />
      <Kaart className="text-sm text-gedempt">
        Neem hier de teksten over uit het evaluatiedocument van de club. Wijzigingen gelden enkel voor nieuwe evaluaties: een evaluatie bewaart bij het aanmaken een kopie van het template.
      </Kaart>
      <Overnemen items={items} herlaad={herlaad} />
      <Kaart aria-label="Beoordelingsschaal">
        <h2 className="mb-2 text-lg font-bold">Beoordelingsschaal</h2>
        <p className="mb-3 text-xs text-gedempt">Vier niveaus, bewust zonder middenscore. Daarnaast kan altijd n.v.t. gekozen worden.</p>
        <div className="space-y-2">
          {schaal.map((n) => <SchaalRij key={n.nummer} n={n} bewaar={(v) => bewaar(n, { Title: v.naam, Nummer: n.nummer, Omschrijving: v.omschrijving }, 'Schaal bewaard.')} bezig={actie.bezig} />)}
        </div>
      </Kaart>
      <Kaart aria-label="Competenties">
        <h2 className="mb-2 text-lg font-bold">Competenties</h2>
        <div className="space-y-3">
          {competenties.map((c) => <CompetentieRij key={c.id} c={c} bezig={actie.bezig} bewaar={(v) => bewaar(c, v, 'Competentie bewaard.')} weg={() => weg(c, 'Competentie verwijderd.')} />)}
          <CompetentieRij nieuw c={{ soort: 'competentie', naam: '', nummer: competenties.length + 1, criteria: '', niveaus: ['', '', '', ''], actief: true, volgorde: competenties.length + 1 }} bezig={actie.bezig}
            bewaar={(v) => bewaar({ soort: 'competentie' }, v, 'Competentie toegevoegd.')} />
        </div>
      </Kaart>
      <Kaart aria-label="Tekstblokken">
        <h2 className="mb-1 text-lg font-bold">Tekstblokken</h2>
        <p className="mb-3 text-xs text-gedempt">
          Open vragen zonder score, na de competenties (bv. feedback of een algemene samenvatting). Kies wie het blok invult: wat de trainer schrijft, ziet de evaluator vanaf de observatie; wat de evaluator schrijft, ziet de trainer vanaf het gesprek.
        </p>
        <div className="space-y-3">
          {tekstblokken.map((b) => <TekstblokRij key={b.id} b={b} bezig={actie.bezig} bewaar={(v) => bewaar(b, v, 'Tekstblok bewaard.')} weg={() => weg(b, 'Tekstblok verwijderd.')} />)}
          <TekstblokRij key={`nieuw-${volgendNummer}`} nieuw b={{ soort: 'tekstblok', naam: '', nummer: volgendNummer, omschrijving: '', invuller: 'evaluator', actief: true, volgorde: volgendNummer }} bezig={actie.bezig}
            bewaar={(v) => bewaar({ soort: 'tekstblok' }, v, 'Tekstblok toegevoegd.')} />
        </div>
      </Kaart>
      <Kaart aria-label="Spelvormen">
        <h2 className="mb-1 text-lg font-bold">Spelvormen en diploma's</h2>
        <p className="mb-3 text-xs text-gedempt">Een ploeg krijgt de spelvorm van haar leeftijd. De accenten verschijnen bij competentie 3 (voetbalinhoud) en 4 (wedstrijd).</p>
        <div className="space-y-3">
          {spelvormen.map((v) => <SpelvormRij key={v.id} v={v} bezig={actie.bezig} bewaar={(x) => bewaar(v, x, 'Spelvorm bewaard.')} weg={() => weg(v, 'Spelvorm verwijderd.')} />)}
          <SpelvormRij nieuw v={{ soort: 'spelvorm', naam: '', diploma: '', accentInhoud: '', accentWedstrijd: '', leeftijden: [], volgorde: spelvormen.length + 1 }} bezig={actie.bezig}
            bewaar={(x) => bewaar({ soort: 'spelvorm' }, x, 'Spelvorm toegevoegd.')} />
        </div>
      </Kaart>
      <Kaart aria-label="Werkingen">
        <h2 className="mb-1 text-lg font-bold">Werkingen</h2>
        <p className="mb-3 text-xs text-gedempt">Voor de filter in het overzicht: welke leeftijden bij welke werking horen.</p>
        <div className="space-y-3">
          {werkingen.map((w) => <WerkingRij key={w.id} w={w} bezig={actie.bezig} bewaar={(x) => bewaar(w, x, 'Werking bewaard.')} weg={() => weg(w, 'Werking verwijderd.')} />)}
          <WerkingRij nieuw w={{ soort: 'werking', naam: '', leeftijden: [], volgorde: werkingen.length + 1 }} bezig={actie.bezig} bewaar={(x) => bewaar({ soort: 'werking' }, x, 'Werking toegevoegd.')} />
        </div>
      </Kaart>
    </div>
  )
}

/** Schaal, competenties en spelvormen overnemen uit het evaluatiedocument van de club (.docx) */
function Overnemen({ items, herlaad }: { items: Item[]; herlaad: () => void }) {
  const s = useSessie()
  const actie = useActie()
  const [inhoud, setInhoud] = useState<TemplateInhoud | null>(null)
  const [sleutel, setSleutel] = useState(0)
  const codes = new Set(s.leeftijden.map((l) => l.code))

  function lees(f: File | undefined) {
    setInhoud(null)
    if (!f) return
    void actie.voer(async () => {
      const t = templateUitDocument(new Uint8Array(await f.arrayBuffer()))
      if (!t.schaal.length && !t.competenties.length && !t.spelvormen.length) throw new Error('In dit document werd geen schaal, competentie of spelvorm herkend.')
      setInhoud(t)
      return 'Document gelezen. Kijk de samenvatting na en klik op Overnemen.'
    })
  }
  function overnemen(t: TemplateInhoud) {
    if (!window.confirm('De herkende inhoud overnemen in het template? Bestaande niveaus en competenties met hetzelfde nummer en spelvormen met dezelfde naam worden bijgewerkt. Bestaande evaluaties veranderen niet.')) return
    void actie.voer(async () => {
      const zoek = (soort: string, f: (i: Item) => boolean) => items.find((i) => i.soort === soort && f(i))
      const zet = async (soort: string, bestaand: Item | undefined, velden: Record<string, unknown>) =>
        bestaand ? s.repo.wijzig('trainerevalTemplate', bestaand.id, velden) : s.repo.maak('trainerevalTemplate', { Soort: soort, ...velden })
      for (const n of t.schaal) await zet('schaal', zoek('schaal', (i) => i.nummer === n.nummer), { Title: n.naam, Nummer: n.nummer, Omschrijving: n.omschrijving })
      for (const c of t.competenties)
        await zet('competentie', zoek('competentie', (i) => i.nummer === c.nummer), { Title: c.titel, Nummer: c.nummer, Volgorde: c.nummer, Criteria: c.criteria, Niveaus: JSON.stringify(c.niveaus), Actief: true })
      for (const [i, v] of t.spelvormen.entries()) {
        const bestaand = zoek('spelvorm', (x) => x.naam.trim().toLowerCase() === v.naam.toLowerCase())
        const leeftijden = v.leeftijden.filter((l) => codes.has(l))
        await zet('spelvorm', bestaand, {
          Title: v.naam, Diploma: v.diploma, AccentInhoud: v.accentInhoud, AccentWedstrijd: v.accentWedstrijd, Volgorde: i + 1,
          ...(bestaand && !leeftijden.length ? {} : { Leeftijden: leeftijden.join(',') }),
        })
      }
      setInhoud(null)
      setSleutel((k) => k + 1)
      herlaad()
      return 'Inhoud overgenomen. Duid bij elke spelvorm nog de leeftijden aan.'
    })
  }

  return (
    <Kaart aria-label="Overnemen uit Word">
      <h2 className="mb-1 text-lg font-bold">Overnemen uit een Word-document</h2>
      <p className="mb-3 text-sm text-gedempt">
        Kies het evaluatiedocument van de club (.docx). De app herkent de schaal (tabel Score | Niveau | Omschrijving), de competenties (titel "1. …", een alinea "Criteria: …" en een tabel Score | Wat je ziet) en de spelvormen (tabel Spelvorm | Diploma | voetbalinhoud | wedstrijd). Het document zelf wordt niet bewaard.
      </p>
      <Melding ok={actie.ok} fout={actie.fout} />
      <label className="label" htmlFor="te-overnemen">Evaluatiedocument (.docx)</label>
      <input key={sleutel} id="te-overnemen" type="file" accept=".docx" className="veld" onChange={(e) => lees(e.target.files?.[0])} />
      {inhoud && (
        <div className="mt-3 rounded-xl border border-rand p-3 text-sm" aria-label="Herkende inhoud">
          <p><strong>{inhoud.schaal.length}</strong> niveaus: {inhoud.schaal.map((n) => `${n.nummer} ${n.naam}`).join(' · ') || '–'}</p>
          <p><strong>{inhoud.competenties.length}</strong> competenties: {inhoud.competenties.map((c) => `${c.nummer}. ${c.titel}`).join(' · ') || '–'}</p>
          <p><strong>{inhoud.spelvormen.length}</strong> spelvormen: {inhoud.spelvormen.map((v) => v.naam).join(' · ') || '–'}</p>
          <Knop className="mt-2" disabled={actie.bezig} onClick={() => overnemen(inhoud)}>Overnemen</Knop>
        </div>
      )}
    </Kaart>
  )
}

function SchaalRij({ n, bewaar, bezig }: { n: { nummer: number; naam: string; omschrijving: string }; bewaar: (v: { naam: string; omschrijving: string }) => void; bezig: boolean }) {
  const [v, setV] = useState({ naam: n.naam, omschrijving: n.omschrijving })
  const gewijzigd = v.naam !== n.naam || v.omschrijving !== n.omschrijving
  return (
    <div className="grid gap-2 sm:grid-cols-[40px_180px_minmax(0,1fr)_auto] sm:items-center">
      <span className="font-kop text-2xl font-bold">{n.nummer}</span>
      <input aria-label={`Niveau ${n.nummer} naam`} className="veld" placeholder="naam" value={v.naam} onChange={(x) => setV({ ...v, naam: x.target.value })} />
      <input aria-label={`Niveau ${n.nummer} omschrijving`} className="veld" placeholder="omschrijving" value={v.omschrijving} onChange={(x) => setV({ ...v, omschrijving: x.target.value })} />
      <Knop variant="secundair" disabled={bezig || !gewijzigd || !v.naam.trim()} onClick={() => bewaar({ naam: v.naam.trim(), omschrijving: v.omschrijving.trim() })}>Bewaren</Knop>
    </div>
  )
}

type CompVelden = Pick<Item, 'naam' | 'nummer' | 'criteria' | 'niveaus' | 'actief' | 'volgorde'> & { id?: string; soort: string }
function CompetentieRij({ c, bewaar, weg, bezig, nieuw }: { c: CompVelden; bewaar: (v: Record<string, unknown>) => void; weg?: () => void; bezig: boolean; nieuw?: boolean }) {
  const [v, setV] = useState(c)
  const pref = nieuw ? 'Nieuwe competentie' : `Competentie ${c.nummer}`
  return (
    <details className="rounded-xl border border-rand p-3">
      <summary className="cursor-pointer font-semibold">{nieuw ? '+ Competentie toevoegen' : `${c.nummer}. ${c.naam}${c.actief ? '' : ' (niet actief)'}`}</summary>
      <div className="mt-3 grid gap-2 sm:grid-cols-[90px_minmax(0,1fr)]">
        <div>
          <label className="label" htmlFor={`${pref}-nr`}>Nummer</label>
          <input id={`${pref}-nr`} type="number" min={1} className="veld" value={v.nummer} onChange={(x) => setV({ ...v, nummer: Number(x.target.value) || 1, volgorde: Number(x.target.value) || 1 })} />
        </div>
        <div>
          <label className="label" htmlFor={`${pref}-titel`}>Titel</label>
          <input id={`${pref}-titel`} className="veld" value={v.naam} onChange={(x) => setV({ ...v, naam: x.target.value })} />
        </div>
      </div>
      <label className="label mt-2" htmlFor={`${pref}-crit`}>Criteria</label>
      <textarea id={`${pref}-crit`} rows={3} className="veld" value={v.criteria} onChange={(x) => setV({ ...v, criteria: x.target.value })} />
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {v.niveaus.map((n, i) => (
          <div key={i}>
            <label className="label" htmlFor={`${pref}-n${i}`}>Wat je ziet bij niveau {i + 1}</label>
            <textarea id={`${pref}-n${i}`} rows={2} className="veld" value={n} onChange={(x) => setV({ ...v, niveaus: v.niveaus.map((y, k) => (k === i ? x.target.value : y)) as CompVelden['niveaus'] })} />
          </div>
        ))}
      </div>
      <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={v.actief} onChange={(x) => setV({ ...v, actief: x.target.checked })} /> Actief</label>
      <div className="mt-2 flex gap-2">
        <Knop variant="secundair" disabled={bezig || !v.naam.trim()} onClick={() => {
          bewaar({ Title: v.naam.trim(), Nummer: v.nummer, Volgorde: v.nummer, Criteria: v.criteria.trim(), Niveaus: JSON.stringify(v.niveaus.map((x) => x.trim())), Actief: v.actief })
          if (nieuw) setV(c)
        }}>{nieuw ? 'Toevoegen' : 'Bewaren'}</Knop>
        {weg && <Knop variant="stil" className="text-rood" onClick={weg}>Verwijderen</Knop>}
      </div>
    </details>
  )
}

type TbVelden = Pick<Item, 'naam' | 'nummer' | 'omschrijving' | 'actief' | 'volgorde'> & { invuller: Invuller; id?: string; soort: string }
function TekstblokRij({ b, bewaar, weg, bezig, nieuw }: { b: TbVelden; bewaar: (v: Record<string, unknown>) => void; weg?: () => void; bezig: boolean; nieuw?: boolean }) {
  const [v, setV] = useState(b)
  const pref = nieuw ? 'Nieuw tekstblok' : `Tekstblok ${b.nummer}`
  return (
    <details className="rounded-xl border border-rand p-3">
      <summary className="cursor-pointer font-semibold">{nieuw ? '+ Tekstblok toevoegen' : `${b.nummer}. ${b.naam} · in te vullen door ${INVULLERS[b.invuller]}${b.actief ? '' : ' (niet actief)'}`}</summary>
      <div className="mt-3 grid gap-2 sm:grid-cols-[90px_minmax(0,1fr)_200px]">
        <div>
          <label className="label" htmlFor={`${pref}-nr`}>Nummer</label>
          <input id={`${pref}-nr`} type="number" min={1} className="veld" value={v.nummer} onChange={(x) => setV({ ...v, nummer: Number(x.target.value) || 1, volgorde: Number(x.target.value) || 1 })} />
        </div>
        <div>
          <label className="label" htmlFor={`${pref}-titel`}>Titel</label>
          <input id={`${pref}-titel`} className="veld" value={v.naam} onChange={(x) => setV({ ...v, naam: x.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor={`${pref}-wie`}>In te vullen door</label>
          <select id={`${pref}-wie`} className="veld" value={v.invuller} onChange={(x) => setV({ ...v, invuller: leesInvuller(x.target.value) })}>
            {Object.entries(INVULLERS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </select>
        </div>
      </div>
      <label className="label mt-2" htmlFor={`${pref}-uitleg`}>Uitleg of hulpvragen (optioneel)</label>
      <textarea id={`${pref}-uitleg`} rows={2} className="veld" value={v.omschrijving} onChange={(x) => setV({ ...v, omschrijving: x.target.value })} />
      <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={v.actief} onChange={(x) => setV({ ...v, actief: x.target.checked })} /> Actief</label>
      <div className="mt-2 flex gap-2">
        <Knop variant="secundair" disabled={bezig || !v.naam.trim()} onClick={() => {
          bewaar({ Title: v.naam.trim(), Nummer: v.nummer, Volgorde: v.nummer, Omschrijving: v.omschrijving.trim(), Invuller: v.invuller, Actief: v.actief })
          if (nieuw) setV(b)
        }}>{nieuw ? 'Toevoegen' : 'Bewaren'}</Knop>
        {weg && <Knop variant="stil" className="text-rood" onClick={weg}>Verwijderen</Knop>}
      </div>
    </details>
  )
}

type SvVelden = Pick<Item, 'naam' | 'diploma' | 'accentInhoud' | 'accentWedstrijd' | 'leeftijden' | 'volgorde'> & { id?: string; soort: string }
function SpelvormRij({ v: start, bewaar, weg, bezig, nieuw }: { v: SvVelden; bewaar: (v: Record<string, unknown>) => void; weg?: () => void; bezig: boolean; nieuw?: boolean }) {
  const [v, setV] = useState(start)
  const pref = nieuw ? 'Nieuwe spelvorm' : `Spelvorm ${start.naam}`
  return (
    <details className="rounded-xl border border-rand p-3">
      <summary className="cursor-pointer font-semibold">{nieuw ? '+ Spelvorm toevoegen' : `${start.naam} · ${start.diploma || 'geen diploma'} · ${start.leeftijden.join(', ') || 'geen leeftijden'}`}</summary>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div><label className="label" htmlFor={`${pref}-naam`}>Spelvorm</label><input id={`${pref}-naam`} className="veld" value={v.naam} onChange={(x) => setV({ ...v, naam: x.target.value })} /></div>
        <div><label className="label" htmlFor={`${pref}-dipl`}>Vereist diploma</label><input id={`${pref}-dipl`} className="veld" value={v.diploma} onChange={(x) => setV({ ...v, diploma: x.target.value })} /></div>
        <div><label className="label" htmlFor={`${pref}-inh`}>Accent voetbalinhoud</label><textarea id={`${pref}-inh`} rows={3} className="veld" value={v.accentInhoud} onChange={(x) => setV({ ...v, accentInhoud: x.target.value })} /></div>
        <div><label className="label" htmlFor={`${pref}-wed`}>Accent wedstrijd</label><textarea id={`${pref}-wed`} rows={3} className="veld" value={v.accentWedstrijd} onChange={(x) => setV({ ...v, accentWedstrijd: x.target.value })} /></div>
      </div>
      <div className="mt-2"><Leeftijden label="Leeftijden met deze spelvorm" waarde={v.leeftijden} zet={(l) => setV({ ...v, leeftijden: l })} /></div>
      <div className="mt-2 flex gap-2">
        <Knop variant="secundair" disabled={bezig || !v.naam.trim()} onClick={() => {
          bewaar({ Title: v.naam.trim(), Diploma: v.diploma.trim(), AccentInhoud: v.accentInhoud.trim(), AccentWedstrijd: v.accentWedstrijd.trim(), Leeftijden: v.leeftijden.join(','), Volgorde: v.volgorde })
          if (nieuw) setV(start)
        }}>{nieuw ? 'Toevoegen' : 'Bewaren'}</Knop>
        {weg && <Knop variant="stil" className="text-rood" onClick={weg}>Verwijderen</Knop>}
      </div>
    </details>
  )
}

type WVelden = Pick<Item, 'naam' | 'leeftijden' | 'volgorde'> & { id?: string; soort: string }
function WerkingRij({ w, bewaar, weg, bezig, nieuw }: { w: WVelden; bewaar: (v: Record<string, unknown>) => void; weg?: () => void; bezig: boolean; nieuw?: boolean }) {
  const [v, setV] = useState(w)
  const id = nieuw ? 'Nieuwe werking' : `Werking ${w.naam}`
  return (
    <div className="rounded-xl border border-rand p-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-48 flex-1"><label className="label" htmlFor={`${id}-naam`}>{nieuw ? 'Nieuwe werking' : 'Werking'}</label><input id={`${id}-naam`} className="veld" value={v.naam} onChange={(x) => setV({ ...v, naam: x.target.value })} /></div>
        <Knop variant="secundair" disabled={bezig || !v.naam.trim()} onClick={() => { bewaar({ Title: v.naam.trim(), Leeftijden: v.leeftijden.join(','), Volgorde: v.volgorde }); if (nieuw) setV(w) }}>{nieuw ? 'Toevoegen' : 'Bewaren'}</Knop>
        {weg && <Knop variant="stil" className="text-rood" onClick={weg}>Verwijderen</Knop>}
      </div>
      <div className="mt-2"><Leeftijden label="Leeftijden" waarde={v.leeftijden} zet={(l) => setV({ ...v, leeftijden: l })} /></div>
    </div>
  )
}

// ------------------------------------------------------------ leeg formulier

export function LeegFormulier() {
  const s = useSessie()
  const { data, fout } = useLaden(() => laad(s), [s])
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const comps: Competentie[] = data.template.competenties.filter((c) => c.actief)
  const schaal = data.template.schaal
  return (
    <Vereist ok={data.r.beheerder || s.heeft(MODULE, 'A')}>
      <div className="niet-afdrukken mb-3 flex items-center justify-between">
        <Link to="/trainersevaluatie" className="text-sm text-gedempt hover:text-rood">← Trainersevaluatie</Link>
        <Knop onClick={() => window.print()}>Afdrukken</Knop>
      </div>
      <PaginaKop titel="Evaluatie trainer" />
      <Kaart className="mb-3 grid gap-2 text-sm sm:grid-cols-2">
        {['Trainer', 'Ploeg en spelvorm', 'Evaluator', 'Seizoen en moment', 'Gespreksdatum', 'Behaald diploma'].map((x) => <p key={x}>{x}: ______________________</p>)}
      </Kaart>
      <Kaart className="mb-3">
        <h2 className="mb-1 font-semibold">Schaal</h2>
        <ul className="text-sm">{schaal.map((n) => <li key={n.nummer}><b>{n.nummer} {n.naam}</b>{n.omschrijving && `: ${n.omschrijving}`}</li>)}<li><b>n.v.t.</b></li></ul>
      </Kaart>
      {comps.length === 0 && <Kaart className="text-sm text-gedempt">Het template heeft nog geen competenties.</Kaart>}
      {comps.map((c) => (
        <Kaart key={c.id} className="mb-3 break-inside-avoid">
          <h2 className="font-semibold">{c.nummer}. {c.titel}</h2>
          {c.criteria && <p className="mt-1 text-sm whitespace-pre-line">{c.criteria}</p>}
          {c.niveaus.some(Boolean) && <ol className="mt-1 text-xs">{c.niveaus.map((n, i) => n && <li key={i}><b>{i + 1}:</b> {n}</li>)}</ol>}
          <p className="mt-2 text-sm">Zelfscore: 1 ☐ 2 ☐ 3 ☐ 4 ☐ n.v.t. ☐ &nbsp;&nbsp; Score evaluator: 1 ☐ 2 ☐ 3 ☐ 4 ☐ n.v.t. ☐</p>
          <p className="mt-1 text-sm">Toelichting: ____________________________________________</p>
        </Kaart>
      ))}
      {data.template.tekstblokken.filter((b) => b.actief).map((b) => (
        <Kaart key={b.id} className="mb-3 break-inside-avoid">
          <h2 className="font-semibold">{b.nummer}. {b.titel}</h2>
          <p className="text-xs text-gedempt">In te vullen door {INVULLERS[b.invuller]}</p>
          {b.uitleg && <p className="mt-1 text-sm whitespace-pre-line">{b.uitleg}</p>}
          <div className="mt-2 h-24 border-b border-dashed border-rand" />
        </Kaart>
      ))}
      <Kaart className="break-inside-avoid">
        <h2 className="font-semibold">Afspraken</h2>
        <p className="mt-1 text-sm">Sterke punten: ____________________________________________</p>
        {Array.from({ length: MAX_WERKPUNTEN }, (_, i) => (
          <p key={i} className="mt-2 text-sm">Werkpunt {i + 1}: ______________________ · actie: ______________ · ondersteuning club: ______________ · deadline: ________</p>
        ))}
        <p className="mt-3 text-sm">Akkoord trainer: ______________ (datum) &nbsp;&nbsp; Akkoord evaluator: ______________ (datum)</p>
      </Kaart>
    </Vereist>
  )
}
