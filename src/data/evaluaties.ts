// Evaluaties (module 08): zuivere functies, getest in evaluaties.test.ts.
// Een evaluatie is een ingevuld evaluatieformulier voor een speler.
// Verloop: concept -> ingediend -> goedgekeurd -> gepubliceerd (terugsturen kan).

export const RUBRIEKEN = ['techniek', 'inzicht', 'fysiek', 'mentaal', 'keeper'] as const
/** Rubrieken voor formulieren over trainers (evaluatie door de club en zelfevaluatie) */
export const TRAINER_RUBRIEKEN = ['voorbereiding', 'coaching', 'communicatie', 'organisatie', 'houding'] as const
export const ALLE_RUBRIEKEN = [...RUBRIEKEN, ...TRAINER_RUBRIEKEN] as const
export type Rubriek = (typeof ALLE_RUBRIEKEN)[number]
export const RUBRIEK_NAAM: Record<Rubriek, string> = {
  techniek: 'Techniek',
  inzicht: 'Spelinzicht',
  fysiek: 'Fysiek en coördinatie',
  mentaal: 'Mentaal en sociaal',
  keeper: 'Keeper',
  voorbereiding: 'Voorbereiding',
  coaching: 'Coaching en didactiek',
  communicatie: 'Communicatie',
  organisatie: 'Organisatie',
  houding: 'Houding en voorbeeldfunctie',
}
export const isRubriek = (v: unknown): v is Rubriek => (ALLE_RUBRIEKEN as readonly unknown[]).includes(v)

/** Voor wie een formulier is: spelers (standaard) of trainers */
export type FormulierVoor = 'spelers' | 'trainers'
export const leesVoor = (v: unknown): FormulierVoor => (v === 'trainers' ? 'trainers' : 'spelers')
export const rubriekenVoor = (voor: FormulierVoor | undefined): readonly Rubriek[] => (voor === 'trainers' ? TRAINER_RUBRIEKEN : RUBRIEKEN)

/** Wat er per vaardigheid ingevuld wordt: een score, enkel tekst, of een score met een opmerking (standaard) */
export const INVULVELDEN = { beide: 'Score en opmerking', score: 'Enkel score', tekst: 'Enkel tekst' } as const
export type Invulveld = keyof typeof INVULVELDEN
export type Criterium = {
  id: string
  rubriek: Rubriek
  titel: string
  uitleg: string
  /** Categorie (naam) van het formulier; ontbreekt = groeperen per rubriek */
  categorie?: string
  /** Ontbreekt = beide */
  invulveld?: Invulveld
  /** Moet ingevuld zijn (score, tekst of n.v.t.) voor het indienen */
  verplicht?: boolean
}
export type Schaal = { max: number; labels: string[] }
export type Doelgroep = 'alle' | 'veldspelers' | 'keepers'

export type Formulier = {
  id: string
  naam: string
  leeftijden: string[] // codes, leeg = alle
  doelgroep: Doelgroep
  schaal: Schaal
  criteria: Criterium[]
  actief: boolean
  door: string
  /** Ook een score van de speler zelf (zelfbeoordeling, bv. van een papieren spelersprofiel) */
  zelfscore?: boolean
  /** Voor spelers (ontbreekt = spelers) of voor trainers */
  voor?: FormulierVoor
  /** Eigen categorieën van de club, in volgorde (ontbreekt of leeg = groeperen per rubriek) */
  categorieen?: string[]
  /** Mag "n.v.t." gekozen worden in plaats van een score? */
  nvt?: boolean
}

export const STATUSSEN = ['concept', 'ingediend', 'goedgekeurd', 'gepubliceerd'] as const
export type Status = (typeof STATUSSEN)[number]
export const STATUS_NAAM: Record<Status, string> = {
  concept: 'concept',
  ingediend: 'wacht op goedkeuring',
  goedgekeurd: 'goedgekeurd',
  gepubliceerd: 'gepubliceerd',
}

