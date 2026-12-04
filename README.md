# RAC ONE

**K. Racing Waregem** gebruikt RAC ONE als intern platform · *1 club, 1 DNA*.

Alleen de staf van de club kan aanmelden, met het Microsoft 365-account van de club. De gegevens staan in **SharePoint-lijsten** in de Microsoft 365-omgeving van de club. De app zelf is een statische website op **GitHub Pages**. Er is geen eigen server en geen aparte database.

> **Enkel fictieve gegevens** tot de DPIA, de verwerkersovereenkomsten en de toestemmingen in orde zijn.

## Stand: fase 1 (fundament)

| Onderdeel | Stand |
| --- | --- |
| Aanmelden met Microsoft 365 (enkel eigen club-tenant), MFA via Microsoft | klaar; nog niet getest met de echte tenant |
| Rollen met scope team/leeftijd/seizoen, 17 standaardrollen, rechtenmatrix aanpasbaar | klaar, getest |
| Administration Center: gebruikers, rollen en rechten, seizoenen en teams, modules, import, auditlog | klaar, getest (demo) |
| Spelersbeheer: lijst per team, dossier, teamhistoriek, beschikbaarheid | klaar, getest (demo) |
| Medische opvolging op een aparte SharePoint-site; trainers zien enkel beschikbaarheid | klaar, getest (demo) |
| Import CSV (vanuit Excel) met voorbeeld, controle en terugdraaien | klaar, getest |
| Eerste inrichting: lijsten aanmaken en startgegevens zetten met één knop | klaar, getest (demo) |
| GDPR-documenten (DPIA, register, overeenkomsten) | nog te doen door de club |
| Fase 2: planning, trainingsbibliotheek, tekentool, jaarplannen | wacht op goedkeuring fase 1 |

Eisen en status staan in [docs/eisenregister.csv](docs/eisenregister.csv). Het datamodel (welke lijsten en kolommen) staat in [src/data/schema.ts](src/data/schema.ts).

## Beveiliging: lees dit eerst

Zonder server werkt de beveiliging anders dan bij een klassieke webapp:

1. **SharePoint bepaalt wie wat mag openen.** De app werkt met het account van de aangemelde persoon. Wat iemand in SharePoint niet mag, kan die ook in RAC ONE niet. De siterechten zijn dus de echte beveiliging.
2. **De rollen in RAC ONE filteren de schermen.** Een trainer van U12 A ziet in de app enkel U12 A. Iemand met leesrecht op de lijst `RO_Personen` kan die lijst rechtstreeks in SharePoint wel helemaal openen. **De afscherming per team geldt dus enkel binnen de app.** Is dat te weinig, dan is een kleine server nodig (bijvoorbeeld Azure Functions).
3. **Medische gegevens staan op een aparte site** (`racone-medisch`). Alleen het medisch team heeft daar toegang. Een trainer ziet enkel de status in `RO_Beschikbaarheid` (beschikbaar, beperkt, niet beschikbaar), nooit de diagnose.
4. **Er is geen nooddoorbraak in de app.** Moet iemand dringend medische gegevens zien, dan geeft de Microsoft 365-beheerder tijdelijk toegang tot de medische site. Microsoft logt dat.
5. **De auditlog (`RO_Auditlog`) is niet fraudebestendig**, omdat gebruikers in die lijst moeten kunnen schrijven. Gebruik als sluitende bron de versiegeschiedenis van SharePoint en de Microsoft 365-auditlog (Purview).
6. **De code is publiek** (publieke repository, GitHub Pages). Dat is geen probleem: er staan geen geheimen in. Tenant-id en client-id zijn openbare gegevens. Zonder clubaccount komt niemand binnen.

## Instellen in Microsoft 365 (voor de M365-beheerder)

### 1. Twee SharePoint-sites

Maak twee **teamsites zonder Microsoft 365-groep** (communicatiesite mag ook):

| Site | Adres (voorbeeld) | Wie |
| --- | --- | --- |
| RAC ONE | `https://<club>.sharepoint.com/sites/racone` | alle stafleden die RAC ONE gebruiken |
| RAC ONE Medisch | `https://<club>.sharepoint.com/sites/racone-medisch` | enkel het medisch team |

Rechten (aanbevolen, met SharePoint-groepen):

- **racone**
  - Stafleden krijgen **Bewerken**. De app moet kunnen schrijven, minstens in `RO_Auditlog`.
  - Wie strenger wil: geef de trainers op lijstniveau **Lezen** en **Bijdragen** enkel op `RO_Auditlog`. De clubadministratie en de beheerders houden **Bewerken** op alle lijsten.
  - Het medisch team krijgt **Bijdragen** op `RO_Beschikbaarheid`.
- **racone-medisch**
  - Enkel het medisch team krijgt **Bewerken**.
  - De Super Administrator van RAC ONE krijgt hier **geen** toegang.

Wie de eerste inrichting doet (stap 4), moet **eigenaar** zijn van beide sites, want die persoon maakt de lijsten aan.

### 2. App-registratie in Microsoft Entra ID

1. Ga naar Entra-beheercentrum → **App-registraties** → **Nieuwe registratie**.
   - Naam: `RAC ONE`.
   - Accounttypen: **Alleen accounts in deze organisatiemap**.
   - Omleidings-URI: platform **Toepassing met één pagina (SPA)**, met waarde `https://z4h6rr45rt-wq.github.io/K.-Racing-Waregem-/`.
   - Voor lokaal testen kan je ook `http://localhost:5173/` toevoegen.
