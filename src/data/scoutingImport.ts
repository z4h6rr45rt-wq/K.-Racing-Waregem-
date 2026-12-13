// Spelerfiches voor scouting uit een Excel- of CSV-lijst: zuivere functies (getest in scoutingImport.test.ts).
// Kolommen worden op hun naam herkend; wat niet herkend wordt, wordt niet ingelezen.

import { leesDatum, normaal } from './kalenderImport'
import { POSITIES, leesGeboortejaar, mogelijkDubbel, type ExterneSpeler } from './scouting'

export type ScoutRij = {
  rij: number // regelnummer in het bestand (vanaf 1)
  naam: string
  geboortejaar: number | null
  geboortedatum: string
  geslacht: '' | 'jongen' | 'meisje'
  club: string
  niveau: string
  positie: string
  positie2: string
  voet: '' | 'links' | 'rechts' | 'beide'
  woonplaats: string
  nationaliteit: string
  lengte: number | null
  gewicht: number | null
  contactNaam: string
  contactTelefoon: string
  contactEmail: string
  notitie: string
  fout: string // reden waarom de rij niet ingelezen kan worden; leeg = in orde
}

const KOPPEN: Record<string, string[]> = {
  naam: ['naam', 'naam speler', 'speler', 'volledige naam', 'naam en voornaam', 'spelersnaam'],
  voornaam: ['voornaam', 'first name'],
  achternaam: ['achternaam', 'familienaam', 'last name'],
  geboortedatum: ['geboortedatum', 'geboortedag', 'date of birth', 'date de naissance'],
  geboortejaar: ['geboortejaar', 'jaar', 'bouwjaar', 'jaargang'],
  geslacht: ['geslacht', 'm v', 'jongen meisje'],
  club: ['club', 'huidige club', 'ploeg', 'team', 'clubnaam'],
  niveau: ['niveau', 'competitie', 'reeks', 'afdeling'],
  positie: ['positie', 'positie 1', 'hoofdpositie', 'plaats', 'positie1'],
  positie2: ['positie 2', 'tweede positie', 'positie2'],
  voet: ['voet', 'voorkeursvoet', 'sterke voet'],
  woonplaats: ['woonplaats', 'gemeente', 'woonplaats speler'],
  nationaliteit: ['nationaliteit'],
  lengte: ['lengte', 'lengte cm'],
  gewicht: ['gewicht', 'gewicht kg'],
  contactNaam: ['contact', 'naam ouder', 'ouder', 'contactpersoon', 'naam mama of papa'],
  contactTelefoon: ['telefoon', 'gsm', 'gsm ouder', 'telefoon ouder', 'gsm mama of papa', 'telefoonnummer'],
  contactEmail: ['e mail', 'email', 'e mailadres', 'emailadres', 'e mail ouder', 'e mailadres mama of papa'],
  notitie: ['notitie', 'opmerking', 'opmerkingen', 'info', 'commentaar', 'notities'],
}

/** Positie naar de lijst van de app; onbekende tekst blijft zoals hij is (telt in de shortlist als "andere") */
export function leesPositie(t: string): string {
  const n = normaal(t)
  if (!n) return ''
  const exact = POSITIES.find((p) => p === n)
  if (exact) return exact
  const syn: [RegExp, string][] = [
    [/^(doel|keeper|gk|dm$)/, 'doelman'],
    [/^(cv|centrale? verd|centrale? achter|libero)/, 'centrale verdediger'],
    [/^(flankverd|back|rechtsachter|linksachter|lb|rb|rv|lv)/, 'flankverdediger'],
    [/^(verdedigende mid|vm|6$|nr 6)/, 'verdedigende middenvelder'],
    [/^(aanvallende mid|am|10$|nr 10)/, 'aanvallende middenvelder'],
    [/^(cm|middenvelder|centrale mid|8$)/, 'centrale middenvelder'],
    [/^(flankaanv|vleugel|buitenspeler|rechtsbuiten|linksbuiten|lw|rw)/, 'flankaanvaller'],
    [/^(spits|aanvaller|st$|9$|centrale aanv)/, 'spits'],
  ]
  return syn.find(([r]) => r.test(n))?.[1] ?? t.trim()
}

const leesVoetTekst = (t: string): ScoutRij['voet'] => {
  const n = normaal(t)
  return /^(l|links|left)/.test(n) ? 'links' : /^(r|rechts|right)/.test(n) ? 'rechts' : /^(b|beide|both|2)/.test(n) ? 'beide' : ''
}
const leesGeslacht = (t: string): ScoutRij['geslacht'] => {
  const n = normaal(t)
  return /^(j|jongen|m|man|mannelijk|boy)/.test(n) ? 'jongen' : /^(meisje|v|vrouw|vrouwelijk|girl|f)/.test(n) ? 'meisje' : ''
}
const getal = (w: unknown, min: number, max: number): number | null => {
  const n = Number(String(w ?? '').replace(',', '.').replace(/[^\d.]/g, ''))
  return String(w ?? '').trim() && Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : null
}

/** Velden die een kolom kunnen krijgen, met hun naam voor het koppelen */
export const SCOUT_VELDEN: Record<string, string> = {
  naam: 'Naam (volledig)', voornaam: 'Voornaam', achternaam: 'Achternaam', geboortedatum: 'Geboortedatum', geboortejaar: 'Geboortejaar',
  geslacht: 'Geslacht', club: 'Club', niveau: 'Niveau', positie: 'Positie', positie2: 'Positie 2', voet: 'Voet', woonplaats: 'Woonplaats',
  nationaliteit: 'Nationaliteit', lengte: 'Lengte', gewicht: 'Gewicht', contactNaam: 'Contact (naam ouder)', contactTelefoon: 'GSM ouder',
  contactEmail: 'E-mail ouder', notitie: 'Opmerkingen',
}