export type Evaluatie = {
  id: string
  persoonId: string
  teamId: string
  formulierId: string
  periode: string
  datum: string
  scores: Record<string, number> // criteriumId -> score
  /** Score die de speler zichzelf gaf (enkel bij formulieren met zelfscore) */
  zelfscores?: Record<string, number>
  /** Evaluatiemoment (ronde) waarvoor deze evaluatie is, of leeg */
  momentId?: string
  opmerkingen: Record<string, string>
  sterktes: string
  werkpunten: string
  status: Status
  door: string
  goedgekeurdDoor: string
  /** Opmerking van wie terugstuurde */
  feedback: string
  /** Criteria waarvoor n.v.t. gekozen werd */
  nvt?: string[]
}

export const STANDAARD_SCHAAL: Schaal = { max: 4, labels: ['werkpunt', 'in ontwikkeling', 'goed', 'sterk'] }

/** Schaal met labels voor elke waarde 1..max (ontbrekende labels worden het getal) */
export function leesSchaal(v: unknown): Schaal {
  let ruw: unknown = null
  try {
    ruw = typeof v === 'string' && v ? JSON.parse(v) : v
  } catch {
    ruw = null
  }
  const r = (ruw ?? {}) as { max?: unknown; labels?: unknown }
  const max = Math.min(10, Math.max(2, Math.round(Number(r.max)) || STANDAARD_SCHAAL.max))
  const labels = Array.isArray(r.labels) ? r.labels.map((x) => String(x ?? '')) : max === STANDAARD_SCHAAL.max ? STANDAARD_SCHAAL.labels : []
  return { max, labels: Array.from({ length: max }, (_, i) => labels[i]?.trim() || String(i + 1)) }
}

export function leesCriteria(v: unknown): Criterium[] {
  let ruw: unknown = []
  try {
    ruw = typeof v === 'string' && v ? JSON.parse(v) : []
  } catch {
    ruw = []
  }
  if (!Array.isArray(ruw)) return []
  const gezien = new Set<string>()
  const uit: Criterium[] = []
  ruw.forEach((c: Record<string, unknown>, i) => {
    if (!c || typeof c !== 'object' || !String(c.titel ?? '').trim()) return
    let id = String(c.id ?? '') || `c${i + 1}`
    while (gezien.has(id)) id += 'x'
    gezien.add(id)
    const invulveld = c.invulveld === 'score' || c.invulveld === 'tekst' ? c.invulveld : undefined
    const categorie = typeof c.categorie === 'string' && c.categorie.trim() ? c.categorie.trim() : undefined
    uit.push({
      id, rubriek: isRubriek(c.rubriek) ? c.rubriek : 'techniek', titel: String(c.titel).trim(), uitleg: String(c.uitleg ?? ''),
      ...(categorie ? { categorie } : {}), ...(invulveld ? { invulveld } : {}), ...(c.verplicht === true ? { verplicht: true } : {}),
    })
  })
  return uit
}

/** Scores enkel binnen de schaal en voor bestaande criteria (als die gekend zijn) */
export function leesScores(v: unknown, max = 10): Record<string, number> {
  let ruw: unknown = {}
  try {
    ruw = typeof v === 'string' && v ? JSON.parse(v) : {}
  } catch {
    ruw = {}
  }
  const uit: Record<string, number> = {}
  if (ruw && typeof ruw === 'object' && !Array.isArray(ruw))
    for (const [k, x] of Object.entries(ruw)) {
      const n = Math.round(Number(x))
      if (n >= 1 && n <= max) uit[k] = n
    }
  return uit
}

