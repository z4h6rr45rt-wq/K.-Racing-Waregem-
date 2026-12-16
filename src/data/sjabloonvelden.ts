// Velden die de app invult in een Word-sjabloon, per soort evaluatie. Zuivere functies (getest in wordsjabloon.test.ts).
// Namen en datums komen al opgezocht binnen; zo blijft dit los van de opslag.

import type { VeldUitleg, Waarden, Rij } from './wordsjabloon'
import { RUBRIEK_NAAM, STATUS_NAAM as EVAL_STATUS, type Evaluatie, type Formulier } from './evaluaties'
import { stand, type Iop } from './iop'
import { MAX_WERKPUNTEN, MOMENT_NAAM, STATUS_NAAM, type Score, type TrainerEvaluatie } from './trainersevaluatie'

const scoreTekst = (s: Score | undefined) => (s === undefined ? '' : s === 'nvt' ? 'n.v.t.' : String(s))

// ------------------------------------------------------------ trainersevaluatie

export type TrainersContext = {
  trainer: string
  evaluator: string
  ploeg: string
  seizoen: string
  /** De vorige afgesloten evaluatie (voor de opvolging van de werkpunten) */
  vorige?: TrainerEvaluatie
  /** Mag de lezer de score van de evaluator zien (de trainer pas vanaf het gesprek)? */
  evaluatorZichtbaar: boolean
  /** Mag de lezer de zelfscore zien (de evaluator pas vanaf de observatie)? Ontbreekt = ja */
  zelfZichtbaar?: boolean
  datum: (iso: string) => string
  vandaag: string
}

/** Aantal genummerde rijen dat altijd ingevuld wordt (ook leeg), zodat vaste rijen in het sjabloon blank blijven */
const VASTE_COMPETENTIES = 12
const VASTE_TEKSTBLOKKEN = 6

