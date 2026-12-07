// Module 19: infrastructuur en materiaal. Materiaal met uitleningen, defecten melden,
// materiaal aanvragen en terugkerend onderhoud. Geen persoonsgegevens van spelers.
import { plusDagen } from './planning'

export type InfraRecht = { email: string; heeft: (h: 'B' | 'A' | 'W' | 'V' | 'E') => boolean }
export const zelfde = (a: string, b: string) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase()
/** Materiaalverantwoordelijke en clubadministratie */
export const isBeheerder = (r: InfraRecht) => r.heeft('B') && r.heeft('W')

const kies = <T extends string>(lijst: readonly T[], v: unknown, standaard: T): T => ((lijst as readonly unknown[]).includes(v) ? (v as T) : standaard)

// ------------------------------------------------------------ materiaal en uitleningen

export const CATEGORIEEN = ['ballen', 'hesjes', 'doelen', 'kegels en markeerders', 'trainingsmateriaal', 'EHBO', 'andere'] as const
export type Categorie = (typeof CATEGORIEEN)[number]
export const leesCategorie = (v: unknown) => kies(CATEGORIEEN, v, 'andere')

export type Materiaal = { id: string; naam: string; categorie: Categorie; aantal: number; minimum: number; locatie: string; notitie: string }
export type Uitlening = {
  id: string
  materiaalId: string
  teamId: string // leeg = aan iemand anders (zie aan)
  aan: string
  aantal: number
  van: string
  terugOp: string // leeg = nog in bruikleen
  terug: number
  notitie: string
  door: string
}

export const isLopend = (u: Pick<Uitlening, 'terugOp'>) => !u.terugOp
export const uitgeleend = (m: Pick<Materiaal, 'id'>, uitleningen: Uitlening[]) =>
  uitleningen.filter((u) => u.materiaalId === m.id && isLopend(u)).reduce((t, u) => t + u.aantal, 0)
export const beschikbaar = (m: Materiaal, uitleningen: Uitlening[]) => Math.max(0, m.aantal - uitgeleend(m, uitleningen))
export const onderMinimum = (m: Materiaal, uitleningen: Uitlening[]) => m.minimum > 0 && beschikbaar(m, uitleningen) < m.minimum

export function controleerUitlening(aantal: number, m: Materiaal, uitleningen: Uitlening[], aan: { teamId: string; aan: string }): string[] {
  const f: string[] = []
  if (!aan.teamId && !aan.aan.trim()) f.push('Kies een team of vul in aan wie het materiaal gaat.')
  if (!Number.isInteger(aantal) || aantal < 1) f.push('Geef een aantal (minstens 1).')
  else if (aantal > beschikbaar(m, uitleningen)) f.push(`Er zijn maar ${beschikbaar(m, uitleningen)} ${m.naam} beschikbaar.`)
  return f
}

/** Terugbrengen: wat niet terugkomt is stuk of verloren en gaat van het totaal af */
export function terugbrengen(u: Pick<Uitlening, 'aantal'>, terug: number) {
  if (!Number.isInteger(terug) || terug < 0 || terug > u.aantal) throw new Error(`Geef een aantal tussen 0 en ${u.aantal}.`)
  return { terug, kwijt: u.aantal - terug }
}

// ------------------------------------------------------------ defecten

export const PLAATSEN = ['terrein', 'kleedkamer', 'verlichting', 'materiaal', 'kantine en gebouw', 'andere'] as const
export type Plaats = (typeof PLAATSEN)[number]
export const leesPlaats = (v: unknown) => kies(PLAATSEN, v, 'andere')
export const DEFECT_STATUSSEN = ['open', 'in behandeling', 'opgelost'] as const
export type DefectStatus = (typeof DEFECT_STATUSSEN)[number]
export const leesDefectStatus = (v: unknown) => kies(DEFECT_STATUSSEN, v, 'open')

