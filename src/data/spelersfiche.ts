// Volledige spelersfiche in Spelersbeheer. Enkel voornaam en achternaam zijn verplicht:
// alle andere velden zijn optioneel (zo weinig mogelijk persoonsgegevens tot de DPIA rond is).
// Nieuwe kolommen van RO_Personen: oude items hebben ze niet, dus alles leest met een standaardwaarde.
import { LEEG_PARCOURS, leesGetal, leesParcours, seizoenNaam, type ExterneSpeler, type Parcours } from './scouting'

export type SpelersFiche = {
  geslacht: '' | 'jongen' | 'meisje'
  nationaliteit: string
  woonplaats: string
  adres: string
  postcode: string
  lidnummer: string // aansluitingsnummer bij de voetbalbond
  positie: string
  positie2: string
  positie3: string
  voet: '' | 'links' | 'rechts' | 'beide'
  contactNaam: string
  contactRelatie: string
  contactTelefoon: string
  contactEmail: string
  contact2Naam: string
  contact2Relatie: string
  contact2Telefoon: string
  contact2Email: string
  toestemming: string // datum waarop speler/ouders toestemming gaven
  schoolNaam: string
  schoolGemeente: string
  onderwijsvorm: string
  leerjaar: string
  richting: string
  lengte: number | null // cm
  gewicht: number | null // kg
  parcours: Parcours[]
  notitie: string
}

export const LEGE_SPELERSFICHE: SpelersFiche = {
  geslacht: '', nationaliteit: '', woonplaats: '', adres: '', postcode: '', lidnummer: '',
  positie: '', positie2: '', positie3: '', voet: '',
  contactNaam: '', contactRelatie: '', contactTelefoon: '', contactEmail: '',
  contact2Naam: '', contact2Relatie: '', contact2Telefoon: '', contact2Email: '', toestemming: '',
  schoolNaam: '', schoolGemeente: '', onderwijsvorm: '', leerjaar: '', richting: '',
  lengte: null, gewicht: null, parcours: [], notitie: '',
}

/** Tekstvelden met hun kolomnaam in RO_Personen */
export const FICHE_TEKSTKOLOMMEN = {
  nationaliteit: 'Nationaliteit', woonplaats: 'Woonplaats', adres: 'Adres', postcode: 'Postcode', lidnummer: 'Lidnummer',
  positie: 'Positie', positie2: 'Positie2', positie3: 'Positie3',
  contactNaam: 'ContactNaam', contactRelatie: 'ContactRelatie', contactTelefoon: 'ContactTelefoon', contactEmail: 'ContactEmail',
  contact2Naam: 'Contact2Naam', contact2Relatie: 'Contact2Relatie', contact2Telefoon: 'Contact2Telefoon', contact2Email: 'Contact2Email',
  toestemming: 'Toestemming', schoolNaam: 'SchoolNaam', schoolGemeente: 'SchoolGemeente', onderwijsvorm: 'Onderwijsvorm',
  leerjaar: 'Leerjaar', richting: 'Richting', notitie: 'Notitie',
} as const satisfies Partial<Record<keyof SpelersFiche, string>>

type TekstVeld = keyof typeof FICHE_TEKSTKOLOMMEN

const tekst = (v: unknown) => (typeof v === 'string' ? v : v === null || v === undefined ? '' : String(v))

/** Fiche uit een item van RO_Personen; ontbrekende kolommen worden leeg */
export function leesFiche(i: Record<string, unknown>): SpelersFiche {
  const f: SpelersFiche = { ...LEGE_SPELERSFICHE }
  for (const [veld, kolom] of Object.entries(FICHE_TEKSTKOLOMMEN) as [TekstVeld, string][]) f[veld] = tekst(i[kolom])
  const g = tekst(i.Geslacht)
  f.geslacht = g === 'jongen' || g === 'meisje' ? g : ''
  const v = tekst(i.Voet)
  f.voet = v === 'links' || v === 'rechts' || v === 'beide' ? v : ''
  f.lengte = leesGetal(i.Lengte)
  f.gewicht = leesGetal(i.Gewicht)
  f.parcours = leesParcours(i.Parcours)
  return f
}

/** Velden om op te slaan in RO_Personen; tekst wordt bijgeknipt */
export function ficheNaarVelden(f: SpelersFiche): Record<string, string | number | null> {
  const uit: Record<string, string | number | null> = {}
  for (const [veld, kolom] of Object.entries(FICHE_TEKSTKOLOMMEN) as [TekstVeld, string][]) uit[kolom] = f[veld].trim()
  uit.Geslacht = f.geslacht
  uit.Voet = f.voet
  uit.Lengte = f.lengte
  uit.Gewicht = f.gewicht
  uit.Parcours = JSON.stringify(leesParcours(f.parcours))
  return uit
}

