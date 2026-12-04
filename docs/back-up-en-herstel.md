# Back-up en herstel (voorstel, nog te valideren)

Status: in ontwikkeling. Pas toe vóór er echte gegevens in RAC ONE komen.

## Wat wordt bewaard

| Wat | Waar | Hoe |
| --- | --- | --- |
| Database (alle gegevens, rollen, auditlog) | Supabase | Dagelijkse automatische back-up (Pro: 7 dagen). Point-in-time recovery is een betalende optie. |
| Schema en startgegevens | GitHub (`supabase/migrations`, `supabase/seed.sql`) | Elke wijziging via Git |
| Broncode | GitHub | Git |
| Bestanden (vanaf fase 2+) | S3-compatibele opslag in de EU | Versiebeheer van de bucket aanzetten |

Het gratis Supabase-plan maakt **geen** back-ups. Gebruik voor echte gegevens minstens Pro.

## Eigen extra back-up (wekelijks, door de beheerder)

Naast de back-ups van Supabase houdt de club zelf een kopie bij, zodat ze niet afhankelijk is van één leverancier.

```bash
# Verbindingsgegevens: Supabase > Project Settings > Database > Connection string
pg_dump "postgresql://postgres:WACHTWOORD@db.PROJECT.supabase.co:5432/postgres" \
  --schema=app --schema=medisch --format=custom --file=rac-one-$(date +%F).dump
```

Bewaar het bestand versleuteld (bv. in een met wachtwoord beveiligde map van de club), nooit in GitHub. Het bevat persoonsgegevens.

## Herstel testen (elk kwartaal)

1. Maak een apart testproject in Supabase (EU-regio).
2. Voer de migraties uit (`npx supabase db push` gekoppeld aan het testproject) of zet de dump terug:
   `pg_restore --clean --if-exists -d "<connection string testproject>" rac-one-JJJJ-MM-DD.dump`
3. Controleer: aantal personen, teams, rollen, de laatste auditlogregels.
4. Noteer datum, duur en resultaat in het eisenregister (E25).

## Bij een incident

1. Blokkeer betrokken accounts in het Administration Center (Gebruikers > Blokkeren).
2. Bekijk de auditlog (Administration Center > Auditlog).
3. Herstel indien nodig via Supabase (Database > Backups) naar het laatste goede tijdstip.
4. Volg de incidentprocedure van de club (GDPR: melding binnen 72 uur aan de Gegevensbeschermingsautoriteit als persoonsgegevens gelekt zijn).