export function trainersWaarden(e: TrainerEvaluatie | null, c: TrainersContext): Waarden {
  const w: Waarden = {}
  const d = (iso: string) => (iso ? c.datum(iso) : '')
  const comps = e ? e.competenties.filter((x) => x.actief).sort((a, b) => a.nummer - b.nummer) : []
  const obs = e?.observaties ?? []
  Object.assign(w, {
    trainer: c.trainer,
    evaluator: c.evaluator,
    ploeg: c.ploeg,
    spelvorm: e?.spelvorm?.naam ?? '',
    ploeg_en_spelvorm: [c.ploeg, e?.spelvorm?.naam].filter(Boolean).join(' · '),
    seizoen: c.seizoen,
    moment: e ? MOMENT_NAAM[e.moment] : '',
    datum_gesprek: d(e?.gespreksdatum ?? ''),
    status: e ? STATUS_NAAM[e.status] : '',
    vereist_diploma: e?.spelvorm?.diploma ?? '',
    behaald_diploma: e?.behaaldDiploma ?? '',
    trainingen: obs.filter((o) => o.type === 'training').map((o) => d(o.datum)).join(', '),
    wedstrijden: obs.filter((o) => o.type === 'wedstrijd').map((o) => d(o.datum)).join(', '),
    sterke_punten: e?.sterktes ?? '',
    akkoord_trainer_naam: e?.akkoordTrainer ? c.trainer : '',
    akkoord_trainer_datum: d(e?.akkoordTrainer ?? ''),
    akkoord_evaluator_naam: e?.akkoordEvaluator ? c.evaluator : '',
    akkoord_evaluator_datum: d(e?.akkoordEvaluator ?? ''),
    schaal: (e?.schaal ?? []).map((n) => `${n.nummer} ${n.naam}`).join(' · '),
    vandaag: d(c.vandaag),
  })
  const compRijen: Rij[] = comps.map((x) => {
    const r = e?.scores[x.id] ?? {}
    const ev = c.evaluatorZichtbaar
    const zz = c.zelfZichtbaar !== false
    const tz = zz ? (r.zelfToelichting?.trim() ?? '') : ''
    const te = ev ? (r.evaluatorToelichting?.trim() ?? '') : ''
    return {
      nummer: String(x.nummer),
      titel: x.titel,
      zelf: zz ? scoreTekst(r.zelf) : '',
      evaluator: ev ? scoreTekst(r.evaluator) : '',
      toelichting_trainer: tz,
      toelichting_evaluator: te,
      toelichting: [tz && `Trainer: ${tz}`, te && `Evaluator: ${te}`].filter(Boolean).join('\n'),
    }
  })
  w.competenties = compRijen
  for (let i = 0; i < Math.max(VASTE_COMPETENTIES, compRijen.length); i++) {
    const r = compRijen[i] ?? {}
    for (const k of ['titel', 'zelf', 'evaluator', 'toelichting', 'toelichting_trainer', 'toelichting_evaluator']) w[`c${i + 1}_${k}`] = r[k] ?? ''
  }
  const wp: Rij[] = (e?.werkpunten ?? []).map((x) => ({ werkpunt: x.werkpunt, actie: x.actie, ondersteuning: x.ondersteuning, deadline: d(x.deadline) }))
  w.werkpunten = wp
  for (let i = 0; i < MAX_WERKPUNTEN; i++) for (const k of ['werkpunt', 'actie', 'ondersteuning', 'deadline']) w[`w${i + 1}_${k}`] = wp[i]?.[k] ?? ''
  const op: Rij[] = (c.vorige?.werkpunten ?? []).map((x) => {
    const o = e?.opvolging[x.id]
    return { werkpunt: x.werkpunt, gehaald: o?.gehaald ?? '', opmerking: o?.opmerking ?? '' }
  })
  w.opvolging = op
  for (let i = 0; i < MAX_WERKPUNTEN; i++) for (const k of ['werkpunt', 'gehaald', 'opmerking']) w[`v${i + 1}_${k}`] = op[i]?.[k] ?? ''
  // Tekstblokken: wat de trainer schreef enkel als de zelfevaluatie zichtbaar is, wat de evaluator schreef enkel als zijn scores zichtbaar zijn
  const tb: Rij[] = (e?.tekstblokken ?? []).filter((x) => x.actief).sort((a, b) => a.nummer - b.nummer).map((x) => {
    const zicht = x.invuller === 'trainer' ? c.zelfZichtbaar !== false : c.evaluatorZichtbaar
    return { nummer: String(x.nummer), titel: x.titel, tekst: zicht ? (e?.teksten?.[x.id]?.trim() ?? '') : '' }
  })
  w.tekstblokken = tb
  for (let i = 0; i < Math.max(VASTE_TEKSTBLOKKEN, tb.length); i++) for (const k of ['nummer', 'titel', 'tekst']) w[`t${i + 1}_${k}`] = tb[i]?.[k] ?? ''
  return w
}

/** Leeg formulier: enkel de competenties en de schaal van het huidige template */
export function leegTrainersWaarden(t: Pick<TrainerEvaluatie, 'competenties' | 'schaal'> & Pick<TrainerEvaluatie, 'tekstblokken'>, seizoen: string, datum: (iso: string) => string, vandaag: string): Waarden {
  const e: TrainerEvaluatie = {
    id: '', trainerId: '', teamId: '', evaluatorId: '', seizoenId: '', moment: 'tussentijds', gespreksdatum: '', status: 'aangemaakt', spelvorm: null, behaaldDiploma: '',
    competenties: t.competenties, tekstblokken: t.tekstblokken, schaal: t.schaal, scores: {}, observaties: [], sterktes: '', werkpunten: [], opvolging: {}, akkoordTrainer: '', akkoordEvaluator: '', log: [], gearchiveerd: false, door: '',
  }
  return { ...trainersWaarden(e, { trainer: '', evaluator: '', ploeg: '', seizoen, evaluatorZichtbaar: true, datum, vandaag }), moment: '', status: '' }
}

