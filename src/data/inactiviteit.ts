// Automatisch afmelden na een tijd zonder gebruik (belangrijk op gedeelde toestellen).
// Zuivere functie, getest in inactiviteit.test.ts.

export const WAARSCHUWING_MS = 60_000

export type Toestand = 'actief' | 'waarschuwing' | 'afmelden'

/** limietMinuten 0 = nooit automatisch afmelden */
export function toestand(stilMs: number, limietMinuten: number): Toestand {
  if (!limietMinuten || limietMinuten <= 0) return 'actief'
  const limiet = limietMinuten * 60_000
  if (stilMs >= limiet) return 'afmelden'
  if (stilMs >= limiet - Math.min(WAARSCHUWING_MS, limiet / 2)) return 'waarschuwing'
  return 'actief'
}
