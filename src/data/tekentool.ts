// Tekentool als eigen module: tekeningen en animaties (tactiek, standaardsituaties,
// opstellingen, oefeningen) los van de oefeningenbibliotheek.
import type { Schets } from './schets'

export const SOORTEN = {
  tactiek: 'Tactiek',
  standaardsituatie: 'Standaardsituatie',
  opstelling: 'Opstelling',
  oefening: 'Oefening',
  andere: 'Andere',
} as const
export type Soort = keyof typeof SOORTEN
export const leesSoort = (v: unknown): Soort => (typeof v === 'string' && v in SOORTEN ? (v as Soort) : 'andere')

export type Tekening = {
  id: string
  titel: string
  soort: Soort
  omschrijving: string
  schets: Schets
  /** Gedeeld met de staf die de module mag zien; anders enkel voor de maker */
  gedeeld: boolean
  door: string
  gewijzigd: string
}

/** Wat de gebruiker mag doen; rechten uit de rol (B A W V) */
export type TekenRecht = { email: string; heeft: (h: 'B' | 'A' | 'W' | 'V' | 'E') => boolean }

const zelfde = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
export const isEigen = (t: Pick<Tekening, 'door'>, r: TekenRecht) => zelfde(t.door, r.email)

/** Eigen tekeningen altijd; die van anderen enkel als ze gedeeld zijn */
export const magZien = (t: Pick<Tekening, 'door' | 'gedeeld'>, r: TekenRecht) => r.heeft('B') && (isEigen(t, r) || t.gedeeld)
/** Eigen tekeningen met recht A of W; gedeelde tekeningen van anderen met recht W */
export const magWijzigen = (t: Pick<Tekening, 'door' | 'gedeeld'>, r: TekenRecht) =>
  isEigen(t, r) ? r.heeft('A') || r.heeft('W') : t.gedeeld && r.heeft('W')
/** Eigen tekeningen met recht A of W; die van anderen met recht V */
export const magVerwijderen = (t: Pick<Tekening, 'door' | 'gedeeld'>, r: TekenRecht) =>
  isEigen(t, r) ? r.heeft('A') || r.heeft('W') : t.gedeeld && r.heeft('V')

export type Filter = { wie: 'alle' | 'mijn' | 'gedeeld'; soort: Soort | ''; zoek: string }

/** Zichtbare tekeningen volgens de filter, laatst gewijzigd eerst */
export function filter(lijst: Tekening[], r: TekenRecht, f: Filter): Tekening[] {
  const zoek = f.zoek.trim().toLowerCase()
  return lijst
    .filter((t) => magZien(t, r))
    .filter((t) => f.wie === 'alle' || (f.wie === 'mijn' ? isEigen(t, r) : t.gedeeld))
    .filter((t) => !f.soort || t.soort === f.soort)
    .filter((t) => !zoek || `${t.titel} ${t.omschrijving}`.toLowerCase().includes(zoek))
    .sort((a, b) => b.gewijzigd.localeCompare(a.gewijzigd) || a.titel.localeCompare(b.titel))
}

/** Titel voor een kopie: "Kopie van X", of "X (2)" bij een tweede kopie */
export function kopieTitel(titel: string, bestaand: string[]): string {
  const basis = `Kopie van ${titel.replace(/^Kopie van /, '')}`
  if (!bestaand.includes(basis)) return basis
  let n = 2
  while (bestaand.includes(`${basis} (${n})`)) n++
  return `${basis} (${n})`
}