export const TRAINERS_VELDEN: VeldUitleg[] = [
  { veld: 'trainer', uitleg: 'naam van de trainer' },
  { veld: 'ploeg', uitleg: 'ploeg' },
  { veld: 'spelvorm', uitleg: 'spelvorm (uit het template)' },
  { veld: 'ploeg_en_spelvorm', uitleg: 'ploeg · spelvorm' },
  { veld: 'seizoen', uitleg: 'seizoen' },
  { veld: 'moment', uitleg: 'tussentijds of eindgesprek' },
  { veld: 'evaluator', uitleg: 'naam van de evaluator' },
  { veld: 'datum_gesprek', uitleg: 'datum van het gesprek' },
  { veld: 'status', uitleg: 'stap in de werkstroom' },
  { veld: 'vereist_diploma', uitleg: 'vereist diploma van de spelvorm' },
  { veld: 'behaald_diploma', uitleg: 'behaald diploma' },
  { veld: 'trainingen', uitleg: 'data van de geobserveerde trainingen' },
  { veld: 'wedstrijden', uitleg: 'data van de geobserveerde wedstrijden' },
  { veld: 'schaal', uitleg: 'de schaal, bv. "1 … · 2 … · 3 … · 4 …"' },
  { veld: 'c1_titel … c12_titel', uitleg: 'titel van competentie 1, 2, … (in volgorde van nummer)' },
  { veld: 'c1_zelf', uitleg: 'zelfscore van competentie 1 (1-4 of n.v.t.)' },
  { veld: 'c1_evaluator', uitleg: 'score van de evaluator voor competentie 1 (voor de trainer pas vanaf het gesprek)' },
  { veld: 'c1_toelichting', uitleg: 'toelichting van trainer en evaluator samen (c1_toelichting_trainer en c1_toelichting_evaluator apart)' },
  { veld: 't1_titel … t6_titel', uitleg: 'titel van tekstblok 1, 2, … (in volgorde van nummer); ook t1_nummer en t1_tekst (de ingevulde tekst)' },
  { veld: 'sterke_punten', uitleg: 'sterke punten' },
  { veld: 'w1_werkpunt … w3_werkpunt', uitleg: 'werkpunt 1-3; ook w1_actie, w1_ondersteuning, w1_deadline' },
  { veld: 'v1_werkpunt … v3_werkpunt', uitleg: 'vorige werkpunten (opvolging); ook v1_gehaald, v1_opmerking' },
  { veld: 'akkoord_trainer_naam', uitleg: 'naam bij het akkoord van de trainer; ook akkoord_trainer_datum, akkoord_evaluator_naam, akkoord_evaluator_datum' },
  { veld: 'vandaag', uitleg: 'datum van het afdrukken' },
  { veld: '#competenties', uitleg: 'lus in een tabelrij: {#competenties}{nummer}. {titel} | {zelf} | {evaluator} | {toelichting}{/competenties}' },
  { veld: '#tekstblokken', uitleg: 'lus: {#tekstblokken}{nummer}. {titel} | {tekst}{/tekstblokken}' },
  { veld: '#werkpunten', uitleg: 'lus: {#werkpunten}{werkpunt} | {actie} | {ondersteuning} | {deadline}{/werkpunten}' },
  { veld: '#opvolging', uitleg: 'lus: {#opvolging}{werkpunt} | {gehaald} | {opmerking}{/opvolging}' },
]

/** Alle veldnamen die de app kent voor trainersevaluaties (voor de controle bij het opladen) */
export const trainersVeldnamen = () => [
  ...Object.keys(trainersWaarden(null, { trainer: '', evaluator: '', ploeg: '', seizoen: '', evaluatorZichtbaar: true, datum: (x) => x, vandaag: '' })).map((k) =>
    ['competenties', 'werkpunten', 'opvolging', 'tekstblokken'].includes(k) ? `#${k}` : k,
  ),
  'tekst', 'nummer', 'titel', 'zelf', 'toelichting_trainer', 'toelichting_evaluator', 'werkpunt', 'actie', 'ondersteuning', 'deadline', 'gehaald', 'opmerking', 'toelichting',
]

// ------------------------------------------------------------ spelersevaluatie

export type SpelersContext = {
  speler: string
  team: string
  seizoen: string
  /** Weergave van wie de evaluatie maakte en goedkeurde */
  door: string
  goedgekeurdDoor: string
  datum: (iso: string) => string
  vandaag: string
}

