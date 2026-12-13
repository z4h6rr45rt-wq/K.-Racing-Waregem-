// Evaluaties van trainers door de club en zelfevaluaties van trainers (lijst RO_StafEvaluaties).
// Los van de spelersevaluaties: enkel de coördinatoren (clubbreed goedkeurrecht, bv. de TVJO) en de trainer zelf zien ze.

import { hoofdletter } from '../../data/tekst'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useSessie, type Sessie } from '../../sessie'
import { map, volledigeNaam } from '../../data/repo'
import { stafPerTeam } from '../../data/medewerkers'
import {
  RUBRIEK_NAAM,
  gemiddelden,
  ingevuld,
  laatsteZelf,
  magStafDelen,
  magStafWijzigen,
  magStafZien,
  rubriekenVoor,
  trainerFormulieren,
  verschilSpelerCoach,
  type Formulier,
  type StafEvaluatie,
  type StafRecht,
  type StafSoort,
} from '../../data/evaluaties'
import { Badge, Kaart, Knop, Laden, Melding, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'

const zonderFictief = (t: string) => t.replace(/\s*\(fictief\)/, '')

function useStafRecht(): StafRecht {
  const s = useSessie()
  return { coordinator: s.heeft('evaluaties', 'G'), ikId: s.persoon.id, email: s.email }
}

async function laad(s: Sessie, r: StafRecht) {
  const [evaluaties, personen, gr] = await Promise.all([
    s.repo.lijst('stafEvaluaties', map.stafEvaluatie).catch(() => [] as StafEvaluatie[]),
    s.repo.lijst('personen', map.persoon),
    r.coordinator ? s.repo.lijst('gebruikerRollen', map.gebruikerRol) : Promise.resolve([]),
  ])
  return { evaluaties: evaluaties.filter((e) => magStafZien(e, r)), personen: new Map(personen.map((p) => [p.id, p])), gr }
}

const STATUS_TEKST = (e: StafEvaluatie) => (e.status === 'concept' ? 'concept' : e.soort === 'zelf' ? 'gedeeld met de coördinatoren' : 'gedeeld met de trainer')
const StatusBadge = ({ e }: { e: StafEvaluatie }) => <Badge kleur={e.status === 'gedeeld' ? 'groen' : 'grijs'}>{STATUS_TEKST(e)}</Badge>
const nieuwste = (lijst: StafEvaluatie[]) => [...lijst].sort((a, b) => b.datum.localeCompare(a.datum) || b.id.localeCompare(a.id))

// ------------------------------------------------------------ tabblad Trainers (coördinatoren)

export function TrainersEvalueren({ formulieren }: { formulieren: Formulier[] }) {
  const s = useSessie()
  const r = useStafRecht()
  const { data, fout } = useLaden(() => laad(s, r), [s])
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const teams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && t.actief)
  const perTeam = stafPerTeam(data.gr, [...data.personen.values()], s.rollen)
  const staf = new Map<string, { naam: string; rollen: string[] }>()
  for (const t of teams)
    for (const x of perTeam.get(t.id) ?? []) {
      const p = staf.get(x.persoonId) ?? { naam: x.naam, rollen: [] }
      p.rollen.push(`${t.naam} (${x.functie})`)
      staf.set(x.persoonId, p)
    }
  const lijst = [...staf].filter(([id]) => id !== r.ikId).sort((a, b) => a[1].naam.localeCompare(b[1].naam))
  const geenFormulier = trainerFormulieren(formulieren).length === 0

  return (
    <div className="space-y-4">
      {geenFormulier && (
        <Kaart className="text-sm">Er is nog geen actief formulier voor trainers. Voeg het toe onder <b>Formulieren</b> (knop <i>Standaardformulier trainers toevoegen</i>) of maak een eigen formulier met <i>Formulier over: Trainers</i>.</Kaart>
      )}
      <Kaart className="overflow-x-auto p-0">
        <h2 className="px-5 pt-5 pb-2 text-lg font-bold">Trainers en teamstaf ({s.actiefSeizoen?.naam ?? 'geen seizoen'})</h2>
        <p className="px-5 pb-3 text-sm text-gedempt">De evaluatie blijft een concept tot je ze deelt met de trainer. Een zelfevaluatie zie je pas als de trainer ze deelt.</p>
        {lijst.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-gedempt">Geen stafleden gekoppeld aan de teams van dit seizoen.</p>
        ) : (
          <table className="tabel" aria-label="Trainers evalueren">
            <thead><tr><th>Naam</th><th>Team en functie</th><th>Laatste evaluatie</th><th>Laatste zelfevaluatie</th><th></th></tr></thead>
            <tbody>
              {lijst.map(([id, p]) => {
                const evals = nieuwste(data.evaluaties.filter((e) => e.persoonId === id))
                const club = evals.find((e) => e.soort === 'trainer')
                const zelf = evals.find((e) => e.soort === 'zelf')
                return (
                  <tr key={id}>
                    <td className="font-semibold">{zonderFictief(p.naam)}</td>
                    <td className="text-gedempt">{p.rollen.join(', ')}</td>
                    <td>{club ? <Link to={`/evaluaties/staf/${club.id}`} className="hover:text-rood">{club.periode} · {datumNl(club.datum)} <StatusBadge e={club} /></Link> : <span className="text-gedempt">nog geen</span>}</td>
                    <td>{zelf ? <Link to={`/evaluaties/staf/${zelf.id}`} className="hover:text-rood">{zelf.periode} · {datumNl(zelf.datum)}</Link> : <span className="text-gedempt">nog geen</span>}</td>
                    <td>{!geenFormulier && <Link to={`/evaluaties/staf/nieuw/trainer/${id}`} className="font-semibold text-rood hover:underline" aria-label={`${zonderFictief(p.naam)} evalueren`}>Evalueren</Link>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Kaart>
    </div>
  )
}

// ------------------------------------------------------------ tabblad Mijn evaluaties (iedereen)

export function MijnEvaluaties({ formulieren }: { formulieren: Formulier[] }) {
  const s = useSessie()
  const r = useStafRecht()
  const { data, fout } = useLaden(() => laad(s, r), [s])
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const mijn = nieuwste(data.evaluaties.filter((e) => e.persoonId === r.ikId))
  const kan = trainerFormulieren(formulieren).length > 0
  return (
    <Kaart className="overflow-x-auto p-0">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5 pb-2">
        <h2 className="text-lg font-bold">Mijn evaluaties</h2>
        {kan && <Link to={`/evaluaties/staf/nieuw/zelf/${r.ikId}`} className="rounded-xl bg-rood px-4 py-2 text-sm font-semibold text-white hover:bg-rood-donker">Zelfevaluatie invullen</Link>}
      </div>
      <p className="px-5 pb-3 text-sm text-gedempt">
        Je zelfevaluatie zie je alleen zelf, tot je ze deelt met de coördinatoren (bv. de TVJO). Een evaluatie door de club verschijnt hier zodra ze met jou gedeeld is.
        {!kan && ' Er is nog geen formulier voor trainers; de TVJO voegt het toe.'}
      </p>
      {mijn.length === 0 ? (
        <p className="px-5 pb-5 text-sm text-gedempt">Nog geen evaluaties.</p>
      ) : (
        <table className="tabel" aria-label="Mijn evaluaties">
          <thead><tr><th>Periode</th><th>Soort</th><th>Datum</th><th>Status</th></tr></thead>
          <tbody>
            {mijn.map((e) => (
              <tr key={e.id}>
                <td><Link to={`/evaluaties/staf/${e.id}`} className="font-semibold hover:text-rood">{e.periode || 'Evaluatie'}</Link></td>
                <td>{e.soort === 'zelf' ? 'Zelfevaluatie' : 'Evaluatie door de club'}</td>
                <td>{datumNl(e.datum)}</td>
                <td><StatusBadge e={e} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Kaart>
  )
}

// ------------------------------------------------------------ detail

type Concept = Pick<StafEvaluatie, 'formulierId' | 'periode' | 'datum' | 'scores' | 'opmerkingen' | 'sterktes' | 'werkpunten'>

export function StafEvaluatieDetail() {
  const { id = '', soort: nieuwSoort = '', persoonId: nieuwPersoon = '' } = useParams()
  const s = useSessie()
  const r = useStafRecht()
  const nav = useNavigate()
  const actie = useActie()
  const { data, fout, herlaad } = useLaden(async () => {
    const [d, formulieren] = await Promise.all([laad(s, r), s.repo.lijst('evaluatieformulieren', map.evaluatieformulier)])
    return { ...d, formulieren }
  }, [s, id])
  const [concept, setConcept] = useState<Concept | null>(null)
  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const bestaand = id ? data.evaluaties.find((e) => e.id === id) : undefined
  const keuzes = trainerFormulieren(data.formulieren)
  const soort: StafSoort = bestaand?.soort ?? (nieuwSoort === 'zelf' ? 'zelf' : 'trainer')
  const e: StafEvaluatie = bestaand ?? {
    id: '', soort, persoonId: nieuwPersoon, teamId: '', formulierId: keuzes[0]?.id ?? '', periode: '', datum: vandaag(),
    scores: {}, opmerkingen: {}, sterktes: '', werkpunten: '', status: 'concept', door: s.email, gedeeld: '',
  }
  const persoon = data.personen.get(e.persoonId)
  const nieuwMag = !bestaand && (soort === 'zelf' ? e.persoonId === r.ikId : r.coordinator && e.persoonId !== r.ikId)
  if (!persoon || (bestaand ? !magStafZien(e, r) : !nieuwMag) || (id && !bestaand))
    return <p className="text-sm text-rood">Evaluatie niet gevonden of geen toegang.</p>
  const huidig: Concept = concept ?? e
  const zet = (v: Partial<Concept>) => setConcept({ ...huidig, ...v })
  const bewerkbaar = magStafWijzigen(e, r)
  const f = data.formulieren.find((x) => x.id === huidig.formulierId)
  const gem = f ? gemiddelden(f, huidig.scores) : null
  const zelf = soort === 'trainer' ? laatsteZelf(data.evaluaties, e.persoonId, huidig.formulierId) : undefined
  const kloof = verschilSpelerCoach(huidig.scores, zelf?.scores)
  const naam = zonderFictief(volledigeNaam(persoon))

  async function bewaar(extra: Record<string, unknown> = {}) {
    if (!huidig.formulierId) throw new Error('Kies een formulier.')
    if (!huidig.datum) throw new Error('Geef een datum.')
    const velden = {
      Title: huidig.periode.trim() || (soort === 'zelf' ? 'Zelfevaluatie' : 'Evaluatie'),
      FormulierId: huidig.formulierId, Datum: huidig.datum, Scores: JSON.stringify(huidig.scores), Opmerkingen: JSON.stringify(huidig.opmerkingen),
      Sterktes: huidig.sterktes.trim(), Werkpunten: huidig.werkpunten.trim(), ...extra,
    }
    if (bestaand) {
      await s.repo.wijzig('stafEvaluaties', bestaand.id, velden)
      setConcept(null)
      herlaad()
      return
    }
    const item = await s.repo.maak('stafEvaluaties', { Status: 'concept', ...velden, Soort: soort, PersoonId: e.persoonId, TeamId: '', Door: s.email })
    setConcept(null)
    nav(`/evaluaties/staf/${item.id}`, { replace: true })
  }
  const voer = (fn: () => Promise<unknown>, ok: string) => void actie.voer(async () => { await fn(); return ok })
  const deelTekst = soort === 'zelf' ? 'Delen met de coördinatoren' : 'Delen met de trainer'

  return (
    <Vereist ok={true}>
      <div className="mb-4">
        <Link to="/evaluaties" className="niet-afdrukken text-sm text-gedempt hover:text-rood">← Evaluaties</Link>
        <h1 className="mt-1 font-kop text-4xl leading-none font-extrabold md:text-[44px]">{soort === 'zelf' ? `Zelfevaluatie ${naam}` : naam}</h1>
        <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-gedempt">
          {soort === 'zelf' ? 'Zelfevaluatie' : 'Evaluatie door de club'} · {datumNl(huidig.datum)} <StatusBadge e={e} />
          {gem?.totaal != null && f && <span>· gemiddeld {gem.totaal.toFixed(1)}/{f.schaal.max}</span>}
        </p>
      </div>
      <Melding ok={actie.ok} fout={actie.fout} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <Kaart className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="se-periode">Periode</label>
              <input id="se-periode" className="veld" disabled={!bewerkbaar} placeholder="bv. Winter 2027" value={huidig.periode} onChange={(x) => zet({ periode: x.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="se-datum">Datum</label>
              <input id="se-datum" type="date" className="veld" disabled={!bewerkbaar} value={huidig.datum} onChange={(x) => zet({ datum: x.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="se-form">Formulier</label>
              <select id="se-form" className="veld" disabled={!bewerkbaar || Object.keys(huidig.scores).length > 0} value={huidig.formulierId} onChange={(x) => zet({ formulierId: x.target.value })}>
                {!f && <option value="">Kies...</option>}
                {[...keuzes, ...(f && !keuzes.includes(f) ? [f] : [])].map((x) => <option key={x.id} value={x.id}>{hoofdletter(String(x.naam))}</option>)}
              </select>
            </div>
          </Kaart>
          {!f ? (
            <Kaart><p className="text-sm text-gedempt">Er is geen formulier voor trainers. De TVJO voegt het toe onder Evaluaties → Formulieren.</p></Kaart>
          ) : (
            rubriekenVoor(f.voor).filter((rb) => f.criteria.some((c) => c.rubriek === rb)).map((rb) => (
              <Kaart key={rb} aria-label={RUBRIEK_NAAM[rb]}>
                <div className="mb-2 flex items-baseline justify-between">
                  <h2 className="text-lg font-bold">{RUBRIEK_NAAM[rb]}</h2>
                  {gem?.per[rb] != null && <span className="text-sm text-gedempt">gemiddeld {gem.per[rb]!.toFixed(1)}</span>}
                </div>
                <ul className="divide-y divide-rand">
                  {f.criteria.filter((c) => c.rubriek === rb).map((c) => (
                    <li key={c.id} className="py-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-48 flex-1">
                          <div className="font-semibold">{c.titel}</div>
                          {c.uitleg && <div className="text-xs text-gedempt">{c.uitleg}</div>}
                          {zelf?.scores[c.id] && (
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                              <span className="text-gedempt">Zelfevaluatie: <b>{zelf.scores[c.id]}</b></span>
                              {kloof[c.id] !== undefined && <Badge kleur="rood">trainer ziet het {Math.abs(kloof[c.id])} {kloof[c.id] > 0 ? 'hoger' : 'lager'}: bespreken</Badge>}
                            </div>
                          )}
                        </div>
                        <div role="radiogroup" aria-label={c.titel} className="flex flex-wrap gap-1">
                          {f.schaal.labels.map((label, i) => {
                            const waarde = i + 1
                            const gekozen = huidig.scores[c.id] === waarde
                            return (
                              <button key={waarde} type="button" role="radio" aria-checked={gekozen} aria-label={`${waarde}: ${label}`} title={label} disabled={!bewerkbaar}
                                onClick={() => {
                                  const sc = { ...huidig.scores }
                                  if (gekozen) delete sc[c.id]
                                  else sc[c.id] = waarde
                                  zet({ scores: sc })
                                }}
                                className={cn('flex min-w-11 flex-col items-center rounded-xl border px-2 py-1.5 text-xs disabled:cursor-default', gekozen ? 'border-inkt bg-inkt text-white' : 'border-rand bg-kaart text-gedempt enabled:hover:border-inkt')}>
                                <span className="font-kop text-lg leading-none font-bold">{waarde}</span>
                                <span className="hidden max-w-24 truncate sm:block">{label}</span>
                              </button>
                            )
                          })}
                        </div>
                      </div>
                      {(bewerkbaar || huidig.opmerkingen[c.id]) && (
                        <input className="veld mt-2 py-1.5" aria-label={`Opmerking ${c.titel}`} placeholder="opmerking (optioneel)" disabled={!bewerkbaar} value={huidig.opmerkingen[c.id] ?? ''}
                          onChange={(x) => {
                            const o = { ...huidig.opmerkingen }
                            if (x.target.value) o[c.id] = x.target.value
                            else delete o[c.id]
                            zet({ opmerkingen: o })
                          }} />
                      )}
                    </li>
                  ))}
                </ul>
              </Kaart>
            ))
          )}
          <Kaart className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="label" htmlFor="se-sterk">Sterktes</label>
              <textarea id="se-sterk" rows={3} className="veld" disabled={!bewerkbaar} value={huidig.sterktes} onChange={(x) => zet({ sterktes: x.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="se-werk">{soort === 'zelf' ? 'Wat wil ik verbeteren' : 'Werkpunten'}</label>
              <textarea id="se-werk" rows={3} className="veld" disabled={!bewerkbaar} value={huidig.werkpunten} onChange={(x) => zet({ werkpunten: x.target.value })} />
            </div>
          </Kaart>
        </div>
        <div className="niet-afdrukken space-y-4">
          <Kaart>
            <p className="mb-3 text-xs text-gedempt">
              {f ? `${ingevuld(f, huidig.scores)} van ${f.criteria.length} criteria ingevuld. ` : ''}
              {soort === 'zelf'
                ? 'Een zelfevaluatie ziet enkel de trainer zelf, tot ze gedeeld is met de coördinatoren.'
                : 'Deze evaluatie zien enkel de coördinatoren, tot ze gedeeld is met de trainer.'}
              {e.gedeeld && ` Gedeeld op ${datumNl(e.gedeeld)}.`}
            </p>
            <div className="flex flex-col gap-2">
              {bewerkbaar && (
                <Knop variant="secundair" disabled={actie.bezig || (!concept && !!bestaand)} onClick={() => voer(() => bewaar(), 'Evaluatie opgeslagen.')}>Opslaan</Knop>
              )}
              {bewerkbaar && magStafDelen(e, r) && f && (
                <Knop disabled={actie.bezig || ingevuld(f, huidig.scores) === 0} onClick={() => voer(() => bewaar({ Status: 'gedeeld', Gedeeld: vandaag() }), soort === 'zelf' ? 'Zelfevaluatie gedeeld met de coördinatoren.' : 'Evaluatie gedeeld met de trainer.')}>
                  {deelTekst}
                </Knop>
              )}
              {bestaand && e.status === 'gedeeld' && magStafDelen(e, r) && (
                <Knop variant="secundair" disabled={actie.bezig} onClick={() => voer(async () => { await s.repo.wijzig('stafEvaluaties', e.id, { Status: 'concept', Gedeeld: '' }); herlaad() }, 'Niet meer gedeeld: terug naar concept.')}>
                  Terugnemen (weer concept)
                </Knop>
              )}
              {bestaand && e.status === 'concept' && magStafDelen(e, r) && (
                <Knop variant="stil" className="text-rood" disabled={actie.bezig} onClick={() => {
                  if (!window.confirm('Deze evaluatie verwijderen?')) return
                  voer(async () => { await s.repo.verwijder('stafEvaluaties', e.id, `${soort === 'zelf' ? 'Zelfevaluatie' : 'Evaluatie'} ${naam}`); nav('/evaluaties') }, 'Evaluatie verwijderd.')
                }}>Verwijderen</Knop>
              )}
            </div>
          </Kaart>
          {soort === 'trainer' && zelf && (
            <Kaart>
              <h2 className="mb-1 text-lg font-bold">Zelfevaluatie van de trainer</h2>
              <Link to={`/evaluaties/staf/${zelf.id}`} className="text-sm hover:text-rood">{zelf.periode} · {datumNl(zelf.datum)}</Link>
              {zelf.werkpunten && <p className="mt-2 text-sm"><span className="font-semibold">Wil verbeteren:</span> {zelf.werkpunten}</p>}
            </Kaart>
          )}
        </div>
      </div>
    </Vereist>
  )
}
