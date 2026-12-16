# K. Racing Waregem: intern platform

**K. Racing Waregem** gebruikt RAC ONE als intern platform · *1 club, 1 DNA*.

Alleen de staf van de club kan aanmelden, met het Microsoft 365-account van de club. De gegevens staan als bestanden in de SharePoint-map van de club: site **RacingWaregem** → *Gedeelde documenten* → *Algemeen* → *Soccer app*. De app zelf is een statische website op **GitHub Pages**. Er is geen eigen server en geen aparte database.

> **Enkel fictieve gegevens** tot de DPIA, de verwerkersovereenkomsten en de toestemmingen in orde zijn.

## Stand: fase 1 (fundament)

| Onderdeel | Stand |
| --- | --- |
| Aanmelden met Microsoft 365 (enkel eigen club-tenant), MFA via Microsoft | klaar; nog niet getest met de echte tenant |
| Rollen met scope team/leeftijd/seizoen, 19 standaardrollen, rechtenmatrix aanpasbaar | klaar, getest |
| Administration Center: gebruikers, rollen en rechten, seizoenen en teams, modules, import, auditlog | klaar, getest (demo) |
| Spelersbeheer: lijst per team, dossier, teamhistoriek, beschikbaarheid | klaar, getest (demo) |
| **Medische opvolging** in een aparte, afgeschermde map: revalidatie in fasen (terugkeer naar spel), beperking voor de trainer zonder diagnose, verloop, documentlinks en cijfers voor preventie; trainers zien enkel beschikbaarheid en beperking | klaar, getest (demo) |
| Import CSV (vanuit Excel) met voorbeeld, controle en terugdraaien | klaar, getest |
| Eerste inrichting: mappen en bestanden aanmaken en startgegevens zetten met één knop | klaar, getest (demo) |
| **Planning en kalender** (fase 2): weekkalender en lijst, wekelijkse reeksen, terreinen, waarschuwing bij dubbel gebruik, export naar agenda (.ics) | klaar, getest (demo); staat standaard uit, aanzetten in Administration Center → Modules |
| **Trainingsmanagement** (fase 2): oefeningenbibliotheek met tekentool en animaties (afspelen, video, delen), voorbereiding per training, aanwezigheden, afdrukbare trainingsfiche | klaar, getest (demo); staat standaard uit, aanzetten in Administration Center → Modules |
| **Opleidingsplan en leerlijnen** (fase 2): leerlijn per thema en leeftijd, sportief jaarplan per leeftijd met een weekdashboard (Week 1, Week 2... met teamtactiek, fysiek en mentaal per week, Excel-import) en focus per periode, gekoppeld aan de trainingsfiche | opstart klaar, getest (demo); staat standaard uit, aanzetten in Administration Center → Modules |
| **Wedstrijdmanagement** (fase 3): wedstrijdfiche per wedstrijd met selectie, opstelling op het veld, uitslag, verloop (doelpunten, wissels, kaarten), verslag en speelminuten per speler over het seizoen | opstart klaar, getest (demo); staat standaard uit, aanzetten in Administration Center → Modules |
| **Evaluaties** (fase 3): spelers evalueren met clubformulieren (criteria per rubriek, eigen schaal), verloop concept → ingediend → goedgekeurd → gepubliceerd, vergelijking met de vorige evaluatie, formulieren beheren | opstart klaar, getest (demo); staat standaard uit, aanzetten in Administration Center → Modules |
| **POP/PAP** (fase 3): persoonlijk ontwikkelingsplan / persoonlijk actieplan per speler en seizoen met doelen (voorgesteld uit de laatste evaluatie), aanpak, deadline en status, opvolging en afspraken met speler en ouders | opstart klaar, getest (demo); staat standaard uit, aanzetten in Administration Center → Modules |
| **Performance en fysieke testing** (fase 4): testcatalogus, testmomenten per team met meerdere pogingen, progressie en rang binnen de eigen leeftijdsgroep, trainingsbelasting via sessie-RPE met signaal bij een sprong | opstart klaar, getest (demo); staat standaard uit, aanzetten in Administration Center → Modules |
| **Scouting en rekrutering** (fase 5): spelerfiche in één sjabloon, tijdlijn per speler in één oogopslag, 3 gratis testtrainingen (keeper 2x keeperstrainers + 1x groep), pop-up voor de trainers op de testdag, feedback binnen 24 uur naar TVJO en hoofdscout, rol hoofdscout, opdrachten en snelverslag, vertrekkende spelers | klaar, getest (demo); staat standaard uit, aanzetten in Administration Center → Modules |
| **Video en wedstrijdanalyse** (fase 5): opnames uit VEO koppelen aan wedstrijden en trainingen, momenten markeren met tag en spelers, doelpunten en kaarten uit de wedstrijdfiche overnemen, videomomenten in het spelersdossier | opstart klaar, getest (demo); staat standaard uit, aanzetten in Administration Center → Modules |
| **Communicatie** (fase 4): mededelingen voor de staf aan de hele staf, teams of rollen, leesbevestiging bij belangrijke mededelingen, herinnering via Outlook, ongelezen mededelingen op het dashboard | opstart klaar, getest (demo); staat standaard uit, aanzetten in Administration Center → Modules |
| **Formulieren en enquêtes** (fase 3): formulierenbouwer met sjablonen, enquêtes voor een doelgroep met einddatum en respons, doorlopende formulieren (incidentmelding, materiaalaanvraag) met opvolging, resultaten per vraag en export naar Excel | opstart klaar, getest (demo); staat standaard uit, aanzetten in Administration Center → Modules |
| GDPR-documenten (DPIA, register, overeenkomsten) | nog te doen door de club |

Eisen en status staan in [docs/eisenregister.csv](docs/eisenregister.csv). Het datamodel (welke bestanden en velden) staat in [src/data/schema.ts](src/data/schema.ts).

## Uw gegevens blijven bewaard bij updates

Een nieuwe versie van de app wijzigt of wist nooit wat u invoerde (Administration Center, spelers, teams, imports). Nieuwe startgegevens of standaardrechten gelden enkel voor een nieuwe inrichting; bij een bestaande installatie past u die zelf aan. De afspraken staan in `CLAUDE.md` en worden bewaakt door `src/data/bewaren.test.ts`.

In de proefomgeving staan de gegevens in de browser (localStorage) van de computer waarop u ze invoerde. Een update raakt ze niet, maar het wissen van de browsergegevens of de knop *Alles wissen en opnieuw beginnen* wel.

**Back-up (proefomgeving):** in *Administration Center → Back-up* downloadt de beheerder alle gegevens als één bestand (`racone-backup-JJJJ-MM-DD-UUMM.json`) en zet hij een back-up terug. Het Administration Center herinnert eraan als er nog geen back-up is of de laatste ouder is dan een week. Ook op het aanmeldscherm van de proefomgeving kan je een back-up terugzetten, bv. na het wissen van de browsergegevens of op een andere computer. Een bestand wordt eerst gecontroleerd (juiste app en omgeving, niet beschadigd, met personen); bij een fout verandert er niets. Bewaar de back-up veilig: ze bevat alles wat in de app staat. Vóór het terugzetten toont de app wanneer de back-up gemaakt is en hoeveel items ze bevat, naast het aantal items dat nu in de browser staat; zo zie je of je het juiste (nieuwste) bestand kiest. Is de opslagruimte van de browser te klein (bv. op een iPhone), dan meldt de app dat en verandert er niets. Met **Back-up vergelijken** kies je een back-up of `racone-gegevens.json` en zie je per lijst wat enkel in het bestand staat, wat enkel in de browser staat en wat anders is, zonder dat er iets verandert.

## Clubadministratie: spelers, medewerkers, seizoenen en teams

*Clubadministratie* in het menu bundelt drie tabbladen: **Spelers** (het vroegere Spelersbeheer), **Medewerkers** (de staf: vroeger *Gebruikers* in het Administration Center) en **Seizoenen en teams**. Spelersbeheer heeft geen eigen menu-item meer. Wie enkel spelers mag zien (bv. een trainer voor zijn team), ziet bij Clubadministratie enkel het tabblad Spelers. De rechten veranderen niet: de module `spelers` en haar rechten (Rollen en rechten → Spelersbeheer) blijven bestaan, net als de adressen (`#/spelers`, `#/admin/gebruikers`, `#/admin/structuur`). Het Administration Center houdt de technische onderdelen: rollen en rechten, modules, import, auditlog en back-up.

Bij **Medewerkers** past wie de clubadministratie mag schrijven (recht W) de **naam** van een medewerker aan bij een schrijffout: klik op de naam en dan op *Naam aanpassen*. Alles wat aan die persoon gekoppeld is (rollen, evaluaties, trainersfiche …) blijft gekoppeld, en overal verschijnt de nieuwe naam. Heeft iemand dezelfde rol voor meerdere teams, dan toont de lijst die rol één keer met het aantal (bv. *Hoofdtrainer ×2*); de teams zelf staan op de fiche.

## Spelersbeheer: zo weinig mogelijk persoonsgegevens

De **geboortedatum is optioneel**: bij een nieuwe speler, in het spelersdossier en bij de import uit CSV zijn enkel voornaam en achternaam verplicht. Zolang de DPIA, de verwerkersovereenkomsten en de toestemmingen niet rond zijn, laat u de geboortedatum best leeg. Een ingevulde geboortedatum moet wel kloppen. Staat er al een speler met dezelfde naam, dan vraagt de app eerst of het echt om een andere speler gaat; bij de import wordt die rij als dubbel gemeld.

**Volledige spelersfiche** (alles optioneel behalve voornaam en achternaam), zelfde opbouw als de scoutingfiche: persoonlijk (man of vrouw, nationaliteit, lidnummer voetbalbond, woonplaats), sportief (drie posities, voet), **contactgegevens** (naam en voornaam, GSM en e-mailadres van mama of papa) en een notitie. De datum van toestemming, adres, postcode, lengte, gewicht, sportief parcours, de tweede contactpersoon, relatie en school staan niet meer in het formulier; wat eerder ingevuld of bij de aansluiting meegekomen is, blijft bewaard (het gaat als verborgen veld mee bij opslaan en wordt dus nooit gewist). U vult ze in bij *Nieuwe speler* (deel *Volledige spelersfiche*, ingeklapt) of in het spelersdossier (kaart *Spelersfiche*). Geen medische gegevens: die horen in *Medisch*.

- **Team optioneel**: met clubbreed recht *Aanmaken* op Spelers kan een nieuwe speler ook zonder team. Spelers zonder team in het actieve seizoen (ook wie vanuit scouting aangesloten is) staan onderaan in de lijst *Zonder team*, met een knop om ze in een team te zetten. Wie enkel rechten per team heeft, kiest nog altijd een team.
- **Vanuit scouting**: bij *Aansluiten* gaan geslacht, nationaliteit, woonplaats, posities, voet, lengte, gewicht en het parcours mee naar de spelersfiche, en de contactgegevens van mama of papa; adres en school (van vroeger) enkel als er een toestemmingsdatum is.
- **Bestaande installaties**: de nieuwe kolommen van `RO_Personen` worden enkel toegevoegd; bestaande spelers krijgen een lege fiche. Er wordt niets overschreven.

**Staf toevoegen:** trainers, afgevaardigden en andere medewerkers voeg je toe in *Clubadministratie → Medewerkers* (niet in Spelers). Het e-mailadres (het Microsoft 365-account) is voorlopig optioneel; kies dan wel een functie. Zonder e-mailadres staat de medewerker bij het team en in de lijst (met *nog geen e-mailadres*), maar kan hij of zij zich nog niet aanmelden; op de fiche vul je het later aan met *E-mailadres bewaren*. Een tweede medewerker zonder e-mailadres met dezelfde naam wordt geweigerd: open dan de bestaande fiche. Een medewerker zonder e-mailadres verschijnt niet bij de spelers zonder team.

## Planning en kalender

- **Wie plant:** enkel coördinatoren (sportief en jeugd), TVJO, clubadministratie en Super Administrator voegen trainingen, wedstrijden en activiteiten toe, wijzigen ze of verwijderen ze. Trainers en de andere rollen bekijken enkel de planning van hun eigen team(s) en de clubbrede activiteiten. Dit staat in de rechtenmatrix (module *Planning en kalender*) en is daar aanpasbaar.
- **Wekelijkse reeks:** vul *Wekelijks herhalen tot* in om bijvoorbeeld alle trainingen tot de winterstop in één keer te plannen (max. 52). Bij verwijderen kan je kiezen: enkel deze of ook alle volgende van de reeks.
- **Afgelast:** zet de status op *afgelast*; de activiteit blijft zichtbaar, doorstreept.
- **Terreinen en zalen:** beheer je onderaan het planningsscherm. Overlapt een activiteit met een andere op hetzelfde terrein of met hetzelfde team, dan toont de app een waarschuwing.
- **Naar agenda (.ics):** de komende 26 weken (gefilterd op team) als bestand voor Outlook, Google Agenda of gsm. Recht *Exporteren* nodig (standaard TVJO en clubadministratie).
- De module staat bij een nieuwe inrichting **uit** (fase 2). Aanzetten: Administration Center → Modules. In de demo staat ze aan.

## Schrijfwijze

Keuzes in lijsten en knoppen, en labels (bv. *Gedaan*, *Te laat*) beginnen overal met een hoofdletter. Dat is enkel de weergave: de bewaarde waarden blijven dezelfde, zodat bestaande gegevens, filters en imports gewoon blijven werken.

## Op de iPhone (snelkoppeling op het beginscherm)

- **Updates:** een webapp op het beginscherm heeft geen vernieuwknop en blijft in het geheugen. De app kijkt daarom zelf (bij openen en elke 10 minuten) of er een nieuwe versie online staat en toont dan onderaan *Er is een nieuwe versie van de app* met een knop **Vernieuwen**. Lukt dat niet: veeg de app helemaal weg in de appkiezer en open ze opnieuw.
- **Gegevens van de proefomgeving:** die staan enkel in de browser waarin ze ingevoerd werden. De snelkoppeling op het beginscherm heeft op iOS een **eigen opslag**, los van Safari en los van de computer. Om dezelfde gegevens te zien: op de computer *Administration Center → Back-up → downloaden*, het bestand naar de iPhone sturen (AirDrop, mail of iCloud Drive) en in de app op het aanmeldscherm *Back-up terugzetten* kiezen. Wijzigingen op het ene toestel komen niet vanzelf op het andere; dat kan pas met de koppeling aan SharePoint.
- **iPhone:** de kop van de app houdt rekening met de statusbalk (uur, batterij) bovenaan het scherm, ook als de app op het beginscherm staat; bij het scrollen schuift de inhoud niet onder de statusbalk.
- **Gedeelde map (zonder koppeling):** de knop **⇅** rechtsonder bewaart alle gegevens in één bestand `racone-gegevens.json`, dat je in een gedeelde map zet (bv. de SharePoint-map van de club), en haalt ze op een ander toestel weer op.
  - **Computer (Chrome of Edge): automatisch.** De eerste keer kies je met *Opslaan* het bestand in de map (een SharePoint-map die met OneDrive op de computer gesynchroniseerd is, of via *Snelkoppeling toevoegen aan Mijn bestanden*). Daarna gaat het vanzelf: bij het openen van de app (en bij het terugkeren naar het tabblad) haalt ze nieuwere gegevens op, en elke wijziging staat binnen enkele seconden in het bestand; OneDrive zet het daarna in SharePoint. Na het herstarten van de browser kan die één keer opnieuw toestemming vragen (knop *Synchroniseren*; kies *Toestaan bij elk bezoek*). Hadden twee mensen tegelijk wijzigingen, dan meldt de knop *Conflict* en kies je zelf: ophalen of opslaan.
  - **iPhone en iPad:** *Opslaan* opent het deelmenu: kies *Bewaar in Bestanden*, dan de map in OneDrive of SharePoint, en vervang het bestaande bestand. *Ophalen* opent de app Bestanden: kies daar `racone-gegevens.json`.
  - **Andere browsers:** *Opslaan* downloadt het bestand; zet het zelf in de map.
  - De knop wordt geel met *Niet opgeslagen* zolang er op dit toestel wijzigingen zijn die nog niet in het bestand staan. Wie het laatst opslaat, overschrijft de rest: haal eerst op voor je begint, en sla op als je klaar bent. Ophalen vraagt eerst bevestiging als er niet-opgeslagen wijzigingen zijn of het bestand ouder is dan wat je laatst uitwisselde. Een toestel dat nog nooit iets uitwisselde (*Nog niet gedeeld*), vraagt bij *Opslaan* eerst bevestiging in het paneel zelf (*Ja, opslaan*), zodat het de gegevens van een ander toestel niet per ongeluk overschrijft; daarna opent de bestandskiezer.
  - Het synchroniseren van de map naar privétoestellen staat in de GDPR-checklist als af te raden: enkel met fictieve gegevens, of na akkoord in de DPIA.
- **Dezelfde gegevens op alle toestellen:** met de koppeling aan SharePoint (zie *Installatie*, stappen 2 en 4) staan de gegevens niet meer in de browser maar in SharePoint. Elk toestel leest ze bij het openen van een pagina, en wat iemand opslaat, ziet de rest bij de volgende pagina. Bij de eerste inrichting kan je de gegevens van de proefomgeving meenemen (*Gegevens uit de proefomgeving overzetten*).
- **Automatische back-up (elke dag om 22u00):** de app maakt zelf een back-up van de proefomgeving om 22u00 als ze open staat, anders bij het eerste openen daarna. De laatste 7 blijven bewaard in deze browser (IndexedDB) en staan in *Administration Center → Back-up*, met *Downloaden* en *Terugzetten*. Op een computer kan je *Ook als bestand downloaden* aanzetten: dan komt elke dag een bestand in Downloads. Een opdracht in de cloud kan dit niet doen, want de gegevens staan enkel in de browser. Let op: wie de browsergegevens wist, wist ook deze automatische back-ups; download dus af en toe een bestand en bewaar het elders.