export function leesTeksten(v: unknown): Record<string, string> {
  let ruw: unknown = {}
  try {
    ruw = typeof v === 'string' && v ? JSON.parse(v) : {}
  } catch {
    ruw = {}
  }
  const uit: Record<string, string> = {}
  if (ruw && typeof ruw === 'object' && !Array.isArray(ruw)) for (const [k, x] of Object.entries(ruw)) if (typeof x === 'string' && x.trim()) uit[k] = x
  return uit
}

/** Lijst van namen (JSON of komma-gescheiden), zonder lege en dubbele */
export function leesNamen(v: unknown): string[] {
  let ruw: unknown = []
  try {
    ruw = typeof v === 'string' && v.trim().startsWith('[') ? JSON.parse(v) : typeof v === 'string' ? v.split(',') : v
  } catch {
    ruw = []
  }
  if (!Array.isArray(ruw)) return []
  return [...new Set(ruw.map((x) => String(x ?? '').trim()).filter(Boolean))]
}

export const heeftScore = (c: Pick<Criterium, 'invulveld'>) => c.invulveld !== 'tekst'
export const heeftTekst = (c: Pick<Criterium, 'invulveld'>) => c.invulveld !== 'score'

export type Groep = { sleutel: string; titel: string; rubriek?: Rubriek; criteria: Criterium[] }
/** Groepen voor het invullen: per categorie van de club (in volgorde, de rest onder "Overige") of anders per rubriek */
export function groepen(f: Pick<Formulier, 'criteria' | 'categorieen'>): Groep[] {
  const cats = f.categorieen ?? []
  if (cats.length) {
    const uit: Groep[] = cats.map((c) => ({ sleutel: `cat:${c}`, titel: c, criteria: f.criteria.filter((x) => x.categorie === c) }))
    const rest = f.criteria.filter((x) => !x.categorie || !cats.includes(x.categorie))
    if (rest.length) uit.push({ sleutel: 'cat:', titel: 'Overige', criteria: rest })
    return uit.filter((g) => g.criteria.length)
  }
  return ALLE_RUBRIEKEN.filter((r) => f.criteria.some((c) => c.rubriek === r)).map((r) => ({ sleutel: r, titel: RUBRIEK_NAAM[r], rubriek: r, criteria: f.criteria.filter((c) => c.rubriek === r) }))
}

/** Gemiddelde van de scores in een groep, of null */
export const groepGemiddelde = (g: Groep, scores: Record<string, number>) => gem(g.criteria.filter((c) => heeftScore(c) && scores[c.id]).map((c) => scores[c.id]))

/** Verplichte vaardigheden die nog niet ingevuld zijn (titels) */
export function ontbrekendVerplicht(f: Pick<Formulier, 'criteria'>, e: { scores: Record<string, number>; opmerkingen: Record<string, string>; nvt?: string[] }): string[] {
  return f.criteria
    .filter((c) => c.verplicht)
    .filter((c) => !(e.nvt ?? []).includes(c.id) && !(heeftScore(c) && e.scores[c.id]) && !(c.invulveld === 'tekst' && e.opmerkingen[c.id]?.trim()))
    .map((c) => c.titel)
}

/** Element i een plaats op (-1) of neer (+1) schuiven */
export function verschuif<T>(lijst: T[], i: number, richting: -1 | 1): T[] {
  const j = i + richting
  if (i < 0 || j < 0 || i >= lijst.length || j >= lijst.length) return lijst
  const uit = [...lijst]
  ;[uit[i], uit[j]] = [uit[j], uit[i]]
  return uit
}

/** Kopie van een formulier: nieuwe naam, niet actief tot de club ze aanzet; de codes van de criteria blijven */
export function kopie(f: Omit<Formulier, 'id' | 'door'>, bestaandeNamen: string[]): Omit<Formulier, 'id' | 'door'> {
  let naam = `${f.naam} (kopie)`
  for (let n = 2; bestaandeNamen.includes(naam); n++) naam = `${f.naam} (kopie ${n})`
  return { ...f, naam, actief: false, criteria: f.criteria.map((c) => ({ ...c })), categorieen: [...(f.categorieen ?? [])] }
}

