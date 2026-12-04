# RAC ONE

Intern platform van **K. Racing Waregem** · *1 club, 1 DNA*.

RAC ONE is een besloten webapp voor de club. Alleen mensen die de club uitnodigt, kunnen zich aanmelden. Het platform staat naast Pro Soccer Data (PSD) en neemt in fasen de functies over die de club nodig heeft (zie de goedgekeurde blauwdruk fase 0).

> **Enkel fictieve gegevens** tot de DPIA, de verwerkersovereenkomsten en de toestemmingen in orde zijn.

## Stand: fase 1 (fundament)

| Onderdeel | Stand |
| --- | --- |
| Aanmelden op uitnodiging, wachtwoord vergeten | klaar, getest |
| MFA met authenticator-app; verplicht voor Super Administrator, Clubadministrator, TVJO en Medisch | klaar, getest |
| Rechten per rij in de database (Row Level Security), rollen met scope team/leeftijd/seizoen | klaar, getest |
| Administration Center: gebruikers, rollen en rechten, clubstructuur, modules, import, auditlog | klaar, getest |
| Spelersbeheer: lijst, dossier, teamhistoriek, beschikbaarheid | klaar, getest |
| Medisch schema apart, trainers zien enkel beschikbaarheid, gelogde nooddoorbraak | klaar, getest |
| Import CSV (vanuit Excel) met voorbeeld, validatie en terugdraaien | klaar, getest |
| Back-up- en herstelprocedure | voorstel in [docs/back-up-en-herstel.md](docs/back-up-en-herstel.md) |
| GDPR-documenten (DPIA, register, overeenkomsten) | nog te doen door de club |
| Fase 2: planning, trainingsbibliotheek, tekentool, jaarplannen (migratie prototype) | wacht op goedkeuring fase 1 |

Eisen en status: [docs/eisenregister.csv](docs/eisenregister.csv). Datamodel en uitleg over rechten: [docs/datamodel.md](docs/datamodel.md).

## Techniek

Next.js 16 (App Router, TypeScript, Tailwind CSS) · Supabase (PostgreSQL met Row Level Security, Auth met MFA) · hosting in de EU.

```
supabase/migrations/   databaseschema en startgegevens (rollen, rechten, modules)
supabase/seed.sql      FICTIEVE testgegevens (enkel lokaal)
supabase/templates/    e-mails voor uitnodiging en wachtwoord
db/003_tests.sql       21 databasetests (rechten, MFA, medisch, audit, import)
db/000_...stub.sql     enkel om de tests op een gewone PostgreSQL te draaien
src/app/               schermen (login, mfa, start, spelers, admin)
src/lib/               aanmelden, rechten, Supabase-verbinding
tests/e2e.mjs          browsertest van de volledige flow
scripts/uitnodigen.mjs uitnodiging versturen (eerste beheerder)
docs/                  eisenregister, datamodel, back-up, eerste beheerder
```

De interface verbergt knoppen waarvoor u geen recht heeft, maar **de database beslist**: elke query gaat door `app.heeft_recht(...)` in de RLS-policies. De geheime Supabase-sleutel wordt enkel op de server gebruikt om uitnodigingen te versturen en accounts te blokkeren, na een rechtencontrole.

## Lokaal starten

Vereist: Node.js 20+, Docker, `psql` (voor de databasetests).

1. Afhankelijkheden installeren:

   ```bash
   npm install
   ```

2. Lokale Supabase starten (database, aanmelden, testmailbox). Dit voert de migraties en de fictieve testgegevens uit:

   ```bash
   npm run db:start
   ```

3. `.env.example` kopiëren naar `.env.local` en de waarden invullen die `db:start` toont (`API_URL`, `PUBLISHABLE_KEY`, `SECRET_KEY`).

4. App starten:

   ```bash
   npm run dev
   ```

5. Uzelf uitnodigen als fictieve Super Administrator en de mail openen in de testmailbox op http://127.0.0.1:54324:

   ```bash
   npm run uitnodigen -- superadmin@racone.test
   ```

Andere fictieve accounts: `clubadmin@`, `tvjo@`, `trainer.u12a@`, `assistent.u12a@`, `medisch@`, `ouder@` (allemaal `@racone.test`).

## Testen

```bash
npm run test:db
```

Verwacht: `ALLE TESTS GESLAAGD`. De tests draaien in een transactie en laten niets achter.

Browsertest (na `npm run db:reset`, met de app op poort 3000 via `npm run build && npm start`; vereist Playwright met Chromium):

```bash
npm run test:e2e
```

## Online zetten (productie)

Kosten en keuzes: zie de overdracht (Supabase Pro vanaf $25/maand, Vercel Pro $20/maand; prijzen opnieuw controleren).

1. **Supabase-project** aanmaken met een clubmailadres, regio **EU (Frankfurt)**, plan Pro (het gratis plan maakt geen back-ups).
2. **Database** vullen vanaf deze map:

   ```bash
   npx supabase login
   ```

   ```bash
   npx supabase link --project-ref <project-ref>
   ```

   ```bash
   npx supabase db push
   ```

   `db push` voert enkel de migraties uit (schema, club, modules, rollen, rechten), niet de fictieve personen.
3. **Instellingen in Supabase** (Dashboard):
   - Authentication › Sign In / Providers: *Allow new users to sign up* uit.
   - Authentication › Multi-Factor: TOTP aan.
   - Authentication › URL Configuration: Site URL = het adres van de app; Redirect URL = `https://<adres>/**`.
   - Authentication › Emails: de templates *Invite user* en *Reset password* vervangen door de inhoud van `supabase/templates/`.
   - Project Settings › Data API › Exposed schemas: `app` toevoegen.

   (Of in één keer: `npx supabase config push`, na `site_url` en `additional_redirect_urls` in `supabase/config.jsonc` aangepast te hebben.)
4. **Eerste beheerder**: [docs/eerste-beheerder.sql](docs/eerste-beheerder.sql) uitvoeren in de SQL Editor, daarna uitnodigen.
5. **Hosting** (Vercel Pro of een EU-host): deze GitHub-repository importeren, regio Frankfurt (`fra1`) kiezen en de vier variabelen uit `.env.example` invullen met de productiewaarden. `SUPABASE_SECRET_KEY` is geheim: nooit in de code of in de browser.

## Volgende stappen

1. Fase 1 nakijken en goedkeuren (eisenregister E01-E26, status *te testen*).
2. Rechtenmatrix bevestigen (blauwdruk sectie 6), vooral wat coördinatoren en hoofdtrainers zien.
3. PSD schriftelijk vragen welke export of API is toegelaten; een voorbeeldexport bezorgen.
4. Verantwoordelijke gegevensbescherming aanduiden; DPIA en verwerkersovereenkomsten.
5. Na goedkeuring: fase 2 (planning, trainingsbibliotheek met tekentool, jaarplannen U10-U17) met pilot U12-U13.
