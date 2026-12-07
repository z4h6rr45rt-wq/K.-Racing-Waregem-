// Module 18: trainersontwikkeling. Diploma's en bijscholing per trainer, en trainingsbezoeken met feedback.
// Zichtbaar voor de trainer zelf en voor wie het recht W heeft (TVJO, coördinatoren). Andere trainers zien niets.

/** Rollen die als trainer opgevolgd worden */
export const TRAINER_ROLLEN = ['hoofdtrainer', 'assistent_trainer', 'keeperstrainer', 'fysieke_trainer'] as const

/** Keuzelijsten die de club zelf opstelt: de diploma's en de aandachtspunten voor een bezoek */
export type Keuze = { id: string; soort: 'diploma' | 'aandachtspunt'; naam: string; omschrijving: string; actief: boolean; volgorde: number }
export const leesKeuzeSoort = (v: unknown): Keuze['soort'] => (v === 'aandachtspunt' ? 'aandachtspunt' : 'diploma')

export type Diploma = { id: string; trainer: string; diplomaId: string; behaald: string; geldigTot: string; notitie: string; door: string }
export type Bijscholing = { id: string; trainer: string; titel: string; datum: string; uren: number; organisator: string; notitie: string; door: string }

export const BEOORDELINGEN = { sterk: 'Sterk', 'in orde': 'In orde', werkpunt: 'Werkpunt' } as const
export type Beoordeling = keyof typeof BEOORDELINGEN | ''
export type BezoekPunt = { puntId: string; beoordeling: Beoordeling; feedback: string }
export type Bezoek = {
  id: string
  trainer: string
  bezoeker: string
  datum: string
  teamId: string
  punten: BezoekPunt[]
  algemeen: string
  gedeeld: boolean
  reactie: string
  reactieOp: string
}

export function leesPunten(v: unknown): BezoekPunt[] {
  let ruw: unknown = []
  try {
    ruw = typeof v === 'string' && v ? JSON.parse(v) : v
  } catch {
    return []
  }
  if (!Array.isArray(ruw)) return []
  return ruw
    .filter((p): p is Record<string, unknown> => !!p && typeof p === 'object' && typeof (p as Record<string, unknown>).puntId === 'string')
    .map((p) => ({
      puntId: String(p.puntId),
      beoordeling: typeof p.beoordeling === 'string' && p.beoordeling in BEOORDELINGEN ? (p.beoordeling as Beoordeling) : '',
      feedback: typeof p.feedback === 'string' ? p.feedback : '',
    }))
}

export type TrRecht = { email: string; heeft: (h: 'B' | 'A' | 'W' | 'V' | 'E') => boolean }
export const zelfde = (a: string, b: string) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase()

/** TVJO en coördinatoren: alle trainers opvolgen */
export const isBegeleider = (r: TrRecht) => r.heeft('B') && r.heeft('W')
/** Het dossier van een trainer: de trainer zelf of een begeleider */
export const magDossierZien = (trainer: string, r: TrRecht) => r.heeft('B') && (isBegeleider(r) || zelfde(trainer, r.email))
/** Diploma's en bijscholing invullen: de trainer zelf (recht A) of een begeleider */
export const magDossierAanvullen = (trainer: string, r: TrRecht) => isBegeleider(r) || (r.heeft('A') && zelfde(trainer, r.email))
/** Een bezoek ziet de bezoeker en elke begeleider; de trainer pas als het gedeeld is */
export const magBezoekZien = (b: Pick<Bezoek, 'trainer' | 'bezoeker' | 'gedeeld'>, r: TrRecht) =>
  r.heeft('B') && (isBegeleider(r) || zelfde(b.bezoeker, r.email) || (b.gedeeld && zelfde(b.trainer, r.email)))
/** Aanpassen: de bezoeker, of een begeleider met recht V; nooit de trainer zelf */
export const magBezoekWijzigen = (b: Pick<Bezoek, 'trainer' | 'bezoeker'>, r: TrRecht) =>
  !zelfde(b.trainer, r.email) && isBegeleider(r) && (zelfde(b.bezoeker, r.email) || r.heeft('V'))
export const magReageren = (b: Pick<Bezoek, 'trainer' | 'gedeeld'>, r: TrRecht) => b.gedeeld && zelfde(b.trainer, r.email)