export const isStatus = (v: unknown): v is Status => (STATUSSEN as readonly unknown[]).includes(v)

/** Formulieren die passen bij een leeftijd en (eventueel) een keeper */
export function formulierenVoor(formulieren: Formulier[], leeftijdCode: string, keeper?: boolean): Formulier[] {
  return formulieren.filter(
    (f) =>
      f.actief &&
      f.voor !== 'trainers' &&
      (f.leeftijden.length === 0 || f.leeftijden.includes(leeftijdCode)) &&
      (keeper === undefined || f.doelgroep === 'alle' || (f.doelgroep === 'keepers') === keeper),
  )
}

const gem = (x: number[]) => (x.length ? Math.round((x.reduce((a, b) => a + b, 0) / x.length) * 10) / 10 : null)

/** Gemiddelde per rubriek en in totaal (enkel ingevulde criteria) */
export function gemiddelden(f: Pick<Formulier, 'criteria'>, scores: Record<string, number>) {
  const per: Partial<Record<Rubriek, number>> = {}
  for (const r of ALLE_RUBRIEKEN) {
    const g = gem(f.criteria.filter((c) => c.rubriek === r && scores[c.id]).map((c) => scores[c.id]))
    if (g !== null) per[r] = g
  }
  return { per, totaal: gem(f.criteria.filter((c) => scores[c.id]).map((c) => scores[c.id])) }
}

/** Hoeveel criteria zijn ingevuld */
export const ingevuld = (f: Pick<Formulier, 'criteria'>, scores: Record<string, number>) => f.criteria.filter((c) => scores[c.id]).length

/** Verschil per criterium met een vorige evaluatie (zelfde criterium-id) */
export function trend(nu: Record<string, number>, vorige: Record<string, number> | undefined): Record<string, number> {
  const uit: Record<string, number> = {}
  if (!vorige) return uit
  for (const [k, v] of Object.entries(nu)) if (vorige[k]) uit[k] = v - vorige[k]
  return uit
}

/** Criteria waar speler en coach minstens `drempel` punten verschillen: positief = speler scoort zichzelf hoger */
export function verschilSpelerCoach(scores: Record<string, number>, zelf: Record<string, number> | undefined, drempel = 2): Record<string, number> {
  const uit: Record<string, number> = {}
  for (const [k, v] of Object.entries(zelf ?? {})) if (scores[k] && Math.abs(v - scores[k]) >= drempel) uit[k] = v - scores[k]
  return uit
}

// ------------------------------------------------------------- verloop

export type VerloopPunt = {
  id: string
  datum: string
  periode: string
  formulier: string
  max: number
  /** Gemiddelde per rubriek van de coach en van de speler zelf */
  per: Partial<Record<Rubriek, { coach: number | null; zelf: number | null }>>
}

/** Verloop over de goedgekeurde en gepubliceerde evaluaties, oudste eerst */
export function verloop(evaluaties: Evaluatie[], formulieren: Formulier[]): VerloopPunt[] {
  const fm = new Map(formulieren.map((f) => [f.id, f]))
  return evaluaties
    .filter((e) => (e.status === 'goedgekeurd' || e.status === 'gepubliceerd') && fm.has(e.formulierId) && Object.keys(e.scores).length)
    .sort((a, b) => a.datum.localeCompare(b.datum) || a.id.localeCompare(b.id))
    .map((e) => {
      const f = fm.get(e.formulierId)!
      const coach = gemiddelden(f, e.scores).per
      const zelf = gemiddelden(f, e.zelfscores ?? {}).per
      const per: VerloopPunt['per'] = {}
      for (const r of RUBRIEKEN) if (coach[r] != null || zelf[r] != null) per[r] = { coach: coach[r] ?? null, zelf: zelf[r] ?? null }
      return { id: e.id, datum: e.datum, periode: e.periode, formulier: f.naam, max: f.schaal.max, per }
    })
}