const VASTE_CRITERIA = 40

export function spelersWaarden(e: Evaluatie | null, f: Formulier, c: SpelersContext): Waarden {
  const d = (iso: string) => (iso ? c.datum(iso) : '')
  const sc = (n: number | undefined) => (n ? String(n) : '')
  const rijen: Rij[] = f.criteria.map((k, i) => ({
    nummer: String(i + 1),
    rubriek: RUBRIEK_NAAM[k.rubriek] ?? k.rubriek,
    categorie: k.categorie ?? '',
    titel: k.titel,
    uitleg: k.uitleg,
    score: e?.nvt?.includes(k.id) ? 'n.v.t.' : sc(e?.scores[k.id]),
    zelfscore: sc(e?.zelfscores?.[k.id]),
    opmerking: e?.opmerkingen[k.id] ?? '',
  }))
  const w: Waarden = {
    speler: c.speler,
    team: c.team,
    seizoen: c.seizoen,
    formulier: f.naam,
    periode: e?.periode ?? '',
    datum: d(e?.datum ?? ''),
    status: e ? EVAL_STATUS[e.status] : '',
    door: c.door,
    goedgekeurd_door: c.goedgekeurdDoor,
    sterktes: e?.sterktes ?? '',
    werkpunten: e?.werkpunten ?? '',
    schaal: f.schaal.labels.map((l, i) => `${i + 1} ${l}`).join(' · '),
    vandaag: d(c.vandaag),
    criteria: rijen,
  }
  for (let i = 0; i < Math.max(VASTE_CRITERIA, rijen.length); i++) {
    for (const k of ['rubriek', 'categorie', 'titel', 'score', 'zelfscore', 'opmerking']) w[`k${i + 1}_${k}`] = rijen[i]?.[k] ?? ''
  }
  return w
}

export const SPELERS_VELDEN: VeldUitleg[] = [
  { veld: 'speler', uitleg: 'naam van de speler' },
  { veld: 'team', uitleg: 'team' },
  { veld: 'seizoen', uitleg: 'seizoen' },
  { veld: 'formulier', uitleg: 'naam van het evaluatieformulier' },
  { veld: 'periode', uitleg: 'periode' },
  { veld: 'datum', uitleg: 'datum van de evaluatie' },
  { veld: 'status', uitleg: 'concept, wacht op goedkeuring, …' },
  { veld: 'door', uitleg: 'wie de evaluatie maakte; ook goedgekeurd_door' },
  { veld: 'schaal', uitleg: 'de schaal van het formulier' },
  { veld: 'k1_titel … k40_titel', uitleg: 'criterium 1, 2, … van het formulier; ook k1_rubriek, k1_categorie, k1_score (of n.v.t.), k1_zelfscore (zelfevaluatie speler), k1_opmerking' },
  { veld: 'sterktes', uitleg: 'sterke punten' },
  { veld: 'werkpunten', uitleg: 'werkpunten' },
  { veld: 'vandaag', uitleg: 'datum van het afdrukken' },
  { veld: '#criteria', uitleg: 'lus in een tabelrij: {#criteria}{categorie} | {rubriek} | {titel} | {score} | {zelfscore} | {opmerking}{/criteria}' },
]

export const spelersVeldnamen = (f: Formulier) => [
  ...Object.keys(spelersWaarden(null, f, { speler: '', team: '', seizoen: '', door: '', goedgekeurdDoor: '', datum: (x) => x, vandaag: '' })).map((k) => (k === 'criteria' ? '#criteria' : k)),
  'nummer', 'rubriek', 'categorie', 'titel', 'uitleg', 'score', 'zelfscore', 'opmerking',
]

// ------------------------------------------------------------ POP/PAP

export type PopContext = {
  speler: string
  team: string
  seizoen: string
  datum: (iso: string) => string
  /** Naam bij een e-mailadres (wie de opvolging noteerde) */
  naam: (email: string) => string
  vandaag: string
  /** Opvolging meegeven (staat standaard uit: het document is voor speler en ouders) */
  opvolging: boolean
}