/** Kolommen herkennen: eerst exacte namen, dan namen die met een gekende naam beginnen of hem bevatten */
export function zoekKolommen(kop: string[]): Record<string, number> {
  const n = kop.map((k) => normaal(k))
  const uit: Record<string, number> = {}
  const vrij = (j: number) => !!n[j] && !Object.values(uit).includes(j)
  const pas = (test: (k: string, x: string) => boolean) => {
    for (const [veld, namen] of Object.entries(KOPPEN)) {
      if (veld in uit) continue
      const i = n.findIndex((k, j) => vrij(j) && namen.some((x) => test(k, x)))
      if (i >= 0) uit[veld] = i
    }
  }
  pas((k, x) => k === x)
  pas((k, x) => x.length > 3 && k.startsWith(x + ' '))
  pas((k, x) => x.length > 4 && ` ${k} `.includes(` ${x} `))
  // "naam" zonder meer als het geen voornaam/achternaam is
  if (!('naam' in uit) && !('voornaam' in uit && 'achternaam' in uit)) {
    const i = n.findIndex((k, j) => vrij(j) && /\bnaam\b/.test(k) && !/(ouder|mama|papa|contact|club|school|trainer)/.test(k))
    if (i >= 0) uit.naam = i
  }
  return uit
}

export type Koppeling = { kop: number; kolommen: Record<string, number> }

/** Kopregel en kolommen zoeken in de eerste 30 regels */
export function raadKoppeling(data: unknown[][]): Koppeling | null {
  const kop = data.slice(0, 30).findIndex((r) => {
    const k = zoekKolommen(r.map((c) => String(c ?? '')))
    return 'naam' in k || ('voornaam' in k && 'achternaam' in k)
  })
  return kop < 0 ? null : { kop, kolommen: zoekKolommen(data[kop].map((c) => String(c ?? ''))) }
}

export function leesScoutLijst(data: unknown[][], koppeling?: Koppeling | null): { rijen: ScoutRij[]; herkend: Record<string, string>; fouten: string[] } {
  const kg = koppeling ?? raadKoppeling(data)
  if (!kg || !('naam' in kg.kolommen || 'voornaam' in kg.kolommen || 'achternaam' in kg.kolommen))
    return { rijen: [], herkend: {}, fouten: ['Geen kolom met de naam van de speler gevonden. Kies hieronder zelf de kopregel en de kolommen.'] }
  const kopIndex = kg.kop
  const k = kg.kolommen
  const kop = (data[kopIndex] ?? []).map((c) => String(c ?? '').trim())
  const herkend = Object.fromEntries(Object.entries(k).map(([veld, i]) => [veld, kop[i]]))
  const rijen: ScoutRij[] = []
  data.slice(kopIndex + 1).forEach((r, i) => {
    const cel = (veld: string) => (veld in k ? r[k[veld]] : '')
    const t = (veld: string) => (cel(veld) instanceof Date ? '' : String(cel(veld) ?? '').replace(/\s+/g, ' ').trim())
    const naam = t('naam') || [t('voornaam'), t('achternaam')].filter(Boolean).join(' ')
    if (!naam && !r.some((c) => String(c ?? '').trim())) return
    const geboortedatum = leesDatum(cel('geboortedatum'))
    const geboortejaar =
      leesGeboortejaar(t('geboortejaar')) ?? (geboortedatum ? leesGeboortejaar(geboortedatum.slice(0, 4)) : /^\d{4}$/.test(t('geboortedatum')) ? leesGeboortejaar(t('geboortedatum')) : null)
    const contactEmail = t('contactEmail').toLowerCase()
    const fout = !naam
      ? 'geen naam'
      : contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)
        ? `e-mailadres "${contactEmail}" klopt niet`
        : geboortedatum && geboortejaar && Number(geboortedatum.slice(0, 4)) !== geboortejaar
          ? 'geboortedatum en geboortejaar verschillen'
          : ''
    rijen.push({
      rij: kopIndex + i + 2,
      naam,
      geboortejaar,
      geboortedatum,
      geslacht: leesGeslacht(t('geslacht')),
      club: t('club'),
      niveau: t('niveau'),
      positie: leesPositie(t('positie')),
      positie2: leesPositie(t('positie2')),
      voet: leesVoetTekst(t('voet')),
      woonplaats: t('woonplaats'),
      nationaliteit: t('nationaliteit'),
      lengte: getal(cel('lengte'), 50, 230),
      gewicht: getal(cel('gewicht'), 10, 150),
      contactNaam: t('contactNaam'),
      contactTelefoon: t('contactTelefoon'),
      contactEmail,
      notitie: t('notitie'),
      fout,
    })
  })
  return { rijen, herkend, fouten: rijen.length ? [] : ['Geen spelers gevonden onder de kopregel.'] }
}

/** Per rij: bestaat de speler al (zelfde naam en geboortejaar), of staat hij twee keer in het bestand? */
export function dubbels(rijen: ScoutRij[], bestaand: ExterneSpeler[]): Map<number, string> {
  const uit = new Map<number, string>()
  const gezien: ScoutRij[] = []
  for (const r of rijen) {
    if (r.fout) continue
    const b = mogelijkDubbel(r, bestaand)
    if (b.length) uit.set(r.rij, 'staat al in scouting')
    else if (mogelijkDubbel(r, gezien.map((g) => ({ ...(g as unknown as ExterneSpeler) }))).length) uit.set(r.rij, 'staat twee keer in het bestand')
    gezien.push(r)
  }
  return uit
}
