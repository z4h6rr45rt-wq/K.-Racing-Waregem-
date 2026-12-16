// POP/PAP, persoonlijk ontwikkelingsplan / persoonlijk actieplan (module 09, vroeger IOP): zuivere functies, getest in iop.test.ts.
// Eén POP/PAP per speler per seizoen, met doelen, acties en opvolging.

import { RUBRIEKEN, RUBRIEK_NAAM, isRubriek, type Evaluatie, type Formulier, type Rubriek } from './evaluaties'
import { DOELVAKKEN, DOELVAK_CODES, type Doelvak, type PlanDoelen } from './jaarplanWeken'

export const DOEL_STATUSSEN = ['open', 'loopt', 'bereikt', 'niet bereikt'] as const
export type DoelStatus = (typeof DOEL_STATUSSEN)[number]
const isDoelStatus = (v: unknown): v is DoelStatus => (DOEL_STATUSSEN as readonly unknown[]).includes(v)

export type Doel = {
  id: string
  titel: string
  rubriek: Rubriek
  toelichting: string // wat willen we zien
  acties: string // hoe werken we eraan (training, thuis, extra sessie)
  deadline: string // JJJJ-MM-DD of leeg
  status: DoelStatus
  bron: string // bv. "Winterevaluatie: Passing (2/4)"
}

export type Opvolging = { id: string; datum: string; door: string; tekst: string; doelId: string }

export type Iop = {
  id: string
  persoonId: string
  teamId: string
  seizoenId: string
  doelen: Doel[]
  opvolging: Opvolging[]
  afspraken: string
  besproken: string // datum besproken met speler en ouders, of leeg
  status: 'actief' | 'afgerond'
  door: string
}

function json(v: unknown, standaard: unknown): unknown {
  try {
    return typeof v === 'string' && v ? JSON.parse(v) : standaard
  } catch {
    return standaard
  }
}
const tekst = (v: unknown) => (v === null || v === undefined ? '' : String(v))
const datum = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(tekst(v)) ? tekst(v) : '')

export function leesDoelen(v: unknown): Doel[] {
  const ruw = json(v, [])
  if (!Array.isArray(ruw)) return []
  return ruw
    .filter((d): d is Record<string, unknown> => !!d && typeof d === 'object' && !!tekst((d as Record<string, unknown>).titel).trim())
    .map((d, i) => ({
      id: tekst(d.id) || `d${i + 1}`,
      titel: tekst(d.titel).trim(),
      rubriek: isRubriek(d.rubriek) ? d.rubriek : 'techniek',
      toelichting: tekst(d.toelichting),
      acties: tekst(d.acties),
      deadline: datum(d.deadline),
      status: isDoelStatus(d.status) ? d.status : 'open',
      bron: tekst(d.bron),
    }))
}

export function leesOpvolging(v: unknown): Opvolging[] {
  const ruw = json(v, [])
  if (!Array.isArray(ruw)) return []
  return ruw
    .filter((o): o is Record<string, unknown> => !!o && typeof o === 'object' && !!tekst((o as Record<string, unknown>).tekst).trim())
    .map((o, i) => ({ id: tekst(o.id) || `o${i + 1}`, datum: datum(o.datum), door: tekst(o.door), tekst: tekst(o.tekst).trim(), doelId: tekst(o.doelId) }))
    .sort((a, b) => b.datum.localeCompare(a.datum))
}

export const afgesloten = (d: Pick<Doel, 'status'>) => d.status === 'bereikt' || d.status === 'niet bereikt'

/** Deadline voorbij en het doel loopt nog */
export const achterstallig = (d: Pick<Doel, 'status' | 'deadline'>, vandaag: string) => !afgesloten(d) && !!d.deadline && d.deadline < vandaag

