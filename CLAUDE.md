# Werkafspraken voor deze repository

## Ingevoerde gegevens nooit aanpassen of verwijderen bij een update

De club voert echte instellingen in (Administration Center: personen, rollen en rechten, modules,
teams, leeftijden, seizoenen, ...) en importeert leerplan en jaarplannen. Een update van de app
mag die gegevens **nooit** wijzigen, terugzetten of wissen.

- `LEEG_SLEUTEL` (`racone-leeg-v1`, in `src/data/store.ts`) nooit veranderen: een andere sleutel
  geeft iedereen een lege proefomgeving.
- Lijsten (`src/data/schema.ts`) en kolommen nooit hernoemen of schrappen. Enkel toevoegen.
  Een nieuwe kolom moet ontbreken mogen (oude items hebben ze niet): lees ze met een standaardwaarde.
- Geen migraties die bestaande items overschrijven. Nieuwe standaardrechten of startgegevens gelden
  enkel voor een nieuwe inrichting; voor bestaande installaties uitleggen wat de beheerder zelf
  aanpast (README).
- `Repo.inrichten` vult startgegevens enkel bij een eerste inrichting.
- `src/data/bewaren.test.ts` bewaakt dit. Faalt die test, dan de wijziging niet doorvoeren.

## Verder

- Publieke repository: geen inhoud van Voetbal Vlaanderen of van de club (leerplan, jaarplannen)
  in de code; die komt via een import.
- Enkel fictieve gegevens in demo en tests. Geen geheimen in de code.
- Gebruikersteksten en rapportering in het Nederlands.

## Inhoud en privacy

- Spelers en ouders hebben geen toegang tot de app van de staf. Het spelersportaal (Huiswerk) is voor later
  voorbereid, maar staat enkel open in de demo/proefomgeving met fictieve gegevens (`config.spelersportaal`),
  tot de DPIA, de verwerkersovereenkomsten en de toestemmingen rond zijn. Spelers en ouders zien nooit iets
  van de staf, enkel hun eigen huiswerk en wie in het team ingediend heeft.
- Geen wellness- of gezondheidsvragenlijsten.
- Geen externe normen verzinnen (bv. testnormen): enkel wat de club of een bron aanlevert.
- Bewaartermijnen in de app zijn voorstellen; ze worden bevestigd in de DPIA.
- Echte gegevens van spelers of ouders pas als de DPIA, de verwerkersovereenkomsten en de toestemmingen rond zijn.
- Geen persoonsgegevens (namen, e-mailadressen) van de ontwikkelaars of clubmensen in de repository: ze is publiek.
- Inhoud van de club (jaarplan, afsprakenkader, afkortingen) en van Voetbal Vlaanderen komt via een
  Excel-importbestand dat buiten de repository bewaard wordt (bv. in SharePoint). Testbestanden in `e2e/` zijn fictief.
- Geen uiterlijk van bestaande apps nabootsen.
- Wat niet zeker is, niet als feit voorstellen (in code, README of uitleg aan de gebruiker).

## Hoe we werken

- `DEMO_SLEUTEL` (`racone-demo-v25`) evenmin veranderen.
- Elke nieuwe of gewijzigde functie: README bijwerken en een regel toevoegen aan `docs/eisenregister.csv`
  (`;`-gescheiden, volgend nummer na het laatste E-nummer).
- Controles vóór elke wijziging naar `main` (alles moet slagen):
  1. `npx tsc -b`
  2. `npx oxlint` (geen nieuwe waarschuwingen bovenop de bestaande)
  3. `npx vitest run`
  4. `VITE_DEMO=true BASE_PATH=/K.-Racing-Waregem-/ npm run build` en daarna
     `BASE_PATH=/K.-Racing-Waregem-/ node e2e/leeg.mjs` (eindigt met "Alles geslaagd")
  5. `VITE_DEMO=true VITE_DEMO_VOORBEELDEN=true BASE_PATH=/K.-Racing-Waregem-/ npm run build` en daarna
     `BASE_PATH=/K.-Racing-Waregem-/ node e2e/demo.mjs` (eindigt met "Alles geslaagd")
  - Nieuwe functies krijgen een unittest en, waar het kan, een stap in de e2e-test.
- Een wijziging op `main` gaat meteen online (GitHub Pages). Daarom:
  - vóór het pushen `git fetch origin main` en kijken of er nieuwe commits zijn; nooit force-pushen;
  - wie meewerkt, werkt op een eigen branch en maakt een pull request; de eigenaar van de repository keurt goed;
  - na het pushen nakijken of de workflow *Publiceren op GitHub Pages* geslaagd is.
- De koppeling met een echte SharePoint is nog niet getest. Pas de opslaglaag (`src/data/store.ts`) voorzichtig aan
  en dek elke wijziging af met de nagebootste Graph in `src/data/store.test.ts`.
