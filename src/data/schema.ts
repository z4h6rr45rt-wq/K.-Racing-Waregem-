// Definitie van de gegevens van RAC ONE. Elke "lijst" is een JSON-bestand
// <naam>.json in de map Gegevens (of Medisch) in SharePoint. Elk item heeft
// id, Title en Created; de kolommen hieronder beschrijven de overige velden.
// Datums worden als tekst JJJJ-MM-DD bewaard (geen tijdzoneproblemen).

export type Kolomtype = 'tekst' | 'lang' | 'getal' | 'janee'
export type Site = 'hoofd' | 'medisch'

export type Lijstdefinitie = {
  naam: string
  site: Site
  omschrijving: string
  kolommen: Record<string, Kolomtype>
  /** Toegevoegd na de eerste inrichting: het bestand wordt aangemaakt bij het eerste gebruik */
  later?: boolean
}

export const LIJSTEN = {
  seizoenen: {
    naam: 'RO_Seizoenen',
    site: 'hoofd',
    omschrijving: 'Seizoenen (Title = naam, bv. 2026-2027)',
    kolommen: { Start: 'tekst', Einde: 'tekst', Status: 'tekst' },
  },
  leeftijden: {
    naam: 'RO_Leeftijden',
    site: 'hoofd',
    omschrijving: 'Leeftijdscategorieen (Title = code, bv. U12)',
    kolommen: { Naam: 'tekst', Volgorde: 'getal' },
  },
  teams: {
    naam: 'RO_Teams',
    site: 'hoofd',
    omschrijving: 'Teams en trainingsgroepen per seizoen (Title = naam)',
    kolommen: { SeizoenId: 'tekst', LeeftijdId: 'tekst', Soort: 'tekst', Niveau: 'tekst', Actief: 'janee' },
  },
  personen: {
    naam: 'RO_Personen',
    site: 'hoofd',
    omschrijving: 'Spelers en staf (Title = volledige naam)',
    kolommen: {
      Voornaam: 'tekst',
      Achternaam: 'tekst',
      Geboortedatum: 'tekst',
      Email: 'tekst',
      Telefoon: 'tekst',
      Gearchiveerd: 'janee',
      ImportId: 'tekst',
    },
  },
  spelerTeams: {
    naam: 'RO_SpelerTeams',
    site: 'hoofd',
    omschrijving: 'Teamhistoriek van spelers',
    kolommen: { PersoonId: 'tekst', TeamId: 'tekst', Van: 'tekst', Tot: 'tekst', Rugnummer: 'getal', ImportId: 'tekst' },
  },
  rollen: {
    naam: 'RO_Rollen',
    site: 'hoofd',
    omschrijving: 'Rollen en hun rechten (Title = naam)',
    kolommen: { Code: 'tekst', Rechten: 'lang', IsSuper: 'janee', Systeem: 'janee' },
  },
  gebruikerRollen: {
    naam: 'RO_GebruikerRollen',
    site: 'hoofd',
    omschrijving: 'Welke persoon welke rol heeft, met scope',
    kolommen: { PersoonId: 'tekst', RolId: 'tekst', TeamId: 'tekst', LeeftijdId: 'tekst', SeizoenId: 'tekst' },
  },
  modules: {
    naam: 'RO_Modules',
    site: 'hoofd',
    omschrijving: 'Modules en of ze actief zijn (Title = naam)',
    kolommen: { Code: 'tekst', Nummer: 'getal', Fase: 'getal', Actief: 'janee' },
  },
  beschikbaarheid: {
    naam: 'RO_Beschikbaarheid',
    site: 'hoofd',
    omschrijving: 'Afgeleide beschikbaarheid (zonder diagnose), beheerd door het medisch team',
    kolommen: { PersoonId: 'tekst', Status: 'tekst', Tot: 'tekst' },
  },
  imports: {
    naam: 'RO_Imports',
    site: 'hoofd',
    omschrijving: 'Imports met voorbeeld en terugdraaien (Title = bestandsnaam)',
    kolommen: { Status: 'tekst', Aantal: 'getal', Rijen: 'lang' },
  },
  audit: {
    naam: 'RO_Auditlog',
    site: 'hoofd',
    omschrijving: 'Wie wat wanneer deed (Title = actie)',
    kolommen: { Lijst: 'tekst', ItemId: 'tekst', Door: 'tekst', Details: 'lang' },
  },
  blessures: {
    naam: 'RO_Blessures',
    site: 'medisch',
    omschrijving: 'MEDISCH: enkel voor het medisch team (Title = omschrijving)',
    kolommen: { PersoonId: 'tekst', Start: 'tekst', VerwachtHerstel: 'tekst', Status: 'tekst' },
  },
  activiteiten: {
    naam: 'RO_Activiteiten',
    site: 'hoofd',
    omschrijving: 'Planning: trainingen, wedstrijden en activiteiten (Title = titel)',
    kolommen: {
      Soort: 'tekst',
      Datum: 'tekst',
      Start: 'tekst',
      Einde: 'tekst',
      TeamIds: 'tekst', // komma-gescheiden; leeg = clubbreed
      Locatie: 'tekst',
      Tegenstander: 'tekst',
      ThuisUit: 'tekst',
      Status: 'tekst',
      Notitie: 'lang',
      ReeksId: 'tekst',
      Door: 'tekst',
    },
    later: true,
  },
  terreinen: {
    naam: 'RO_Terreinen',
    site: 'hoofd',
    omschrijving: 'Terreinen en zalen voor de planning (Title = naam)',
    kolommen: { Actief: 'janee' },
    later: true,
  },
  oefeningen: {
    naam: 'RO_Oefeningen',
    site: 'hoofd',
    omschrijving: 'Trainingsbibliotheek: oefeningen met schets (Title = titel)',
    kolommen: {
      Categorie: 'tekst',
      Leeftijden: 'tekst', // komma-gescheiden codes; leeg = alle
      Duur: 'getal',
      Spelers: 'tekst',
      Materiaal: 'tekst',
      Doel: 'tekst',
      Beschrijving: 'lang',
      Coaching: 'lang',
      Schets: 'lang', // JSON
      Status: 'tekst', // concept | goedgekeurd
      Door: 'tekst',
    },
    later: true,
  },
  trainingsplannen: {
    naam: 'RO_Trainingsplannen',
    site: 'hoofd',
    omschrijving: 'Voorbereiding per training uit de planning (Title = thema)',
    kolommen: { ActiviteitId: 'tekst', Doel: 'lang', Blokken: 'lang', Evaluatie: 'lang', Door: 'tekst', LeerdoelIds: 'lang' },
    later: true,
  },
  aanwezigheden: {
    naam: 'RO_Aanwezigheden',
    site: 'hoofd',
    omschrijving: 'Aanwezigheden per training (Statussen = JSON persoonId -> status)',
    kolommen: { ActiviteitId: 'tekst', Statussen: 'lang' },
    later: true,
  },
  leerdoelen: {
    naam: 'RO_Leerdoelen',
    site: 'hoofd',
    omschrijving: 'Leerlijnen: leerdoelen met niveau per leeftijd (Title = leerdoel, Niveaus = JSON code -> a|i|b)',
    kolommen: {
      Thema: 'tekst',
      Omschrijving: 'lang',
      Niveaus: 'lang',
      Volgorde: 'getal',
      Onderdeel: 'tekst',
      Subthema: 'tekst',
      Spelfasen: 'lang',
      Principes: 'lang',
      Bron: 'tekst',
    },
    later: true,
  },
  jaarplannen: {
    naam: 'RO_Jaarplannen',
    site: 'hoofd',
    omschrijving: 'Jaarplan per leeftijdscategorie en seizoen (Periodes = JSON)',
    kolommen: { SeizoenId: 'tekst', LeeftijdId: 'tekst', Periodes: 'lang', Door: 'tekst' },
    later: true,
  },
  wedstrijden: {
    naam: 'RO_Wedstrijden',
    site: 'hoofd',
    omschrijving: 'Wedstrijdfiche per wedstrijd uit de planning: selectie, opstelling, verloop en verslag',
    kolommen: {
      ActiviteitId: 'tekst',
      Spelvorm: 'tekst',
      Formatie: 'tekst',
      Speelduur: 'getal',
      Selectie: 'lang', // JSON lijst persoonIds
      Opstelling: 'lang', // JSON positie -> persoonId
      Kapitein: 'tekst',
      Gebeurtenissen: 'lang', // JSON
      Minuten: 'lang', // JSON correcties persoonId -> minuten
      Verslag: 'lang',
      Status: 'tekst', // voorbereiding | gespeeld
      Door: 'tekst',
    },
    later: true,
  },
} satisfies Record<string, Lijstdefinitie>

export type LijstSleutel = keyof typeof LIJSTEN

// Een item zoals de app het ziet: id + velden (Title en eigen kolommen)
export type Item = { id: string; Title?: string; Created?: string; [veld: string]: unknown }