## Afsprakenkader van de sportieve werking

*Opleidingsplan → Afsprakenkader*. Per leeftijd: titel, spelvorm, training (groepsindeling), wedstrijd, spelersopvolging, accent en de **opbouw van de training** (carrousel met aantal groepen en wissel, of per onderdeel). Daarnaast de **clubbrede afspraken** per thema. Opeenvolgende leeftijden met dezelfde afspraken staan samen (bv. U8–U9).

- **Import uit Excel** (wie het opleidingsplan clubbreed mag aanmaken en wijzigen): tabblad *Per leeftijd* (Leeftijd, Titel, Spelvorm, Training, Wedstrijd, Spelersopvolging, Accent, Opbouw, Groepen, Wissel na) en tabblad *Afspraken* (Thema, Afspraak; één rij per punt). Opnieuw importeren vervangt het kader van die leeftijden en de clubbrede afspraken. De inhoud van de club staat niet in de code (publieke repository).
- **Op de trainingsfiche**: één regel met spelvorm, training en accent van de leeftijd; de opbouw uit het kader bepaalt of de fiche in carrousel opent (zonder kader: carrousel van U6 tot U13); bij de tussenvorm staat het aantal groepen en de wissel.
- Gegevens: `RO_Afsprakenkader.json` (wordt aangemaakt bij de eerste import).

## Trainingsmanagement

Werkt op de trainingen uit *Planning en kalender*: zet eerst de planning aan.

- **Trainingen:** overzicht van de komende 3 en de afgelopen 6 weken van je eigen team(s), met per training of ze voorbereid is en het aanwezigheidspercentage.
- **Vanuit de kalender:** in *Planning en kalender* ziet de trainer zijn weekschema. Een klik op een training opent de trainingsfiche (met ✎ wijzigt wie mag plannen het tijdstip of de plaats).
- **Trainingsfiche:** bovenaan de week uit het sportief jaarplan (die ligt vast). Daaronder de **opbouw van de training**, die de trainer zelf invult: hij voegt **onderdelen** toe (voorstellen: opwarming, tussenvorm, afwerkvorm, shooting, wedstrijdvorm, afgeleide wedstrijdvorm, pasvorm, positiespel, cooling-down, of een eigen naam; namen die andere trainers al gebruikten komen er ook bij), hernoemt ze (✎), zet ze in volgorde (← →) en verwijdert ze (×). Per onderdeel kiest hij oefeningen uit de bibliotheek, tekent hij er een of voegt hij een vrij blok toe. De leerdoelen per onderdeel (Basics, Teamtactics...) staan niet meer op de fiche: het jaarplan geeft de inhoud. In de PDF staat de week uit het jaarplan bovenaan, en bij elk blok het onderdeel.
- **Startopbouw:** een nieuwe trainingsfiche start met de onderdelen volgens het afsprakenkader van de leeftijd: carrousel = opwarming, tussenvorm, afwerkvorm (zonder kader: van U6 tot en met U13), anders leeg. Het aantal groepen en de wissel van de carrousel staan bij het afsprakenkader bovenaan. Oudere voorbereidingen blijven bewaard: blokken met een fase krijgen dat als onderdeel, eerder gekozen leerdoelen blijven in de gegevens staan (nieuwe kolom `Delen` in `RO_Trainingsplannen`, enkel toegevoegd).
- **Tekentool op de fiche:** met *✎ Oefening tekenen* (per onderdeel of onder het verloop) opent de tekentool meteen op de trainingsfiche. De nieuwe oefening komt in de training (bij dat onderdeel) en in de bibliotheek (als concept voor wie niet mag goedkeuren). Bij een blok past *✎ Tekening aanpassen* de tekening van je eigen oefening aan; bij een vrij blok maakt *✎ Tekenen* er een getekende oefening van.
- **Foto van een tekening en filmpje (per onderdeel):** naast *✎ Oefening tekenen* staan **📷 Foto** en **🎥 Filmpje**. Op een gsm of tablet opent de knop meteen de camera; op een computer kies je een bestand. Je geeft een titel, categorie, duur en doel; de oefening komt in de training (bij dat onderdeel) en in de bibliotheek (als concept voor wie niet mag goedkeuren). De bibliotheek, de oefening, *Training starten* en de PDF tonen de foto.
  - **Foto:** verkleind (max. 1600 pixels, JPEG) en bewaard bij de oefening, dus ook in de back-up en de gedeelde map.
  - **Filmpje:** blijft **enkel op het toestel** waarop het opgenomen werd (te groot voor de gegevens in de browser en voor het gedeelde bestand; max. 200 MB). Op een ander toestel staat: *er hoort een filmpje bij, maar het staat op een ander toestel*.
  - Een filmpje met spelers bevat persoonsgegevens (beeldrecht): enkel na akkoord in de DPIA en met toestemming van de ouders; tot dan zonder herkenbare spelers. Het venster zegt dat ook.
- **Voorbereiding per training:** thema, doel, blokken (oefening uit de bibliotheek of een vrij blok) met duur, onderdeel en notitie, volgorde aanpassen, totale duur tegenover de duur van de training, evaluatie achteraf.
- **PDF en afdrukken:** *PDF downloaden* maakt een A4-trainingsfiche met clublogo, de focus uit het jaarplan, het verloop met de minuten, per oefening doel, uitleg, coaching, materiaal en de schets, en notitieruimte. *Afdrukken* opent dezelfde PDF meteen in het afdrukvenster. Niet-opgeslagen wijzigingen staan er al in.
- **Aanwezigheden:** per speler aanwezig, afwezig, verontschuldigd of blessure. Spelers die in het medisch luik *niet beschikbaar* staan, worden aangeduid en met *Rest aanwezig* automatisch op blessure gezet. Blessures tellen niet mee in het percentage.
- **Oefeningenbibliotheek:** oefeningen met categorie, leeftijden, duur, materiaal, doel, beschrijving, coachingspunten en een schets. Met *Kopie maken* neem je een bestaande oefening over om ze aan te passen (de kopie is een concept).
- **Tekentool:**
  - Veld: heel veld, heel veld met zones (positiespel), half veld, kwart veld (zone voor doel) of gras zonder lijnen.
  - Spelers: shirts in 8 hesjeskleuren (met nummer of letter), speler in bovenaanzicht, keeper, trainer, scheidsrechter.
  - Opstelling plaatsen: 11 tegen 11 (4-3-3, 4-4-2, 3-5-2), 8 tegen 8 (1-3-3-1) of 5 tegen 5 (1-2-1-1), per ploeg in een kleur; nog eens klikken zet de tegenstander.
  - Materiaal: bal, kegel, hoedje, hoepel, slalompaal, stok op hoedjes, boogje, loopladder, horde, pop (muur), hesje op de grond.
  - Doelen: doel (boven- en vooraanzicht), minidoel, pop-up doel. Materiaal en doelen kan je draaien.
  - Lijnen: pass, loopactie (streepjes), dribbel (golflijn), schot, lijn, stippellijn. Elke lijn kan je buigen met de middelste greep.
  - Zones: rechthoek, cirkel, driehoek en ruit, met naam. Vulling: vlak, arcering, kruisarcering of geen; rand: stippellijn, volle lijn of geen; dekking instelbaar. Afmetingen wijzig je met de vier hoekgrepen; Shift tijdens het tekenen of de knop *Gelijke zijden* / *Echte cirkel* maakt een vierkant of cirkel.
  - Tekst.
  - Elk onderdeel: kleur (12 vaste kleuren of een eigen kleur), grootte (40 tot 300%, ook met de ruitgreep rechtsonder) of lijndikte. De app onthoudt de laatst gekozen stijl voor nieuwe onderdelen van hetzelfde soort.
  - Werken: de onderdelen staan in tabbladen (Spelers, Materiaal, Doelen, Lijnen, Zones, Opstelling) met grote iconen op een neutrale achtergrond. Kies een onderdeel en klik op het veld, of sleep het uit het palet naar het veld. Wat al op het veld staat, versleep je meteen, ook als er een ander onderdeel gekozen is: slepen verplaatst, klikken plaatst een nieuw onderdeel. Lijnen en zones teken je door te slepen; een klik zonder slepen kiest wat er ligt. Kleur en eigenschappen staan in een eigen paneel naast het veld.
  - Selecteren (knop of V/Esc), verslepen, dupliceren (Ctrl+D), verwijderen (Delete), verschuiven met de pijltjes, ongedaan maken en opnieuw (Ctrl+Z, Ctrl+Y).
- **Animaties:** een schets heeft één of meer stappen. Met *+ Stap* maak je een volgende stap en sleep je spelers en bal naar hun nieuwe plaats; de app toont met een stippellijn waar ze vandaan komen. Wat je in een latere stap toevoegt (bv. een pass), verschijnt pas vanaf die stap en tekent zich tijdens het afspelen. Per stap kies je de duur van de overgang. Stappen kan je toevoegen, wijzigen en verwijderen; alles wordt bewaard met de oefening.
- **Afspelen en delen:** afspelen (ook trager of sneller, herhalen), per stap bladeren, 3D-weergave, volledig scherm (voor tablet of tv in de kleedkamer). *Afbeelding* geeft een PNG, *Video* een MP4 (of WebM in Firefox) met het clublogo en de titel. *Delen* opent op gsm of tablet het deelmenu (WhatsApp, mail, Teams...); op een computer wordt het bestand gedownload. In de bibliotheek en op de trainingsfiche tonen animaties de looplijnen; op de fiche speel je ze af met ▶.
- Oude schetsen worden automatisch omgezet.
- **Wie mag wat (rechtenmatrix, module *Trainingsmanagement*):**

  | Rol | Rechten |
  |---|---|
  | TVJO | alles, ook goedkeuren en definitief verwijderen |
  | Coördinatoren | voorbereiden, oefeningen maken en goedkeuren |
  | Hoofdtrainer, keeperstrainer, fysiek trainer | voorbereiden en aanwezigheden voor hun team, oefeningen voorstellen |
  | Assistent-trainer | voorbereiding en aanwezigheden aanvullen, oefeningen voorstellen |
  | Clubadministratie | bekijken, wijzigen, exporteren |
  | Bestuurslid | bekijken |

  Een nieuwe oefening van een trainer is een **concept**: enkel de maker en wie mag goedkeuren ziet ze, tot een coördinator of de TVJO ze goedkeurt.
- Opslag: `RO_Oefeningen.json`, `RO_Trainingsplannen.json` en `RO_Aanwezigheden.json` in `Gegevens/`. Ze worden aangemaakt bij de eerste bewaring; opnieuw inrichten is niet nodig.
- De module staat bij een nieuwe inrichting **uit**. In de demo staat ze aan.

## Wedstrijdmanagement

Werkt op de wedstrijden uit *Planning en kalender*: elke wedstrijd krijgt een **wedstrijdfiche**. Openen via het menu *Wedstrijdmanagement*, of door in de planning of op *Vandaag* op een wedstrijd te klikken.

- **Selectie:** alle spelers van het team op de dag van de wedstrijd, standaard geselecteerd. Per speler kies je *geselecteerd* of een reden (geblesseerd, ziek, afwezig, geschorst, niet geselecteerd). Wie volgens het medisch team niet beschikbaar is, staat al op *geblesseerd*. Spelers van een ander team van hetzelfde seizoen kan je aanvullen.
- **Opstelling:** spelvorm volgens de leeftijd (2v2/3v3 tot U7, 5v5 U8-U9, 8v8 U10-U13, 11v11 vanaf U14), aanpasbaar, met een keuze aan formaties. Per plaats op het veld kies je een speler uit de selectie; de rest staat op de bank.
- **Uitslag en verloop:** score, wedstrijdduur (standaard volgens de leeftijd), doelpunten met assist, wissels (ook doorlopende wissels: een speler kan er later terug in), gele en rode kaarten, en een verslag van de trainer. De speelminuten van de wedstrijd worden meteen berekend.
- **Speelminuten:** per team en per speler over het seizoen: aantal wedstrijden, aantal keer in de basis, minuten, % speeltijd (van de wedstrijden waarvoor de speler geselecteerd was), doelpunten, assists en kaarten.
- **Wie vult in:** de trainers en assistenten van het eigen team (de **teamafgevaardigde** bekijkt enkel); coördinatoren, TVJO en clubadministratie voor alle teams. Keepers- en fysieke trainers, het medisch team en het bestuur bekijken enkel. Aanpasbaar in de rechtenmatrix (module *Wedstrijdmanagement*).
- De module staat bij een nieuwe inrichting **uit** (fase 3). Bij het inschakelen in *Administration Center → Modules* krijgen de standaardrollen die nog geen rechten voor de module hebben de standaardrechten hierboven. In de demo staat ze aan; meld aan als *Piet Afgevaardigde* om als afgevaardigde van U12 A te werken.

### Speelkalender importeren

In *Planning en kalender* staat de knop **Kalender importeren** voor wie mag plannen (recht *Aanmaken* op Planning voor het team). Zo komt de speelkalender van een team in de planning, en daarmee in Wedstrijdmanagement.

- **Bestanden:** een agenda-bestand (.ics), een Excel- (.xlsx) of CSV-bestand, of een zip-bestand met zulke bestanden, bv. uit de downloads van Voetbal Vlaanderen (*Competitie → Downloads*, enkel voor aangesloten clubs en leden). De app pakt het zip-bestand zelf uit.
- **Kolommen** worden op hun naam herkend (o.a. *Datum*, *Uur/Aanvang*, *Thuis(ploeg)*, *Bezoekers/Uit*, of één kolom *Wedstrijd* "A - B", *Terrein*, *Reeks*, *Wedstrijdnummer*, *Status*). De app toont welke kolommen ze herkende. Het precieze formaat van de downloads van Voetbal Vlaanderen is nog niet getest met een echt bestand; herkent de app een kolom niet, bezorg dan de kolomkoppen (zonder gegevens), dan wordt de herkenning uitgebreid.
- **Kiezen:** het team in de app, hoe onze club in de kalender heet (standaard "Racing Waregem"), de reeks of het bestand (als er meerdere in staan) en of enkel wedstrijden vanaf vandaag meetellen. De duur in de planning (standaard 90 minuten, aanpasbaar) geldt enkel als het bestand geen einduur heeft.
- **Voorbeeld eerst:** per wedstrijd *nieuw*, *gewijzigd* (ander uur, andere datum, ander terrein, afgelast) of *al in de planning*. Er verandert pas iets na *Overnemen*. Een bestaande wedstrijd wordt herkend aan het wedstrijdnummer of de UID uit het bestand, anders aan datum en tegenstander. Bij een wijziging worden enkel datum, uur, terrein en status aangepast; titel, notities, selectie en wedstrijdfiche blijven. Bestaande wedstrijden wijzigen vraagt het recht *Wijzigen* op Planning.
- **Geen live koppeling:** er is geen officiële, openbare API van de RBFA of Voetbal Vlaanderen bekend, en de app heeft geen eigen server. Een gewijzigde kalender lees je opnieuw in; de app toont dan wat er veranderd is.
- Gegevens: de nieuwe kolom `ExternId` in `RO_Activiteiten` (wedstrijdnummer of UID). Oudere activiteiten hebben ze niet; dat is geen probleem.

## Functies (Administration Center)

In *Administration Center → Functies* beheert de beheerder (Administration Center Wijzigen) welke functies de clubadministratie in *Clubadministratie → Medewerkers* kan toekennen.

- **Per team** (bv. trainer, afgevaardigde): de functie wordt aan één of meer teams gekoppeld en haar rechten gelden enkel voor die teams. **Clubbreed** (bv. TVJO, materiaalmeester): de rechten gelden voor de hele club.
- **Nieuwe functie**: naam, per team of clubbreed, en eventueel de rechten overnemen van een bestaande rol. Daarna open je meteen de rechtenmatrix van de functie (bekijken, aanmaken, wijzigen, ... per module). Medische rechten kan enkel de Super Administrator geven of overnemen.
- **Geldt voor** aanpassen kan per functie of rol: *Per team*, *Clubbreed* of *Geen functie*. Zo maak je ook van een bestaande rol (bv. Scout) een functie, of haal je een functie uit de lijst. Al toegekende functies blijven toegekend.
- Een functie is een rol: ze staat ook in *Rollen en rechten*. De Super Administrator, spelers en ouders zijn nooit een functie; de verzorger (medische rol) kent enkel de Super Administrator toe.
- Gegevens: de nieuwe kolom `Functie` in `RO_Rollen` (`team`, `club`, `geen`; leeg = standaard). Bestaande rollen hebben ze niet en werken zoals voorheen.

## Tornooien (module 25)

Module *Tornooien* houdt de tornooien van de club bij: **eigen tornooien** (die de club zelf organiseert) en **externe tornooien** (waar onze teams aan meedoen). Poules, speelschema en uitslagen maak je verder in het tornooiprogramma (bv. Tournify via Pro Soccer Data). RAC ONE bouwt die niet na en is er niet live mee gekoppeld; je zet enkel de link in de app.

- **Overzicht**: tabbladen *Aankomende edities* (datum, tornooi, teams, inschrijven tot, status), *Eigen tornooien* en *Externe tornooien* (met de volgende editie).
- **Tornooi**: naam, eigen of extern, organiserende club (extern), locatie, leeftijden, link naar de site en een notitie.
- **Editie** (bv. één per seizoen): eerste en laatste dag, status (gepland, bevestigd, afgelopen, geannuleerd), deelnemende teams, inschrijven tot, kostprijs, notitie en evaluatie achteraf. Een editie waarvan de laatste dag voorbij is, toont *afgelopen*.
- Een editie heeft twee links:
  - de **publieke link** (inschrijving of tornooisite) ziet iedereen met toegang tot de module;
  - de **beheerlink** (bv. de link uit PSD naar het tornooiprogramma) zien enkel wie in de module mag wijzigen, omdat zo'n link vaak toegang geeft om het tornooi aan te passen. De knop *Tornooi uitwerken (beheerlink)* opent die link in een nieuw tabblad.
