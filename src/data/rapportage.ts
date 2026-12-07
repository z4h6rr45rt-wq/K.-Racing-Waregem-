// Module 20: rapportage. Cijfers per team (clubdashboard) en per speler (aanwezigheid en speelminuten).
// Geen nieuwe gegevens: alles komt uit planning, aanwezigheden, wedstrijdfiches, spelerteams en evaluaties.
import type { Activiteit } from './planning'
import { plusDagen } from './planning'
import { telAanwezig, type Aanwezigheid } from './training'
import { gespeeld, seizoensoverzicht, uitslag, type Fiche } from './wedstrijden'

export type Periode = { van: string; tot: string }
export const PERIODES = { seizoen: 'Dit seizoen', '4w': 'Laatste 4 weken', '8w': 'Laatste 8 weken', eigen: 'Zelf kiezen' } as const
export type PeriodeKeuze = keyof typeof PERIODES

/** Periode tot vandaag (wat nog moet komen telt niet mee) */
export function periodeVan(keuze: PeriodeKeuze, seizoen: { start: string; einde: string } | null, vandaag: string, eigen?: Periode): Periode {
  if (keuze === '4w') return { van: plusDagen(vandaag, -27), tot: vandaag }
  if (keuze === '8w') return { van: plusDagen(vandaag, -55), tot: vandaag }
  if (keuze === 'eigen' && eigen?.van && eigen.tot) return { van: eigen.van, tot: eigen.tot < vandaag ? eigen.tot : vandaag }
  const van = seizoen?.start ?? plusDagen(vandaag, -364)
  const einde = seizoen?.einde && seizoen.einde < vandaag ? seizoen.einde : vandaag
  return { van, tot: einde }
}
const binnen = (d: string, p: Periode) => d >= p.van && d <= p.tot

export type Bron = {
  activiteiten: Activiteit[]
  aanwezigheden: { activiteitId: string; statussen: Record<string, Aanwezigheid> }[]
  fiches: Fiche[]
  spelerTeams: { persoonId: string; teamId: string; van: string; tot: string }[]
  evaluaties: { teamId: string; status: string }[]
}

/** Spelers die in de periode in het team zaten */
export function spelersIn(teamId: string, b: Bron, p: Periode): string[] {
  return [...new Set(b.spelerTeams.filter((x) => x.teamId === teamId && (!x.van || x.van <= p.tot) && (!x.tot || x.tot > p.van)).map((x) => x.persoonId))]
}

const vanTeam = (teamId: string, soorten: string[], b: Bron, p: Periode) =>
  b.activiteiten.filter((a) => a.teamIds.includes(teamId) && soorten.includes(a.soort) && a.status !== 'afgelast' && binnen(a.datum, p))

export type TeamCijfers = {
  teamId: string
  spelers: number
  trainingen: number
  geregistreerd: number // trainingen met aanwezigheden
  aanwezigheid: number | null // % aanwezig (geblesseerd telt niet mee)
  wedstrijden: number // gespeeld, met fiche
  zonderFiche: number // voorbije wedstrijden zonder ingevulde fiche
  gewonnen: number
  gelijk: number
  verloren: number
  voor: number
  tegen: number
  speeltijdMin: number | null // laagste % speeltijd van een geselecteerde speler
  speeltijdMax: number | null
  evaluatiesOpen: number
}

export function teamCijfers(teamId: string, b: Bron, p: Periode): TeamCijfers {
  const spelers = spelersIn(teamId, b, p)
  const trainingen = vanTeam(teamId, ['training'], b, p)
  const aanw = new Map(b.aanwezigheden.map((x) => [x.activiteitId, x]))
  const geregistreerd = trainingen.filter((t) => aanw.has(t.id) && Object.keys(aanw.get(t.id)!.statussen).length > 0)
  const statussen = geregistreerd.flatMap((t) => Object.values(aanw.get(t.id)!.statussen))
  const wedstrijden = vanTeam(teamId, ['wedstrijd', 'tornooi'], b, p)
  const fiche = new Map(b.fiches.map((f) => [f.activiteitId, f]))
  const met = wedstrijden.map((w) => fiche.get(w.id)).filter((f): f is Fiche => !!f && gespeeld(f))
  const uitslagen = met.map(uitslag)
  const st = seizoensoverzicht(met, []).filter((x) => x.mogelijk > 0).map((x) => Math.round((x.minuten / x.mogelijk) * 100))
  return {
    teamId,
    spelers: spelers.length,
    trainingen: trainingen.length,
    geregistreerd: geregistreerd.length,
    aanwezigheid: telAanwezig(statussen).percentage,
    wedstrijden: met.length,
    zonderFiche: wedstrijden.length - met.length,
    gewonnen: uitslagen.filter((u) => u === 'gewonnen').length,
    gelijk: uitslagen.filter((u) => u === 'gelijk').length,
    verloren: uitslagen.filter((u) => u === 'verloren').length,
    voor: met.reduce((t, f) => t + (f.scoreVoor ?? 0), 0),
    tegen: met.reduce((t, f) => t + (f.scoreTegen ?? 0), 0),
    speeltijdMin: st.length ? Math.min(...st) : null,
    speeltijdMax: st.length ? Math.max(...st) : null,
    evaluatiesOpen: b.evaluaties.filter((e) => e.teamId === teamId && (e.status === 'concept' || e.status === 'ingediend')).length,
  }
}

