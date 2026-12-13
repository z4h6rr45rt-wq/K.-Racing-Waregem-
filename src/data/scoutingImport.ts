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
  groep: string // titelregel in de lijst waaronder de speler staat (bv. een leeftijdsgroep)
  fout: string // reden waarom de rij niet ingelezen kan worden; leeg = in orde
  letOp: string[] // wat niet (helemaal) overgenomen werd; de rij wordt wel ingelezen
}

const KOPPEN: Record<string, string[]> = {
  naam: ['naam', 'naam speler', 'speler', 'volledige naam', 'naam en voornaam', 'spelersnaam'],
  voornaam: ['voornaam', 'first name'],
  achternaam: ['achternaam', 'familienaam', 'last name'],
  geboortedatum: ['geboortedatum', 'geboortedag', 'date of birth', 'date de naissance'],
  geboortejaar: ['geboortejaar', 'jaar', 'bouwjaar', 'jaargang', 'geb jaar', 'geboorte jaar'],
  geslacht: ['geslacht', 'm v', 'jongen meisje'],
  club: ['club', 'huidige club', 'ploeg', 'team', 'clubnaam'],
  niveau: ['niveau', 'competitie', 'reeks', 'afdeling'],
  positie: ['positie', 'positie 1', 'hoofdpositie', 'plaats', 'positie1'],
  positie2: ['positie 2', 'tweede positie', 'positie2'],
  voet: ['voet', 'voorkeursvoet', 'sterke voet'],
  woonplaats: ['woonplaats', 'gemeente', 'woonplaats speler', 'postcode gemeente', 'postcode en gemeente'],
  nationaliteit: ['nationaliteit'],
  lengte: ['lengte', 'lengte cm'],
  gewicht: ['gewicht', 'gewicht kg'],
  contactNaam: ['contact', 'naam ouder', 'ouder', 'contactpersoon', 'naam mama of papa'],
  contactTelefoon: ['telefoon', 'gsm', 'gsm nr', 'gsm nummer', 'gsm ouder', 'telefoon ouder', 'gsm mama of papa', 'telefoonnummer'],
  contactEmail: ['e mail', 'email', 'e mailadres', 'emailadres', 'e mail ouder', 'e mailadres mama of papa'],
  notitie: ['notitie', 'opmerking', 'opmerkingen', 'info', 'commentaar', 'notities'],
  score: ['score', 'beoordeling', 'quotering'],
  tip: ['scout tip', 'tip', 'getipt door', 'scout', 'bron'],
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
  contactEmail: 'E-mail ouder', notitie: 'Opmerkingen', score: 'Score (naar opmerkingen)', tip: 'Scout/tip (naar opmerkingen)',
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
  const gevuld = (r: unknown[]) => r.filter((c) => c !== null && c !== undefined && String(c).trim() !== '')
  const naamKop = normaal(kop[k.naam ?? k.voornaam ?? k.achternaam] ?? '')
  // kolommen zonder naam in de kopregel, rechts van de laatste kolom: gaan mee naar de opmerkingen
  const losseKolommen = Array.from({ length: Math.max(0, ...data.map((r) => r.length)) }, (_, j) => j).filter((j) => !kop[j] && !Object.values(k).includes(j))
  let groep = ''
  data.forEach((r, i) => {
    if (i === kopIndex) return
    const vol = gevuld(r)
    if (!vol.length) return
    // titelregel (één cel): geldt als groep voor de spelers eronder
    if (vol.length === 1 && typeof vol[0] === 'string') {
      groep = vol[0].replace(/\s+/g, ' ').trim().slice(0, 80)
      return
    }
    const cel = (veld: string) => (veld in k ? r[k[veld]] : '')
    const t = (veld: string) => (cel(veld) instanceof Date ? '' : String(cel(veld) ?? '').replace(/\s+/g, ' ').trim())
    // herhaalde kopregel (bv. per blok in de lijst)
    if (naamKop && normaal(t('naam') || t('voornaam') || t('achternaam')) === naamKop) return
    const naam = t('naam') || [t('voornaam'), t('achternaam')].filter(Boolean).join(' ')
    // lege sjabloonregel: geen naam, enkel een geboortejaar of -datum ingevuld
    const jaarKolommen = [k.geboortejaar, k.geboortedatum].filter((j) => j !== undefined)
    if (!naam && r.every((c, j) => c === null || c === undefined || String(c).trim() === '' || jaarKolommen.includes(j))) return
    const letOp: string[] = []
    const geboortedatum = leesDatum(cel('geboortedatum'))
    const jaarKolom = leesGeboortejaar(t('geboortejaar'))
    if (cel('geboortedatum') !== '' && cel('geboortedatum') !== null && !geboortedatum && !/^\d{4}$/.test(t('geboortedatum'))) letOp.push(`geboortedatum "${t('geboortedatum')}" niet herkend`)
    if (geboortedatum && jaarKolom && Number(geboortedatum.slice(0, 4)) !== jaarKolom) letOp.push(`geboortejaar ${jaarKolom} past niet bij de geboortedatum: jaar van de geboortedatum genomen`)
    const geboortejaar = (geboortedatum ? leesGeboortejaar(geboortedatum.slice(0, 4)) : null) ?? jaarKolom ?? (/^\d{4}$/.test(t('geboortedatum')) ? leesGeboortejaar(t('geboortedatum')) : null)
    let contactEmail = t('contactEmail').toLowerCase()
    const extra: string[] = []
    if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      letOp.push(`"${t('contactEmail')}" is geen e-mailadres: bij de opmerkingen gezet`)
      extra.push(`E-mail: ${t('contactEmail')}`)
      contactEmail = ''
    }
    if (t('score')) extra.push(`Score: ${t('score')}`)
    if (t('tip')) extra.push(`Scout/tip: ${t('tip')}`)
    for (const j of losseKolommen) {
      const w = r[j]
      if (w !== null && w !== undefined && String(w).trim()) extra.push(w instanceof Date ? leesDatum(w) : String(w).replace(/\s+/g, ' ').trim())
    }
    if (groep) extra.push(`Groep in de lijst: ${groep}`)
    rijen.push({
      rij: i + 1,
      naam,
      geboortejaar,
      geboortedatum,
      geslacht: leesGeslacht(t('geslacht')),
      club: t('club'),
      niveau: t('niveau'),
      positie: leesPositie(t('positie')),
      positie2: leesPositie(t('positie2')),
      voet: leesVoetTekst(t('voet')),
      woonplaats: leesGemeente(t('woonplaats')),
      nationaliteit: t('nationaliteit'),
      lengte: getal(cel('lengte'), 50, 230),
      gewicht: getal(cel('gewicht'), 10, 150),
      contactNaam: t('contactNaam'),
      contactTelefoon: leesTelefoon(cel('contactTelefoon')),
      contactEmail,
      notitie: [t('notitie'), ...extra].filter(Boolean).join('\n'),
      groep,
      fout: naam ? '' : 'geen naam',
      letOp,
    })
  })
  return { rijen, herkend, fouten: rijen.length ? [] : ['Geen spelers gevonden.'] }
}

/** "8790 Waregem" → "Waregem" (de postcode zelf wordt niet bewaard) */
export const leesGemeente = (t: string) => t.replace(/^\s*\d{4}\s*/, '').trim()

/** GSM-nummer: een getal uit Excel verliest de 0 vooraan; die komt terug */
export function leesTelefoon(w: unknown): string {
  const t = String(w ?? '').trim()
  if (!t) return ''
  const cijfers = t.replace(/\D/g, '')
  if (typeof w === 'number' || /^\d+$/.test(t)) return cijfers.length === 9 && cijfers[0] !== '0' ? `0${cijfers}` : cijfers
  return t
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
