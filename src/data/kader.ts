// Afsprakenkader van de sportieve werking: per leeftijd (spelvorm, training, wedstrijd, opvolging,
// accent, opbouw van de training) en clubbrede afspraken. De inhoud komt van de club via een
// Excel-import: niets ervan staat in de code (publieke repository).
import { kolommen, kopNaam, leeftijdCodes, vindKop } from './jaarplanWeken'
import { leesOpbouw, standaardOpbouw, type Opbouw } from './training'

export type KaderLeeftijd = {
  titel: string
  spelvorm: string
  training: string
  wedstrijd: string
  opvolging: string
  accent: string
  opbouw: Opbouw | '' // leeg = standaard volgens de leeftijd
  groepen: number | null // aantal groepen in de carrousel
  wissel: number | null // minuten per oefenvorm voor de groepen wisselen
}
export type Afspraak = { thema: string; punt: string }
export type Kader = KaderLeeftijd & { id: string; leeftijdId: string; afspraken: Afspraak[] }

const tekst = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim())
const getal = (v: unknown) => {
  const n = Number(String(v ?? '').replace(',', '.').trim() || NaN)
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null
}

/** Opbouw uit een cel: "carrousel" of "per onderdeel"; leeg of onbekend = standaard */
export function opbouwUitTekst(v: unknown): Opbouw | '' {
  const t = kopNaam(v)
  if (t.startsWith('carrousel')) return 'carrousel'
  if (t.includes('onderde')) return 'onderdelen'
  return leesOpbouw(t)
}

export function leesAfspraken(v: unknown): Afspraak[] {
  try {
    const x: unknown = typeof v === 'string' && v ? JSON.parse(v) : v
    if (!Array.isArray(x)) return []
    return x
      .filter((a): a is Record<string, unknown> => !!a && typeof a === 'object')
      .map((a) => ({ thema: tekst(a.thema), punt: tekst(a.punt) }))
      .filter((a) => a.punt)
  } catch {
    return []
  }
}

/** Afspraken gegroepeerd per thema, in de volgorde van het bestand */
export function perThema(afspraken: Afspraak[]): { thema: string; punten: string[] }[] {
  const uit: { thema: string; punten: string[] }[] = []
  for (const a of afspraken) {
    const g = uit.find((x) => x.thema === a.thema)
    if (g) g.punten.push(a.punt)
    else uit.push({ thema: a.thema, punten: [a.punt] })
  }
  return uit
}

/** Opbouw van de training: uit het kader van de leeftijd, anders de standaard (carrousel U6 tot U13) */
export const opbouwVoor = (kader: Pick<KaderLeeftijd, 'opbouw'> | null | undefined, code: string): Opbouw => kader?.opbouw || standaardOpbouw(code)

/** Korte uitleg van de carrousel, bv. "2 groepen, wissel na 15 min" */
export function carrouselTekst(k: Pick<KaderLeeftijd, 'groepen' | 'wissel'> | null | undefined): string {
  if (!k) return ''
  return [k.groepen ? `${k.groepen} groepen` : '', k.wissel ? `wissel na ${k.wissel} min` : ''].filter(Boolean).join(', ')
}

type Blad = { sheet: string; data: unknown[][] }
export type KaderImport = { perCode: Map<string, KaderLeeftijd>; afspraken: Afspraak[]; fouten: string[]; waarschuwingen: string[] }

/**
 * Leest het afsprakenkader uit Excel. Tabbladen (naam vrij, herkend aan de kolommen):
 * - Per leeftijd: Leeftijd, Titel, Spelvorm, Training, Wedstrijd, Spelersopvolging, Accent, Opbouw, Groepen, Wissel
 *   (een leeftijd als U8-U9 geldt voor beide)
 * - Afspraken: Thema, Afspraak (één rij per punt)
 */
export function leesKaderImport(bladen: Blad[]): KaderImport {
  const perCode = new Map<string, KaderLeeftijd>()
  const afspraken: Afspraak[] = []
  const fouten: string[] = []
  const waarschuwingen: string[] = []
  for (const b of bladen) {
    const rijen = b.data
    const kl = vindKop(rijen, ['leeftijd', 'spelvorm'])
    if (kl >= 0) {
      const k = kolommen(rijen[kl], {
        leeftijd: ['leeftijd'], titel: ['titel'], spelvorm: ['spelvorm'], training: ['training'], wedstrijd: ['wedstrijd'],
        opvolging: ['spelersopvolging', 'opvolging'], accent: ['accent'], opbouw: ['opbouw'], groepen: ['groepen'], wissel: ['wissel'],
      })
      const c = (r: unknown[], x: keyof typeof k) => (k[x] === undefined ? '' : r[k[x]!])
      for (const [i, r] of rijen.slice(kl + 1).entries()) {
        if (!r.some((x) => tekst(x))) continue
        const codes = leeftijdCodes(c(r, 'leeftijd'))
        if (!codes.length) {
          waarschuwingen.push(`${b.sheet}, rij ${kl + i + 2}: geen leeftijd herkend (bv. U10 of U8-U9).`)
          continue
        }
        const ruweOpbouw = tekst(c(r, 'opbouw'))
        const opbouw = opbouwUitTekst(ruweOpbouw)
        if (ruweOpbouw && !opbouw) waarschuwingen.push(`${b.sheet}, rij ${kl + i + 2}: opbouw "${ruweOpbouw}" niet herkend (carrousel of per onderdeel).`)
        const kader: KaderLeeftijd = {
          titel: tekst(c(r, 'titel')), spelvorm: tekst(c(r, 'spelvorm')), training: tekst(c(r, 'training')), wedstrijd: tekst(c(r, 'wedstrijd')),
          opvolging: tekst(c(r, 'opvolging')), accent: tekst(c(r, 'accent')), opbouw, groepen: getal(c(r, 'groepen')), wissel: getal(c(r, 'wissel')),
        }
        for (const code of codes) {
          if (perCode.has(code)) waarschuwingen.push(`${code} staat meer dan één keer in het bestand: de laatste rij telt.`)
          perCode.set(code, kader)
        }
      }
      continue
    }
    const ka = vindKop(rijen, ['thema', 'afspraak'])
    if (ka >= 0) {
      const k = kolommen(rijen[ka], { thema: ['thema'], punt: ['afspraak'] })
      let thema = ''
      for (const r of rijen.slice(ka + 1)) {
        thema = tekst(r[k.thema!]) || thema // lege themacel: zelfde thema als de rij erboven
        const punt = tekst(r[k.punt!])
        if (punt) afspraken.push({ thema, punt })
      }
    }
  }
  if (!perCode.size && !afspraken.length) fouten.push('Geen tabblad met de kolommen Leeftijd en Spelvorm, of Thema en Afspraak, gevonden.')
  return { perCode, afspraken, fouten, waarschuwingen }
}