/** Optelling over de teams; het gemiddelde weegt elke registratie even zwaar */
export function clubTotalen(teams: TeamCijfers[], b: Bron, p: Periode) {
  const teamIds = new Set(teams.map((t) => t.teamId))
  const aanw = new Map(b.aanwezigheden.map((x) => [x.activiteitId, x]))
  const statussen = b.activiteiten
    .filter((a) => a.soort === 'training' && a.status !== 'afgelast' && binnen(a.datum, p) && a.teamIds.some((t) => teamIds.has(t)) && aanw.has(a.id))
    .flatMap((a) => Object.values(aanw.get(a.id)!.statussen))
  const som = (k: keyof TeamCijfers) => teams.reduce((t, x) => t + (Number(x[k]) || 0), 0)
  return {
    spelers: som('spelers'),
    trainingen: som('trainingen'),
    geregistreerd: som('geregistreerd'),
    aanwezigheid: telAanwezig(statussen).percentage,
    wedstrijden: som('wedstrijden'),
    zonderFiche: som('zonderFiche'),
    gewonnen: som('gewonnen'),
    gelijk: som('gelijk'),
    verloren: som('verloren'),
    evaluatiesOpen: som('evaluatiesOpen'),
  }
}

export type SpelerCijfers = {
  persoonId: string
  trainingen: number // met een registratie voor deze speler
  aanwezig: number
  afwezig: number
  verontschuldigd: number
  geblesseerd: number
  aanwezigheid: number | null
  wedstrijden: number
  basis: number
  minuten: number
  speeltijd: number | null // % van de mogelijke minuten
  doelpunten: number
  assists: number
}

export function spelerCijfers(teamId: string, b: Bron, p: Periode): SpelerCijfers[] {
  const spelers = spelersIn(teamId, b, p)
  const aanw = new Map(b.aanwezigheden.map((x) => [x.activiteitId, x]))
  const trainingen = vanTeam(teamId, ['training'], b, p).filter((t) => aanw.has(t.id))
  const fiche = new Map(b.fiches.map((f) => [f.activiteitId, f]))
  const met = vanTeam(teamId, ['wedstrijd', 'tornooi'], b, p).map((w) => fiche.get(w.id)).filter((f): f is Fiche => !!f && gespeeld(f))
  const st = new Map(seizoensoverzicht(met, spelers).map((x) => [x.persoonId, x]))
  return spelers.map((id) => {
    const eigen = trainingen.map((t) => aanw.get(t.id)!.statussen[id]).filter((x): x is Aanwezigheid => !!x)
    const tel = telAanwezig(eigen)
    const s = st.get(id)!
    return {
      persoonId: id,
      trainingen: eigen.length,
      aanwezig: tel.aanwezig,
      afwezig: tel.afwezig,
      verontschuldigd: tel.verontschuldigd,
      geblesseerd: tel.geblesseerd,
      aanwezigheid: tel.percentage,
      wedstrijden: s.wedstrijden,
      basis: s.basis,
      minuten: s.minuten,
      speeltijd: s.mogelijk ? Math.round((s.minuten / s.mogelijk) * 100) : null,
      doelpunten: s.doelpunten,
      assists: s.assists,
    }
  })
}

export const SORTERINGEN = { naam: 'Naam', aanwezigheid: 'Aanwezigheid (laagste eerst)', speeltijd: 'Speeltijd (laagste eerst)', minuten: 'Speelminuten (meeste eerst)' } as const
export type Sortering = keyof typeof SORTERINGEN
export function sorteer<T extends SpelerCijfers>(lijst: T[], op: Sortering, naam: (id: string) => string): T[] {
  const leeg = (v: number | null) => (v === null ? 999 : v)
  const opNaam = (a: T, b: T) => naam(a.persoonId).localeCompare(naam(b.persoonId))
  return [...lijst].sort((a, b) =>
    op === 'aanwezigheid' ? leeg(a.aanwezigheid) - leeg(b.aanwezigheid) || opNaam(a, b)
    : op === 'speeltijd' ? leeg(a.speeltijd) - leeg(b.speeltijd) || opNaam(a, b)
    : op === 'minuten' ? b.minuten - a.minuten || opNaam(a, b)
    : opNaam(a, b),
  )
}

/** CSV met puntkomma (Excel in het Nederlands) */
export function csv(kop: string[], rijen: (string | number | null)[][]): string {
  const veld = (v: string | number | null) => {
    const t = v === null ? '' : String(v)
    return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
  }
  return [kop, ...rijen].map((r) => r.map(veld).join(';')).join('\n')
}