- **In de planning zetten**: zet de editie als activiteit van de soort *tornooi* in de planning van elk deelnemend team, voor elke dag van de editie, met het gekozen begin- en einduur. Dat lukt enkel voor teams waarvoor je in de planning mag aanmaken. Wie de knop nog eens gebruikt (bv. na het toevoegen van een team), voegt enkel toe wat nog ontbreekt. Wijzigen of schrappen in de planning gebeurt in *Planning*. Een tornooi of editie verwijderen laat de planning staan.
- Standaardrechten (enkel bij een nieuwe inrichting):
  - TVJO en clubadministrator: alles;
  - sportief coördinator: bekijken, aanmaken, wijzigen, verwijderen;
  - jeugdcoördinator: bekijken, aanmaken, wijzigen;
  - bestuurslid, trainers en teamafgevaardigde: bekijken.
- **Bestaande installatie**: ga naar *Administration Center → Modules → Nieuw in de app*, kies *Tornooien* en zet de module aan met *Inschakelen*. Dat vult de standaardrechten in voor de rollen die voor deze module nog geen rechten hebben. Pas daarna in *Rollen en rechten* aan wat de club anders wil.
- Gegevens (Gegevens-map): `RO_Tornooien` en `RO_TornooiEdities`. De kolom `Planning` van een editie onthoudt welke activiteiten de app al aanmaakte.

## Waar de gegevens staan

```
dikaioma.sharepoint.com/sites/RacingWaregem
  Gedeelde documenten/Algemeen/Soccer app/
    Gegevens/   RO_Personen.json, RO_Teams.json, RO_Rollen.json, RO_Auditlog.json, ...
    Medisch/    RO_Blessures.json, RO_Auditlog.json   (enkel medisch team)
    Sportief/   RO_ScoutingSpelers.json, RO_Rekrutering.json, RO_Auditlog.json, ...   (scouting en rekrutering)
                (testtrainingen en feedback staan in Gegevens, zonder contactgegevens)
    Financieel/ RO_Tarieven.json, RO_Afrekeningen.json, RO_Auditlog.json   (enkel clubadministratie)
```

Elk bestand bevat de gegevens van één soort (spelers, teams, rollen, ...). RAC ONE leest en schrijft ze via Microsoft Graph. Schrijven twee mensen tegelijk, dan leest de app het bestand opnieuw en past de wijziging nog eens toe; er gaat niets verloren. SharePoint bewaart van elk bestand de **versiegeschiedenis**, zodat elke vroegere stand terug te halen is.

**Niet met de hand aanpassen.** Open of wijzig deze bestanden niet zelf in SharePoint of Excel: een fout in een bestand maakt RAC ONE onbruikbaar. Gebeurt het toch, zet dan via *Versiegeschiedenis* de vorige versie terug.

## Beveiliging: lees dit eerst

Zonder server werkt de beveiliging anders dan bij een klassieke webapp:

1. **SharePoint bepaalt wie wat mag openen.** De app werkt met het account van de aangemelde persoon. Wat iemand in SharePoint niet mag, kan die ook in RAC ONE niet. De rechten op de mappen zijn dus de echte beveiliging.
2. **Let op: *Algemeen* is de map van het algemene Teams-kanaal.** Standaard kan iedereen die lid is van het team *RacingWaregem* alles in die map lezen en wijzigen. Scherm daarom de mappen af (zie stap 1 hieronder).
3. **De rollen in RAC ONE filteren de schermen.** Een trainer van U12 A ziet in de app enkel U12 A. Wie leesrecht heeft op de map *Gegevens*, kan de bestanden daar wel volledig openen. **De afscherming per team geldt dus enkel binnen de app.** Is dat te weinig, dan is een kleine server nodig (bijvoorbeeld Azure Functions).
4. **Medische gegevens staan in een aparte map** (*Medisch*). Alleen het medisch team heeft daar toegang. Een trainer ziet enkel de status in `RO_Beschikbaarheid` (beschikbaar, beperkt, niet beschikbaar), tot wanneer, en een functionele beperking die het medisch team schrijft (bv. *geen duels*), nooit de diagnose.
5. **Er is geen nooddoorbraak in de app.** Moet iemand dringend medische gegevens zien, dan geeft de Microsoft 365-beheerder tijdelijk toegang tot de map *Medisch*. Microsoft logt dat.
6. **Scouting en rekrutering staan in een eigen map** (*Sportief*): gegevens van externe spelers, vaak minderjarigen, enkel voor wie ermee werkt.
7. **Vergoedingen staan in een eigen map** (*Financieel*): de tarieven en de afrekeningen met bedragen, enkel voor de clubadministratie. De prestaties zelf (wie wanneer aanwezig was, zonder bedrag) staan in *Gegevens*, want de trainers vullen die in.
8. **De auditlog blijft bij de gegevens.** Wijzigingen aan medische gegevens komen in `Medisch/RO_Auditlog.json`, aan scouting en rekrutering in `Sportief/RO_Auditlog.json`, aan tarieven en afrekeningen in `Financieel/RO_Auditlog.json`. In de gewone auditlog (map *Gegevens*) komen geen medische of scoutinggegevens.
9. **Strikte verbindingsregels (Content-Security-Policy).** De pagina laadt enkel haar eigen code en maakt enkel verbinding met de Microsoft-aanmelding, Microsoft Graph en de SharePoint-site van de club. Ingeslopen code kan zo geen gegevens naar een andere server sturen.
10. **Automatisch afmelden** na 30 minuten zonder gebruik, met een waarschuwing een minuut vooraf. Aan te passen met de variabele `VITE_AFMELDEN_MINUTEN` (0 = nooit). Ook de aanmelding zelf blijft enkel in het tabblad bewaard en verdwijnt als het tabblad sluit.
11. **De auditlog (`RO_Auditlog.json`) is niet fraudebestendig**, omdat gebruikers in dat bestand moeten kunnen schrijven. Gebruik als sluitende bron de versiegeschiedenis van SharePoint en de Microsoft 365-auditlog (Purview).
12. **De code is publiek** (publieke repository, GitHub Pages). Dat is geen probleem: er staan geen geheimen in. Het adres van de SharePoint-site, de tenant en de client-id zijn openbare gegevens. Zonder clubaccount met toegang komt niemand binnen.

## Instellen in Microsoft 365 (voor de M365-beheerder)

### 1. Eerste inrichting en rechten op de mappen

De volgorde is belangrijk:

1. Voer eerst stap 2 tot 4 uit. Meld je dan aan als iemand die mag schrijven in *Soccer app* en klik op **Inrichten**. RAC ONE maakt de submappen *Gegevens*, *Medisch*, *Sportief* en *Financieel* en de bestanden aan.
2. Stel daarna de rechten in. Ga in SharePoint naar de map → *Toegang beheren* → *Geavanceerd* → **Overname van machtigingen stoppen**.

| Map | Wie | Recht |
| --- | --- | --- |
| `Soccer app/Gegevens` | stafleden die RAC ONE gebruiken | **Bewerken** (de app schrijft minstens in de auditlog) |
| `Soccer app/Medisch` | enkel het medisch team | **Bewerken**; verder niemand, ook de Super Administrator van RAC ONE niet |
| `Soccer app/Sportief` | TVJO, coördinatoren, scouts en wie met rekrutering werkt | **Bewerken**; verder niemand |
| `Soccer app/Financieel` | enkel de clubadministratie (wie de vergoedingen uitbetaalt) | **Bewerken**; verder niemand |
| `Soccer app/Gegevens/RO_Beschikbaarheid.json` | medisch team | **Bewerken** |

Leden van het Teams-team die geen staf zijn (spelers, ouders, ...) mogen geen toegang hebben tot *Gegevens* en *Medisch*. Kijk ook na of de eigenaars van het team niet automatisch toegang houden tot *Medisch*. Siteeigenaars kunnen dat altijd terugdraaien; hou die groep dus klein.

### 2. App-registratie in Microsoft Entra ID

1. Ga naar Entra-beheercentrum → **App-registraties** → **Nieuwe registratie**.
   - Naam: `RAC ONE`.
   - Accounttypen: **Alleen accounts in deze organisatiemap**.
   - Omleidings-URI: platform **Toepassing met één pagina (SPA)**, met waarde `https://z4h6rr45rt-wq.github.io/K.-Racing-Waregem-/`.
   - Voor lokaal testen kan je ook `http://localhost:5173/` toevoegen.
2. **API-machtigingen** → Microsoft Graph → *Gedelegeerd*: `User.Read` en `Sites.ReadWrite.All`. Klik daarna op **Beheerderstoestemming verlenen**.
   - Gedelegeerd betekent: de app kan nooit meer dan de aangemelde persoon zelf mag.
   - Wie het nog strakker wil, gebruikt het gedelegeerde `Sites.Selected` en geeft de app enkel toegang tot de site RacingWaregem.
3. Er is **geen** clientgeheim of certificaat nodig.
4. Noteer de **Directory-id (tenant)** en de **Toepassings-id (client)**.

### 3. MFA

MFA dwing je af in Microsoft, niet in de app:

- ofwel met de **beveiligingsstandaarden** (MFA voor iedereen);
- ofwel met **voorwaardelijke toegang**: MFA verplicht voor alle gebruikers van de app RAC ONE, en zeker voor Super Administrator, Clubadministrator, TVJO en het medisch team.

### Afscherming tegen externen (GDPR-checklist)

Enkel wie de app gebruikt, mag aan de gegevens. Loop deze lijst samen met de M365-beheerder af **voor er echte gegevens in komen**:

1. **Eigen sites in plaats van de map van het Teams-kanaal (sterk aangeraden).**
   - Nu staan de gegevens in `Algemeen/Soccer app` van de site van het Teams-team. Elk lid van dat team (ook spelers, ouders of gasten) kan daar standaard bij. De **eigenaars van het Teams-team** houden altijd volledige toegang tot de hele site, dus ook tot *Medisch*.
   - Maak daarom een **teamsite zonder Microsoft 365-groep** voor de staf (bv. `/sites/racone`). Maak er nog een **aparte site voor de medische gegevens** (bv. `/sites/racone-medisch`), enkel voor het medisch team. Eventueel een derde site voor scouting en rekrutering.
   - Maak in de documentbibliotheek van elke extra site een map `RAC ONE`.
   - Zet daarna in GitHub de variabelen `VITE_SP_SITE` en `VITE_SP_MAP` (staf), `VITE_SP_SITE_MEDISCH` en eventueel `VITE_SP_MAP_MEDISCH` (standaard `RAC ONE`), `VITE_SP_SITE_SPORTIEF` en `VITE_SP_MAP_SPORTIEF`, `VITE_SP_SITE_FINANCIEEL` en `VITE_SP_MAP_FINANCIEEL`. Laat je die leeg, dan gebruikt de app de submappen *Medisch*, *Sportief* en *Financieel* naast *Gegevens*.
2. **Delen met externen uitzetten** voor die site(s), in het SharePoint-beheercentrum: *Alleen personen in uw organisatie*. Geen gasten en geen koppelingen voor *Iedereen*.
3. **Enkel toegewezen gebruikers in de app.** Entra-beheercentrum → *Bedrijfstoepassingen* → RAC ONE → *Eigenschappen* → **Toewijzing vereist: Ja**. Wijs daarna enkel een beveiligingsgroep *Staf RAC ONE* toe. Gebruik dezelfde groep voor de rechten op de site. Wie de club verlaat, haal je uit die groep: dan is de toegang tot app en gegevens meteen weg.
4. **MFA verplicht** voor iedereen in die groep (zie stap 3 hierboven).
5. **Geen kopieën op privétoestellen.** Zet *Synchroniseren* uit voor de documentbibliotheek(en). Beperk downloaden op toestellen die de club niet beheert met voorwaardelijke toegang, als jullie licentie dat toelaat.
6. **Minder rechten voor de app.** Gebruik het gedelegeerde `Sites.Selected` in plaats van `Sites.ReadWrite.All`, en geef de app enkel toegang tot de site(s) van RAC ONE (zie stap 2).
7. **Controle.** Zet de Microsoft 365-auditlog (Purview) aan. Kijk elk seizoen na wie in de groep en op de sites staat.

**Wat dit niet oplost:** binnen de staf is de afscherming per team een filter in de app. Wie leesrecht heeft op de map *Gegevens*, kan de bestanden in SharePoint volledig openen (alle teams, evaluaties, POP/PAP, mededelingen). Medische gegevens en scouting/rekrutering staan daarom in eigen mappen. Moet ook de rest per team afgeschermd zijn, dan is een kleine server nodig (bv. Azure Functions) die de gegevens namens de app leest.

### 4. GitHub instellen en publiceren

1. In de GitHub-repository: **Settings → Pages → Source: GitHub Actions**.
2. Ga naar **Settings → Secrets and variables → Actions → Variables** en voeg deze variabelen toe. Het zijn geen geheimen.

   | Variabele | Waarde |
   | --- | --- |
   | `VITE_CLIENT_ID` | Toepassings-id (client); **verplicht** |
   | `VITE_TENANT_ID` | Directory-id (tenant); standaard `dikaioma.onmicrosoft.com` |
   | `VITE_SP_HOST` | standaard `dikaioma.sharepoint.com` |
   | `VITE_SP_SITE` | standaard `/sites/RacingWaregem` |
   | `VITE_SP_MAP` | standaard `Algemeen/Soccer app` |
   | `VITE_SP_SITE_MEDISCH`, `VITE_SP_MAP_MEDISCH` | optioneel: eigen site voor medische gegevens (map standaard `RAC ONE`) |
   | `VITE_SP_SITE_SPORTIEF`, `VITE_SP_MAP_SPORTIEF` | optioneel: eigen site voor scouting en rekrutering |
   | `VITE_SP_SITE_FINANCIEEL`, `VITE_SP_MAP_FINANCIEEL` | optioneel: eigen site voor tarieven en afrekeningen |
   | `VITE_AFMELDEN_MINUTEN` | standaard `30`; `0` = nooit automatisch afmelden |

   Klopt een standaardwaarde, dan hoef je die variabele niet toe te voegen.

3. Start de workflow **Publiceren op GitHub Pages** opnieuw (tab *Actions*) of push naar `main`.
   - Zolang `VITE_CLIENT_ID` leeg is, publiceert de workflow een **lege proefomgeving**: alle modules staan aan, zonder spelers, teams of andere gegevens, en alles blijft in de browser van wie ze gebruikt. Zet de variabele `VITE_DEMO_VOORBEELDEN` op `true` voor de demo met fictieve voorbeelden.
4. Open `https://z4h6rr45rt-wq.github.io/K.-Racing-Waregem-/` en meld aan.
   - RAC ONE ziet dat de bestanden ontbreken en toont **Inrichten**. Daar vul je je naam in.
   - De app maakt de mappen en bestanden aan (`RO_...json`), zet de 25 modules, de 19 rollen, de leeftijdscategorieën U6-U21 en het huidige seizoen, en maakt jou **Super Administrator**.
   - Stel daarna de rechten op de mappen in (stap 1).
   - **Gegevens uit de proefomgeving meenemen:** download eerst in de proefomgeving *Administration Center → Back-up → Back-up downloaden* (op het toestel met de meest recente gegevens). Kies dat bestand bij *Gegevens uit de proefomgeving overzetten* op het scherm Inrichten. Elke lijst die in SharePoint nog leeg is, krijgt de gegevens met dezelfde nummers, zodat teams, spelers, rollen, jaarplannen en afsprakenkader bij elkaar blijven horen. Wat al in SharePoint staat, wordt nooit overschreven. Wie inricht en in de back-up met dezelfde voor- en achternaam staat, krijgt het e-mailadres waarmee hij aanmeldt. Geef daarna de andere stafleden in *Gebruikers* hun e-mailadres van de club: in de proefomgeving waren die verzonnen, en aanmelden gebeurt met het Microsoft 365-account. Let op: komen er zo gegevens van echte spelers of ouders in SharePoint, dan moeten de DPIA, de verwerkersovereenkomsten en de toestemmingen rond zijn.
5. Voeg daarna in **Clubadministratie → Medewerkers** de andere stafleden toe en ken hun rollen toe.
   - **Medewerkers een functie geven (clubadministratie):** bij *Nieuwe medewerker* kies je meteen een **functie**. **Per team:** hoofdtrainer, assistent-trainer, keeperstrainer, fysieke trainer of afgevaardigde; je vinkt **één of meer teams** van het actieve seizoen aan (de koppeling geldt voor dat seizoen). **Clubbreed** (zonder team): materiaalmeester (rol *Materiaalverantwoordelijke*), verzorger (rol *Medische medewerker*, enkel toe te kennen door een Super Administrator), TVJO, sportief coördinator, jeugdcoördinator en bestuurslid. Later kan het ook in de fiche van de medewerker (*Functie toekennen*), en daar trek je een functie ook weer in. De clubadministratie kent zo enkel deze functies toe; andere rollen blijven bij de beheerder (*Rol toekennen*).
   - **Kolom Stafleden:** in *Administration Center → Seizoenen en teams* toont elk team wie eraan gekoppeld is, met de functie (eerst de trainers, dan de afgevaardigde). Een klik op een naam opent de medewerker. Clubbrede functies (TVJO, bestuurslid, ...) staan er niet bij. Op een smal scherm staan de stafleden onder de teamnaam.
   - **Afgevaardigde = enkel lezen:** de rol *Teamafgevaardigde* bekijkt bij een nieuwe inrichting enkel (spelers, planning, wedstrijden, formulieren, evenementen, communicatie, infrastructuur) voor de eigen teams. **Bestaande installaties:** de rechten van de rol worden bij een update niet aangepast; zet ze zelf in *Administration Center → Rollen en rechten → Teamafgevaardigde* (vinkjes Aanmaken en Wijzigen uit bij Wedstrijdmanagement en Aanmaken bij Infrastructuur).
   - Gebruik hun Microsoft 365-e-mailadres.
   - Geef hen ook toegang tot de map *Gegevens* (en enkel het medisch team tot *Medisch*), zie stap 1.