export type Defect = {
  id: string
  titel: string
  plaats: Plaats
  locatie: string
  omschrijving: string
  dringend: boolean
  status: DefectStatus
  melder: string
  gemeld: string
  opgelost: string
  oplossing: string
}
/** De melder past de eigen melding aan of trekt ze in zolang ze open is; de beheerder altijd */
export const magDefectAanpassen = (d: Pick<Defect, 'melder' | 'status'>, r: InfraRecht) => isBeheerder(r) || (r.heeft('A') && zelfde(d.melder, r.email) && d.status === 'open')
export const magDefectVerwijderen = (d: Pick<Defect, 'melder' | 'status'>, r: InfraRecht) => r.heeft('V') || (r.heeft('A') && zelfde(d.melder, r.email) && d.status === 'open')
/** Dringend en oudst eerst; opgeloste achteraan, recentst eerst */
export function sorteerDefecten<T extends Pick<Defect, 'status' | 'dringend' | 'gemeld' | 'opgelost'>>(lijst: T[]): T[] {
  return [...lijst].sort((a, b) => {
    const oa = a.status === 'opgelost' ? 1 : 0
    const ob = b.status === 'opgelost' ? 1 : 0
    if (oa !== ob) return oa - ob
    if (oa) return b.opgelost.localeCompare(a.opgelost)
    return Number(b.dringend) - Number(a.dringend) || a.gemeld.localeCompare(b.gemeld)
  })
}

// ------------------------------------------------------------ aanvragen

export const AANVRAAG_STATUSSEN = ['aangevraagd', 'goedgekeurd', 'geweigerd', 'geleverd'] as const
export type AanvraagStatus = (typeof AANVRAAG_STATUSSEN)[number]
export const leesAanvraagStatus = (v: unknown) => kies(AANVRAAG_STATUSSEN, v, 'aangevraagd')
export type Aanvraag = {
  id: string
  titel: string
  materiaalId: string // leeg = iets nieuws
  aantal: number
  teamId: string
  reden: string
  tegen: string
  status: AanvraagStatus
  aanvrager: string
  datum: string
  antwoord: string
}
export const magAanvraagZien = (a: Pick<Aanvraag, 'aanvrager'>, r: InfraRecht) => isBeheerder(r) || (r.heeft('B') && zelfde(a.aanvrager, r.email))
export const magIntrekken = (a: Pick<Aanvraag, 'aanvrager' | 'status'>, r: InfraRecht) => a.status === 'aangevraagd' && zelfde(a.aanvrager, r.email)

/** Bij levering van bestaand materiaal aan een team: meteen als uitlening registreren als er genoeg is */
export function leverPlan(a: Pick<Aanvraag, 'materiaalId' | 'teamId' | 'aantal'>, materiaal: Materiaal[], uitleningen: Uitlening[]) {
  const m = materiaal.find((x) => x.id === a.materiaalId)
  if (!m || !a.teamId) return { uitlenen: false as const, reden: '' }
  const vrij = beschikbaar(m, uitleningen)
  if (vrij < a.aantal) return { uitlenen: false as const, reden: `Er zijn maar ${vrij} ${m.naam} beschikbaar, dus er is geen uitlening geregistreerd.` }
  return { uitlenen: true as const, materiaal: m, reden: '' }
}

export function controleerAanvraag(a: Pick<Aanvraag, 'titel' | 'aantal'>): string[] {
  const f: string[] = []
  if (!a.titel.trim()) f.push('Zeg wat u nodig heeft.')
  if (!Number.isInteger(a.aantal) || a.aantal < 1) f.push('Geef een aantal (minstens 1).')
  return f
}

// ------------------------------------------------------------ onderhoud en controles