/** Samenvatting voor overzichten */
export function stand(iop: Pick<Iop, 'doelen' | 'opvolging'>, vandaag: string) {
  const totaal = iop.doelen.length
  const bereikt = iop.doelen.filter((d) => d.status === 'bereikt').length
  return {
    totaal,
    bereikt,
    lopend: iop.doelen.filter((d) => !afgesloten(d)).length,
    achterstallig: iop.doelen.filter((d) => achterstallig(d, vandaag)).length,
    procent: totaal ? Math.round((bereikt * 100) / totaal) : 0,
    laatsteOpvolging: iop.opvolging.reduce((m, o) => (o.datum > m ? o.datum : m), ''),
  }
}

/**
 * Doelen voorstellen uit een evaluatie: de criteria met de laagste score
 * (onder het midden van de schaal), laagste eerst, en die nog geen doel zijn.
 */
export function voorstellenUitEvaluatie(e: Pick<Evaluatie, 'scores' | 'periode' | 'zelfscores'>, f: Pick<Formulier, 'criteria' | 'schaal'>, bestaand: { titel: string; bron?: string }[], max = 3) {
  const grens = Math.ceil(f.schaal.max / 2)
  // Een criterium is al gedekt als een doel dezelfde titel heeft of eruit voortkwam
  const al = (titel: string) => bestaand.some((d) => zelfdeTitel(d.titel, titel) || (d.bron ?? '').includes(`: ${titel} (`))
  return f.criteria
    .filter((c) => e.scores[c.id] && e.scores[c.id] <= grens && !al(c.titel))
    .sort((a, b) => e.scores[a.id] - e.scores[b.id] || f.criteria.indexOf(a) - f.criteria.indexOf(b))
    .slice(0, max)
    .map((c) => ({ titel: c.titel, rubriek: c.rubriek, toelichting: c.uitleg, bron: `${e.periode || 'Evaluatie'}: ${c.titel} (${e.scores[c.id]}/${f.schaal.max}${e.zelfscores?.[c.id] ? `, speler zelf ${e.zelfscores[c.id]}/${f.schaal.max}` : ''})` }))
}

/**
 * Alle criteria van een formulier (bv. een spelersprofiel) om zelf een doel uit te kiezen, per rubriek,
 * met de scores van de evaluatie erbij (als die er is). Criteria die al een doel zijn, vallen weg.
 */
export function keuzesUitFormulier(
  f: Pick<Formulier, 'naam' | 'criteria' | 'schaal'>,
  e: Pick<Evaluatie, 'scores' | 'zelfscores' | 'periode'> | undefined,
  bestaand: { titel: string }[],
) {
  const score = (id: string) => {
    const c = e?.scores[id]
    const z = e?.zelfscores?.[id]
    return [c ? `coach ${c}/${f.schaal.max}` : '', z ? `speler zelf ${z}/${f.schaal.max}` : ''].filter(Boolean).join(', ')
  }
  return RUBRIEKEN.map((rubriek) => ({
    rubriek,
    naam: RUBRIEK_NAAM[rubriek],
    items: f.criteria
      .filter((c) => c.rubriek === rubriek && !bestaand.some((d) => zelfdeTitel(d.titel, c.titel)))
      .map((c) => {
        const sc = score(c.id)
        return {
          id: c.id,
          titel: c.titel,
          rubriek: c.rubriek,
          toelichting: c.uitleg,
          label: sc ? `${c.titel} (${sc})` : c.titel,
          bron: sc ? `${e?.periode || 'Evaluatie'}: ${c.titel} (${sc})` : f.naam,
        }
      }),
  })).filter((g) => g.items.length)
}

const KLEINE_WOORDEN = new Set(['de', 'het', 'een', 'en', 'bij', 'van', 'met', 'in', 'op', 'aan', 'voor', 'naar', 'tot', 'om', 'te', 'of', 'onder', 'over'])
const kernwoorden = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !KLEINE_WOORDEN.has(w))

/** Twee doelen zijn hetzelfde als ze, zonder lidwoorden en voorzetsels, dezelfde woorden hebben (bv. "Uitkomen bij hoge ballen" en "Uitkomen en hoge ballen") */
export function zelfdeTitel(a: string, b: string): boolean {
  const x = kernwoorden(a)
  const y = new Set(kernwoorden(b))
  return x.length > 0 && x.length === y.size && x.every((w) => y.has(w))
}