## Lokaal ontwikkelen

Nodig: Node.js 22.

```bash
npm install
```

```bash
cp .env.example .env
```

Zet in `.env` `VITE_DEMO=true` om zonder Microsoft 365 te werken, of vul de waarden van stap 2 in. Start dan:

```bash
npm run dev
```

Met `VITE_DEMO=true` start de app als **lege proefomgeving**: klik *Starten als beheerder*, vul een naam in en de app richt zich in zoals bij een echte eerste inrichting (modules, rollen, leeftijdscategorieën, seizoen), maar met alle modules aan en zonder enige gegevens. Wie u in het Administration Center een rol geeft, verschijnt daarna in de lijst bij het aanmelden. Alles wordt in uw browser bewaard; met **Alles wissen en opnieuw beginnen** start u opnieuw. Gebruik ook hier geen echte gegevens van spelers of ouders zolang de DPIA, de verwerkersovereenkomsten en de toestemmingen niet rond zijn.

Met daarbij `VITE_DEMO_VOORBEELDEN=true` krijgt u de **demo met fictieve voorbeelden** (voor de tests): u kiest een fictieve gebruiker (Super Administrator, clubadmin, TVJO, trainer U12 A, ...). Met **Demogegevens terugzetten** begint u opnieuw.

## Testen

```bash
npm test
```

Dit zijn unittests voor de rechtenlogica, de importcontrole, de opslag in SharePoint (met een nagebootste Graph, inclusief gelijktijdige wijzigingen) en het importverloop.

```bash
VITE_DEMO=true VITE_DEMO_VOORBEELDEN=true npm run build && npm run e2e
```

Dit is een browsertest (Playwright) die de demo met voorbeelden doorloopt met trainer, medisch, Super Administrator, TVJO en de andere rollen.

```bash
VITE_DEMO=true npm run build && npm run e2e:leeg
```

Dit test de lege proefomgeving: inrichten, elke module openen zonder voorbeeldgegevens, opnieuw beginnen.

> De koppeling met een echte SharePoint is nog niet getest, want er was geen testomgeving. Test bij de eerste inrichting eerst met fictieve gegevens.

## Techniek

- Vite + React + TypeScript, Tailwind CSS. Hash-routes (`#/spelers`), zodat GitHub Pages volstaat.
- Aanmelden met MSAL (`@azure/msal-browser`), met redirect en tokens in de sessieopslag van de browser.
- Gegevens via Microsoft Graph: één JSON-bestand per soort in de documentbibliotheek, geschreven met `If-Match` (eTag) tegen gelijktijdige wijzigingen.
- Datums worden als tekst `JJJJ-MM-DD` bewaard. Verwijzingen tussen bestanden gebeuren met id's.
- Elke schrijfactie via de app komt in `RO_Auditlog` (wie, wat, welk bestand, details).

| Map | Inhoud |
| --- | --- |
| `src/data/` | datamodel, opslag (SharePoint en demo), rechten, import, startgegevens |
| `src/paginas/` | schermen; `admin/` is het Administration Center |
| `e2e/` | browsertest |
| `.github/workflows/pages.yml` | bouwen, testen en publiceren |

## Back-up en herstel

- SharePoint bewaart versies van elk bestand (versiegeschiedenis) en een prullenbak van 93 dagen.
- Een vorige stand terugzetten kan per bestand via *Versiegeschiedenis* → *Terugzetten*.
- Overweeg Microsoft 365 Backup, of kopieer de map *Soccer app* maandelijks naar een afgeschermde plek.

## Opleidingsplan en leerlijnen

- **Leerlijn:** clubbrede leerdoelen per thema (balbezit, balverlies, omschakeling, techniek, fysiek, mentaal, keeper). Per leeftijd (U6 tot U21) een niveau: **A**anleren, **I**noefenen of **B**eheersen. TVJO en coördinatoren klikken op een vakje om het niveau te wijzigen en bewaren met *Leerlijn opslaan*. *Per leeftijd* toont wat een leeftijd leert, met wat nieuw is of een niveau stijgt.
- **Sportief jaarplan per week (weekdashboard):** in *Opleidingsplan → Jaarplannen → leeftijd* toont het tabblad **Weken** per blok een tegel per week (*Week 1*, *Week 2*...) met de teamfase en de wedstrijdsituatie; de huidige week is aangeduid. Een klik op een week toont alles van die week: teamtactisch (teamfunctie/teamfase, wedstrijdsituatie, teamtactics, restverdediging, basics), fysiek (cyclus, coördinatie, kracht, blessurepreventie, uithouding, snelheid) en mentaal, met de uitleg van de gebruikte afkortingen. Met *Vorige* en *Volgende* blader je door de weken. Het overzicht van de jaarplannen toont per leeftijd welke week het is, met een link naar die week.
- **Datums van de weken:** week 1 begint op de maandag van de ingestelde startdatum; rustweken (vakantie) tellen niet mee en schuiven de volgende weken op. TVJO en coördinatoren stellen dit in via *Startdatum en rustweken instellen*.
- **Ontwikkelingsdoelen:** het tabblad toont de fase (bv. ontplooiingsfase), het hoofddoel, de accenten, de doelen technisch, tactisch, mentaal en fysiek, de opbouw van een training en de begrippen.
- **Sportief jaarplan importeren (Excel):** de TVJO laadt het jaarplan van de club op via *Jaarplannen → Sportief jaarplan importeren*. Tabblad *Weken*: Leeftijd, Week, Blok en de velden hierboven (één punt per regel wordt een opsomming); tabblad *Doelen*: Leeftijd, Fase, Hoofddoel, Accenten, Technisch, Tactisch, Mentaal, Fysiek, Trainingsopbouw; tabblad *Begrippen*: Afkorting, Betekenis. *U10-U11* geldt voor U10 en U11. Je ziet eerst per leeftijd wat er gebeurt (nieuw of vervangt het weekplan). Een leeftijd zonder weken in het bestand houdt haar weekplan; zonder doelen worden enkel de afkortingen bijgewerkt. Een bestand met **enkel een tabblad Begrippen** voegt afkortingen toe of werkt ze bij bij alle jaarplannen van het seizoen, zonder weken of doelen te wijzigen. De inhoud komt in `RO_Jaarplannen.json` in SharePoint en staat **niet** in deze (publieke) code. Een week wijzigen kan ook in de app (*Week wijzigen*).
- **Op de trainingsfiche** staat bovenaan de jaarplanweek van de trainingsdatum (week, blok, teamfase en de inhoud), met een link naar die week.
- **Jaarplan per leeftijd en seizoen:** periodes (van maandag tot zondag) met titel, hoofdthema, per onderdeel (Basics, Teamtactics, Fysiek en coördinatie, Mentaal en sociaal, Keeper) een focustekst en de leerdoelen van die leeftijd, notitie en rustperiodes (vakanties). Een tijdlijn toont het seizoen in weken, met de open weken en de huidige week. Overlappende periodes geven een waarschuwing. *Kopieer van andere leeftijd* neemt de periodes van een ander jaarplan over.
- **Koppeling met trainingen:** de trainingsfiche toont de periode waarin de training valt.
- **Wie mag wat:** TVJO alles; coördinatoren maken en wijzigen leerlijnen en jaarplannen; trainers, assistenten, keepers- en fysiek trainers, clubadministratie en bestuur bekijken.
- Opslag: `RO_Leerdoelen.json` en `RO_Jaarplannen.json` in `Gegevens/`, aangemaakt bij de eerste bewaring.
- **Leerplan importeren (Excel):** de TVJO laadt het leerplan van de opleidingsvisie van Voetbal Vlaanderen op (het .xlsx-bestand, bv. uit de SharePoint-map *Sportieve jaarplannen*). De app leest het tabblad *TLeerlijn*: elke leerlijn wordt een leerdoel met onderdeel (Basic → **Basics**, Teamtactic → **Teamtactics**), thema (hoofdmoment balbezit, balverlies, omschakeling), Basic-thema (bv. Passing, Balaanname), spelfasen en teamprincipes. Per leeftijd: *Nieuw* → aanleren, *Reeds gekend* → inoefenen. Opnieuw importeren werkt bestaande leerdoelen bij. De inhoud komt in `RO_Leerdoelen.json` in SharePoint en staat **niet** in deze (publieke) code.
- **Op de trainingsfiche** kiest de trainer per onderdeel leerdoelen uit de leerlijn van zijn leeftijd (nieuwe leerdoelen staan aangeduid). Ze staan samen met de focus van het jaarplan op de fiche en in de PDF.
- Inhoud van de eigen sportieve jaarplannen (periodes) wordt per periode en onderdeel ingevoerd in het jaarplan.
- De module staat bij een nieuwe inrichting **uit**. In de demo staat ze aan.

## Evaluaties (fase 3)

- **Overzicht per team**: elke speler met de laatste evaluatie, de status en het gemiddelde. Met *Evalueren* start een nieuwe evaluatie.
- **Evaluatie aanmaken**: wie voor een team evaluaties mag aanmaken (trainers), ziet bovenaan de knop *+ Evaluatie aanmaken*. Die toont alle spelers die op dat moment in het team zitten (met de laatste evaluatie en, tijdens een evaluatiemoment, *gedaan* of *nog te doen*); een klik op een naam opent een nieuwe evaluatiefiche. Wie meer teams heeft, kiest eerst het team.
- **Evaluatie invullen**: per criterium een score op de schaal van het formulier (tik op het getal), met een optionele opmerking, en daarna sterktes en werkpunten. Bij elk criterium staat of de speler beter of minder scoort dan bij de vorige goedgekeurde evaluatie.
- **Verloop**: *concept* → *ingediend* (wacht op goedkeuring) → *goedgekeurd* → *gepubliceerd*. Wie mag goedkeuren, kan een evaluatie met een opmerking terugsturen naar concept. *Gepubliceerd* betekent klaar om met speler en ouders te bespreken; spelers en ouders hebben nog geen eigen toegang.
- **Rechten** (startvoorstel uit de blauwdruk, aanpasbaar): TVJO maakt formulieren, keurt goed en publiceert; sportief coördinator keurt goed en publiceert voor zijn teams; hoofdtrainer vult in en dient in; assistent-, keepers- en fysieke trainer maken een concept en zien enkel hun eigen evaluaties; clubadministrator en bestuur bekijken.
- **Formulieren** (Evaluaties → Formulieren, voor de TVJO): naam, leeftijden, voor veldspelers of keepers, de schaal (1 tot 3, 4, 5 of 10 met eigen labels) en de criteria per rubriek (techniek, spelinzicht, fysiek, mentaal, keeper). Zijn er nog geen formulieren, dan voegt *Standaardformulieren toevoegen* drie voorstellen toe (U8-U13, U14-U21 en keepers). Bestaande criteria houden hun code, zodat de vergelijking met vroegere evaluaties blijft kloppen.
- **Spelersprofielen importeren (Excel)** (Evaluaties → Formulieren): de TVJO kiest één of meer spelersprofielen van de club (.xlsx, per positie) en de leeftijden (standaard U16, U17 en U19 als die bestaan) en een schaal. Elk profiel wordt een evaluatieformulier *Spelersprofiel <positie>* met **zelfscore**. De blokken worden rubrieken: voetbalintelligentie → spelinzicht, functionele techniek → techniek (bij de doelman: keeper), atletisme → fysiek, voetbalpersoonlijkheid → mentaal; de tussenkop (bv. *Progressieve opbouw & aanvallen*) staat als uitleg bij elke uitspraak. Regels met de naam van een speler of een periode worden niet ingelezen. Opnieuw importeren werkt het formulier met dezelfde naam bij; uitspraken met dezelfde tekst houden hun code. De profielen zelf staan niet in de code (publieke repository); ze blijven bij de club.
- **Zelfscore**: bij een formulier met *Ook een score van de speler zelf* staat onder elk criterium een rij *Speler zelf*. De trainer neemt daar de score over die de speler op papier gaf (spelers hebben geen toegang tot de app). Verschillen speler en coach 2 punten of meer, dan toont de evaluatie *speler ziet het … hoger/lager: bespreken*. In POP/PAP vermeldt een voorstel uit de evaluatie ook de score van de speler zelf. Nieuwe kolommen `Zelfscore` (formulieren) en `Zelfscores` (evaluaties); bestaande formulieren en evaluaties hebben ze niet en werken zoals voorheen.
- **Evaluatiemomenten** (Evaluaties → Momenten, voor de TVJO): evaluatierondes van het seizoen met een naam (bv. *Winterevaluatie*), een start, een deadline en de leeftijden (geen = alle). Per moment en per team: hoeveel spelers geëvalueerd en ingediend zijn en wie nog ontbreekt. Een nieuwe evaluatie hoort automatisch bij het lopende moment (keuzelijst *Evaluatiemoment*, de periode krijgt de naam van het moment). Een evaluatie zonder moment telt mee als haar datum binnen het moment valt. Trainers zien het moment boven hun team (*x van y spelers geëvalueerd*), een kolom *gedaan / nog te doen* per speler en op hun startpagina het blok **Te evalueren**, vanaf de start tot 14 dagen na de deadline. Gegevens: `RO_Evaluatiemomenten.json` en de nieuwe kolom `MomentId` bij evaluaties (ontbreekt = geen moment).
- **Verloop in het spelersdossier**: per rubriek een kleine grafiek over alle goedgekeurde en gepubliceerde evaluaties (ook over de seizoenen heen), met de score van de coach (volle lijn) en die van de speler zelf (stippellijn). Omdat formulieren een andere schaal kunnen hebben, staat de score als percentage van de schaal (1 = 0 %, hoogste = 100 %); de tooltip en *Als tabel* tonen de echte scores. Heeft de speler POP/PAP's uit meer seizoenen, dan staat er ook *POP/PAP per seizoen* met de doelen en hun status.
- In het **spelersdossier** staan de evaluaties die u mag zien.
- Gegevens: `RO_Evaluatieformulieren.json` en `RO_Evaluaties.json` (worden aangemaakt bij het eerste gebruik).

### Trainers evalueren (vervangen)

Trainers evalueren gebeurt in de module **Trainersevaluatie** (hieronder). De tabbladen *Trainers (oud)* en *Mijn evaluaties (oud)* en de lijst `RO_StafEvaluaties` blijven enkel bestaan voor evaluaties die er al in staan; zijn er geen, dan zijn de tabbladen verborgen. Bestaande formulieren met *Formulier over: Trainers* blijven bewaard.

## Trainersevaluatie (module 26)

Ontwikkelingsgericht evalueren van trainers: zelfevaluatie, observatie, gesprek en maximaal drie werkpunten die bij de volgende evaluatie opgevolgd worden. Er zijn bewust **geen ranglijsten, klassementen of gemiddelden per trainer** in lijsten en geen vergelijkingen tussen trainers.

- **Rollen**
  - *Beheerder* (recht Goedkeuren clubbreed, standaard de TVJO; de Super Administrator ook): beheert het template, wijst evaluatoren toe, ziet alle evaluaties, kan een afgesloten evaluatie heropenen (met reden in het logboek) en kan evaluaties archiveren of verwijderen. Elke inzage door de beheerder (als hij niet de trainer of evaluator is) komt in de auditlog.
  - *Evaluator*: maakt evaluaties aan voor de trainers die de beheerder hem toewees (tabblad *Evaluatoren*), observeert, scoort, voert het gesprek, legt werkpunten vast en bevestigt het akkoord. Hij heeft het recht Aanmaken op de module nodig.
  - *Trainer*: ziet enkel de eigen evaluaties, en pas nadat de evaluator de zelfevaluatie gevraagd heeft (of verder ging zonder). Hij vult de zelfevaluatie in en ziet de score van de evaluator pas vanaf de stap Gesprek.
  - Andere gebruikers zien de module niet.
- **Werkstroom** (voortgangsbalk met zeven stappen, de actieve stap in het geel):
  1. *Aangemaakt*: trainer, ploeg, moment (tussentijds in januari of eindgesprek in mei) en gespreksdatum. De spelvorm en het vereiste diploma komen uit het template, via de leeftijd van de ploeg. In deze stap ziet **enkel de evaluator** de evaluatie: hij observeert en scoort al, en kan de gespreksdatum nog aanpassen (tot het gesprek). Daarna kiest hij:
     - **Zelfevaluatie vragen aan de trainer**: de evaluatie gaat naar stap 2 en de trainer krijgt op zijn startpagina de opdracht *Zelfevaluatie invullen* met de deadline. Bij een trainer met een e-mailadres biedt de app een vooraf ingevulde e-mail aan (via het eigen e-mailprogramma). Zolang de trainer nog niets invulde, kan de evaluator de vraag terugnemen (*Vraag om zelfevaluatie terugnemen*, terug naar stap 1).
     - **Verder zonder zelfevaluatie**: meteen naar stap 3; het gesprek kan dan met enkel de scores van de evaluator (kolom *ZonderZelf* in de lijst).
     Elke keuze komt in het logboek.
  2. *Zelfevaluatie*: per competentie een zelfscore (1 tot 4 of n.v.t.) en een toelichting. Deadline: één week voor het gesprek.
  3. *Observatie*: de evaluator registreert trainingen en wedstrijden (datum en notitie) en scoort. Met minder dan twee trainingen of zonder wedstrijd waarschuwt de app. De evaluator kan al tijdens stap 2 observeren en scoren; de trainer ziet dat niet.
  4. *Gesprek*: pas als alle competenties door beide partijen gescoord zijn (of n.v.t.; zonder zelfevaluatie enkel door de evaluator). Zelfscore en score evaluator staan naast elkaar; een verschil van twee niveaus of meer staat bovenaan en is geel gemarkeerd.
  5. *Afspraken*: sterke punten en maximaal drie werkpunten, elk met concrete actie, ondersteuning door de club en deadline.
  6. *Akkoord*: trainer en evaluator bevestigen elk (datum wordt bewaard). Daarna is de evaluatie vergrendeld.
  7. *Opvolging*: bij de volgende evaluatie van dezelfde trainer staan de vorige werkpunten als eerste blok, met *Gehaald?* (ja/nee) en een opmerking.
