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
