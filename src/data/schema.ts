// Definitie van de gegevens van RAC ONE. Elke "lijst" is een JSON-bestand
// <naam>.json in de map Gegevens (of Medisch) in SharePoint. Elk item heeft
// id, Title en Created; de kolommen hieronder beschrijven de overige velden.
// Datums worden als tekst JJJJ-MM-DD bewaard (geen tijdzoneproblemen).

export type Kolomtype = 'tekst' | 'lang' | 'getal' | 'janee'
// hoofd = map Gegevens (alle staf), medisch = enkel het medisch team, sportief = scouting en rekrutering,
// financieel = bedragen van de vergoedingen (enkel wie ze beheert)
export type Site = 'hoofd' | 'medisch' | 'sportief' | 'financieel'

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
    kolommen: { SeizoenId: 'tekst', LeeftijdId: 'tekst', Soort: 'tekst', Niveau: 'tekst', Actief: 'janee', Volgorde: 'getal' },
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
      ClubSinds: 'tekst', // trainersfiche: datum waarop het staflid bij de club begon (ontbreekt = onbekend)
      // Spelersfiche (alles optioneel; zie spelersfiche.ts)
      Geslacht: 'tekst',
      Nationaliteit: 'tekst',
      Woonplaats: 'tekst',
      Adres: 'tekst',
      Postcode: 'tekst',
      Lidnummer: 'tekst',
      Positie: 'tekst',
      Positie2: 'tekst',
      Positie3: 'tekst',
      Voet: 'tekst',
      ContactNaam: 'tekst',
      ContactRelatie: 'tekst',
      ContactTelefoon: 'tekst',
      ContactEmail: 'tekst',
      Contact2Naam: 'tekst',
      Contact2Relatie: 'tekst',
      Contact2Telefoon: 'tekst',
      Contact2Email: 'tekst',
      Toestemming: 'tekst',
      SchoolNaam: 'tekst',
      SchoolGemeente: 'tekst',
      Onderwijsvorm: 'tekst',
      Leerjaar: 'tekst',
      Richting: 'tekst',
      Lengte: 'getal',
      Gewicht: 'getal',
      Parcours: 'tekst',
      Notitie: 'tekst',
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
    kolommen: { Code: 'tekst', Rechten: 'lang', IsSuper: 'janee', Systeem: 'janee', Functie: 'tekst' }, // Functie later toegevoegd: team | club | geen | leeg = standaard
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
    omschrijving: 'Afgeleide beschikbaarheid (zonder diagnose), beheerd door het medisch team. Beperking = functioneel (wat mag wel/niet), voor de trainer',
    kolommen: { PersoonId: 'tekst', Status: 'tekst', Tot: 'tekst', Beperking: 'tekst' },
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
  auditMedisch: {
    naam: 'RO_Auditlog',
    site: 'medisch',
    omschrijving: 'Auditlog van de medische gegevens: blijft in de afgeschermde map Medisch',
    kolommen: { Lijst: 'tekst', ItemId: 'tekst', Door: 'tekst', Details: 'lang' },
    later: true,
  },
  auditSportief: {
    naam: 'RO_Auditlog',
    site: 'sportief',
    omschrijving: 'Auditlog van scouting en rekrutering: blijft in de afgeschermde map Sportief',
    kolommen: { Lijst: 'tekst', ItemId: 'tekst', Door: 'tekst', Details: 'lang' },
    later: true,
  },
  auditFinancieel: {
    naam: 'RO_Auditlog',
    site: 'financieel',
    omschrijving: 'Auditlog van de vergoedingen: blijft in de afgeschermde map Financieel',
    kolommen: { Lijst: 'tekst', ItemId: 'tekst', Door: 'tekst', Details: 'lang' },
    later: true,
  },
  blessures: {
    naam: 'RO_Blessures',
    site: 'medisch',
    omschrijving: 'MEDISCH: enkel voor het medisch team (Title = omschrijving; Fasen, Notities en Documenten = JSON; documenten zijn links naar de map Medisch)',
    kolommen: {
      PersoonId: 'tekst', Start: 'tekst', VerwachtHerstel: 'tekst', Status: 'tekst', Soort: 'tekst', Context: 'tekst', Lichaamsdeel: 'tekst',
      Fase: 'getal', Fasen: 'lang', Beperking: 'tekst', Hersteld: 'tekst', Notities: 'lang', Documenten: 'lang',
    },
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
      ExternId: 'tekst', // later toegevoegd: wedstrijdnummer of UID uit een geïmporteerde speelkalender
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
      Foto: 'lang', // foto van een tekening op papier (verkleinde JPEG als data-URL); ontbreekt = geen
      Video: 'tekst', // filmpje: sleutel van een filmpje dat enkel op het toestel staat (lokaal:...); ontbreekt = geen
    },
    later: true,
  },
  trainingsplannen: {
    naam: 'RO_Trainingsplannen',
    site: 'hoofd',
    omschrijving: 'Voorbereiding per training uit de planning (Title = thema)',
    kolommen: { ActiviteitId: 'tekst', Doel: 'lang', Blokken: 'lang', Evaluatie: 'lang', Door: 'tekst', LeerdoelIds: 'lang', Opbouw: 'tekst', Delen: 'lang' },
    later: true,
  },
  aanwezigheden: {
    naam: 'RO_Aanwezigheden',
    site: 'hoofd',
    omschrijving: 'Aanwezigheden per training of wedstrijd (Statussen = JSON spelerId -> status; Staf = JSON persoonId -> leider | aanwezig, voor de vergoedingen)',
    kolommen: { ActiviteitId: 'tekst', Statussen: 'lang', Staf: 'lang' },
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
  afsprakenkader: {
    naam: 'RO_Afsprakenkader',
    site: 'hoofd',
    omschrijving: 'Afsprakenkader van de sportieve werking: één item per leeftijd (LeeftijdId), plus één item zonder leeftijd met de clubbrede afspraken (Afspraken = JSON)',
    kolommen: {
      LeeftijdId: 'tekst',
      Spelvorm: 'tekst',
      Training: 'lang',
      Wedstrijd: 'lang',
      Opvolging: 'lang',
      Accent: 'lang',
      Opbouw: 'tekst',
      Groepen: 'getal',
      Wissel: 'getal',
      Afspraken: 'lang',
    },
    later: true,
  },
  jaarplannen: {
    naam: 'RO_Jaarplannen',
    site: 'hoofd',
    omschrijving: 'Jaarplan per leeftijdscategorie en seizoen (Periodes, Weken, Doelen en Rustweken = JSON; Start = maandag van week 1)',
    kolommen: { SeizoenId: 'tekst', LeeftijdId: 'tekst', Periodes: 'lang', Door: 'tekst', Weken: 'lang', Start: 'tekst', Rustweken: 'lang', Doelen: 'lang' },
    later: true,
  },
  wedstrijdfiches: {
    naam: 'RO_Wedstrijdfiches',
    site: 'hoofd',
    omschrijving: 'Wedstrijdfiche per wedstrijd uit de planning: selectie, opstelling, gebeurtenissen, uitslag en verslag (JSON-velden)',
    kolommen: {
      ActiviteitId: 'tekst',
      Selectie: 'lang',
      Afwezig: 'lang',
      Formatie: 'tekst',
      Opstelling: 'lang',
      Gebeurtenissen: 'lang',
      ScoreVoor: 'getal',
      ScoreTegen: 'getal',
      Duur: 'getal',
      Verslag: 'lang',
      Door: 'tekst',
    },
    later: true,
  },
  evaluatieformulieren: {
    naam: 'RO_Evaluatieformulieren',
    site: 'hoofd',
    omschrijving: 'Evaluatieformulieren met criteria en schaal (Title = naam)',
    kolommen: {
      Leeftijden: 'tekst', // komma-gescheiden codes; leeg = alle
      Doelgroep: 'tekst', // alle | veldspelers | keepers
      Schaal: 'lang', // JSON { max, labels }
      Criteria: 'lang', // JSON [{ id, rubriek, titel, uitleg, categorie?, invulveld? (score | tekst; leeg = beide), verplicht? }]
      Categorieen: 'lang', // JSON [naam, ...]: eigen categorieën in volgorde; ontbreekt = per rubriek
      Nvt: 'janee', // n.v.t. mag gekozen worden; ontbreekt = nee
      Actief: 'janee',
      Door: 'tekst',
      Zelfscore: 'janee', // ook een score van de speler zelf (ontbreekt = nee)
      Voor: 'tekst', // spelers | trainers (ontbreekt = spelers)
    },
    later: true,
  },
  evaluaties: {
    naam: 'RO_Evaluaties',
    site: 'hoofd',
    omschrijving: 'Evaluaties van spelers (Title = periode): scores, sterktes, werkpunten en status',
    kolommen: {
      PersoonId: 'tekst',
      TeamId: 'tekst',
      FormulierId: 'tekst',
      Datum: 'tekst',
      Scores: 'lang', // JSON criteriumId -> score
      Opmerkingen: 'lang', // JSON criteriumId -> tekst
      Nvt: 'lang', // JSON [criteriumId]: n.v.t. gekozen; ontbreekt = geen
      Sterktes: 'lang',
      Werkpunten: 'lang',
      Status: 'tekst', // concept | ingediend | goedgekeurd | gepubliceerd
      Door: 'tekst',
      GoedgekeurdDoor: 'tekst',
      Feedback: 'lang',
      Zelfscores: 'lang', // JSON criteriumId -> score van de speler zelf (ontbreekt = geen)
      MomentId: 'tekst', // evaluatiemoment (ontbreekt = geen)
    },
    later: true,
  },
  iops: {
    naam: 'RO_IOP',
    site: 'hoofd',
    omschrijving: 'POP/PAP (persoonlijk ontwikkelingsplan / persoonlijk actieplan) per speler en seizoen (Doelen en Opvolging = JSON)',
    kolommen: {
      PersoonId: 'tekst',
      TeamId: 'tekst',
      SeizoenId: 'tekst',
      Doelen: 'lang',
      Opvolging: 'lang',
      Afspraken: 'lang',
      Besproken: 'tekst',
      Status: 'tekst', // actief | afgerond
      Door: 'tekst',
    },
    later: true,
  },
  tests: {
    naam: 'RO_Tests',
    site: 'hoofd',
    omschrijving: 'Testcatalogus voor fysieke testing (Title = naam)',
    kolommen: { Categorie: 'tekst', Eenheid: 'tekst', HogerBeter: 'janee', Pogingen: 'getal', Telt: 'tekst', Decimalen: 'getal', Uitleg: 'lang', Actief: 'janee' },
    later: true,
  },
  testmomenten: {
    naam: 'RO_Testmomenten',
    site: 'hoofd',
    omschrijving: 'Testmomenten per team met de resultaten per poging (Resultaten = JSON persoonId -> testId -> pogingen)',
    kolommen: { Datum: 'tekst', TeamId: 'tekst', TestIds: 'tekst', Resultaten: 'lang', Notitie: 'lang', Door: 'tekst' },
    later: true,
  },
  belasting: {
    naam: 'RO_Belasting',
    site: 'hoofd',
    omschrijving: 'Trainingsbelasting: sessie-RPE per speler (Waarden = JSON persoonId -> RPE 0-10)',
    kolommen: { TeamId: 'tekst', Datum: 'tekst', Duur: 'getal', ActiviteitId: 'tekst', Waarden: 'lang', Door: 'tekst' },
    later: true,
  },
  scoutspelers: {
    naam: 'RO_ScoutingSpelers',
    site: 'sportief',
    omschrijving: 'Spelerfiches van externe spelers (Title = naam): sportieve info, contact, adres en school enkel met datum van toestemming, parcours per seizoen (Parcours = JSON), fase en tijdlijn (Tijdlijn = JSON). Geen foto of gezondheidsinfo (geen blessures)',
    kolommen: {
      Geboortejaar: 'getal', Club: 'tekst', Positie: 'tekst', Voet: 'tekst', Status: 'tekst', Notitie: 'lang', Door: 'tekst', Aangemaakt: 'tekst',
      Geslacht: 'tekst', Geboortedatum: 'tekst', Woonplaats: 'tekst', Niveau: 'tekst', Positie2: 'tekst', Bron: 'tekst', DoelTeamId: 'tekst',
      ContactNaam: 'tekst', ContactRelatie: 'tekst', ContactTelefoon: 'tekst', ContactEmail: 'tekst', Toestemming: 'tekst',
      Nationaliteit: 'tekst', Adres: 'tekst', Postcode: 'tekst', Parcours: 'lang', WedstrijdenElite: 'getal', WedstrijdenInterprov: 'getal', SelectiesNationaal: 'getal', SelectiesProvinciaal: 'getal',
      Positie3: 'tekst', SchoolNaam: 'tekst', SchoolGemeente: 'tekst', Onderwijsvorm: 'tekst', Leerjaar: 'tekst', Richting: 'tekst', Lengte: 'getal', Gewicht: 'getal', Vma: 'getal',
      BronInfo: 'lang', ClubContact: 'tekst', NooitAangesloten: 'janee',
      Fase: 'tekst', Stand: 'lang', VolgendeActie: 'tekst', VolgendeDatum: 'tekst', Verantwoordelijke: 'tekst', Tijdlijn: 'lang', Reden: 'lang', PersoonId: 'tekst', Gewijzigd: 'tekst',
    },
    later: true,
  },
  scoutopdrachten: {
    naam: 'RO_Scoutingopdrachten',
    site: 'sportief',
    omschrijving: 'Scoutingopdrachten: welke scout gaat welke wedstrijd bekijken (SpelerIds = komma-gescheiden)',
    kolommen: { Datum: 'tekst', Plaats: 'tekst', Leeftijd: 'tekst', Scout: 'tekst', SpelerIds: 'tekst', Uitleg: 'lang', Status: 'tekst', Door: 'tekst' },
    later: true,
  },
  video: {
    naam: 'RO_Video',
    site: 'hoofd',
    omschrijving: 'Opnames (de beelden zelf blijven bij VEO): link, aftrap en momenten (Momenten = JSON; tijden in seconden)',
    kolommen: { ActiviteitId: 'tekst', TeamId: 'tekst', Datum: 'tekst', Url: 'tekst', Aftrap: 'getal', TweedeHelft: 'getal', Momenten: 'lang', Door: 'tekst' },
    later: true,
  },
  evenementen: {
    naam: 'RO_Evenementen',
    site: 'hoofd',
    omschrijving: 'Evenementen en clubactiviteiten (Title = titel; Soort tornooi|eetfestijn|kamp|feest|andere; Status concept|gepland|afgelopen|geannuleerd; Organisator = e-mail)',
    kolommen: { Soort: 'tekst', Datum: 'tekst', Einddatum: 'tekst', Start: 'tekst', Einde: 'tekst', Locatie: 'tekst', Omschrijving: 'lang', Status: 'tekst', Organisator: 'tekst', ActiviteitId: 'tekst', Door: 'tekst' },
    later: true,
  },
  evenementTaken: {
    naam: 'RO_EvenementTaken',
    site: 'hoofd',
    omschrijving: 'Draaiboek: taken per evenement (Title = taak; Fase Voorbereiding|Op de dag|Na afloop; Verantwoordelijke = e-mail, leeg = nog op te nemen; Status open|bezig|klaar)',
    kolommen: { EvenementId: 'tekst', Fase: 'tekst', Deadline: 'tekst', Verantwoordelijke: 'tekst', Status: 'tekst', Notitie: 'lang' },
    later: true,
  },
  finInstellingen: {
    naam: 'RO_FinInstellingen',
    site: 'hoofd',
    omschrijving: 'Vergoedingen: afsluitdag van de maand en het aantal dagen voor de herinnering (een item; zichtbaar voor de trainers)',
    kolommen: { Afsluitdag: 'getal', HerinneringDagen: 'getal' },
    later: true,
  },
  prestaties: {
    naam: 'RO_Prestaties',
    site: 'hoofd',
    omschrijving: 'Prestaties van trainers voor de vergoeding (Trainer = e-mail; Soort training|wedstrijd|andere; ActiviteitId leeg = niet uit de planning). Geen bedragen.',
    kolommen: { Trainer: 'tekst', Datum: 'tekst', Soort: 'tekst', ActiviteitId: 'tekst', TeamId: 'tekst', Omschrijving: 'tekst', Gemeld: 'tekst', Door: 'tekst' },
    later: true,
  },
  maandafsluitingen: {
    naam: 'RO_Maandafsluitingen',
    site: 'hoofd',
    omschrijving: 'Afgesloten maanden (Title = JJJJ-MM): de prestaties liggen dan vast. Geen bedragen.',
    kolommen: { Op: 'tekst', Door: 'tekst' },
    later: true,
  },
  tarieven: {
    naam: 'RO_Tarieven',
    site: 'financieel',
    omschrijving: 'Bedrag per prestatie per trainer (Trainer = e-mail; euro)',
    kolommen: { Trainer: 'tekst', Training: 'getal', Wedstrijd: 'getal', Andere: 'getal', Notitie: 'lang' },
    later: true,
  },
  afrekeningen: {
    naam: 'RO_Afrekeningen',
    site: 'financieel',
    omschrijving: 'Afrekening per trainer per afgesloten maand (aantallen, berekend bedrag, correctie met reden, totaal; euro)',
    kolommen: { Maand: 'tekst', Trainer: 'tekst', Training: 'getal', Wedstrijd: 'getal', Andere: 'getal', Bedrag: 'getal', Correctie: 'getal', Reden: 'lang', Totaal: 'getal' },
    later: true,
  },
  materiaal: {
    naam: 'RO_Materiaal',
    site: 'hoofd',
    omschrijving: 'Clubmateriaal (Title = naam; Aantal = totaal bruikbaar; Minimum = signaal als er minder beschikbaar is)',
    kolommen: { Categorie: 'tekst', Aantal: 'getal', Minimum: 'getal', Locatie: 'tekst', Notitie: 'lang' },
    later: true,
  },
  materiaalUitleningen: {
    naam: 'RO_MateriaalUitleningen',
    site: 'hoofd',
    omschrijving: 'Materiaal in bruikleen bij een team of iemand anders (TerugOp leeg = nog in bruikleen; Terug = aantal teruggebracht)',
    kolommen: { MateriaalId: 'tekst', TeamId: 'tekst', Aan: 'tekst', Aantal: 'getal', Van: 'tekst', TerugOp: 'tekst', Terug: 'getal', Notitie: 'lang', Door: 'tekst' },
    later: true,
  },
  defecten: {
    naam: 'RO_Defecten',
    site: 'hoofd',
    omschrijving: 'Gemelde defecten aan terreinen, gebouwen en materiaal (Plaats; Status open|in behandeling|opgelost; Melder = e-mail)',
    kolommen: { Plaats: 'tekst', Locatie: 'tekst', Omschrijving: 'lang', Dringend: 'janee', Status: 'tekst', Melder: 'tekst', Gemeld: 'tekst', Opgelost: 'tekst', Oplossing: 'lang' },
    later: true,
  },
  materiaalAanvragen: {
    naam: 'RO_MateriaalAanvragen',
    site: 'hoofd',
    omschrijving: 'Aanvragen voor materiaal (Title = wat; MateriaalId leeg = iets nieuws; Status aangevraagd|goedgekeurd|geweigerd|geleverd)',
    kolommen: { MateriaalId: 'tekst', Aantal: 'getal', TeamId: 'tekst', Reden: 'lang', Tegen: 'tekst', Status: 'tekst', Aanvrager: 'tekst', Datum: 'tekst', Antwoord: 'lang' },
    later: true,
  },
  onderhoud: {
    naam: 'RO_Onderhoud',
    site: 'hoofd',
    omschrijving: 'Terugkerend onderhoud en controles (Om + Eenheid dagen|weken|maanden; Historiek = JSON van uitvoeringen)',
    kolommen: { Locatie: 'tekst', Om: 'getal', Eenheid: 'tekst', Volgende: 'tekst', Verantwoordelijke: 'tekst', Notitie: 'lang', Historiek: 'lang' },
    later: true,
  },
  trainerKeuzes: {
    naam: 'RO_TrainerKeuzes',
    site: 'sportief',
    omschrijving: "Trainersontwikkeling: lijsten die de club zelf opstelt (Soort diploma|aandachtspunt; Title = naam)",
    kolommen: { Soort: 'tekst', Omschrijving: 'lang', Actief: 'janee', Volgorde: 'getal' },
    later: true,
  },
  trainerDiplomas: {
    naam: 'RO_TrainerDiplomas',
    site: 'sportief',
    omschrijving: "Behaalde diploma's per trainer (Trainer = e-mail; DiplomaId = RO_TrainerKeuzes)",
    kolommen: { Trainer: 'tekst', DiplomaId: 'tekst', Behaald: 'tekst', GeldigTot: 'tekst', Notitie: 'lang', Door: 'tekst' },
    later: true,
  },
  trainerBijscholingen: {
    naam: 'RO_TrainerBijscholingen',
    site: 'sportief',
    omschrijving: 'Gevolgde bijscholingen per trainer (Title = naam; Trainer = e-mail; Uren)',
    kolommen: { Trainer: 'tekst', Datum: 'tekst', Uren: 'getal', Organisator: 'tekst', Notitie: 'lang', Door: 'tekst' },
    later: true,
  },
  trainingsbezoeken: {
    naam: 'RO_Trainingsbezoeken',
    site: 'sportief',
    omschrijving: 'Trainingsbezoeken met feedback (Trainer en Bezoeker = e-mail; Punten = JSON per aandachtspunt; Gedeeld = zichtbaar voor de trainer)',
    kolommen: { Trainer: 'tekst', Bezoeker: 'tekst', Datum: 'tekst', TeamId: 'tekst', Punten: 'lang', Algemeen: 'lang', Gedeeld: 'janee', Reactie: 'lang', ReactieOp: 'tekst' },
    later: true,
  },
  tekeningen: {
    naam: 'RO_Tekeningen',
    site: 'hoofd',
    omschrijving: 'Tekentool: tekeningen en animaties (Title = titel; Schets = JSON; Soort tactiek|standaardsituatie|opstelling|oefening|andere; Gedeeld = zichtbaar voor de staf)',
    kolommen: { Soort: 'tekst', Omschrijving: 'lang', Schets: 'lang', Gedeeld: 'janee', Door: 'tekst', Gewijzigd: 'tekst' },
    later: true,
  },
  formulieren: {
    naam: 'RO_Formulieren',
    site: 'hoofd',
    omschrijving: 'Formulieren en enquêtes voor de staf (Title = titel; Soort enquete|formulier; Vragen en Doelgroep = JSON; Status concept|open|gesloten)',
    kolommen: { Uitleg: 'lang', Soort: 'tekst', Vragen: 'lang', Doelgroep: 'lang', Status: 'tekst', Tot: 'tekst', Door: 'tekst' },
    later: true,
  },
  inzendingen: {
    naam: 'RO_Inzendingen',
    site: 'hoofd',
    omschrijving: 'Ingevulde formulieren (Title = e-mail; Antwoorden = JSON per vraag-id; Status nieuw|in behandeling|afgehandeld)',
    kolommen: { FormulierId: 'tekst', Email: 'tekst', Ingediend: 'tekst', Antwoorden: 'lang', Status: 'tekst', Notitie: 'lang' },
    later: true,
  },
  mededelingen: {
    naam: 'RO_Mededelingen',
    site: 'hoofd',
    omschrijving: 'Mededelingen voor de staf (Title = titel; Doelgroep = JSON {iedereen, teams, rollen}; Belangrijk = lezen bevestigen; Versie gaat omhoog bij een inhoudelijke wijziging)',
    kolommen: { Tekst: 'lang', Doelgroep: 'lang', Belangrijk: 'janee', Vastgepind: 'janee', Datum: 'tekst', Tot: 'tekst', Versie: 'getal', Door: 'tekst' },
    later: true,
  },
  gelezen: {
    naam: 'RO_Gelezen',
    site: 'hoofd',
    omschrijving: 'Leesbevestigingen van mededelingen (Title = e-mail; één item per persoon en versie)',
    kolommen: { MededelingId: 'tekst', Email: 'tekst', Versie: 'getal', Op: 'tekst' },
    later: true,
  },
  rekruteringsstappen: {
    naam: 'RO_Rekruteringsstappen',
    site: 'hoofd',
    omschrijving: 'Stappen van de rekruteringspijplijn (Title = naam; Richting inkomend|uitgaand; Soort open|gewonnen|verloren; Akkoord = coördinator moet eerst goedkeuren)',
    kolommen: { Volgorde: 'getal', Richting: 'tekst', Soort: 'tekst', Akkoord: 'janee' },
    later: true,
  },
  rekrutering: {
    naam: 'RO_Rekrutering',
    site: 'sportief',
    omschrijving: 'Rekruterings- en transferdossiers (Title = naam; Acties = JSON). Contactgegevens enkel met toestemming',
    kolommen: {
      Richting: 'tekst', ScoutSpelerId: 'tekst', PersoonId: 'tekst', Geboortejaar: 'getal', Club: 'tekst', Positie: 'tekst', Doelseizoen: 'tekst', Leeftijd: 'tekst',
      StapId: 'tekst', Verantwoordelijke: 'tekst', ContactNaam: 'tekst', ContactTelefoon: 'tekst', ContactEmail: 'tekst', Toestemming: 'tekst',
      Akkoord: 'tekst', AkkoordDoor: 'tekst', Acties: 'lang', VolgendeActie: 'tekst', VolgendeDatum: 'tekst', Reden: 'lang', Gewijzigd: 'tekst', Door: 'tekst',
    },
    later: true,
  },
  testtrainingen: {
    naam: 'RO_Testtrainingen',
    site: 'hoofd',
    omschrijving: 'Testtrainingen van externe spelers (Title = naam speler). In Gegevens zodat de trainers ze zien: enkel naam, geboortejaar, positie en club, geen contact. Trainers = komma-gescheiden e-mails',
    kolommen: {
      SpelerId: 'tekst', Geboortejaar: 'getal', Positie: 'tekst', Club: 'tekst', Soort: 'tekst', Datum: 'tekst', Start: 'tekst', TeamId: 'tekst', ActiviteitId: 'tekst',
      Plaats: 'tekst', Trainers: 'tekst', Status: 'tekst', Notitie: 'lang', Door: 'tekst',
    },
    later: true,
  },
  testfeedback: {
    naam: 'RO_Testfeedback',
    site: 'hoofd',
    omschrijving: 'Feedback van de trainers na een testtraining (Scores = JSON rubriek -> 1-4). Lezen in de app: TVJO, hoofdscout en de trainer zelf',
    kolommen: { TestId: 'tekst', SpelerId: 'tekst', Door: 'tekst', Op: 'tekst', Scores: 'lang', Advies: 'tekst', Sterktes: 'lang', Werkpunten: 'lang', Opmerking: 'lang' },
    later: true,
  },
  scoutverslagen: {
    naam: 'RO_Scoutingverslagen',
    site: 'sportief',
    omschrijving: 'Scoutingverslagen per externe speler (Scores = JSON rubriek -> 1-4)',
    kolommen: { SpelerId: 'tekst', OpdrachtId: 'tekst', Datum: 'tekst', Context: 'tekst', Scores: 'lang', Sterktes: 'lang', Werkpunten: 'lang', Advies: 'tekst', Door: 'tekst' },
    later: true,
  },
  trainerevalTemplate: {
    naam: 'RO_TrainersevaluatieTemplate',
    site: 'hoofd',
    omschrijving: 'Template van de trainersevaluatie (Soort = schaal | competentie | tekstblok | spelvorm | werking; Title = naam; Invuller = evaluator | trainer bij een tekstblok); wijzigingen gelden enkel voor nieuwe evaluaties',
    kolommen: {
      Soort: 'tekst', Nummer: 'getal', Omschrijving: 'lang', Criteria: 'lang', Niveaus: 'lang', Diploma: 'tekst', AccentInhoud: 'lang', AccentWedstrijd: 'lang',
      Leeftijden: 'tekst', Actief: 'janee', Volgorde: 'getal', Invuller: 'tekst',
    },
    later: true,
  },
  trainerevalEvaluatoren: {
    naam: 'RO_TrainersevaluatieEvaluatoren',
    site: 'hoofd',
    omschrijving: 'Welke evaluator welke trainers evalueert (EvaluatorId = persoon; TrainerIds = komma-gescheiden personen)',
    kolommen: { EvaluatorId: 'tekst', TrainerIds: 'tekst', Door: 'tekst' },
    later: true,
  },
  sjablonen: {
    naam: 'RO_Sjablonen',
    site: 'hoofd',
    omschrijving: 'Word-sjablonen van de club om evaluaties in te vullen (Title = naam; Doel = trainersevaluatie | spelersevaluatie; FormulierId = enkel voor dat evaluatieformulier, leeg = alle; Bestand = .docx als data-URL)',
    kolommen: { Doel: 'tekst', FormulierId: 'tekst', Bestandsnaam: 'tekst', Bestand: 'lang', Actief: 'janee', Door: 'tekst' },
    later: true,
  },
  trainerEvaluaties: {
    naam: 'RO_Trainersevaluaties',
    site: 'hoofd',
    omschrijving: 'Trainersevaluaties (Title = omschrijving): momentopname van het template, scores (zelf en evaluator), observaties, werkpunten (max. 3), opvolging, akkoorden en log (JSON)',
    kolommen: {
      TrainerId: 'tekst', TeamId: 'tekst', EvaluatorId: 'tekst', SeizoenId: 'tekst', Moment: 'tekst', Gespreksdatum: 'tekst', Status: 'tekst', Spelvorm: 'lang',
      BehaaldDiploma: 'tekst', Competenties: 'lang', Schaal: 'lang', Scores: 'lang', Observaties: 'lang', Sterktes: 'lang', Werkpunten: 'lang', Opvolging: 'lang',
      AkkoordTrainer: 'tekst', AkkoordEvaluator: 'tekst', Log: 'lang', Gearchiveerd: 'janee', Door: 'tekst', ZonderZelf: 'janee', Tekstblokken: 'lang', Teksten: 'lang',
    },
    later: true,
  },
  stafEvaluaties: {
    naam: 'RO_StafEvaluaties',
    site: 'hoofd',
    omschrijving: 'Evaluaties van trainers door de club (Soort = trainer) en zelfevaluaties van trainers (Soort = zelf); Title = periode; Status = concept | gedeeld',
    kolommen: {
      Soort: 'tekst', PersoonId: 'tekst', TeamId: 'tekst', FormulierId: 'tekst', Datum: 'tekst', Scores: 'lang', Opmerkingen: 'lang',
      Sterktes: 'lang', Werkpunten: 'lang', Status: 'tekst', Door: 'tekst', Gedeeld: 'tekst',
    },
    later: true,
  },
  evaluatiemomenten: {
    naam: 'RO_Evaluatiemomenten',
    site: 'hoofd',
    omschrijving: 'Evaluatierondes van de club (Title = naam; Van = start; Tot = deadline; Leeftijden = komma-gescheiden codes, leeg = alle)',
    kolommen: { SeizoenId: 'tekst', Van: 'tekst', Tot: 'tekst', Leeftijden: 'tekst', Door: 'tekst' },
    later: true,
  },
  huiswerk: {
    naam: 'RO_Huiswerk',
    site: 'hoofd',
    omschrijving: 'Huiswerkopdrachten voor spelers (Title = titel; Spelers = komma-gescheiden persoon-id\'s, leeg = heel het team; Deadline JJJJ-MM-DD)',
    kolommen: { Uitleg: 'lang', TeamId: 'tekst', Spelers: 'tekst', Van: 'tekst', Deadline: 'tekst', Voorbeeld: 'tekst', Door: 'tekst' },
    later: true,
  },
  huiswerkInzendingen: {
    naam: 'RO_Huiswerk_Inzendingen',
    site: 'hoofd',
    omschrijving: 'Filmpjes bij huiswerk (Video = sleutel van het filmpje; Sterren 1-5 van de trainer; Gedeeld = trainer laat het team het filmpje zien)',
    kolommen: {
      OpdrachtId: 'tekst', PersoonId: 'tekst', Video: 'tekst', Op: 'tekst', Door: 'tekst', Opmerking: 'lang',
      Sterren: 'getal', Feedback: 'lang', BeoordeeldDoor: 'tekst', BeoordeeldOp: 'tekst', Gedeeld: 'janee',
    },
    later: true,
  },
  tornooien: {
    naam: 'RO_Tornooien',
    site: 'hoofd',
    omschrijving: 'Tornooien (Title = naam): eigen (de club organiseert, opgemaakt in Tournify via PSD) of extern (onze teams nemen deel)',
    kolommen: { Soort: 'tekst', Organisator: 'tekst', Locatie: 'tekst', Leeftijden: 'tekst', Link: 'tekst', Notitie: 'lang', Door: 'tekst', Gewijzigd: 'tekst' },
    later: true,
  },
  tornooiEdities: {
    naam: 'RO_TornooiEdities',
    site: 'hoofd',
    omschrijving: 'Edities van een tornooi (Title = naam): data, status, deelnemende teams (TeamIds = komma-gescheiden), inschrijving, publieke link en beheerlink (bv. Tournify), evaluatie; Planning = JSON "teamId|datum" -> activiteit',
    kolommen: {
      TornooiId: 'tekst', Van: 'tekst', Tot: 'tekst', Status: 'tekst', TeamIds: 'tekst', InschrijvenTot: 'tekst', Kost: 'tekst', Link: 'tekst', BeheerLink: 'tekst',
      Notitie: 'lang', Evaluatie: 'lang', Planning: 'lang', Door: 'tekst', Gewijzigd: 'tekst',
    },
    later: true,
  },
  scoutcontacten: {
    naam: 'RO_ScoutingContacten',
    site: 'sportief',
    omschrijving: 'Externe contacten voor scouting (Title = club): wie bij welke club, functie, gsm, e-mail, vrije notitie en laatste contact',
    kolommen: { Naam: 'tekst', Functie: 'tekst', Telefoon: 'tekst', Email: 'tekst', Notitie: 'lang', LaatsteContact: 'tekst', Door: 'tekst', Gewijzigd: 'tekst' },
    later: true,
  },
  profielfotos: {
    naam: 'RO_Profielfotos',
    site: 'hoofd',
    omschrijving: 'Profielfoto per persoon (Foto = kleine JPEG als data-URL). Apart van de personen, zodat die lijst licht blijft. Enkel met toestemming (beeldrecht)',
    kolommen: { PersoonId: 'tekst', Foto: 'lang', Door: 'tekst' },
    later: true,
  },
  avatars: {
    naam: 'RO_Avatars',
    site: 'hoofd',
    omschrijving: 'Avatar van een speler (Avatar = JSON met de gekozen onderdelen)',
    kolommen: { PersoonId: 'tekst', Avatar: 'lang' },
    later: true,
  },
  iopSjablonen: {
    naam: 'RO_IOP_Templates',
    site: 'hoofd',
    omschrijving: 'Templates voor een nieuwe POP/PAP-fiche (Title = naam; Doelen = JSON met titel, rubriek, toelichting, acties, weken; LeeftijdId leeg = alle leeftijden). Geen spelersgegevens',
    kolommen: { Omschrijving: 'lang', LeeftijdId: 'tekst', Doelen: 'lang', Afspraken: 'lang', Door: 'tekst' },
    later: true,
  },
} satisfies Record<string, Lijstdefinitie>

export type LijstSleutel = keyof typeof LIJSTEN

// Een item zoals de app het ziet: id + velden (Title en eigen kolommen)
export type Item = { id: string; Title?: string; Created?: string; [veld: string]: unknown }