- **Meldingen** op de startpagina (blok *Trainersevaluatie*): voor de trainer de zelfevaluatie (dringend vanaf twee dagen voor de deadline), voor de evaluator een klaar zelfevaluatie, voor beiden een gevraagd akkoord. De trainer krijgt de melding pas als de zelfevaluatie gevraagd is. De app verstuurt zelf geen e-mails.
- **Bestaande evaluaties**: evaluaties die vóór deze wijziging aangemaakt werden, staan meteen op *Zelfevaluatie* (de trainer ziet ze al). Heeft de trainer nog niets ingevuld, dan zet de evaluator ze met *Vraag om zelfevaluatie terugnemen* terug op *Aangemaakt*. Op SharePoint krijgt de lijst `RO_Trainersevaluaties` de nieuwe kolom `ZonderZelf` (ja/nee); ontbreekt ze, dan geldt *nee*.
- **Overzicht**: kaarten met trainer, ploeg, moment en status, met filters op seizoen, moment, werking en status (beheerder ook: gearchiveerd).
- **Trainersdossier** (`/trainersevaluatie/trainer/…`): alle afgesloten evaluaties van één trainer over de seizoenen heen, met per competentie de zelfscore en de score van de evaluator. Voor een trainer die de club verlaat: *Alles archiveren* of *Alles verwijderen* (definitief, in de auditlog).
- **Template** (beheerder): de beoordelingsschaal (vier niveaus met naam en omschrijving, n.v.t. bestaat altijd), de competenties (nummer, titel, criteria, *wat je ziet* per niveau, actief), de spelvormen (vereist diploma, accent voetbalinhoud bij competentie 3, accent wedstrijd bij competentie 4, leeftijden) en de werkingen (leeftijden, voor de filter). De teksten van de club staan **niet in de code** (publieke repository): de beheerder neemt ze over uit het evaluatiedocument van de club. Een evaluatie bewaart bij het aanmaken een kopie van het template, dus wijzigingen gelden enkel voor nieuwe evaluaties.
- **Tekstblokken** (template, tabblad *Template* → *Tekstblokken*): open vragen zonder score na de competenties, bv. *7. Feedback trainer* of *8. Algemene samenvatting + vooruitzicht volgend seizoen*. Per blok: nummer, titel, uitleg of hulpvragen, actief, en **wie het invult**:
  - *de trainer*: tijdens de zelfevaluatie en tijdens gesprek en afspraken; de evaluator ziet het vanaf de observatie.
  - *de evaluator*: van het aanmaken tot en met de afspraken; de trainer ziet het vanaf het gesprek.
  Net als de competenties komen tekstblokken enkel in **nieuwe** evaluaties: bestaande evaluaties blijven ongewijzigd. Ze staan ook op het lege formulier en in Word-sjablonen (`{t1_titel}`, `{t1_tekst}` … of de lus `{#tekstblokken}`). Op SharePoint krijgen `RO_TrainersevaluatieTemplate` de kolom `Invuller` en `RO_Trainersevaluaties` de kolommen `Tekstblokken` en `Teksten`; ontbreken ze, dan zijn er geen tekstblokken.
- **Afdrukken**: elke evaluatie met *Afdrukken / PDF* (via de browser) en het lege formulier voor op papier (*Leeg formulier afdrukken*). Op papier en in de PDF staat alle tekst van de tekstvakken volledig (een tekstvak groeit mee met de inhoud, ook op het scherm), de gekozen scores en de voortgangsbalk in kleur en ingevulde velden niet vervaagd. Dat geldt voor elk tekstvak in de app. Elke afdruk en PDF vanuit de app (via *Afdrukken*) heeft het clublogo rechtsboven, ook de trainingsfiche (PDF). In exact de opmaak van de club: met een Word-sjabloon (zie *Word-sjablonen* hieronder).
- **Overnemen uit Word** (tabblad *Template*): kies het evaluatiedocument van de club (.docx). De app herkent de schaal (tabel Score | Niveau | Omschrijving), de competenties (alinea "1. Titel", alinea "Criteria: …" en tabel Score | Wat je ziet) en de spelvormen (tabel Spelvorm | Diploma | voetbalinhoud | wedstrijd), toont een samenvatting en neemt ze over na bevestiging. Bestaande niveaus en competenties met hetzelfde nummer en spelvormen met dezelfde naam worden bijgewerkt. Leeftijden in de naam van een spelvorm (bv. U14-U15) worden aangeduid als die leeftijden bestaan; de andere duid je zelf aan. Het document zelf wordt niet bewaard.
- **Rechten** (enkel bij een nieuwe inrichting): TVJO alles (beheerder); sportief coördinator bekijken en aanmaken (evaluator, na toewijzing); hoofdtrainer, assistent-, keepers- en fysieke trainer bekijken (eigen evaluaties). **Bestaande installatie**: *Administration Center → Modules → Nieuw in de app* → *Trainersevaluatie* → *Inschakelen*; geef daarna in *Rollen en rechten* wie evaluator is het recht Aanmaken.
- **Privacy**: evaluaties zijn persoonsgegevens. De app toont ze enkel aan de beheerder, de evaluator en de trainer zelf. De bestanden staan in de map Gegevens (die alle stafleden in SharePoint kunnen lezen, zodat trainers hun eigen evaluatie kunnen openen); de afscherming gebeurt in de app. Bewaartermijnen worden bevestigd in de DPIA.
- Gegevens: `RO_TrainersevaluatieTemplate`, `RO_TrainersevaluatieEvaluatoren` en `RO_Trainersevaluaties` (scores, observaties, werkpunten, opvolging en logboek als JSON).


## Evaluatieformulieren zelf opbouwen

Wie de formulieren beheert (*Evaluaties → Formulieren*), bouwt een formulier volledig zelf op:

- **Categorieën**: eigen blokken van de club (bv. per fase of thema), in een zelfgekozen volgorde (↑ ↓), hernoemen of verwijderen. Bij het invullen staan de vaardigheden per categorie, met een gemiddelde per categorie. Zonder categorieën groepeert de app zoals vroeger per rubriek.
- **Vaardigheden (criteria)**: titel, uitleg, categorie, volgorde (↑ ↓) en een rubriek. De rubriek blijft nodig voor het verloop in het spelersdossier en de statistieken.
- **Invulveld** per vaardigheid: *score en opmerking* (standaard), *enkel score* of *enkel tekst* (een open vraag, telt niet mee in de gemiddelden).
- **Verplicht**: een evaluatie kan pas ingediend worden als elke verplichte vaardigheid een score, een antwoord of n.v.t. heeft.
- **N.v.t.**: per formulier aan te zetten; dan kan bij elke score ook *n.v.t.* gekozen worden. Dat telt niet mee in de gemiddelden.
- **Schaal**: 3, 4, 5 of 10 niveaus met eigen labels (bv. 3 · 6 · 9).
- **Kopiëren**: *Formulier kopiëren* maakt een kopie (nog niet actief) om een variant te maken, bv. per positie.
- Verder zoals voorheen: leeftijden, alle spelers / veldspelers / keepers, zelfevaluatie van de speler, actief of niet. Een gebruikt formulier kan niet verwijderd worden, wel uitgezet.
- Opslag: de criteria blijven in de kolom `Criteria` (met de nieuwe velden `categorie`, `invulveld`, `verplicht`); nieuwe kolommen `Categorieen` en `Nvt` in `RO_Evaluatieformulieren`, en `Nvt` in `RO_Evaluaties`. Alles mag ontbreken: bestaande formulieren en evaluaties werken zoals voorheen.

## Word-sjablonen voor evaluaties

De club kan voor elke soort evaluatie zelf een Word-sjabloon (.docx) opladen: in *Trainersevaluatie* (beheerder) en in *Evaluaties* (wie de formulieren beheert) via het tabblad *Word-sjablonen*. Een spelerssjabloon geldt voor alle formulieren of voor één formulier.

- In het Word-bestand staat op elke plaats waar een gegeven moet komen een veld tussen accolades, bv. `{trainer}`, `{c1_zelf}` of `{w1_werkpunt}`. De lijst van velden staat in het scherm (*Welke velden kan ik gebruiken?*). Een tabelrij met `{#lijst}` … `{/lijst}` wordt herhaald voor elk element (bv. `{#criteria}` bij spelersevaluaties).
- Bij een evaluatie verschijnt per actief sjabloon een knop *Word: (naam)*: de app vult de velden in en maakt een nieuw Word-bestand. Logo, kleuren, lettertype, kop- en voettekst en de vaste teksten blijven zoals in het sjabloon. Een PDF maak je in Word (Opslaan als PDF). *Leeg formulier (Word)* maakt het formulier zonder ingevulde gegevens (bij trainersevaluaties met de competenties van het huidige template).
- De app toont wat de lezer mag zien: een trainer krijgt de score van de evaluator pas vanaf het gesprek, een evaluator de zelfscore pas vanaf de observatie.
- Bij het opladen controleert de app de velden; een veld dat de app niet kent, blijft in het document staan en wordt gemeld (ook later via *Velden nakijken*). Een veld mag in Word over meerdere stukjes opmaak verdeeld zijn.
- Het sjabloon wordt in de gegevens van de club bewaard (lijst `RO_Sjablonen`, max. 1,5 MB), niet in de code. In de proefomgeving (gegevens in de browser, enkele MB) blijft het Word-bestand apart op het toestel waar het opgeladen werd (zoals de filmpjes): het komt niet in de back-up en moet op elk toestel opnieuw opgeladen worden. Een volle browseropslag geeft nu een duidelijke melding. *Uitschakelen* verbergt de knop; *Verwijderen* wist het sjabloon (evaluaties blijven).
- Geen extra rechten nodig: wie de evaluatie mag zien, mag ze als Word-bestand maken.

## POP/PAP, persoonlijk ontwikkelingsplan / persoonlijk actieplan (fase 3)

Vroeger IOP genoemd. Intern heten de module en het gegevensbestand nog `iop` en `RO_IOP.json`, zodat bestaande gegevens blijven werken.


- **Overzicht per team**: per speler hoeveel doelen bereikt zijn, doelen over de deadline, de laatste opvolging en wanneer het POP/PAP besproken werd. Met *POP/PAP starten* maakt u er een aan.
- **POP/PAP aanmaken**: wie POP/PAP mag aanmaken (trainers), ziet de knop *+ POP/PAP aanmaken*, net zoals bij Evaluaties. Die toont alle spelers die op dat moment in het team zitten. Een klik op een naam met *nieuw* start de POP/PAP-fiche; wie al een POP/PAP heeft voor dit seizoen, staat erbij met *openen* en het aantal bereikte doelen. Bij *Starten met* kies je vooraf een template (of *Lege fiche*): de fiche krijgt de doelen, de aanpak en de afspraken van de template; de deadlines worden berekend vanaf vandaag. Templates van de leeftijd van het team staan voorop. Onder *Hoe pak je een POP/PAP aan?* staan de stappen (kijken, gesprek, 2 à 3 doelen, aanpak, deadline, opvolgen, bijsturen) en het voorbeeld. Zonder team zegt de pagina wat er ontbreekt.
- **Geen spelers?** Evaluaties en POP/PAP tonen de spelers die vandaag in het team zitten (startdatum voorbij, geen einddatum of einddatum nog niet voorbij). Staat er niemand, dan zegt de pagina waarom: spelers die pas vanaf een latere datum in het team staan, spelers met een voorbije einddatum, of nog geen spelers in het team.
- **Templates** (*Templates bekijken en beheren*, `/iop/templates`): een eerste aanzet voor een fiche. Per template een naam, een leeftijd (of alle leeftijden), een omschrijving, doelen (titel, rubriek, wat willen we zien, aanpak, aantal weken tot de deadline) en voorbeeldafspraken. Twee templates van de app staan er altijd: het *Basistemplate (app)*, de structuur van een POP/PAP met één doel per rubriek (techniek, spelinzicht, fysiek, mentaal), met invulhulp in plaats van inhoud en deadlines over 8 en 12 weken (standaard gekozen zolang de club geen eigen template voor de leeftijd heeft), en het *Standaardvoorbeeld (app)*: drie algemene invulvoorbeelden (techniek, spelinzicht, mentaal), geen norm of leerplan; met *Kopie maken* wordt het een eigen template van de club. Op een fiche maakt *Bewaren als template* een template van de doelen en afspraken (zonder speler, opvolging of status; deadlines worden weken). Rechten: wie POP/PAP mag aanmaken of wijzigen, maakt templates en past de eigen templates aan; templates van anderen wijzigen of verwijderen vraagt het recht Verwijderen (V). Een template verwijderen verandert geen fiches. Gegevens: `RO_IOP_Templates.json` (wordt aangemaakt bij het eerste gebruik, geen spelersgegevens).
- **Doelen**: titel, rubriek, wat we willen zien, hoe we eraan werken, een deadline en de status (open, loopt, bereikt, niet bereikt). Onder de doelen staan **voorstellen uit de laatste goedgekeurde evaluatie**: de criteria met de laagste score (onder het midden van de schaal) die nog geen doel zijn.
- **Doel uit een evaluatieformulier**: via *Doel uit het formulier* kiest de trainer zelf een uitspraak uit een formulier (bv. een spelersprofiel), per rubriek, ook als ze niet het laagst scoort. Bij elke uitspraak staan de scores van de laatste evaluatie met dat formulier (coach en speler zelf). Eerst staan de formulieren van de eigen evaluaties van de speler, daarna die van de leeftijd.
- **Gekoppeld aan het sportief jaarplan**: via *Doel uit het jaarplan* kies je een ontwikkelingsdoel van de leeftijd van het team (technisch → Techniek, tactisch → Spelinzicht, mentaal → Mentaal, fysiek → Fysiek); het doel krijgt als bron *Jaarplan U12: technisch*. Rechts staan de fase, het hoofddoel en de accenten van die leeftijd, met een link naar alle ontwikkelingsdoelen. Doelen die de speler al heeft, worden niet meer voorgesteld; ook bijna gelijke titels (bv. *Uitkomen bij hoge ballen* en *Uitkomen en hoge ballen*) tellen als hetzelfde doel.
- **Opvolging**: korte notities met datum, eventueel bij een doel, in een tijdlijn.
- **Afspraken met speler en ouders** en de datum waarop het POP/PAP besproken werd.
- **Afronden** aan het einde van het seizoen; heropenen kan.
- **Rechten** (startvoorstel, aanpasbaar): TVJO en sportief coördinator alles; jeugdcoördinator, hoofdtrainer, assistent-trainer, keeperstrainer en fysieke trainer bekijken, aanmaken en wijzigen (doelen, opvolging, afspraken, afronden); clubadministrator bekijkt. Trainers enkel voor hun eigen team. Bestaande installaties: geef de rollen het recht A en W voor POP/PAP in Administration Center → Rollen.
- Het POP/PAP staat ook in het **spelersdossier**. Gegevens: `RO_IOP.json` (wordt aangemaakt bij het eerste gebruik).
- **Afdrukken / PDF** (op de fiche): een nette afdruk voor speler en ouders met het clublogo, de doelen in een tabel (doel, rubriek, wat willen we zien, hoe werken we eraan, deadline, status), de afspraken en de datum van het gesprek. De invulvelden en de knoppen staan niet op papier. Twee vinkjes: *Opvolging meegeven* (de notities van de staf, standaard niet, want het document is voor speler en ouders) en *Ruimte voor handtekeningen* (speler, ouder, trainer). Een PDF maak je in het afdrukvenster van de browser (*Opslaan als PDF*).
- **Word-sjabloon voor POP/PAP**: wie POP/PAP mag verwijderen (standaard de TVJO en de sportief coördinator), laadt onderaan *Templates bekijken en beheren* een eigen Word-bestand (.docx) op in de opmaak van de club, zoals bij de evaluaties (zie *Word-sjablonen voor evaluaties*). Velden: `{speler}`, `{team}`, `{seizoen}`, `{status}`, `{besproken}`, `{afspraken}`, `{aantal_doelen}`, `{bereikt}`, `{vandaag}`, per doel `{d1_titel}` … `{d10_titel}` met `_rubriek`, `_toelichting`, `_aanpak`, `_deadline`, `_status`, en de lussen `{#doelen}…{/doelen}` en `{#opvolging}…{/opvolging}` (de opvolging enkel als *Opvolging meegeven* aangevinkt is). Op de fiche verschijnt dan een knop *Word: (naam)*. Wie het POP/PAP mag zien, mag het als Word-bestand maken.
- **Overzicht per team** (`/iop/overzicht`, link *Overzicht per team* voor wie meer dan één team ziet, bv. de TVJO): per team van het actieve seizoen hoeveel spelers een POP/PAP hebben, hoeveel besproken zijn, de bereikte doelen, doelen over de deadline, lopende plannen zonder opvolging of gesprek in de laatste 4, 6 (standaard), 8 of 12 weken, en afgeronde plannen. Filter op leeftijd. *x aandacht* toont per speler waarom: nog geen POP/PAP, nog geen doelen, niet besproken, doelen over de deadline, niet (meer) opgevolgd. *Herinnering* opent een mail in Outlook naar de staf van het team met een rol die POP/PAP mag aanmaken of wijzigen (enkel wie een e-mailadres heeft). Geen nieuwe gegevens: alles komt uit `RO_IOP.json` en de teams.

