// Spelersprofiel (Excel van de club) inlezen als evaluatieformulier met zelfscore.
// Opbouw van het blad: titelregels, dan blokken in hoofdletters (bv. VOETBALINTELLIGENTIE),
// tussenkoppen met de kolommen "Speler" en "Coach", en daaronder één uitspraak per rij.
// De inhoud komt enkel uit het bestand: de code bevat geen tekst van de club.
// Regels met de naam van een speler of een periode worden overgeslagen (geen persoonsgegevens importeren).

import type { Criterium, Doelgroep, Rubriek } from './evaluaties'

/** Blokken van het profiel en de rubriek waarin ze komen */
const BLOKKEN: Record<string, { naam: string; rubriek: Rubriek; keeper?: Rubriek }> = {
  VOETBALINTELLIGENTIE: { naam: 'Voetbalintelligentie', rubriek: 'inzicht' },
  'FUNCTIONELE TECHNIEK': { naam: 'Functionele techniek', rubriek: 'techniek', keeper: 'keeper' },
  ATLETISME: { naam: 'Atletisme', rubriek: 'fysiek' },
  VOETBALPERSOONLIJKHEID: { naam: 'Voetbalpersoonlijkheid', rubriek: 'mentaal' },
}

export type Profiel = {
  naam: string
  positie: string
  doelgroep: Doelgroep
  criteria: Criterium[]
  fouten: string[]
}

const tekst = (v: unknown) => (v === null || v === undefined ? '' : String(v)).replace(/\s+/g, ' ').trim()
const isKeeper = (positie: string) => /doelman|keeper|doelvrouw/i.test(positie)
const hoofdletterEerst = (t: string) => (t ? t[0].toUpperCase() + t.slice(1).toLowerCase() : t)

/** Positie uit "KERNKWALITEITEN : X", anders de bladnaam */
function positieVan(rijen: unknown[][], blad: string): string {
  for (const r of rijen.slice(0, 6)) {
    const m = /KERNKWALITEITEN\s*:\s*(.+)/i.exec(tekst(r?.[0]))
    if (m && m[1].trim()) return hoofdletterEerst(m[1].trim())
  }
  return tekst(blad)
}

export function leesSpelersprofiel(rijen: unknown[][], blad = ''): Profiel {
  const positie = positieVan(rijen, blad) || 'Onbekende positie'
  const keeper = isKeeper(positie) || isKeeper(blad)
  const criteria: Criterium[] = []
  let blok: (typeof BLOKKEN)[string] | null = null
  let fase = ''
  for (const r of rijen) {
    const a = tekst(r?.[0])
    if (!a) continue
    const kop = tekst(r?.[1]).toLowerCase() === 'speler' || tekst(r?.[2]).toLowerCase() === 'coach'
    const b = BLOKKEN[a.toUpperCase()]
    if (b && a === a.toUpperCase()) {
      blok = b
      fase = ''
      continue
    }
    if (kop) {
      fase = a
      continue
    }
    // Titelregels en invulregels (naam speler, periode) overslaan
    if (!blok || /^(personal development|kernkwaliteiten|naam speler|periode)\b/i.test(a)) continue
    criteria.push({
      id: `p${criteria.length + 1}`,
      rubriek: keeper && blok.keeper ? blok.keeper : blok.rubriek,
      titel: a,
      uitleg: fase ? `${blok.naam} · ${fase}` : blok.naam,
    })
  }
  const fouten = criteria.length ? [] : ['Geen uitspraken gevonden. Verwacht: blokken zoals VOETBALINTELLIGENTIE met daaronder één uitspraak per rij.']
  return { naam: `Spelersprofiel ${positie.toLowerCase()}`, positie, doelgroep: keeper ? 'keepers' : 'veldspelers', criteria, fouten }
}

/**
 * Bij opnieuw importeren: criteria met dezelfde titel houden hun code, zodat de vergelijking met
 * vroegere evaluaties blijft kloppen. Nieuwe criteria krijgen een code die nog niet gebruikt is.
 */
export function codesBehouden(nieuw: Criterium[], oud: Criterium[]): Criterium[] {
  const perTitel = new Map(oud.map((c) => [c.titel.toLowerCase(), c.id]))
  const gebruikt = new Set<string>()
  const eerst = nieuw.map((c) => {
    const id = perTitel.get(c.titel.toLowerCase())
    if (id && !gebruikt.has(id)) {
      gebruikt.add(id)
      return { ...c, id }
    }
    return { ...c, id: '' }
  })
  const alle = new Set([...oud.map((c) => c.id), ...gebruikt])
  let n = 1
  return eerst.map((c) => {
    if (c.id) return c
    while (alle.has(`p${n}`)) n++
    alle.add(`p${n}`)
    return { ...c, id: `p${n}` }
  })
}