/** Rubriek van het POP/PAP voor elk vak van de ontwikkelingsdoelen in het jaarplan */
export const RUBRIEK_VAN_VAK: Record<Doelvak, Rubriek> = { technisch: 'techniek', tactisch: 'inzicht', mentaal: 'mentaal', fysiek: 'fysiek' }

/** Ontwikkelingsdoelen uit het sportief jaarplan van de leeftijd, per vak, zonder doelen die de speler al heeft */
export function voorstellenUitJaarplan(doelen: PlanDoelen | null | undefined, code: string, bestaand: { titel: string }[]) {
  if (!doelen) return []
  return DOELVAK_CODES.map((vak) => ({
    vak,
    naam: DOELVAKKEN[vak],
    doelen: doelen.vakken[vak]
      .filter((t) => !bestaand.some((d) => zelfdeTitel(d.titel, t)))
      .map((titel) => ({ titel, rubriek: RUBRIEK_VAN_VAK[vak], bron: `Jaarplan ${code}: ${DOELVAKKEN[vak].toLowerCase()}` })),
  })).filter((g) => g.doelen.length)
}

/** Volgende vrije id met een voorvoegsel */
export function nieuwId(prefix: string, bestaand: { id: string }[]): string {
  let n = bestaand.length + 1
  while (bestaand.some((x) => x.id === `${prefix}${n}`)) n++
  return `${prefix}${n}`
}