## Huiswerk en spelersportaal (module 23, voorbereiding)

Spelers voeren thuis een opdracht uit (bv. 10 keer hooghouden, links en rechts afwisselen), laten zich filmen (bv. door een ouder) en laden het filmpje op. De trainer bekijkt het en geeft 1 tot 5 sterren. Met hun sterren spelen spelers onderdelen voor hun eigen avatar vrij.

**Belangrijk: het spelersportaal staat enkel open in de demo en de proefomgeving, met fictieve gegevens.** Spelers en ouders krijgen pas echt toegang als de DPIA, de verwerkersovereenkomsten en de toestemmingen (ook voor beeldmateriaal van minderjarigen) rond zijn en de koppeling met Microsoft 365 (Entra) werkt. Tot dan krijgt een speler of ouder in de echte omgeving de melding dat het portaal nog niet open is. Openen gebeurt met de build-instelling `VITE_SPELERSPORTAAL=true`.

**Voor de staf** (*Huiswerk* in het menu, `/huiswerk`):
- **Nieuwe opdracht**: titel, uitleg voor de spelers, zichtbaar vanaf, deadline, optioneel een link naar een voorbeeld, en voor wie: heel het team of enkele spelers (een groep).
- **Overzicht per team**: per opdracht hoeveel spelers ingediend hebben en hoeveel filmpjes nog op sterren wachten. Onderaan de sterren en de avatar van elke speler.
- **Bekijken en beoordelen**: per speler de stand (nog te doen, te laat, ingediend, beoordeeld), het filmpje, 1 tot 5 sterren en feedback voor de speler.
- **Delen met het team**: filmpjes zien enkel de trainers en coördinatoren. Met *Delen met het team* mogen de ploegmaats een filmpje bekijken (bv. als voorbeeld); doe dit enkel als de speler en de ouders akkoord zijn.
- **Melding**: op de startpagina staat *Huiswerk te beoordelen* zodra er een filmpje wacht.
- **Bekijken als speler**: met de knop *Bekijken als speler* (of *als speler bekijken* bij een opdracht) open je het spelersportaal zoals een speler van het team het ziet, zonder af te melden en zonder rol als trainer of speler. In de demo en de proefomgeving kan je er ook een testfilmpje opladen en het daarna zelf beoordelen; zo test een beheerder heel de werking alleen. In de echte omgeving is het enkel bekijken. Je ziet enkel spelers van teams waarvoor je huiswerk mag bekijken.

**Voor spelers en ouders** (spelersportaal): na het aanmelden zien zij enkel het portaal, nooit de app van de staf.
- Hun opdrachten met uitleg en deadline, een melding *Nieuw huiswerk* sinds het vorige bezoek, en het opladen van een filmpje (met de afspraak: film enkel jezelf). Zolang de trainer nog geen sterren gaf, kan een ander filmpje het vorige vervangen.
- Per opdracht *Wie heeft al ingediend?*: voornaam en eerste letter van de familienaam van de ploegmaats met een vinkje, nooit hun filmpje, tenzij de trainer het deelde.
- Sterren, feedback van de trainer en **Mijn avatar**: huidskleur, kapsel, haarkleur, shirt, broek en een extra. Elk onderdeel heeft een aantal sterren om het vrij te spelen; sterren worden niet uitgegeven. De sterren tellen per opdracht één keer (het laatste filmpje). Het ontwerp van de avatar is eigen en eenvoudig.
- **Wie komt in het portaal?** Een speler of ouder met de rol *Speler* of *Ouder*, of een ouder zonder rol die zich aanmeldt met het contact-e-mailadres (1 of 2) op de spelersfiche van het kind. Een ouder met meerdere kinderen kiest bovenaan voor wie.
- In de proefomgeving staan de ouders (contact-e-mailadressen van de spelersfiches) op het aanmeldscherm onder *Spelersportaal (Huiswerk) als ouder bekijken*. In de demo staan een fictieve speler en ouder van U12 A in de lijst.

**Wat nog niet kan (eerlijk gezegd):**
- **Pushmeldingen op de gsm**: de app heeft geen eigen server. Een speler ziet nieuw huiswerk wanneer hij het portaal opent; als hij het toelaat, toont de browser een melding terwijl de app open is. Echte pushmeldingen vragen een dienst die berichten verstuurt (bv. via Microsoft 365, Teams of Power Automate) en volgen na de koppeling met Entra.
- **Filmpjes tussen toestellen**: in de demo en de proefomgeving blijft een filmpje op het toestel (de browser) waarmee het opgeladen werd. Een trainer op een andere computer ziet dan de melding dat het filmpje op een ander toestel staat. In productie komen de filmpjes in SharePoint, in een map met rechten per speler; dat wordt samen met de DPIA uitgewerkt.
- De bewaartermijn van de filmpjes (voorstel: tot het einde van het seizoen) wordt bevestigd in de DPIA.

**Rechten** (startvoorstel, aanpasbaar): TVJO alles (BAWVE); sportief coördinator, jeugdcoördinator en hoofdtrainer bekijken, aanmaken, beoordelen en verwijderen (BAWV); assistent-, keepers- en fysieke trainer bekijken, aanmaken en beoordelen (BAW); clubadministrator bekijkt (B); speler en ouder B (enkel het portaal). Trainers enkel voor hun eigen team; wie een opdracht gaf, kan ze ook verwijderen.

**Bestaande installatie (zoals de proefomgeving):** in *Administration Center → Modules* staat *Huiswerk* onder **Nieuw in de app**. Kies *Huiswerk toevoegen* en daarna *Inschakelen*: de standaardrollen die nog geen rechten voor Huiswerk hebben, krijgen het startvoorstel hierboven (aanpasbaar in *Rollen en rechten*). Er verandert niets aan de bestaande gegevens.

Gegevens: `RO_Huiswerk.json` (opdrachten), `RO_Huiswerk_Inzendingen.json` (wie wat wanneer opleverde, sterren, feedback, gedeeld) en `RO_Avatars.json` (gekozen onderdelen). Ze worden aangemaakt bij het eerste gebruik.

## Cluboverzicht (module 24)

Per team in één oogopslag wie er speelt en wie de staf is. Kies bovenaan een team, of bekijk alle teams naast elkaar (aantal spelers, staf en een rij initialen). In de teamweergave staat elke speler en elk staflid op een kaartje met een profielfoto, of de initialen zolang er geen foto is. Spelers staan op naam of op rugnummer; bij de staf staat de functie.

**Profielfoto's:**
- *Foto toevoegen*, *Andere foto* en *Verwijderen* op het kaartje. De foto wordt op het toestel verkleind (max. 320 px, enkele kB) en apart bewaard, zodat de lijst met personen licht blijft.
- Foto's toevoegen, wijzigen of verwijderen (bij spelers én staf) kan enkel wie *Wijzigen* (W) heeft op Cluboverzicht. Standaard is dat enkel de **TVJO** (en de Super Administrator, die alle rechten heeft). De anderen zien de foto's alleen.
- Voorlopig enkel fictieve beelden. Echte foto's van spelers pas na de DPIA en de toestemming voor beeldrecht (bij minderjarigen van de ouders).

**Rechten** (startvoorstel, aanpasbaar): TVJO bekijken en foto's beheren (BW); bekijken (B) voor clubadministrator, bestuurslid, sportief coördinator, jeugdcoördinator, hoofd-, assistent-, keepers- en fysieke trainer, medisch, teamafgevaardigde en hoofdscout. Trainers zien enkel hun eigen team(s).

**Bestaande installatie (zoals de proefomgeving):** in *Administration Center → Modules* staat *Cluboverzicht* onder **Nieuw in de app**. Kies *Cluboverzicht toevoegen* en daarna *Inschakelen*: de standaardrollen die nog geen rechten voor Cluboverzicht hebben, krijgen het startvoorstel hierboven. Er verandert niets aan de bestaande gegevens. Had u Cluboverzicht al ingeschakeld vóór deze aanpassing? Zet dan in *Rollen en rechten* bij **TVJO** voor Cluboverzicht ook **W** (Wijzigen) aan; een rol zonder W kan geen foto's meer toevoegen.

Gegevens: `RO_Profielfotos.json` (persoon, verkleinde foto, door wie). Wordt aangemaakt bij het eerste gebruik.

## Performance en fysieke testing (fase 4)

- **Testcatalogus**: de club beheert zelf haar tests (naam, categorie, eenheid, hoger of lager is beter, aantal pogingen, beste of gemiddelde telt, uitleg). Er is een knop om zeven algemene starttests toe te voegen.
- **Testmomenten** per team: kies de tests, vul per speler de pogingen in (komma mag). Naast elke score staat de vooruitgang tegenover het vorige testmoment en de **rang binnen de eigen leeftijdsgroep** (P0 tot P100).
- Die rang is berekend op **de eigen clubgegevens** (laatste score van elke speler van dezelfde leeftijd), niet op externe normen. Bij minder dan 3 scores staat er geen rang.
- **Spelers**: overzicht van de laatste scores per speler; per speler een fiche met het verloop van elke test en de belasting van de voorbije weken. Ook bereikbaar vanuit het spelersdossier.
- **Belasting** via sessie-RPE: na een training of wedstrijd geeft elke speler aan hoe zwaar het was (0-10). Weekbelasting = som van RPE × minuten. Is een week meer dan 1,5 keer het gemiddelde van de 4 weken ervoor, dan staat er een rode *sprong*. Dat is een signaal om het gesprek aan te gaan, geen diagnose.
- **Bewust niet gebouwd**: wellnessvragenlijsten (slaap, pijn, stemming). Dat zijn gezondheidsgegevens; eerst een DPIA en toestemmingen.
- **Rechten** (startvoorstel, aanpasbaar): TVJO alles; sportief coördinator, hoofdtrainer en fysieke trainer bekijken, invoeren en wijzigen; assistent-trainer bekijkt en voert in; jeugdcoördinator, keeperstrainer en medisch team bekijken. Trainers enkel voor hun eigen team.
- Gegevens: `RO_Tests.json`, `RO_Testmomenten.json` en `RO_Belasting.json` (worden aangemaakt bij het eerste gebruik).

## Scouting en rekrutering (fase 5)

Eén module voor het hele traject van een nieuwe speler of speelster: van gespot tot aangesloten. Trainers, scouts, de hoofdscout en de TVJO werken in dezelfde spelerfiche.

- **Spelerfiche** (*Nieuwe spelerfiche*): één sjabloon om alles meteen in te vullen, opgebouwd zoals het aanmeldingsformulier van de club. Speler (naam, man of vrouw, geboortedatum, nationaliteit, woonplaats); sportief (drie posities, voet, hoe gespot (bij *Andere* een tekstveld voor de toelichting), doelteam); **huidige club** en **contact huidige club**, of het vinkje *Nog nooit aangesloten in clubverband* (dan vallen de clubvelden weg en toont het overzicht *Nog nooit aangesloten*) (het uitgebreide sportief parcours per seizoen staat niet meer in het formulier; wat eerder ingevuld werd, blijft bewaard en gaat mee bij de aansluiting); het **fysiek profiel** (lengte, gewicht, resultaat VMA) staat niet meer in het formulier (eerder ingevulde waarden blijven bewaard); **contactgegevens** (naam en voornaam, GSM en e-mailadres van mama of papa), meteen in te vullen zonder datum van toestemming (relatie, adres en school staan niet meer in het formulier; eerder ingevulde waarden blijven bewaard en gaan mee bij de aansluiting); een notitie; plus de opvolging (fase, volgende actie, tegen wanneer, wie, stand van zaken). Een mogelijk dubbel dossier wordt gesignaleerd. Keuzes (positie, voet, hoe gespot, relatie, onderwijsvorm, ...) staan met een hoofdletter; de bewaarde waarden blijven dezelfde. **Blessures** uit het aanmeldingsformulier zijn bewust niet overgenomen: gezondheidsgegevens horen pas na de aansluiting in *Medisch*.
- **Tijdlijn in één oogopslag**: het *Overzicht* toont per speler de fase op een lijn (Gespot → Moet opgebeld worden → Opgebeld → Testtrainingen → Beslissing nemen → Aanbod gedaan → Akkoord, of Gestopt), de testtrainingen als blokjes, de **stand van zaken** (vrij tekstkader) en de volgende actie. Rode badges tonen wat moet gebeuren: bellen, actie te laat, feedback te laat, beslissen na 3 testtrainingen, aansluiten. Filter op fase.
- **Fiche opvolgen**: één knop *Opgebeld* (zet de fase en noteert het telefoontje), gebeurtenissen toevoegen (telefoon, mail, gesprek, notitie), elke fasewissel komt mee in de tijdlijn. *Aanbod*, *Akkoord* en *Gestopt* beslist de TVJO of de hoofdscout (recht G); stoppen vraagt een reden.
- **Testtrainingen**: een speler of speelster mag **3 keer gratis** meetrainen. Een veldspeler test altijd **bij de groep**; een keeper **2 keer bij de keeperstrainers en 1 keer bij de groep**. De app laat geen vierde test toe en geen test van de verkeerde soort. Plannen gaat vanuit een training uit de planning of met datum, uur en plaats; de trainers die feedback geven worden voorgesteld (hoofdtrainer en assistent van het team, of de keeperstrainers). Afgezegd telt niet mee, niet gekomen wel. *Trainers verwittigen* opent een mail in Outlook.
- **Melding aan de trainers**: op de dag van de test krijgen de betrokken trainers bij het openen van de app een **pop-up** (*speler X komt vandaag testen*), één keer per dag. Op *Start* staan de komende testtrainingen en de feedback die nog moet. Een echte pushmelding op de gsm vraagt een server en zit er (nog) niet in.
- **Feedback binnen 24 uur**: na elke testtraining vult elke betrokken trainer een kort formulier in (vier rubrieken 1-4, advies aanraden / twijfel / niet aanraden, sterktes, werkpunten). Na 24 uur staat de feedback in het rood bij de trainer, de TVJO en de hoofdscout. De TVJO en de hoofdscout zien elke feedback meteen in de fiche, ook samengevat over alle testtrainingen; een trainer ziet enkel de eigen feedback.
- **Hoofdscout** (nieuwe rol): ziet, net als de TVJO, alle spelers, alle verslagen en alle feedback, en krijgt op *Start* wat moet gebeuren. De rol moet in het Administration Center aan de juiste persoon toegekend worden.
- **Scouts**: opdrachten van de TVJO of hoofdscout (*Mijn opdrachten*), een snelverslag op de gsm in een minuut, een profiel als gemiddelde over alle verslagen en een shortlist per leeftijd en positie. Een scout ziet enkel de eigen fiches en verslagen en geen feedback van de trainers, zodat niemand elkaars oordeel beïnvloedt.
- **Importeren (Excel)**: wie spelerfiches mag aanmaken (recht A), maakt er in één keer meerdere aan vanuit een Excel- (.xlsx) of CSV-lijst: één speler per regel, met bovenaan een kopregel. Kolommen worden op hun naam herkend: naam (of voornaam en achternaam), geboortedatum of geboortejaar, geslacht, club, niveau, positie en positie 2 (gangbare benamingen zoals *keeper*, *CV* of *vleugel* worden vertaald naar de posities van de app; andere tekst blijft zoals hij is), voet, woonplaats, nationaliteit, lengte, gewicht, contact (naam, gsm en e-mail van mama of papa) en opmerkingen. Ook ruimere namen worden herkend (bv. *NAAM + VOORNAAM*, *Geboortedatum speler*), en de kopregel mag lager in het blad staan. Herkent de app de kolommen niet, dan kies je onder **Kolommen koppelen** zelf het werkblad, de regel met de kolomnamen en welke kolom bij welk veld hoort (minstens de naam). Andere kolommen worden niet ingelezen. Ook een lijst in blokken werkt: een titelregel (bv. een leeftijdsgroep) geldt als *groep* voor de spelers eronder, een herhaalde kopregel per blok wordt overgeslagen, en de groep komt bij de opmerkingen; in het voorbeeld kan je op groep filteren. *Score* en *Scout/tip*, kolommen zonder naam en tekst die geen e-mailadres is, gaan naar de opmerkingen. Een gsm-nummer dat Excel als getal bewaarde, krijgt zijn 0 terug. **Straat en huisnummer worden niet ingelezen**, van *postcode + gemeente* enkel de gemeente. Eerst een voorbeeld: regels zonder naam (lege sjabloonregels met enkel een jaartal worden stil overgeslagen) en spelers die al in scouting staan (zelfde naam en geboortejaar) of twee keer in het bestand, worden overgeslagen; wat niet helemaal overgenomen werd, staat erbij. Nieuwe fiches starten in *Gespot* met status *volgen*, met de import in de tijdlijn. Geen medische info importeren; echte spelers en ouders pas na de DPIA en met de nodige toestemming.
- **Externe contacten** (tabblad): een vrije lijst van contactpersonen bij andere clubs: club, naam, functie (vrij, met voorstellen zoals TVJO of jeugdcoördinator), gsm, e-mail, datum van het laatste contact en een vrije notitie (afspraken, wat besproken werd, Messenger, ...). Zoeken op alles; gsm en e-mail zijn aanklikbaar. Iedereen met toegang tot scouting ziet de lijst; wie fiches mag aanmaken (A) voegt contacten toe en wijzigt ze; verwijderen kan wie verwijderrecht heeft (V) of het contact zelf toevoegde. Gegevens: `RO_ScoutingContacten.json` in de afgeschermde map *Sportief*.
- **Aansluiten**: bij *Akkoord* zet één knop de speler in Spelersbeheer; daar vult de clubadministratie het team aan.
- **Vertrekkende spelers**: eigen spelers die de club verlaten volgen in de pijplijn met instelbare stappen (Melding vertrek → Gesprek → 🔒 Vrijgave → Vertrokken / Blijft), te bereiken vanuit scouting en rekrutering. Er is geen apart menu meer; wie enkel rechten op *Vertrekkende spelers* heeft (bv. de clubadministrator), komt via hetzelfde menu-item meteen op die pagina. De vroegere inkomende rekruteringsdossiers worden niet meer getoond: nieuwe spelers volg je in de spelerfiche.
- **Privacy**: contactgegevens, adres en school van de speler en de ouders enkel met de datum van hun toestemming, anders blijven de velden dicht. Geen foto's of gezondheidsinfo (ook geen blessures). Onder *Opschonen* staan fiches over de bewaartermijn (voorstel: 24 maanden zonder nieuw verslag, 6 maanden bij *niet weerhouden*; afgesloten vertrekdossiers na 12 maanden; te bevestigen in de DPIA).
- **Alles leegmaken** (onder *Opschonen*, enkel TVJO of hoofdscout, recht G en V): maakt scouting en rekrutering in één keer leeg, bv. na een proefimport. Je kiest wat: spelerfiches (met verslagen, testtrainingen en feedback), scoutingopdrachten, vertrekkende spelers en/of externe contacten; per keuze staat het aantal. Bevestigen door *LEEGMAKEN* te typen. Elke verwijdering komt in de auditlog; terugzetten kan enkel met een back-up. Spelers die al aangesloten zijn, blijven in Spelersbeheer. Een update van de app maakt nooit iets leeg: dit gebeurt enkel als iemand het zelf vraagt.
- **Waar de gegevens staan**: de fiches, opdrachten, verslagen en vertrekdossiers in de afgeschermde map *Sportief* (`RO_ScoutingSpelers.json`, `RO_Scoutingopdrachten.json`, `RO_Scoutingverslagen.json`, `RO_Rekrutering.json`). De testtrainingen en de feedback staan in *Gegevens* (`RO_Testtrainingen.json`, `RO_Testfeedback.json`), omdat de trainers ze moeten lezen en invullen; daarin staan enkel naam, geboortejaar, positie en club, geen contactgegevens.
- **Rechten** (startvoorstel, aanpasbaar): TVJO, sportief coördinator en hoofdscout alles; scouts aanmaken en eigen verslagen. Trainers hebben geen toegang tot de module, maar zien hun testtrainingen en geven feedback. Een bestaande installatie behoudt de bewaarde rechtenmatrix: zet de rol *Hoofdscout* er zelf bij.

