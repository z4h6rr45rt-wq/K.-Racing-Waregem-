// Medische opvolging (module 13): zuivere functies, getest in medisch.test.ts.
// De blessures staan in de afgeschermde map Medisch. Trainers zien enkel de afgeleide
// beschikbaarheid en een functionele beperking (wat mag wel/niet), nooit de diagnose.

/** Fasen van terugkeer naar spel. Het medisch team zet de fase; de beschikbaarheid volgt. */
export const FASEN = [
  { naam: 'Rust en behandeling', status: 'geblesseerd' },
  { naam: 'Individuele revalidatie', status: 'geblesseerd' },
  { naam: 'Looptraining', status: 'geblesseerd' },
  { naam: 'Aangepaste groepstraining', status: 'beperkt' },
  { naam: 'Volledige groepstraining', status: 'beperkt' },
  { naam: 'Wedstrijdfit', status: 'hersteld' },
] as const
export type BlessureStatus = 'geblesseerd' | 'beperkt' | 'hersteld'

export const SOORTEN = ['blessure', 'overbelasting', 'ziekte', 'andere'] as const
export const CONTEXTEN = ['training', 'wedstrijd', 'buiten de club', 'onbekend'] as const
export const LICHAAMSDELEN = ['hoofd', 'nek of rug', 'schouder of arm', 'heup of lies', 'bovenbeen', 'knie', 'onderbeen', 'enkel', 'voet', 'andere'] as const

export type Notitie = { id: string; datum: string; door: string; tekst: string }
export type Document = { id: string; titel: string; url: string; datum: string }
export type FaseStap = { fase: number; datum: string; door: string }

export type MedischDossier = {
  id: string
  omschrijving: string // diagnose of korte omschrijving: blijft in de map Medisch
  persoonId: string
  start: string
  verwachtHerstel: string
  status: BlessureStatus
  soort: string
  context: string
  lichaamsdeel: string
  fase: number // index in FASEN
  fasen: FaseStap[] // historiek van de fasen
  beperking: string // functioneel, voor de trainer (zonder diagnose)
  hersteld: string // datum wedstrijdfit
  notities: Notitie[]
  documenten: Document[]
}

const tekst = (v: unknown) => (v === null || v === undefined ? '' : String(v))
const json = (v: unknown): unknown => {
  try {
    return typeof v === 'string' && v ? JSON.parse(v) : []
  } catch {
    return []
  }
}
const lijst = (v: unknown) => (Array.isArray(json(v)) ? (json(v) as unknown[]).filter((x): x is Record<string, unknown> => !!x && typeof x === 'object') : [])

export function leesFase(v: unknown, status: unknown): number {
  const n = Math.round(Number(v))
  if (Number.isFinite(n) && n >= 0 && n < FASEN.length && v !== '' && v !== null && v !== undefined) return n
  // oudere registraties zonder fase: afleiden uit de status
  return status === 'hersteld' ? FASEN.length - 1 : status === 'beperkt' ? 3 : 0
}
export const leesNotities = (v: unknown): Notitie[] =>
  lijst(v).filter((x) => tekst(x.tekst).trim()).map((x, i) => ({ id: tekst(x.id) || `n${i + 1}`, datum: tekst(x.datum), door: tekst(x.door), tekst: tekst(x.tekst).trim() })).sort((a, b) => b.datum.localeCompare(a.datum))
export const leesDocumenten = (v: unknown): Document[] =>
  lijst(v).filter((x) => /^https:\/\//i.test(tekst(x.url))).map((x, i) => ({ id: tekst(x.id) || `d${i + 1}`, titel: tekst(x.titel) || 'Document', url: tekst(x.url), datum: tekst(x.datum) }))
export const leesFaseStappen = (v: unknown): FaseStap[] =>
  lijst(v).map((x) => ({ fase: Math.round(Number(x.fase)), datum: tekst(x.datum), door: tekst(x.door) })).filter((x) => x.fase >= 0 && x.fase < FASEN.length)

/** Status die bij een fase hoort */
export const statusVanFase = (fase: number): BlessureStatus => FASEN[Math.max(0, Math.min(FASEN.length - 1, fase))].status

/** Enkel links naar een veilige plek (https); de documenten zelf staan in de map Medisch */
export const geldigeLink = (url: string) => /^https:\/\/[^\s]+$/i.test(url.trim())

/**
 * Beschikbaarheid voor trainers, afgeleid uit de open dossiers van één speler:
 * de zwaarste status, de laatste verwachte hersteldatum en de beperkingen samen. Geen diagnose.
 */
export function afgeleid(dossiers: Pick<MedischDossier, 'status' | 'verwachtHerstel' | 'beperking'>[]) {
  const open = dossiers.filter((d) => d.status !== 'hersteld')
  const status = open.some((d) => d.status === 'geblesseerd') ? 'niet beschikbaar' : open.length ? 'beperkt beschikbaar' : 'beschikbaar'
  const tot = open.map((d) => d.verwachtHerstel).filter(Boolean).sort().at(-1) ?? ''
  const beperking = [...new Set(open.map((d) => d.beperking.trim()).filter(Boolean))].join('; ')
  return { status, tot, beperking: status === 'beschikbaar' ? '' : beperking }
}

const dag = 864e5
const ms = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)))
/** Dagen afwezig: van start tot wedstrijdfit (of tot vandaag als het nog loopt) */
export function dagenAfwezig(d: Pick<MedischDossier, 'start' | 'hersteld' | 'status'>, vandaag: string) {
  if (!d.start) return 0
  const einde = d.status === 'hersteld' && d.hersteld ? d.hersteld : vandaag
  return Math.max(0, Math.round((ms(einde) - ms(d.start)) / dag))
}

/** Verwachte terugkeer voorbij en nog niet hersteld */
export const herstelVoorbij = (d: Pick<MedischDossier, 'status' | 'verwachtHerstel'>, vandaag: string) => d.status !== 'hersteld' && !!d.verwachtHerstel && d.verwachtHerstel < vandaag

/** Cijfers voor preventie: aantal per lichaamsdeel, context en soort, en gemiddelde dagen afwezig */
export function cijfers(dossiers: MedischDossier[], vandaag: string) {
  const tel = (sleutel: (d: MedischDossier) => string) => {
    const m = new Map<string, number>()
    for (const d of dossiers) m.set(sleutel(d) || 'onbekend', (m.get(sleutel(d) || 'onbekend') ?? 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }
  const dagen = dossiers.map((d) => dagenAfwezig(d, vandaag))
  return {
    aantal: dossiers.length,
    lopend: dossiers.filter((d) => d.status !== 'hersteld').length,
    gemiddeldeDagen: dagen.length ? Math.round(dagen.reduce((a, b) => a + b, 0) / dagen.length) : null,
    perLichaamsdeel: tel((d) => d.lichaamsdeel),
    perContext: tel((d) => d.context),
    perSoort: tel((d) => d.soort),
  }
}