/** Datum JJJJ-MM-DD plus een aantal dagen */
function plusDagen(dag: string, n: number): string {
  const d = new Date(`${dag}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Doel in een template: zonder datum, met het aantal weken tot de deadline */
export type SjabloonDoel = Pick<Doel, 'titel' | 'rubriek' | 'toelichting' | 'acties'> & { weken: number }

export type IopSjabloon = {
  id: string
  titel: string
  omschrijving: string
  leeftijdId: string // leeg = alle leeftijden
  doelen: SjabloonDoel[]
  afspraken: string
  door: string
}

export function leesSjabloonDoelen(v: unknown): SjabloonDoel[] {
  const ruw = json(v, [])
  if (!Array.isArray(ruw)) return []
  return ruw
    .filter((d): d is Record<string, unknown> => !!d && typeof d === 'object' && !!tekst((d as Record<string, unknown>).titel).trim())
    .map((d) => {
      const w = Math.round(Number(d.weken))
      return {
        titel: tekst(d.titel).trim(),
        rubriek: isRubriek(d.rubriek) ? d.rubriek : 'techniek',
        toelichting: tekst(d.toelichting),
        acties: tekst(d.acties),
        weken: Number.isFinite(w) && w > 0 && w <= 104 ? w : 0,
      }
    })
}

/** Doelen voor een nieuwe fiche uit een template: deadline = vandaag + weken (geen deadline bij 0 weken) */
export function doelenUitSjabloon(doelen: SjabloonDoel[], vandaag: string, bron: string): Doel[] {
  return doelen.map((d, i) => ({
    id: `d${i + 1}`, titel: d.titel, rubriek: d.rubriek, toelichting: d.toelichting, acties: d.acties,
    deadline: d.weken ? plusDagen(vandaag, d.weken * 7) : '', status: 'open', bron,
  }))
}

/** Template uit de doelen van een bestaande fiche: deadline wordt een aantal weken vanaf vandaag (minstens 1), zonder deadline 0 */
export function sjabloonUitDoelen(doelen: Doel[], vandaag: string): SjabloonDoel[] {
  const dag = (x: string) => Date.parse(`${x}T12:00:00Z`)
  return doelen
    .filter((d) => d.titel.trim())
    .map((d) => ({
      titel: d.titel.trim(), rubriek: d.rubriek, toelichting: d.toelichting, acties: d.acties,
      weken: d.deadline ? Math.min(104, Math.max(1, Math.round((dag(d.deadline) - dag(vandaag)) / (7 * 864e5)))) : 0,
    }))
}

/** Templates die passen bij de leeftijd van het team: eerst die van de leeftijd, dan die voor alle leeftijden */
export function sjablonenVoor(sjablonen: IopSjabloon[], leeftijdId: string | null | undefined): IopSjabloon[] {
  return sjablonen
    .filter((x) => !x.leeftijdId || x.leeftijdId === leeftijdId)
    .sort((a, b) => Number(!!b.leeftijdId) - Number(!!a.leeftijdId) || a.titel.localeCompare(b.titel))
}

/**
 * Standaardtemplate van de app: drie algemene doelen (techniek, spelinzicht, mentaal) die de trainer
 * aanpast aan de speler. Geen norm of leerplan, enkel een invulvoorbeeld. De club maakt eigen templates.
 */
export const STANDAARD_SJABLOON: IopSjabloon = {
  id: 'standaard',
  titel: 'Standaardvoorbeeld (app)',
  omschrijving: 'Drie algemene invulvoorbeelden om mee te starten. Pas ze aan aan de speler.',
  leeftijdId: '',
  door: '',
  doelen: [
    {
      titel: 'Bal aannemen met de zwakke voet', rubriek: 'techniek', weken: 6,
      toelichting: 'Neemt een pass met de zwakke voet in één keer mee naar de open ruimte, ook onder lichte druk.',
      acties: 'Op training bij elke pass- en trapvorm bewust de zwakke voet gebruiken. Thuis 2x per week 10 minuten tegen een muur.',
    },
    {
      titel: 'Kijken vóór de bal komt', rubriek: 'inzicht', weken: 10,
      toelichting: 'Kijkt over de schouder voor hij of zij de bal krijgt en weet al waar de bal naartoe gaat.',
      acties: 'Trainer roept bij positiespelen af en toe "wat zag je?". Na de match samen 2 fragmenten bekijken.',
    },
    {
      titel: 'Na een fout meteen weer meedoen', rubriek: 'mentaal', weken: 14,
      toelichting: 'Na balverlies of een gemiste kans binnen enkele seconden terug in positie en opnieuw aanspeelbaar.',
      acties: 'Afspraak: een vast "reset"-gebaar (bv. handen klappen). Trainer geeft complimenten voor de reactie, niet enkel voor het resultaat.',
    },
  ],
  afspraken: 'Speler oefent thuis 2x per week met de zwakke voet. Trainer geeft om de 2 weken kort feedback. Over 3 maanden bespreken we samen met de ouders hoe het loopt.',
}

/**
 * Basistemplate van de app: de structuur van een POP/PAP, één doel per rubriek met invulhulp.
 * De trainer vervangt de titels en teksten; wat niet nodig is, verwijdert hij of zij. Geen norm of leerplan.
 */
export const BASIS_SJABLOON: IopSjabloon = {
  id: 'basis',
  titel: 'Basistemplate (app)',
  omschrijving: 'Lege structuur: één doel per rubriek met invulhulp. Vervang de titels en teksten, en houd 2 à 3 doelen over.',
  leeftijdId: '',
  door: '',
  doelen: [
    {
      titel: 'Technisch doel: …', rubriek: 'techniek', weken: 8,
      toelichting: 'Wat wil je concreet zien in de match of op training? (bv. welke techniek, in welke situatie, hoe vaak)',
      acties: 'Op training: … / Thuis: … / Wie helpt: …',
    },
    {
      titel: 'Tactisch doel (spelinzicht): …', rubriek: 'inzicht', weken: 8,
      toelichting: 'Welke keuze of positie wil je zien? In welke spelfase (balbezit, balverlies, omschakeling)?',
      acties: 'Op training: … / Beelden bekijken: … / Afspraak in de match: …',
    },
    {
      titel: 'Fysiek doel: …', rubriek: 'fysiek', weken: 12,
      toelichting: 'Wat wil je zien verbeteren (bv. snelheid, wendbaarheid, uithouding) en waaraan merk je het?',
      acties: 'Extra oefeningen: … / Hoe vaak: … / Opvolging door: …',
    },
    {
      titel: 'Mentaal doel: …', rubriek: 'mentaal', weken: 12,
      toelichting: 'Welk gedrag wil je zien (bv. inzet, omgaan met fouten, communicatie, leiderschap)?',
      acties: 'Afspraak met de speler: … / Hoe geeft de trainer feedback: …',
    },
  ],
  afspraken: 'Wat doet de speler? … / Wat doet de trainer? … / Wanneer bespreken we het opnieuw (met de ouders)? …',
}

/** Templates die de app zelf meebrengt (niet aan te passen, wel te kopiëren) */
export const APP_SJABLONEN = [BASIS_SJABLOON, STANDAARD_SJABLOON]
export const isAppSjabloon = (id: string) => APP_SJABLONEN.some((x) => x.id === id)

/** Voorbeelddoelen van het standaardtemplate */
export const voorbeeldDoelen = (vandaag: string): Doel[] => doelenUitSjabloon(STANDAARD_SJABLOON.doelen, vandaag, 'Voorbeeld: aanpassen aan de speler')

export const VOORBEELD_AFSPRAKEN = `Voorbeeld: ${STANDAARD_SJABLOON.afspraken}`

// ------------------------------------------------------------ overzicht voor de TVJO

/** sinds = datum van de laatste opvolging of het gesprek, als het plan al een tijd stil ligt */
export type Aandacht = { persoonId: string; iopId: string; redenen: string[]; sinds: string }
export type TeamStand = {
  teamId: string
  spelers: number
  metPlan: number
  besproken: number
  doelen: number
  bereikt: number
  overDeadline: number
  /** Actieve POP/PAP's zonder opvolging (of gesprek) in de laatste weken */
  stil: number
  afgerond: number
  aandacht: Aandacht[]
}

/**
 * Stand van de POP/PAP's per team in een seizoen: wie nog geen POP/PAP heeft, wat niet besproken is,
 * doelen over de deadline en plannen die al een tijd niet opgevolgd zijn.
 */
export function teamStand(teamId: string, spelerIds: string[], iops: Pick<Iop, 'id' | 'persoonId' | 'seizoenId' | 'doelen' | 'opvolging' | 'besproken' | 'status'>[], seizoenId: string, vandaag: string, stilWeken = 6): TeamStand {
  const grens = plusDagen(vandaag, -7 * stilWeken)
  const uit: TeamStand = { teamId, spelers: spelerIds.length, metPlan: 0, besproken: 0, doelen: 0, bereikt: 0, overDeadline: 0, stil: 0, afgerond: 0, aandacht: [] }
  for (const pid of spelerIds) {
    const iop = iops.find((x) => x.persoonId === pid && x.seizoenId === seizoenId)
    if (!iop) {
      uit.aandacht.push({ persoonId: pid, iopId: '', redenen: ['nog geen POP/PAP'], sinds: '' })
      continue
    }
    const st = stand(iop, vandaag)
    uit.metPlan++
    uit.doelen += st.totaal
    uit.bereikt += st.bereikt
    uit.overDeadline += st.achterstallig
    if (iop.besproken) uit.besproken++
    if (iop.status === 'afgerond') {
      uit.afgerond++
      continue
    }
    const redenen: string[] = []
    if (!st.totaal) redenen.push('nog geen doelen')
    if (!iop.besproken) redenen.push('niet besproken')
    if (st.achterstallig) redenen.push(`${st.achterstallig} doel${st.achterstallig === 1 ? '' : 'en'} over de deadline`)
    const laatste = [st.laatsteOpvolging, iop.besproken].reduce((m, x) => (x > m ? x : m), '')
    if (laatste < grens) {
      uit.stil++
      redenen.push(laatste ? 'niet meer opgevolgd' : 'nog niet opgevolgd')
    }
    if (redenen.length) uit.aandacht.push({ persoonId: pid, iopId: iop.id, redenen, sinds: laatste < grens ? laatste : '' })
  }
  return uit
}