## Medische opvolging (uitgebreid)

- **Nu in behandeling**: per speler de fase van terugkeer naar spel, het aantal dagen, de verwachte terugkeer (rood als die voorbij is) en wat de trainer ziet.
- **Terugkeer naar spel in 6 fasen**: rust en behandeling → individuele revalidatie → looptraining (niet beschikbaar) → aangepaste groepstraining → volledige groepstraining (beperkt beschikbaar) → wedstrijdfit (beschikbaar). Het medisch team zet de fase; de beschikbaarheid voor trainers volgt vanzelf en elke stap wordt met datum bewaard.
- **Beperking voor de trainer**: korte functionele tekst (wat mag wel of niet, bv. *geen duels*). De trainer ziet die in het spelersdossier en bij de aanwezigheden (⚠), nooit de diagnose.
- **Registratie**: soort (blessure, overbelasting, ziekte), ontstaan (training, wedstrijd, buiten de club) en lichaamsdeel; **verloop** als notities met datum; **documenten** als link naar de afgeschermde map Medisch (enkel https), zodat attesten nooit in de gewone map komen.
- **Cijfers** per seizoen en team: per lichaamsdeel, ontstaan en soort, met het gemiddeld aantal dagen afwezig. Bedoeld voor preventie; enkel voor het medisch team.
- Elke inzage van een dossier wordt gelogd. Bestaande registraties zonder fase krijgen automatisch een fase volgens hun status.

## Video en wedstrijdanalyse (fase 5)

De club filmt met **VEO**. De beelden blijven bij VEO: staf en spelers kijken met hun **eigen VEO-account**. RAC ONE bewaart geen beelden, enkel per opname de link, het tijdstip van de aftrap en de momenten die de staf markeert.

- **Opname koppelen**: in de lijst van gespeelde wedstrijden (of trainingen) van de laatste tien weken plak je de link uit VEO. Enkel https-links worden aanvaard; een link op veo.co krijgt de knop *Openen in VEO*.
- **Momenten markeren**: tijd in de opname (zoals VEO die toont, bv. 23:15), een tag (doelpunt, kans, balverlies, pressing, omschakeling, standaardfase, goed voorbeeld, werkpunt, ...), de betrokken spelers, een notitie en eventueel de link naar een clip die in VEO gemaakt werd.
- **Uit de wedstrijdfiche**: met het tijdstip van de aftrap en van de start van de tweede helft zet de app de doelpunten en kaarten uit de wedstrijdfiche als momenten op het juiste moment (wissels niet, nooit dubbel).
- **Terugvinden**: filter per tag en per speler; in het spelersdossier staat de kaart *Videomomenten*; per team een telling per tag.
- **Geen sprong naar het tijdstip**: we gaan er niet van uit dat een VEO-link naar een tijdstip kan springen. De app toont *in VEO naar mm:ss*, of de clip-link als die gemaakt werd.
- **Rechten** (startvoorstel, aanpasbaar): TVJO alles; sportief coördinator en hoofdtrainer bekijken, invoeren, wijzigen en verwijderen; assistent-trainer en keeperstrainer bekijken, invoeren en wijzigen; jeugdcoördinator en fysieke trainer bekijken. Trainers enkel voor hun eigen team.
- Gegevens in `Gegevens/RO_Video.json`. In de demo is de VEO-link fictief.

## Communicatie (fase 4)

Enkel voor de **staf** die de app gebruikt. Spelers en ouders worden hier niet bereikt.

- **Mededeling**: titel, tekst en doelgroep: de hele staf, de staf van één of meer teams (wie een rol heeft in dat team of in die leeftijdscategorie) of bepaalde rollen. Optioneel vastpinnen bovenaan en een einddatum; daarna verdwijnt ze uit *Voor mij*.
- **Belangrijk: lezen bevestigen**: de ontvanger klikt op *Gelezen*. Een gewone mededeling telt als gelezen zodra ze geopend wordt. Wordt de titel of tekst van een belangrijke mededeling aangepast, dan moet iedereen de nieuwe versie opnieuw bevestigen.
- **Wie las het?**: de afzender (en wie clubbreed mag wijzigen) ziet wie gelezen heeft en wie nog niet, en stuurt met **Herinnering via Outlook** een mail vanuit de eigen mailbox, met de ontvangers in BCC. Zijn het te veel adressen voor één link, dan kopieer je de adressen. De app verstuurt zelf niets en heeft daarvoor geen extra Microsoft-rechten nodig.
- **Dashboard**: ongelezen mededelingen staan bovenaan, belangrijke met *bevestigen*.
- **Rechten** (startvoorstel, aanpasbaar): clubadministrator, TVJO, sportief coördinator en jeugdcoördinator sturen naar iedereen en mogen alles wijzigen en verwijderen; bestuursleden sturen mededelingen; een hoofdtrainer stuurt enkel naar de staf van het eigen team en past enkel de eigen mededelingen aan; alle andere stafrollen lezen. Spelers, ouders en externe partners hebben geen toegang. Bij een bestaande inrichting voeg je het recht *communicatie* toe in Administration Center → Rollen.
- **Let op**: `Gegevens/RO_Mededelingen.json` is leesbaar voor iedereen met toegang tot de map *Gegevens*. De doelgroep is een filter in de app, geen afscherming: zet er geen medische of andere vertrouwelijke info in. Leesbevestigingen staan in `Gegevens/RO_Gelezen.json` en worden mee verwijderd met de mededeling. Een bewaartermijn voor oude mededelingen bepalen we in de DPIA.

## Formulieren en enquêtes (fase 3)

Enkel voor de **staf** die de app gebruikt.

- **Twee soorten**:
  - een **enquête** vult iedereen van de doelgroep één keer in, eventueel tegen een einddatum; zolang ze open is, kan je je antwoorden aanpassen;
  - een **doorlopend formulier** (bv. incidentmelding, materiaalaanvraag) kan je zo vaak indienen als nodig. Wie het formulier beheert, zet elke inzending op *nieuw*, *in behandeling* of *afgehandeld* en kan een notitie voor de indiener schrijven.
- **Bouwer**: start van een sjabloon (bevraging trainers, beschikbaarheid staf, incidentmelding, materiaalaanvraag) of van een leeg formulier. Vraagsoorten: kort en lang antwoord, één keuze, meerdere keuzes, schaal 1 tot 5, ja/nee, getal en datum; verplicht of niet. Een formulier blijft een **concept** tot je het openzet. Zijn er al antwoorden, dan kan je geen vragen meer weghalen of van soort veranderen.
- **Doelgroep** zoals bij Communicatie: de hele staf, de staf van teams of bepaalde rollen.
- **Resultaten** per vraag (tellingen, gemiddelde op de schaal, lijst met tekstantwoorden), **respons** met wie nog niet invulde en een **herinnering via Outlook** (BCC), en **export naar CSV** voor Excel. Cellen die met `=`, `+`, `-` of `@` beginnen, worden onschadelijk gemaakt.
- **Dashboard**: enquêtes die je nog moet invullen staan bovenaan.
- **Rechten** (startvoorstel, aanpasbaar): clubadministrator, TVJO en sportief coördinator maken formulieren, beheren alle formulieren en exporteren; de jeugdcoördinator maakt en beheert; bestuursleden maken formulieren; alle andere stafrollen vullen in. Wie een formulier maakt, ziet er de resultaten van en kan ze exporteren.
- **Niet anoniem.** Zonder server kan de app geen echte anonimiteit garanderen. Voor een anonieme bevraging gebruik je Microsoft Forms.
- **Let op**: `Gegevens/RO_Formulieren.json` en `Gegevens/RO_Inzendingen.json` zijn leesbaar voor iedereen met toegang tot de map *Gegevens*. Vraag dus geen gezondheids- of andere gevoelige gegevens.
- **Bewaartermijn** (voorstel, te bevestigen in de DPIA): antwoorden op een gesloten formulier ouder dan 24 maanden worden gesignaleerd en kunnen in één keer verwijderd worden.

## Tekentool (eigen module)

De tekentool is een aparte module, los van trainingsmanagement. Aanzetten in Administration Center → Modules.

- **Tekeningen** voor tactiek, standaardsituaties, opstellingen, oefeningen of andere, met animaties. Elke tekening heeft een titel, soort, omschrijving en coachingspunten.
- **Op schaal:** materiaal en doelen staan op de schaal van het gekozen veld (heel veld 105 × 68 m, half veld, kwart veld, gras zonder lijnen = 50 m breed, of een **oefenvak** met eigen afmetingen in meter). Een groot doel is 7,32 m, een loopladder 4 m, een hoepel 0,7 m, een bal 0,22 m, enz. Het materiaal verschilt per merk: dat zijn gangbare maten, per onderdeel aan te passen met *Ware grootte* (in meter) of de schuifregelaar *Grootte*. Wat op een groot veld te klein wordt om te zien (bal, hoedje, kegel …), krijgt een minimumgrootte; spelers en trainers blijven leesbaar (met rugnummer) en zijn dus groter dan ware grootte. Een schaalbalk linksonder toont de maat. Nieuwe tekeningen staan op schaal; bestaande tekeningen blijven zoals ze waren, tot je *Op schaal* aanvinkt (het vinkje naast *Veld*). Nieuw materiaal: markeerschijf (plat) en rebounder (kaatsnet).
- **Persoonlijk of gedeeld:** een persoonlijke tekening ziet enkel de maker; een gedeelde ziet de hele staf met toegang tot de module.
- **Bibliotheek:** filter op alle, mijn of gedeelde tekeningen, op soort, en zoek op titel of omschrijving.
- **Verder:** dupliceren, exporteren als afbeelding of video, en *Als oefening in de bibliotheek* (zet de tekening als nieuwe oefening klaar in trainingsmanagement). Omgekeerd kan je bij een oefening een tekening *overnemen uit de tekentool*.
- **Rechten (standaard):**
  - TVJO en coördinatoren beheren alle gedeelde tekeningen (BAWVE).
  - Trainers maken eigen tekeningen, bekijken de gedeelde en maken er een kopie van om aan te passen (BAE).
  - Clubadministratie, medisch en ouders zien de module niet.
- **Gegevens:** lijst RO_Tekeningen in de map Gegevens; die wordt aangemaakt bij de eerste tekening.
- **In trainingsmanagement:** het tekenen vanuit de trainingsfiche en bij een oefening blijft werken met dezelfde editor.

## Evenementen en clubactiviteiten (fase 6)

Tornooien, eetfestijnen, kampen, feesten en andere clubactiviteiten, elk met een **draaiboek** van taken in drie fasen: voorbereiding, op de dag en na afloop.

- **Aanmaken** (recht A: clubadministratie, bestuur, TVJO, coördinatoren): titel, soort, datum (ook meerdaags), uren, locatie, organisator en status (concept, gepland, afgelopen, geannuleerd). Je kan starten met een **standaarddraaiboek** per soort. De deadlines worden berekend vanaf de datum en liggen nooit in het verleden. Wie in de planning mag toevoegen, kan het evenement meteen **in de clubkalender** zetten.
- **Zelf opnemen**: iedereen met toegang tot de module (staf en vrijwilligers) ziet de taken die nog niemand heeft en klikt **Ik neem dit op**. De taak staat dan op je naam en op *bezig*. Je eigen taken zie je in de module en op het startscherm, met de te late in het rood.
- **Opvolgen**: de organisator (of wie recht W heeft) voegt taken toe, past ze aan, wijst ze toe en verwijdert ze. Een voortgangsbalk toont hoeveel taken klaar zijn. Er is een herinnering via Outlook voor wie nog een open taak heeft, en je kan het draaiboek afdrukken.
- **Concept**: een evenement in concept ziet enkel wie het beheert.
- **Verwijderen**: met recht V, of door wie het evenement zelf aanmaakte. Het draaiboek gaat mee; een activiteit in de kalender blijft staan.
- Lijsten `RO_Evenementen` en `RO_EvenementTaken` op de hoofdsite. Er staan geen persoonsgegevens van spelers of ouders in. De bewaartermijn (voorstel: 2 jaar na het evenement) bevestigen we in de DPIA.
- Shiften en vrijwilligersroosters met externe inschrijvingen zitten er bewust niet in, want spelers en ouders hebben geen toegang tot de app.

## Trainersfiche

De module *Trainersontwikkeling* is geschrapt (op vraag van de club): de evaluatie van trainers gebeurt in *Trainersevaluatie*, de gegevens van een trainer staan op de **trainersfiche**. Er werd niets gewist: de lijsten `RO_TrainerKeuzes`, `RO_TrainerDiplomas`, `RO_TrainerBijscholingen` en `RO_Trainingsbezoeken` blijven bestaan (sportieve site) en in de back-up. Diploma's en bijscholing staan nu op de fiche; de trainingsbezoeken zijn niet meer te zien in de app. In een bestaande installatie verdwijnt de module uit het menu; ze blijft in *Administration Center → Modules* staan en kan daar uitgeschakeld worden.