2. **API-machtigingen** → Microsoft Graph → *Gedelegeerd*: `User.Read` en `Sites.ReadWrite.All`. Klik daarna op **Beheerderstoestemming verlenen**.
   - Gedelegeerd betekent: de app kan nooit meer dan de aangemelde persoon zelf mag.
   - Wie het nog strakker wil, gebruikt het gedelegeerde `Sites.Selected` en geeft de app enkel toegang tot de twee sites.
3. Er is **geen** clientgeheim of certificaat nodig.
4. Noteer de **Directory-id (tenant)** en de **Toepassings-id (client)**.

### 3. MFA

MFA dwing je af in Microsoft, niet in de app:

- ofwel met de **beveiligingsstandaarden** (MFA voor iedereen);
- ofwel met **voorwaardelijke toegang**: MFA verplicht voor alle gebruikers van de app RAC ONE, en zeker voor Super Administrator, Clubadministrator, TVJO en het medisch team.

### 4. GitHub instellen en publiceren

1. In de GitHub-repository: **Settings → Pages → Source: GitHub Actions**.
2. Ga naar **Settings → Secrets and variables → Actions → Variables** en voeg deze variabelen toe. Het zijn geen geheimen.

   | Variabele | Waarde |
   | --- | --- |
   | `VITE_TENANT_ID` | Directory-id (tenant) |
   | `VITE_CLIENT_ID` | Toepassings-id (client) |
   | `VITE_SP_HOST` | `<club>.sharepoint.com` |
   | `VITE_SP_SITE` | `/sites/racone` (standaard) |
   | `VITE_SP_SITE_MEDISCH` | `/sites/racone-medisch` (standaard) |

3. Start de workflow **Publiceren op GitHub Pages** opnieuw (tab *Actions*) of push naar `main`.
   - Zolang `VITE_CLIENT_ID` leeg is, publiceert de workflow de **demomodus** met fictieve gegevens.
4. Open `https://z4h6rr45rt-wq.github.io/K.-Racing-Waregem-/` en meld aan als site-eigenaar.
   - RAC ONE ziet dat de lijsten ontbreken en toont **Inrichten**. Daar vul je je naam in.
   - De app maakt dan alle lijsten aan (`RO_...`), zet de 23 modules, de 17 rollen, de leeftijdscategorieën U6-U21 en het huidige seizoen, en maakt jou **Super Administrator**.
5. Voeg daarna in **Administration Center → Gebruikers** de andere stafleden toe en ken hun rollen toe.
   - Gebruik hun Microsoft 365-e-mailadres.
   - Geef hen ook toegang tot de SharePoint-site of -sites (stap 1).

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

In demomodus kies je een fictieve gebruiker: Super Administrator, clubadmin, TVJO, trainer U12 A, assistent U12 A of medisch. Alles wordt in je browser bewaard. Met **Demogegevens terugzetten** begin je opnieuw.

## Testen

```bash
npm test
```

Dit zijn unittests voor de rechtenlogica, de importcontrole, de koppeling met Microsoft Graph (met een nagebootste Graph) en het importverloop.

```bash
VITE_DEMO=true npm run build && npm run e2e
```

Dit is een browsertest (Playwright) die de demomodus doorloopt met trainer, medisch, Super Administrator en TVJO.

> De koppeling met een echte SharePoint is nog niet getest, want er was geen testomgeving. Test bij de eerste inrichting eerst met fictieve gegevens.

## Techniek

- Vite + React + TypeScript, Tailwind CSS. Hash-routes (`#/spelers`), zodat GitHub Pages volstaat.
- Aanmelden met MSAL (`@azure/msal-browser`), met redirect en tokens in de sessieopslag van de browser.
- Gegevens via Microsoft Graph: `/sites/{host}:{pad}` → `/lists/{naam}/items`.
- Datums worden als tekst `JJJJ-MM-DD` bewaard. Verwijzingen tussen lijsten zijn item-id's in tekstkolommen.
- Elke schrijfactie via de app komt in `RO_Auditlog` (wie, wat, welke lijst, details).

| Map | Inhoud |
| --- | --- |
| `src/data/` | datamodel, opslag (SharePoint en demo), rechten, import, startgegevens |
| `src/paginas/` | schermen; `admin/` is het Administration Center |
| `e2e/` | browsertest |
| `.github/workflows/pages.yml` | bouwen, testen en publiceren |

## Back-up en herstel

- SharePoint bewaart versies van elk item en een prullenbak van 93 dagen.
- Overweeg Microsoft 365 Backup of een export van de lijsten per maand.
- Het herstel van verwijderde items gebeurt via de prullenbak van de site.

## Volgende stappen

1. De M365-beheerder voert stap 1 tot 4 uit; daarna een eerste test met fictieve gegevens.
2. Fase 1 nakijken en goedkeuren (eisenregister, status *te testen*).
3. Beslissen of de afscherming per team enkel in de app volstaat. Zo niet: een kleine server toevoegen.
4. Rechtenmatrix bevestigen (blauwdruk sectie 6).
5. PSD schriftelijk vragen welke export of API toegelaten is.
6. DPIA en verwerkersovereenkomsten.
7. Na goedkeuring: fase 2 (planning, trainingsbibliotheek met tekentool, jaarplannen U10-U17), met een pilot bij U12-U13.