/** Geldigheid van een diploma op een datum */
export type Geldigheid = 'geldig' | 'verloopt' | 'verlopen'
export const VERLOOPT_DAGEN = 90
export function geldigheid(d: Pick<Diploma, 'geldigTot'>, vandaag: string): Geldigheid {
  if (!d.geldigTot) return 'geldig'
  if (d.geldigTot < vandaag) return 'verlopen'
  const grens = new Date(vandaag + 'T12:00:00Z')
  grens.setUTCDate(grens.getUTCDate() + VERLOOPT_DAGEN)
  return d.geldigTot <= grens.toISOString().slice(0, 10) ? 'verloopt' : 'geldig'
}

/** Samenvatting per trainer voor het overzicht */
export function samenvatting(
  trainer: string,
  diplomas: Diploma[],
  bijscholingen: Bijscholing[],
  bezoeken: Bezoek[],
  vandaag: string,
  seizoen: { start: string; einde: string } | null,
) {
  const mijnD = diplomas.filter((d) => zelfde(d.trainer, trainer))
  const staten = mijnD.map((d) => geldigheid(d, vandaag))
  const binnen = (datum: string) => !seizoen || (datum >= seizoen.start && (!seizoen.einde || datum <= seizoen.einde))
  const uren = bijscholingen.filter((b) => zelfde(b.trainer, trainer) && binnen(b.datum)).reduce((t, b) => t + (b.uren || 0), 0)
  const bz = bezoeken.filter((b) => zelfde(b.trainer, trainer)).sort((a, b) => b.datum.localeCompare(a.datum))
  const diploma: 'geen' | Geldigheid = !mijnD.length ? 'geen' : staten.includes('geldig') ? 'geldig' : staten.includes('verloopt') ? 'verloopt' : 'verlopen'
  return {
    diplomas: mijnD.length,
    diploma,
    uren,
    bezoeken: bz.filter((b) => binnen(b.datum)).length,
    laatsteBezoek: bz[0]?.datum ?? '',
    aandacht: diploma !== 'geldig' || staten.includes('verloopt') || staten.includes('verlopen'),
  }
}

/** Wat de trainer zelf moet zien op het startscherm */
export function voorMij(email: string, diplomas: Diploma[], bezoeken: Bezoek[], vandaag: string) {
  return {
    nieuweFeedback: bezoeken.filter((b) => b.gedeeld && zelfde(b.trainer, email) && !b.reactie.trim()).sort((a, b) => b.datum.localeCompare(a.datum)),
    diplomas: diplomas.filter((d) => zelfde(d.trainer, email) && geldigheid(d, vandaag) !== 'geldig'),
  }
}

/** Nagaan voor het opslaan */
export function controleerDiploma(d: Pick<Diploma, 'diplomaId' | 'behaald' | 'geldigTot'>): string[] {
  const f: string[] = []
  if (!d.diplomaId) f.push("Kies een diploma.")
  if (d.behaald && d.geldigTot && d.geldigTot < d.behaald) f.push('De geldigheid eindigt voor de datum van behalen.')
  return f
}
export function controleerBijscholing(b: Pick<Bijscholing, 'titel' | 'datum' | 'uren'>): string[] {
  const f: string[] = []
  if (!b.titel.trim()) f.push('Geef de bijscholing een naam.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.datum)) f.push('Kies een datum.')
  if (!(b.uren > 0) || b.uren > 200) f.push('Geef het aantal uren (meer dan 0).')
  return f
}

/** Een keuze verwijderen mag enkel als ze nergens gebruikt is; anders zet je ze op niet actief */
export const keuzeGebruikt = (k: Keuze, diplomas: Diploma[], bezoeken: Bezoek[]) =>
  k.soort === 'diploma' ? diplomas.some((d) => d.diplomaId === k.id) : bezoeken.some((b) => b.punten.some((p) => p.puntId === k.id))

/** CSV (puntkomma) van het overzicht, voor de clubadministratie of de licentieaanvraag */
export function naarCsv(rijen: { naam: string; email: string; rollen: string; diplomas: string; uren: number; bezoeken: number }[]) {
  const veld = (v: string | number) => {
    const t = String(v)
    return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
  }
  return ['Naam;E-mail;Rol;Diploma\'s;Uren bijscholing (seizoen);Bezoeken (seizoen)', ...rijen.map((r) => [r.naam, r.email, r.rollen, r.diplomas, r.uren, r.bezoeken].map(veld).join(';'))].join('\n')
}