- **Openen**: klik bij *Clubadministratie → Medewerkers* op een naam (de fiche staat onder de rollen), of open ze via de staf in het *Cluboverzicht*, het trainersdossier van de *Trainersevaluatie*, of het blok *Mijn diploma's* op de startpagina (`/staf/…`).
- **Wie**: de clubadministratie (lezen; aanpassen met recht W), de beheerder van de trainersevaluatie (bv. de TVJO: lezen en diploma's aanvullen) en de trainer zelf (de eigen fiche). Andere trainers zien niets.
- **Persoonlijke gegevens**: geboortedatum, telefoon, adres, postcode, woonplaats, nationaliteit, lidnummer bij de bond, bij de club sinds (met het aantal jaren), noodcontact en een notitie. Dezelfde kolommen als bij de spelersfiche in `RO_Personen`, plus de nieuwe kolom `ClubSinds` (mag ontbreken). Het e-mailadres pas je aan bij Medewerkers.
- **Trainersdiploma's en bijscholing**: diploma met datum van behalen en geldigheid (leeg = onbeperkt; signaal bij verlopen of binnen 90 dagen), bijscholing met datum, uren (opgeteld per seizoen) en organisator. Gekoppeld aan het e-mailadres van de trainer. De club stelt de lijst van diploma's zelf op (*Lijst van diploma's van de club beheren*, `/staf/diplomas`); wat gebruikt is, kan je verbergen maar niet verwijderen.
- **Historiek binnen de club**: de functies per seizoen uit de app (teamfuncties via het seizoen van het team, clubbrede functies). Wat vóór de app gebeurde, kan in de notitie.
- **Bewaartermijn**: voorstel is tot 2 jaar nadat de trainer de club verlaat (te bevestigen in de DPIA).

## Infrastructuur en materiaal (fase 6)

Vier onderdelen, elk met een eigen tabblad.

- **Materiaal**: de lijst van het clubmateriaal met categorie, waar het ligt, het aantal en een minimum.
  - Je ziet per stuk hoeveel er uitgeleend is en hoeveel er nog beschikbaar is. Als er minder dan het minimum beschikbaar is, krijg je een signaal.
  - De materiaalverantwoordelijke leent materiaal uit aan een team of aan iemand anders (bv. een kamp) en registreert de teruggave.
  - Wat niet terugkomt, telt als stuk of verloren en gaat van het totaal af.
  - Trainers zien de lijst en wat hun team in bruikleen heeft.
- **Defecten**: iedereen met recht A meldt wat stuk is aan een terrein, een kleedkamer, de verlichting, het gebouw of het materiaal.
  - Een melding kan *dringend* zijn: gevaarlijk, of de training kan niet doorgaan.
  - De melder past de eigen melding aan of trekt ze in zolang ze open is.
  - De beheerder zet de melding op *in behandeling* of *opgelost*. Bij *opgelost* schrijf je verplicht wat er gedaan is.
  - Iedereen ziet de meldingen, zo wordt hetzelfde niet twee keer gemeld.
- **Aanvragen**: een trainer vraagt materiaal uit de lijst of iets nieuws aan, met aantal, team, reden en de datum waartegen het nodig is.
  - De beheerder keurt de aanvraag goed, weigert ze met een reden, of zet ze op *geleverd*.
  - Gaat het om bestaand materiaal voor een team en is er genoeg, dan wordt het bij levering meteen als uitlening aan dat team geregistreerd.
  - Een trainer ziet enkel de eigen aanvragen en kan ze intrekken zolang ze niet behandeld zijn.
- **Onderhoud en controles**: terugkerende taken (om de zoveel dagen, weken of maanden) met een verantwoordelijke.
  - De status is *te laat*, *binnenkort* (binnen 14 dagen) of *gepland*.
  - Na *Uitgevoerd* schuift de volgende datum op en komt de uitvoering in de historiek.
  - De verantwoordelijke en de beheerder registreren de uitvoering.
- **Rollen en rechten**:
  - Een nieuwe standaardrol **Materiaalverantwoordelijke** beheert alles. De clubadministratie heeft dezelfde rechten.
  - Trainers, coördinatoren, TVJO, bestuur, medisch team en vrijwilligers mogen melden en aanvragen (teamafgevaardigden bekijken enkel).
  - Bij een bestaande installatie wordt de rol aangemaakt wanneer je de module inschakelt in Administration Center → Modules.
- **Startscherm**: de beheerder ziet er dringende en open defecten, aanvragen, controles die te laat zijn en materiaal onder het minimum.
- **Opslag**: de lijsten `RO_Materiaal`, `RO_MateriaalUitleningen`, `RO_Defecten`, `RO_MateriaalAanvragen` en `RO_Onderhoud` staan op de hoofdsite.
- **Privacy**: er staan geen gegevens van spelers in. Bij een defect waarbij iemand gewond raakte, verwijst de app naar het medisch team.
- In de demo meld je aan als *Mo Materiaal*.

## Rapportage (fase 6)

Cijfers uit wat al in de app staat: de planning, de aanwezigheden, de wedstrijdfiches, de teamsamenstelling en de evaluaties. Er komen geen nieuwe gegevens bij.

- **Periode**: dit seizoen, de laatste 4 of 8 weken, of zelf te kiezen. Er telt enkel mee wat al voorbij is. De gekozen periode staat in de link, zodat het teamrapport dezelfde periode toont.
- **Clubdashboard**:
  - Bovenaan staan tegels met het aantal spelers, trainingen (en hoeveel daarvan met aanwezigheden), de gemiddelde aanwezigheid, de wedstrijden (gewonnen, gelijk, verloren en zonder fiche) en de evaluaties die nog open staan.
  - Daaronder staat een tabel per team met dezelfde cijfers, plus het doelsaldo en de spreiding van de speeltijd: de laagste en de hoogste speeltijd van een geselecteerde speler.
  - Er staan geen namen van spelers in het clubdashboard.
- **Aanwezigheid en speelminuten per speler**:
  - Per speler van een team: aanwezig, afwezig, verontschuldigd en geblesseerd, het percentage aanwezigheid, de wedstrijden, het aantal keer in de basis, de minuten, de speeltijd in % van de mogelijke minuten, doelpunten en assists.
  - Je kan sorteren op naam, aanwezigheid, speeltijd of minuten.
- **Rekenregels**:
  - **Aanwezigheid** = aanwezig gedeeld door (aanwezig + afwezig + verontschuldigd). Een blessure telt niet mee, zoals in trainingsmanagement.
  - **Speeltijd** = gespeelde minuten gedeeld door de minuten van de wedstrijden waarvoor de speler geselecteerd was.
  - Enkel trainingen met ingevulde aanwezigheden en wedstrijden met een ingevulde fiche tellen mee. Hoeveel er ontbreken, staat erbij.
- **Wie ziet wat**:
  - De TVJO, de coördinatoren, de clubadministratie en het bestuur zien alle teams.
  - Een trainer ziet enkel de eigen teams.
  - Cijfers per speler zie je enkel voor een team waarvoor je ook de spelers mag zien.
  - Exporteren naar CSV (Excel, puntkomma) kan met recht E, zowel per team als per speler.
- **Demo**: 2 tot 6 weken terug staan fictieve trainingen met aanwezigheden en gespeelde wedstrijden met een fiche. Bij U17 A ontbreken er een paar, om dat signaal te tonen.

## Financieel en vergoedingen (fase 6)

De trainers duiden elke maand aan op welke trainingen en wedstrijden ze er waren. Op een vaste dag sluit de clubadministratie de vorige maand af en berekent de vergoeding per prestatie. **Enkel wat ingevuld is op de afsluitdag, wordt uitbetaald.**

De module staat in een nieuwe installatie uit. Zet ze aan in het *Administration Center → Modules* (Financieel en vergoedingen).

- **Staf bij de training en de wedstrijd** (stafaanwezigheid):
  - Op de trainingsfiche (naast de aanwezigheden van de spelers) en op de wedstrijdfiche staat een blok **Staf**. Wie de training of wedstrijd mag invullen (hoofdtrainer, coördinator), duidt per staflid aan: *niet aanwezig*, *aanwezig* of *leidde*. Met *Invaller van een ander team* voeg je iemand van de staf van een ander team toe.
  - Wat daar staat, telt in de vergoedingen vanzelf als prestatie van die persoon. Per persoon en activiteit telt één prestatie; meldt de trainer dezelfde activiteit zelf, dan telt die melding. Een afgelaste activiteit telt niet.
  - Ook stafleden **zonder e-mailadres** krijgen zo prestaties: die hangen aan de persoon. Ze kunnen zich niet aanmelden, maar staan wel in de afrekening en bij de tarieven. Krijgt zo iemand later een e-mailadres, dan tellen de prestaties mee onder dat e-mailadres (een tarief dat al voor de persoon zonder e-mailadres ingesteld was, stel je dan opnieuw in).
  - In *Mijn prestaties* ziet de trainer zo'n prestatie aangevinkt met *aangeduid door het team*; die kan de trainer zelf niet uitzetten. Wat ontbreekt, vult de trainer zelf aan tot de afsluitdag.
  - Na de afsluitdag of de afsluiting van de maand ligt de staf van die maand vast. Staat de module uit, dan kan je de staf altijd aanduiden (het telt dan nergens mee).
  - Opslag: kolom `Staf` in `RO_Aanwezigheden.json` (persoon → aanwezig of leidde). Bestaande aanwezigheden, prestaties en afrekeningen blijven zoals ze zijn; er wordt niets omgezet.

- **Mijn prestaties** (trainers):
  - De app toont de trainingen en wedstrijden van de eigen teams uit de planning, tot vandaag. De trainer vinkt aan waar hij of zij aanwezig was.
  - Iets dat niet in de planning staat (invallen bij een ander team, een stage), voegt de trainer toe als *andere prestatie*.
  - Bovenaan staat hoeveel er nog niet aangeduid is. Een trainer ziet enkel de eigen prestaties en nooit bedragen.
- **Afsluitdag**:
  - Instelbaar, standaard **de 5de**. Op de 5de van december sluit november af. Tot en met die dag kan de trainer november nog aanvullen; daarna niet meer.
  - Kies een dag van 1 tot 28, zodat die in elke maand bestaat.
- **Afrekening** (clubadministratie):
  - Per trainer staan het aantal trainingen, wedstrijden en andere prestaties, het aantal niet aangeduide activiteiten, het berekende bedrag (aantal maal het tarief), een correctie met verplichte reden en het totaal.
  - **Team / zelf**: hoeveel prestaties het team onder *Staf* aanduidde tegenover hoeveel de trainer zelf meldde. Verschillen staan eronder: *enkel team* (het team duidde de trainer aan, de trainer meldde niets) en *enkel zelf* (de trainer meldde een activiteit waarvoor het team andere staf aanduidde). Kijk die na vóór je afsluit.
  - De herinnering via Outlook gaat enkel naar wie een e-mailadres heeft. In de CSV blijft het e-mailadres leeg bij stafleden zonder e-mailadres.
  - **Maand afsluiten** legt de afrekening vast in de map *Financieel*. Daarna kan niemand de prestaties van die maand nog aanpassen. Vóór de afsluitdag vraagt de app eerst om bevestiging.
  - **Heropenen** (recht V) wist de afrekening, zodat de maand opnieuw open staat tot de afsluitdag.
  - Exporteren naar CSV (Excel) met recht E, om de betaling voor te bereiden.
- **Tarieven**: per trainer een bedrag per training, per wedstrijd en per andere prestatie. De app legt geen grenzen op. Kijk zelf na welke regels voor vergoedingen van trainers en vrijwilligers gelden en of die bedragen fiscaal en sociaal in orde zijn.
- **Wie ziet wat**:
  - De clubadministratie beheert alles (recht W).
  - Trainers, assistenten, keepers- en fysieke trainers, de TVJO en de coördinatoren vullen hun eigen prestaties in (recht A).
  - Het bestuur heeft standaard geen toegang tot de bedragen: dat gaat via de clubadministratie en de export. Moet het bestuur mee beheren, geef het dan recht W in *Rollen en rechten* én toegang tot de map *Financieel*.
- **Gegevens**:
  - In *Gegevens* (trainers lezen en schrijven): `RO_Prestaties.json`, `RO_Maandafsluitingen.json` en `RO_FinInstellingen.json`.
  - In de afgeschermde map *Financieel* (enkel clubadministratie): `RO_Tarieven.json` en `RO_Afrekeningen.json`.
  - Bewaartermijn: voorstel 7 jaar na het boekjaar voor afrekeningen, 2 jaar voor prestaties. Te bevestigen in de DPIA.

### Herinneringen naar de trainers

Een echte pushmelding vanuit de app zelf kan niet: daarvoor is een server met een geheime sleutel nodig, en RAC ONE heeft geen server. Er zijn daarom drie manieren, die je samen kan gebruiken.

1. **Agenda-herinnering (elke trainer, één keer)**: bij *Mijn prestaties* klikt de trainer op **Herinnering in mijn agenda**. Dat opent een terugkerende afspraak (elke maand op de afsluitdag) met een melding op de gsm of in Outlook, standaard 7 dagen vooraf om 9 uur en op de dag zelf. Verandert de afsluitdag, dan moet de trainer de afspraak opnieuw toevoegen. De clubadministratie kan hetzelfde bestand ook doorsturen via *Afsluitdag en herinneringen*.
2. **Teams-melding via Power Automate (aangeraden)**: een geplande flow stuurt een bericht in Teams. Wie de Teams-app op de gsm heeft, krijgt dat als pushmelding.
   1. Ga naar Power Automate → **Maken** → **Geplande cloudflow**. Naam *RAC ONE herinnering prestaties*, elke **1 dag** om **9:00**, tijdzone Brussel.
   2. Actie **SharePoint – Bestandsinhoud ophalen via pad**: kies de site van RAC ONE en het pad naar `Soccer app/Gegevens/RO_FinInstellingen.json`. Sla in de app eerst één keer de instellingen op, zodat dat bestand bestaat.
   3. Actie **Gegevensbewerking – JSON parseren**, met als inhoud `json(body('Bestandsinhoud_ophalen_via_pad'))`.
   4. Actie **Voorwaarde**, links de expressie `int(formatDateTime(addDays(convertFromUtc(utcNow(), 'Romance Standard Time'), body('JSON_parseren')?['items'][0]?['HerinneringDagen']), 'd'))`, *is gelijk aan*, rechts `body('JSON_parseren')?['items'][0]?['Afsluitdag']`. Die is waar op de dag van de herinnering.
   5. Bij **Ja**: actie **Microsoft Teams – Bericht posten in een chat of kanaal**, posten als *Flowbot*, in het kanaal of de groepschat van de trainers. Bijvoorbeeld: *Herinnering: vul uiterlijk op de afsluitdag je trainingen en wedstrijden van vorige maand in bij RAC ONE (Financieel). Enkel wat ingevuld is, wordt uitbetaald.* Zet er de link naar de app bij.
   6. Wil je ook op de afsluitdag zelf een bericht, voeg dan een tweede voorwaarde toe met `int(formatDateTime(convertFromUtc(utcNow(), 'Romance Standard Time'), 'd'))` gelijk aan de afsluitdag.

   De flow draait met het account van wie hem maakt; dat account heeft leesrecht op de map *Gegevens* nodig. Zet geen namen of bedragen in het bericht.
3. **Gericht via Outlook**: bij *Afrekening* opent **Herinnering via Outlook** een mail aan de trainers die nog trainingen of wedstrijden niet aanduidden.

Daarnaast krijgt elke trainer de laatste dagen voor de afsluitdag op het startscherm een melding met het aantal activiteiten dat nog niet aangeduid is. De clubadministratie krijgt een melding als de afsluitdag voorbij is en de maand nog niet afgesloten werd.

- **Demo**: de afsluitdag staat een paar dagen na vandaag, zodat de herinnering zichtbaar is. Kris Trainer duidde bijna alles aan, Joke Assistent nog niets. De maand daarvoor is al afgesloten, met een fictieve correctie. Alle bedragen zijn fictief.

## Aanpassen en verwijderen

Wat je invoert, kan je in elke module ook aanpassen en verwijderen. Verwijderen vraagt altijd een bevestiging en komt in het auditlog.

| Module | Aanpassen | Verwijderen |
|---|---|---|
| Performance | testmoment (titel, datum, tests), ingevoerde belasting (RPE) | testmoment, belasting: met recht V of wat je zelf invoerde. Een test uit de catalogus enkel als hij nog niet gebruikt is (anders zet je hem op uit). |
| Medisch | registratie, ook de startdatum | registratie (recht V, enkel bij een vergissing), notities en documentlinks |
| Scouting | spelerfiche, opdracht (coördinator), eigen verslag, testtraining (status, bv. afgezegd), eigen feedback | opdracht en testtraining (recht V); een fiche met haar verslagen, testtrainingen en feedback onder Opschonen |
| Planning | terrein hernoemen, verbergen | terrein (recht V); geplande activiteiten behouden hun locatie |
| Wedstrijden | fiche | fiche wissen (recht V); de wedstrijd blijft in de planning |
| Training | voorbereiding | voorbereiding wissen (wie de training mag invullen) |
| Evaluaties | formulier | formulier (recht V), enkel als het nog niet gebruikt is |

**Spelers samen bewerken.** In de spelerslijst vink je lijnen aan (of alle getoonde spelers met het vinkje in de kop). Met de selectie kan je:

- **rugnummers aanpassen**: de nummers worden invulvakken in de tabel. Een nummer mag maar één keer voorkomen per team (recht W);
- **verplaatsen** naar een ander team, of **ook toevoegen** aan een tweede team. Daarvoor heb je recht W in het huidige team nodig en recht A in het doelteam. Het rugnummer gaat mee als het daar vrij is, en wie al in het team zit, wordt overgeslagen. Bij verplaatsen krijgt de oude teamkoppeling een einddatum, zodat de historiek blijft;
- **uit het team halen** (W) of **definitief verwijderen** (V in al hun teams).

Spelers waarvoor je het recht niet hebt, worden overgeslagen en de melding zegt hoeveel. Wie enkel mag bekijken, ziet geen vinkjes.

De andere modules (spelers, planning, oefeningen, evaluaties, POP/PAP, rekrutering, video, communicatie, formulieren, Administration Center) hadden dat al. Bestaande installaties: het recht V geef je per rol in Administration Center → Rollen.

## Huisstijl en gsm

- **Op de computer** een rustige, lichte look ("trainersschrift"): papierkleurige achtergrond, witte kaarten met een fijne rand, Inter voor tekst en Barlow Condensed voor titels. De lettertypes zitten in de app zelf (geen Google Fonts), dus er gaat geen bezoekersinfo naar derden.
- **Op de gsm** staat het hoofdmenu onderaan (Vandaag, Kalender, Trainingen, Oefeningen, Meer). Het startscherm **Vandaag** toont de eerstvolgende training van je team met de focus uit het jaarplan, het aantal beschikbare spelers en snelkoppelingen naar aanwezigheden, de fiche en de tekentool.
- **Veldmodus** (`Training starten`): de training blok per blok, groot en donker, met de schets, de duur, de coaching uit de oefening en de minuut waarop het blok start.
- **Aanwezigheden**: tik op een speler om de status te wisselen (aanwezig, afwezig, verontschuldigd, blessure).
- Donkere vlakken gebruiken we enkel voor de training van vandaag, de tekentool en de veldmodus.

## Volgende stappen

1. De M365-beheerder registreert de app en zet `VITE_CLIENT_ID` in GitHub. Daarna volgen de inrichting en de mappenrechten, en een eerste test met fictieve gegevens.
2. Fase 1 nakijken en goedkeuren (eisenregister, status *te testen*).
3. Beslissen of de afscherming per team enkel in de app volstaat. Zo niet: een kleine server toevoegen.
4. Rechtenmatrix bevestigen (blauwdruk sectie 6).
5. PSD schriftelijk vragen welke export of API toegelaten is.
6. DPIA en verwerkersovereenkomsten.
7. Pilot van planning en trainingsmanagement bij U12-U13; daarna jaarplannen en leerlijnen U10-U17 (opleidingsplan).
8. Wedstrijdmanagement: pilot met één of twee teams (selectie, opstelling, speelminuten). Nadien bekijken: afdrukbare wedstrijdfiche en oproeping, speelminuten-overzicht als export.