export const EENHEDEN = ['dagen', 'weken', 'maanden'] as const
export type Eenheid = (typeof EENHEDEN)[number]
export const leesEenheid = (v: unknown) => kies(EENHEDEN, v, 'maanden')
export type Uitvoering = { datum: string; door: string; opmerking: string }
export type Onderhoud = {
  id: string
  titel: string
  locatie: string
  om: number
  eenheid: Eenheid
  volgende: string
  verantwoordelijke: string
  notitie: string
  historiek: Uitvoering[]
}

export function leesHistoriek(v: unknown): Uitvoering[] {
  let ruw: unknown
  try {
    ruw = typeof v === 'string' && v ? JSON.parse(v) : []
  } catch {
    return []
  }
  if (!Array.isArray(ruw)) return []
  return ruw
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && typeof (x as Record<string, unknown>).datum === 'string')
    .map((x) => ({ datum: String(x.datum), door: typeof x.door === 'string' ? x.door : '', opmerking: typeof x.opmerking === 'string' ? x.opmerking : '' }))
}

/** Volgende datum na een uitvoering; maanden blijven op dezelfde dag (of de laatste dag van de maand) */
export function volgendeDatum(datum: string, om: number, eenheid: Eenheid): string {
  if (eenheid === 'dagen') return plusDagen(datum, om)
  if (eenheid === 'weken') return plusDagen(datum, om * 7)
  const [j, m, d] = datum.split('-').map(Number)
  const doel = new Date(Date.UTC(j, m - 1 + om, 1))
  const laatste = new Date(Date.UTC(doel.getUTCFullYear(), doel.getUTCMonth() + 1, 0)).getUTCDate()
  doel.setUTCDate(Math.min(d, laatste))
  return doel.toISOString().slice(0, 10)
}

export const BINNENKORT_DAGEN = 14
export type OnderhoudStatus = 'te laat' | 'binnenkort' | 'gepland'
export function onderhoudStatus(o: Pick<Onderhoud, 'volgende'>, vandaag: string): OnderhoudStatus {
  if (o.volgende < vandaag) return 'te laat'
  return o.volgende <= plusDagen(vandaag, BINNENKORT_DAGEN) ? 'binnenkort' : 'gepland'
}
export const magUitvoeren = (o: Pick<Onderhoud, 'verantwoordelijke'>, r: InfraRecht) => isBeheerder(r) || (r.heeft('B') && zelfde(o.verantwoordelijke, r.email))

/** Uitgevoerd: historiek aanvullen en de volgende datum zetten vanaf de uitvoering */
export function uitgevoerd(o: Onderhoud, datum: string, door: string, opmerking: string) {
  return {
    historiek: [{ datum, door, opmerking: opmerking.trim() }, ...o.historiek].slice(0, 50),
    volgende: volgendeDatum(datum, o.om, o.eenheid),
  }
}

export function controleerOnderhoud(o: Pick<Onderhoud, 'titel' | 'om' | 'volgende'>): string[] {
  const f: string[] = []
  if (!o.titel.trim()) f.push('Geef de taak een naam.')
  if (!Number.isInteger(o.om) || o.om < 1 || o.om > 365) f.push('Kies om de hoeveel dagen, weken of maanden (1 tot 365).')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(o.volgende)) f.push('Kies wanneer het de volgende keer moet.')
  return f
}

// ------------------------------------------------------------ startscherm

export function teDoen(defecten: Defect[], aanvragen: Aanvraag[], onderhoud: Onderhoud[], materiaal: Materiaal[], uitleningen: Uitlening[], vandaag: string) {
  return {
    dringend: defecten.filter((d) => d.dringend && d.status !== 'opgelost').length,
    open: defecten.filter((d) => d.status !== 'opgelost').length,
    aanvragen: aanvragen.filter((a) => a.status === 'aangevraagd' || a.status === 'goedgekeurd').length,
    teLaat: onderhoud.filter((o) => onderhoudStatus(o, vandaag) === 'te laat').length,
    tekort: materiaal.filter((m) => onderMinimum(m, uitleningen)).length,
  }
}
