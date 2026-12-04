# Datamodel fase 1

Bron: `supabase/migrations/20261204000001_fundament.sql`. Alle tabellen staan in het schema `app`, behalve medische gegevens (`medisch`).

```mermaid
erDiagram
  club ||--o{ seizoen : heeft
  club ||--o{ leeftijdscategorie : heeft
  club ||--o{ persoon : heeft
  club ||--o{ rol : heeft
  seizoen ||--o{ team : bevat
  leeftijdscategorie ||--o{ team : groepeert
  persoon ||--o{ speler_team_historiek : speelt
  team ||--o{ speler_team_historiek : telt
  persoon ||--o{ ouder_koppeling : "ouder van"
  persoon ||--o{ gebruiker_rol : krijgt
  rol ||--o{ gebruiker_rol : "toegekend als"
  rol ||--o{ recht : heeft
  module ||--o{ recht : "geldt voor"
  team |o--o{ gebruiker_rol : "scope team"
  leeftijdscategorie |o--o{ gebruiker_rol : "scope leeftijd"
  seizoen |o--o{ gebruiker_rol : "scope seizoen"
  import_batch ||--o{ import_rij : bevat
  import_batch |o--o{ persoon : "maakte aan"
  persoon ||--o{ blessure : "medisch schema"
  persoon ||--o{ nooddoorbraak : start
```

## Hoe rechten werken

1. Een **rol** heeft **rechten**: per module een of meer handelingen (B bekijken, A aanmaken, W wijzigen, V verwijderen, G goedkeuren, P publiceren, E exporteren).
2. Een persoon krijgt een rol via **gebruiker_rol**, met een scope:
   - geen team en geen leeftijd: clubbreed
   - een team: enkel dat team
   - een leeftijdscategorie: alle teams van die leeftijd
   - optioneel een seizoen: enkel geldig als dat seizoen actief is
3. `app.heeft_recht(module, handeling, team)` beslist. Die functie wordt gebruikt door de Row Level Security-policies van elke tabel. De interface verbergt knoppen, maar de database is de echte poort.
4. Rollen met `mfa_verplicht` tellen enkel mee als de gebruiker met MFA is aangemeld (`aal2` in de JWT).
5. Een uitgeschakelde module geeft niemand rechten.
6. De Super Administrator heeft alles behalve `medisch`. Medische leestoegang kan hij enkel via een **nooddoorbraak**: met reden, 1 uur geldig, in de auditlog.

## Belangrijke functies

| Functie | Doel |
| --- | --- |
| `app.heeft_recht(module, handeling, team)` | Kerncontrole, gebruikt door RLS |
| `app.mijn_rechten()` | Rechten van de aangemelde gebruiker (voor menu's) |
| `app.spelerslijst(team)` | Spelers van het actieve seizoen met beschikbaarheid |
| `app.beschikbaarheid(persoon)` | Afgeleide status zonder diagnose |
| `app.medisch_dossier(persoon)` | Medisch dossier lezen, gelogd |
| `app.start_nooddoorbraak(reden)` | Tijdelijke medische leestoegang voor Super |
| `app.rechten_instellen(rol, rechten[])` | Rechten van een rol atomair vervangen |
| `app.seizoen_kopieren(...)`, `app.seizoen_activeren(...)` | Seizoensbeheer |
| `app.import_voorbeeld/toepassen/terugdraaien` | Import met preview en rollback |
| `app.koppel_nieuwe_gebruiker()` | Trigger op `auth.users`: enkel uitgenodigde e-mailadressen |

## Auditlog

Elke insert, update en delete op de tabellen hierboven schrijft een rij in `app.audit_log` met de uitvoerder, oude en nieuwe waarde. Medische lezingen (`LEES`) en nooddoorbraken komen er ook in. Wijzigen of wissen van de log wordt door een trigger geweigerd, ook voor de database-eigenaar.