const VASTE_DOELEN = 10
const POP_STATUS: Record<string, string> = { open: 'Open', loopt: 'Loopt', bereikt: 'Bereikt', 'niet bereikt': 'Niet bereikt' }

export function popWaarden(iop: Pick<Iop, 'doelen' | 'opvolging' | 'afspraken' | 'besproken' | 'status'> | null, c: PopContext): Waarden {
  const d = (iso: string) => (iso ? c.datum(iso) : '')
  const doelen: Rij[] = (iop?.doelen ?? []).map((x, i) => ({
    nummer: String(i + 1),
    titel: x.titel,
    rubriek: RUBRIEK_NAAM[x.rubriek] ?? x.rubriek,
    toelichting: x.toelichting,
    aanpak: x.acties,
    deadline: d(x.deadline),
    status: POP_STATUS[x.status] ?? x.status,
    bron: x.bron,
  }))
  const titelVan = new Map((iop?.doelen ?? []).map((x, i) => [x.id, `${i + 1}. ${x.titel}`]))
  const opvolging: Rij[] = c.opvolging
    ? [...(iop?.opvolging ?? [])].sort((a, b) => a.datum.localeCompare(b.datum)).map((o) => ({ datum: d(o.datum), door: o.door ? c.naam(o.door) : '', doel: titelVan.get(o.doelId) ?? 'Algemeen', tekst: o.tekst }))
    : []
  const st = iop ? stand(iop, c.vandaag) : null
  const w: Waarden = {
    speler: c.speler,
    team: c.team,
    seizoen: c.seizoen,
    status: iop ? (iop.status === 'afgerond' ? 'Afgerond' : 'Actief') : '',
    besproken: d(iop?.besproken ?? ''),
    afspraken: iop?.afspraken ?? '',
    aantal_doelen: iop ? String(st!.totaal) : '',
    bereikt: iop ? String(st!.bereikt) : '',
    vandaag: d(c.vandaag),
    doelen,
    opvolging,
  }
  for (let i = 0; i < Math.max(VASTE_DOELEN, doelen.length); i++) {
    for (const k of ['titel', 'rubriek', 'toelichting', 'aanpak', 'deadline', 'status']) w[`d${i + 1}_${k}`] = doelen[i]?.[k] ?? ''
  }
  return w
}

export const POP_VELDEN: VeldUitleg[] = [
  { veld: 'speler', uitleg: 'naam van de speler' },
  { veld: 'team', uitleg: 'team' },
  { veld: 'seizoen', uitleg: 'seizoen' },
  { veld: 'status', uitleg: 'actief of afgerond' },
  { veld: 'besproken', uitleg: 'datum waarop het POP/PAP besproken werd met speler en ouders' },
  { veld: 'afspraken', uitleg: 'afspraken met speler en ouders' },
  { veld: 'aantal_doelen', uitleg: 'aantal doelen; ook bereikt (aantal bereikte doelen)' },
  { veld: 'd1_titel … d10_titel', uitleg: 'doel 1, 2, …; ook d1_rubriek, d1_toelichting (wat willen we zien), d1_aanpak, d1_deadline, d1_status' },
  { veld: 'vandaag', uitleg: 'datum van het afdrukken' },
  { veld: '#doelen', uitleg: 'lus in een tabelrij: {#doelen}{nummer} | {titel} | {rubriek} | {toelichting} | {aanpak} | {deadline} | {status}{/doelen}' },
  { veld: '#opvolging', uitleg: 'lus in een tabelrij: {#opvolging}{datum} | {door} | {doel} | {tekst}{/opvolging}; enkel gevuld als je bij het maken Opvolging meegeven aanvinkt' },
]

export const popVeldnamen = () => [
  ...Object.keys(popWaarden(null, { speler: '', team: '', seizoen: '', datum: (x) => x, naam: (x) => x, vandaag: '', opvolging: false })).map((k) => (k === 'doelen' || k === 'opvolging' ? `#${k}` : k)),
  'nummer', 'titel', 'rubriek', 'toelichting', 'aanpak', 'deadline', 'status', 'bron', 'datum', 'door', 'doel', 'tekst',
]