/** Bij aansluiting vanuit scouting: wat al op de scoutingfiche staat, gaat mee */
export function ficheUitScouting(sp: ExterneSpeler): SpelersFiche {
  // De contactgegevens van mama of papa gaan altijd mee (er is geen datumveld meer voor de toestemming).
  // Adres en school konden vroeger enkel met een toestemmingsdatum ingevuld worden: die blijven aan die datum gekoppeld.
  const contact = /^\d{4}-\d{2}-\d{2}$/.test(sp.toestemming)
  return {
    ...LEGE_SPELERSFICHE,
    geslacht: sp.geslacht, nationaliteit: sp.nationaliteit, woonplaats: sp.woonplaats,
    positie: sp.positie, positie2: sp.positie2, positie3: sp.positie3, voet: sp.voet,
    lengte: sp.lengte, gewicht: sp.gewicht, parcours: sp.parcours,
    contactNaam: sp.contactNaam, contactRelatie: sp.contactRelatie, contactTelefoon: sp.contactTelefoon, contactEmail: sp.contactEmail,
    ...(contact
      ? {
          toestemming: sp.toestemming, adres: sp.adres, postcode: sp.postcode,
          schoolNaam: sp.schoolNaam, schoolGemeente: sp.schoolGemeente, onderwijsvorm: sp.onderwijsvorm, leerjaar: sp.leerjaar, richting: sp.richting,
        }
      : {}),
  }
}

/** Aantal ingevulde velden (voor een korte samenvatting) */
export function ingevuld(f: SpelersFiche): number {
  return Object.values(f).filter((v) => (Array.isArray(v) ? v.length > 0 : v !== null && v !== '')).length
}

export const RELATIES = ['moeder', 'vader', 'speler zelf', 'andere'] as const
export const ONDERWIJSVORMEN = ['lager onderwijs', 'ASO', 'TSO', 'BSO', 'KSO', 'buitengewoon onderwijs', 'hoger onderwijs'] as const
export const CATEGORIEEN = ['U6', 'U7', 'U8', 'U9', 'U10', 'U11', 'U12', 'U13', 'U14', 'U15', 'U16', 'U17', 'U18', 'U19', 'U21', 'U23', 'A'] as const

/** Seizoenen van het parcours in de fiche: de drie seizoenen voor dit seizoen, plus wat al ingevuld is */
export function parcoursSeizoenen(f: Pick<SpelersFiche, 'parcours'>, startjaar: number): string[] {
  const vast = [1, 2, 3].map((n) => seizoenNaam(startjaar - n))
  return [...new Set([...vast, ...f.parcours.map((p) => p.seizoen)])].sort((a, b) => b.localeCompare(a))
}

export const PARCOURS_VELDEN = ['club', 'competitie', 'categorie', 'trainer', 'coordinator'] as const

/** Velden die niet meer in het formulier staan, maar wel bewaard blijven */
export const VERBORGEN_TEKSTVELDEN = [
  'adres', 'postcode', 'contactRelatie', 'toestemming', 'contact2Naam', 'contact2Relatie', 'contact2Telefoon', 'contact2Email',
  'schoolNaam', 'schoolGemeente', 'onderwijsvorm', 'leerjaar', 'richting',
] as const satisfies readonly TekstVeld[]

/**
 * Naam en waarde van de velden die niet meer zichtbaar zijn in het formulier (adres, school,
 * tweede contact, lengte, gewicht, sportief parcours). Ze gaan als verborgen velden mee,
 * zodat opslaan wat eerder ingevuld werd nooit wist.
 */
export function verborgenVelden(f: SpelersFiche, seizoenen: string[]): [string, string][] {
  return [
    ...VERBORGEN_TEKSTVELDEN.map((k): [string, string] => [k, f[k]]),
    ['lengte', f.lengte === null ? '' : String(f.lengte)],
    ['gewicht', f.gewicht === null ? '' : String(f.gewicht)],
    ...seizoenen.flatMap((seizoen) => {
      const p = f.parcours.find((x) => x.seizoen === seizoen)
      return PARCOURS_VELDEN.map((k): [string, string] => [`parcours|${seizoen}|${k}`, String(p?.[k] ?? '')])
    }),
  ]
}

/**
 * Fiche uit de velden van een formulier. `v(naam)` geeft de waarde van een veld:
 * tekstvelden onder hun eigen naam, parcours als `parcours|<seizoen>|<veld>`.
 */
export function ficheUitFormulier(v: (naam: string) => string, seizoenen: string[]): SpelersFiche {
  const f: SpelersFiche = { ...LEGE_SPELERSFICHE }
  for (const veld of Object.keys(FICHE_TEKSTKOLOMMEN) as TekstVeld[]) f[veld] = v(veld).trim()
  const g = v('geslacht')
  f.geslacht = g === 'jongen' || g === 'meisje' ? g : ''
  const voet = v('voet')
  f.voet = voet === 'links' || voet === 'rechts' || voet === 'beide' ? voet : ''
  f.lengte = leesGetal(v('lengte'))
  f.gewicht = leesGetal(v('gewicht'))
  f.parcours = leesParcours(
    seizoenen.map((seizoen) => ({ ...LEEG_PARCOURS, seizoen, ...Object.fromEntries(PARCOURS_VELDEN.map((k) => [k, v(`parcours|${seizoen}|${k}`).trim()])) })),
  )
  return f
}

/** Controle op wat ingevuld werd; geeft een foutmelding of null */
export function ficheFout(f: SpelersFiche): string | null {
  if (f.toestemming && !/^\d{4}-\d{2}-\d{2}$/.test(f.toestemming)) return 'Geef een geldige datum voor de toestemming, of laat ze leeg.'
  for (const e of [f.contactEmail, f.contact2Email]) if (e && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return `Het e-mailadres ${e} lijkt niet juist.`
  if (f.lengte !== null && (f.lengte < 50 || f.lengte > 230)) return 'Geef de lengte in centimeter (bv. 152), of laat ze leeg.'
  if (f.gewicht !== null && (f.gewicht < 10 || f.gewicht > 150)) return 'Geef het gewicht in kilogram (bv. 41), of laat het leeg.'
  return null
}