/** Score als percentage van de schaal (1 = 0 %, max = 100 %), zodat formulieren met een andere schaal vergelijkbaar zijn */
export const procentVanSchaal = (score: number, max: number) => Math.round(((score - 1) / Math.max(1, max - 1)) * 100)

// ------------------------------------------------------ evaluatiemomenten

/** Evaluatieronde van de club, bv. "Winterevaluatie", met een deadline (tot) */
export type Moment = { id: string; naam: string; seizoenId: string; van: string; tot: string; leeftijden: string[]; door: string }

/** Hoe lang na de deadline een moment nog als herinnering getoond wordt */
export const NA_DEADLINE_DAGEN = 14

const plusDagen = (dag: string, n: number) => {
  const d = new Date(`${dag}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Momenten die nu lopen voor een leeftijd: vanaf de startdatum tot kort na de deadline */
export function lopendeMomenten(momenten: Moment[], leeftijdCode: string, vandaag: string): Moment[] {
  return momenten
    .filter((m) => m.van && m.tot && m.van <= vandaag && vandaag <= plusDagen(m.tot, NA_DEADLINE_DAGEN) && (!m.leeftijden.length || m.leeftijden.includes(leeftijdCode)))
    .sort((a, b) => a.tot.localeCompare(b.tot))
}

/** Hoort een evaluatie bij een moment: gekoppeld, of zonder koppeling en gedateerd binnen het moment */
export const hoortBij = (e: Pick<Evaluatie, 'momentId' | 'datum'>, m: Pick<Moment, 'id' | 'van' | 'tot'>) =>
  e.momentId ? e.momentId === m.id : !!e.datum && e.datum >= m.van && e.datum <= m.tot

/** Voortgang van een moment voor een groep spelers */
export function voortgang(m: Moment, spelerIds: string[], evaluaties: Pick<Evaluatie, 'persoonId' | 'momentId' | 'datum' | 'status'>[]) {
  const per = new Map<string, Pick<Evaluatie, 'status'>[]>()
  for (const e of evaluaties) if (spelerIds.includes(e.persoonId) && hoortBij(e, m)) per.set(e.persoonId, [...(per.get(e.persoonId) ?? []), e])
  const ingediend = spelerIds.filter((id) => (per.get(id) ?? []).some((e) => e.status !== 'concept'))
  return {
    totaal: spelerIds.length,
    gestart: spelerIds.filter((id) => per.has(id)).length,
    ingediend: ingediend.length,
    ontbreekt: spelerIds.filter((id) => !per.has(id)),
  }
}

/** Vorige evaluatie van dezelfde speler (goedgekeurd of gepubliceerd, eerder dan deze) */
export function vorigeEvaluatie(alle: Evaluatie[], e: Pick<Evaluatie, 'id' | 'persoonId' | 'datum'>): Evaluatie | undefined {
  return alle
    .filter((x) => x.id !== e.id && x.persoonId === e.persoonId && (x.status === 'goedgekeurd' || x.status === 'gepubliceerd') && x.datum <= e.datum)
    .sort((a, b) => b.datum.localeCompare(a.datum))[0]
}

// ------------------------------------------------------------- rechten

export type EvalRecht = {
  /** Recht op het team van de evaluatie */
  heeft: (h: 'B' | 'A' | 'W' | 'G' | 'P') => boolean
  email: string
}
export type EvalActie = 'bewerken' | 'indienen' | 'goedkeuren' | 'terugsturen' | 'publiceren' | 'verwijderen'

const eigen = (e: Pick<Evaluatie, 'door'>, r: EvalRecht) => !e.door || e.door.toLowerCase() === r.email.toLowerCase()

/** Mag de gebruiker de evaluatie zien? Zonder bekijkrecht enkel de eigen evaluaties. */
export function magZien(e: Pick<Evaluatie, 'door'>, r: EvalRecht): boolean {
  return r.heeft('B') ? true : (r.heeft('A') || r.heeft('W')) && eigen(e, r)
}

/**
 * Wat mag de gebruiker met een evaluatie in deze status?
 * - concept: de opsteller (met aanmaakrecht) of wie mag wijzigen, bewerkt en dient in
 * - ingediend: wie mag goedkeuren, bewerkt, keurt goed of stuurt terug
 * - goedgekeurd: wie mag publiceren, publiceert; wie mag goedkeuren, stuurt terug
 * - gepubliceerd: wie mag goedkeuren, stuurt terug (bv. om te corrigeren)
 */
export function mag(e: Pick<Evaluatie, 'status' | 'door'>, actie: EvalActie, r: EvalRecht): boolean {
  if (!magZien(e, r)) return false
  const opsteller = (r.heeft('A') && eigen(e, r)) || r.heeft('W')
  switch (actie) {
    case 'bewerken':
      return (e.status === 'concept' && opsteller) || (e.status === 'ingediend' && r.heeft('G'))
    case 'indienen':
      return e.status === 'concept' && opsteller
    case 'goedkeuren':
      return e.status === 'ingediend' && r.heeft('G')
    case 'terugsturen':
      return e.status !== 'concept' && r.heeft('G')
    case 'publiceren':
      return e.status === 'goedgekeurd' && r.heeft('P')
    case 'verwijderen':
      return e.status === 'concept' && opsteller
  }
}

// ------------------------------------------------- standaardformulieren

/** Voorstel van formulieren om mee te starten (eigen tekst, aanpasbaar door de TVJO) */
export function standaardFormulieren(): Omit<Formulier, 'id' | 'door'>[] {
  const c = (rubriek: Rubriek, titel: string, uitleg = '') => ({ rubriek, titel, uitleg })
  const veld = (jong: boolean) => [
    c('techniek', 'Balcontrole en aanname', 'Bal dicht bij zich houden, aanname in de looprichting.'),
    c('techniek', 'Passing', jong ? 'Korte pass met de binnenkant voet, beide voeten.' : 'Korte en lange pass, ritme en precisie.'),
    c('techniek', 'Dribbel en 1 tegen 1', ''),
    c('techniek', 'Afwerking', ''),
    c('inzicht', 'Aanspeelbaar zijn bij balbezit', 'Vrijlopen, afstand en hoek tot de balbezitter.'),
    c('inzicht', 'Reageren bij balverlies', 'Meteen omschakelen en druk zetten.'),
    ...(jong ? [] : [c('inzicht', 'Positie en taken in de ploeg', 'Weet wat de ploeg van zijn positie verwacht.')]),
    c('fysiek', 'Snelheid en wendbaarheid', ''),
    c('fysiek', 'Coördinatie', ''),
    c('mentaal', 'Inzet en werkhouding', ''),
    c('mentaal', 'Omgaan met fouten', ''),
    c('mentaal', 'Communicatie en teamspirit', ''),
  ]
  const nummer = (lijst: Omit<Criterium, 'id'>[]) => lijst.map((x, i) => ({ ...x, id: `c${i + 1}` }))
  return [
    { naam: 'Spelersevaluatie U8-U13', leeftijden: ['U8', 'U9', 'U10', 'U11', 'U12', 'U13'], doelgroep: 'veldspelers', schaal: STANDAARD_SCHAAL, criteria: nummer(veld(true)), actief: true },
    { naam: 'Spelersevaluatie U14-U21', leeftijden: ['U14', 'U15', 'U16', 'U17', 'U18', 'U19', 'U21'], doelgroep: 'veldspelers', schaal: STANDAARD_SCHAAL, criteria: nummer(veld(false)), actief: true },
    {
      naam: 'Keeperevaluatie',
      leeftijden: [],
      doelgroep: 'keepers',
      schaal: STANDAARD_SCHAAL,
      criteria: nummer([
        c('keeper', 'Basishouding en vangtechniek'),
        c('keeper', 'Duiken en vallen'),
        c('keeper', 'Positie in het doel'),
        c('keeper', 'Uitkomen en hoge ballen'),
        c('keeper', 'Opbouw met de voet'),
        c('fysiek', 'Reactiesnelheid'),
        c('mentaal', 'Coachen van de verdediging'),
        c('mentaal', 'Omgaan met fouten'),
      ]),
      actief: true,
    },
  ]
}

// ------------------------------------------------- trainers en zelfevaluatie

/**
 * Evaluatie van een staflid (lijst RO_StafEvaluaties), los van de spelersevaluaties:
 * - soort 'trainer': de club (TVJO, coördinator) evalueert een trainer; 'gedeeld' = de trainer ziet ze
 * - soort 'zelf': een trainer evalueert zichzelf; 'gedeeld' = de coördinatoren zien ze
 */
export const STAF_SOORTEN = ['trainer', 'zelf'] as const
export type StafSoort = (typeof STAF_SOORTEN)[number]
export type StafStatus = 'concept' | 'gedeeld'

export type StafEvaluatie = {
  id: string
  soort: StafSoort
  persoonId: string
  teamId: string
  formulierId: string
  periode: string
  datum: string
  scores: Record<string, number>
  opmerkingen: Record<string, string>
  sterktes: string
  werkpunten: string
  status: StafStatus
  door: string
  gedeeld: string // datum waarop gedeeld
}

export const leesStafSoort = (v: unknown): StafSoort => (v === 'zelf' ? 'zelf' : 'trainer')
export const leesStafStatus = (v: unknown): StafStatus => (v === 'gedeeld' ? 'gedeeld' : 'concept')

export const trainerFormulieren = (formulieren: Formulier[]) => formulieren.filter((f) => f.actief && f.voor === 'trainers')

/** Rechten: coordinator = clubbreed goedkeurrecht op evaluaties (bv. TVJO); ik = de persoon van de gebruiker */
export type StafRecht = { coordinator: boolean; ikId: string; email: string }

export function magStafZien(e: Pick<StafEvaluatie, 'soort' | 'persoonId' | 'status' | 'door'>, r: StafRecht): boolean {
  if (e.soort === 'zelf') return e.persoonId === r.ikId || (r.coordinator && e.status === 'gedeeld')
  return r.coordinator || (e.persoonId === r.ikId && e.status === 'gedeeld')
}

/** Wijzigen kan enkel in concept: de eigen zelfevaluatie, of een trainerevaluatie door een coördinator (niet over zichzelf) */
export function magStafWijzigen(e: Pick<StafEvaluatie, 'soort' | 'persoonId' | 'status'>, r: StafRecht): boolean {
  if (e.status !== 'concept') return false
  return e.soort === 'zelf' ? e.persoonId === r.ikId : r.coordinator && e.persoonId !== r.ikId
}

/** Delen en terugnemen: wie de evaluatie opstelde */
export const magStafDelen = (e: Pick<StafEvaluatie, 'soort' | 'persoonId'>, r: StafRecht) => (e.soort === 'zelf' ? e.persoonId === r.ikId : r.coordinator && e.persoonId !== r.ikId)

/** Laatste gedeelde zelfevaluatie van een persoon (zelfde formulier als gegeven), om naast de evaluatie van de club te leggen */
export function laatsteZelf(alle: StafEvaluatie[], persoonId: string, formulierId?: string): StafEvaluatie | undefined {
  return alle
    .filter((e) => e.soort === 'zelf' && e.status === 'gedeeld' && e.persoonId === persoonId && (!formulierId || e.formulierId === formulierId))
    .sort((a, b) => b.datum.localeCompare(a.datum) || b.id.localeCompare(a.id))[0]
}
