-- =====================================================================
-- RAC ONE - fase 1 fundament
-- K. Racing Waregem - "1 club, 1 DNA"
--
-- Draait op Supabase (PostgreSQL 15+). Lokaal eerst 000_lokaal_supabase_stub.sql.
-- Inhoud:
--   1. schema's en hulpfuncties (huidige gebruiker, AAL/MFA)
--   2. clubstructuur (club, seizoen, leeftijdscategorie, team)
--   3. personen, spelershistoriek, ouderkoppeling
--   4. modules, rollen, rechten, gebruiker_rol met scope
--   5. app.heeft_recht() en afgeleide functies
--   6. auditlog (append-only) en triggers
--   7. medisch schema (gescheiden) + nooddoorbraak
--   8. import met voorbeeld en rollback
--   9. aanmelden enkel op uitnodiging (trigger op auth.users)
--  10. Row Level Security en rechten (grants)
-- =====================================================================

create extension if not exists pgcrypto;

create schema if not exists app;
create schema if not exists medisch;

-- ---------------------------------------------------------------------
-- 1. Hulpfuncties: wie is aangemeld, met welk zekerheidsniveau (MFA)
-- ---------------------------------------------------------------------

-- Supabase zet de JWT-claims in request.jwt.claims (json). Oudere
-- versies gebruikten request.jwt.claim.sub; we lezen beide.
create or replace function app.jwt_claims() returns jsonb
language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb)
$$;

create or replace function app.huidige_gebruiker() returns uuid
language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    app.jwt_claims() ->> 'sub'
  )::uuid
$$;

-- 'aal1' = enkel wachtwoord, 'aal2' = wachtwoord + MFA (Supabase Auth)
create or replace function app.aal() returns text
language sql stable as $$
  select coalesce(app.jwt_claims() ->> 'aal', 'aal1')
$$;

-- ---------------------------------------------------------------------
-- 2. Clubstructuur
-- ---------------------------------------------------------------------

create table app.club (
  id            uuid primary key default gen_random_uuid(),
  naam          text not null,
  slogan        text,
  kleur_primair text not null default '#C8102E',
  kleur_accent  text not null default '#FFD100',
  aangemaakt_op timestamptz not null default now()
);

create table app.seizoen (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references app.club(id),
  naam       text not null,                     -- bv. 2026-2027
  startdatum date not null,
  einddatum  date not null,
  status     text not null default 'gepland'
             check (status in ('gepland', 'actief', 'gearchiveerd')),
  unique (club_id, naam),
  check (einddatum > startdatum)
);

-- Hoogstens een actief seizoen per club
create unique index seizoen_een_actief on app.seizoen (club_id) where status = 'actief';

create table app.leeftijdscategorie (
  id       uuid primary key default gen_random_uuid(),
  club_id  uuid not null references app.club(id),
  code     text not null,                       -- bv. U12
  naam     text not null,
  volgorde int  not null default 0,
  unique (club_id, code)
);

create table app.team (
  id                    uuid primary key default gen_random_uuid(),
  club_id               uuid not null references app.club(id),
  seizoen_id            uuid not null references app.seizoen(id),
  leeftijdscategorie_id uuid references app.leeftijdscategorie(id),
  naam                  text not null,          -- bv. U12 A
  soort                 text not null default 'wedstrijdteam'
                        check (soort in ('wedstrijdteam', 'trainingsgroep')),
  competitieniveau      text,
  actief                boolean not null default true,
  unique (seizoen_id, naam)
);

-- ---------------------------------------------------------------------
-- 3. Personen
-- ---------------------------------------------------------------------

create table app.import_batch (
  id               uuid primary key default gen_random_uuid(),
  club_id          uuid not null references app.club(id),
  soort            text not null check (soort in ('spelers')),
  bestandsnaam     text,
  status           text not null default 'voorbeeld'
                   check (status in ('voorbeeld', 'toegepast', 'teruggedraaid')),
  aangemaakt_door  uuid,
  aangemaakt_op    timestamptz not null default now(),
  toegepast_op     timestamptz,
  teruggedraaid_op timestamptz
);

create table app.persoon (
  id              uuid primary key default gen_random_uuid(),
  club_id         uuid not null references app.club(id),
  user_id         uuid unique,                  -- = auth.users.id na aanvaarden uitnodiging
  voornaam        text not null,
  achternaam      text not null,
  geboortedatum   date,
  email           text,
  telefoon        text,
  geblokkeerd     boolean not null default false,
  gearchiveerd    boolean not null default false,
  import_batch_id uuid references app.import_batch(id),
  aangemaakt_op   timestamptz not null default now()
);

create unique index persoon_email_uniek on app.persoon (club_id, lower(email)) where email is not null;

create table app.speler_team_historiek (
  id              uuid primary key default gen_random_uuid(),
  persoon_id      uuid not null references app.persoon(id) on delete cascade,
  team_id         uuid not null references app.team(id),
  van             date not null default current_date,
  tot             date,
  rugnummer       int,
  import_batch_id uuid references app.import_batch(id),
  check (tot is null or tot >= van)
);

create table app.ouder_koppeling (
  id          uuid primary key default gen_random_uuid(),
  ouder_id    uuid not null references app.persoon(id) on delete cascade,
  kind_id     uuid not null references app.persoon(id) on delete cascade,
  relatie     text not null default 'ouder',
  unique (ouder_id, kind_id),
  check (ouder_id <> kind_id)
);

create table app.import_rij (
  id         uuid primary key default gen_random_uuid(),
  batch_id   uuid not null references app.import_batch(id) on delete cascade,
  rijnummer  int  not null,
  gegevens   jsonb not null,
  fouten     text[] not null default '{}',
  persoon_id uuid
);

-- ---------------------------------------------------------------------
-- 4. Modules, rollen en rechten
-- ---------------------------------------------------------------------

create table app.module (
  code     text primary key,
  nummer   int,
  naam     text not null,
  fase     int,
  actief   boolean not null default false,
  volgorde int not null default 0
);

create table app.rol (
  id            uuid primary key default gen_random_uuid(),
  club_id       uuid not null references app.club(id),
  code          text not null,
  naam          text not null,
  omschrijving  text,
  is_super      boolean not null default false,  -- alles behalve medisch
  mfa_verplicht boolean not null default false,
  systeem       boolean not null default false,  -- niet verwijderbaar
  unique (club_id, code)
);

-- B bekijken, A aanmaken, W wijzigen, V verwijderen,
-- G goedkeuren, P publiceren, E exporteren
create table app.recht (
  rol_id      uuid not null references app.rol(id) on delete cascade,
  module_code text not null references app.module(code),
  handeling   char(1) not null check (handeling in ('B','A','W','V','G','P','E')),
  primary key (rol_id, module_code, handeling)
);

-- Een gebruiker kan meerdere rollen hebben, elk met eigen scope.
-- Zonder team en zonder leeftijdscategorie geldt de rol clubbreed.
create table app.gebruiker_rol (
  id                    uuid primary key default gen_random_uuid(),
  persoon_id            uuid not null references app.persoon(id) on delete cascade,
  rol_id                uuid not null references app.rol(id) on delete cascade,
  seizoen_id            uuid references app.seizoen(id),
  team_id               uuid references app.team(id),
  leeftijdscategorie_id uuid references app.leeftijdscategorie(id),
  van                   date not null default current_date,
  tot                   date,
  check (tot is null or tot >= van)
);

create index on app.gebruiker_rol (persoon_id);
create index on app.speler_team_historiek (persoon_id);
create index on app.speler_team_historiek (team_id);

-- Nooddoorbraak (tijdelijke medische leestoegang voor Super Administrator)
create table app.nooddoorbraak (
  id         uuid primary key default gen_random_uuid(),
  persoon_id uuid not null references app.persoon(id),
  reden      text not null check (length(trim(reden)) >= 10),
  start      timestamptz not null default now(),
  einde      timestamptz not null default now() + interval '1 hour'
);

-- ---------------------------------------------------------------------
-- 5. Rechtencontrole (server-side, gebruikt door RLS)
-- ---------------------------------------------------------------------

create or replace function app.mijn_persoon_id() returns uuid
language sql stable security definer set search_path = app, pg_temp as $$
  select id from app.persoon
  where user_id = app.huidige_gebruiker() and not geblokkeerd and not gearchiveerd
$$;

create or replace function app.mijn_club() returns uuid
language sql stable security definer set search_path = app, pg_temp as $$
  select club_id from app.persoon
  where user_id = app.huidige_gebruiker() and not geblokkeerd and not gearchiveerd
$$;

-- Geldige rollen van de huidige gebruiker vandaag (MFA-regel toegepast)
create or replace function app.mijn_geldige_rollen()
returns table (rol_id uuid, is_super boolean, team_id uuid, leeftijdscategorie_id uuid)
language sql stable security definer set search_path = app, pg_temp as $$
  select r.id, r.is_super, gr.team_id, gr.leeftijdscategorie_id
  from app.gebruiker_rol gr
  join app.rol r on r.id = gr.rol_id
  where gr.persoon_id = app.mijn_persoon_id()
    and gr.van <= current_date
    and (gr.tot is null or gr.tot >= current_date)
    and (gr.seizoen_id is null or exists (
          select 1 from app.seizoen s where s.id = gr.seizoen_id and s.status = 'actief'))
    and (not r.mfa_verplicht or app.aal() = 'aal2')
$$;

create or replace function app.module_actief(p_module text) returns boolean
language sql stable security definer set search_path = app, pg_temp as $$
  -- Administration Center en auditlog kunnen niet uitgeschakeld worden
  select p_module in ('admin', 'audit', 'clubadministratie')
      or exists (select 1 from app.module where code = p_module and actief)
$$;

-- Kernfunctie: mag de huidige gebruiker <handeling> in <module>,
-- eventueel voor een bepaald team?
--  - p_team null  -> enkel clubbrede rollen tellen
--  - p_team gezet -> clubbrede rollen + rollen voor dat team of die leeftijd
create or replace function app.heeft_recht(p_module text, p_handeling text, p_team uuid default null)
returns boolean
language sql stable security definer set search_path = app, pg_temp as $$
  select app.module_actief(p_module) and (
    exists (
      select 1
      from app.mijn_geldige_rollen() g
      where (
              (g.is_super and p_module <> 'medisch')
              or exists (select 1 from app.recht re
                         where re.rol_id = g.rol_id
                           and re.module_code = p_module
                           and re.handeling = p_handeling)
            )
        and (
              (g.team_id is null and g.leeftijdscategorie_id is null)
              or (p_team is not null and (
                    g.team_id = p_team
                    or g.leeftijdscategorie_id = (select t.leeftijdscategorie_id from app.team t where t.id = p_team)))
            )
    )
    -- Nooddoorbraak: tijdelijke, gelogde leestoegang tot medisch
    or (p_module = 'medisch' and p_handeling = 'B' and exists (
          select 1 from app.nooddoorbraak n
          where n.persoon_id = app.mijn_persoon_id()
            and now() between n.start and n.einde))
  )
$$;

-- Heeft de gebruiker dit recht voor minstens een scope? (voor menu's)
create or replace function app.heeft_recht_ergens(p_module text, p_handeling text)
returns boolean
language sql stable security definer set search_path = app, pg_temp as $$
  select app.module_actief(p_module) and exists (
    select 1 from app.mijn_geldige_rollen() g
    where (g.is_super and p_module <> 'medisch')
       or exists (select 1 from app.recht re
                  where re.rol_id = g.rol_id and re.module_code = p_module and re.handeling = p_handeling)
  )
$$;

create or replace function app.is_super() returns boolean
language sql stable security definer set search_path = app, pg_temp as $$
  select exists (select 1 from app.mijn_geldige_rollen() where is_super)
$$;

-- Moet deze gebruiker MFA gebruiken? (een van zijn rollen vraagt het)
create or replace function app.mfa_vereist() returns boolean
language sql stable security definer set search_path = app, pg_temp as $$
  select exists (
    select 1 from app.gebruiker_rol gr join app.rol r on r.id = gr.rol_id
    where gr.persoon_id = app.mijn_persoon_id()
      and r.mfa_verplicht
      and (gr.tot is null or gr.tot >= current_date))
$$;

-- Mag de huidige gebruiker deze persoon zien?
create or replace function app.mag_persoon_zien(p_persoon uuid) returns boolean
language sql stable security definer set search_path = app, pg_temp as $$
  select exists (select 1 from app.persoon p where p.id = p_persoon and p.club_id = app.mijn_club())
    and (
      p_persoon = app.mijn_persoon_id()
      or app.heeft_recht('clubadministratie', 'B')
      or exists (
           select 1 from app.speler_team_historiek h
           where h.persoon_id = p_persoon
             and (h.tot is null or h.tot >= current_date)
             and app.heeft_recht('spelers', 'B', h.team_id))
      or exists (
           select 1 from app.ouder_koppeling o
           where o.kind_id = p_persoon and o.ouder_id = app.mijn_persoon_id())
    )
$$;

create or replace function app.mag_persoon_wijzigen(p_persoon uuid) returns boolean
language sql stable security definer set search_path = app, pg_temp as $$
  select exists (select 1 from app.persoon p where p.id = p_persoon and p.club_id = app.mijn_club())
    and (
      app.heeft_recht('clubadministratie', 'W')
      or exists (
           select 1 from app.speler_team_historiek h
           where h.persoon_id = p_persoon
             and (h.tot is null or h.tot >= current_date)
             and app.heeft_recht('spelers', 'W', h.team_id))
    )
$$;

-- Overzicht voor de interface: welke modules en handelingen heb ik?
create or replace function app.mijn_rechten()
returns table (module_code text, handeling text)
language sql stable security definer set search_path = app, pg_temp as $$
  select m.code, h.h
  from app.module m
  cross join (values ('B'),('A'),('W'),('V'),('G'),('P'),('E')) h(h)
  where app.heeft_recht_ergens(m.code, h.h)
$$;

-- ---------------------------------------------------------------------
-- 6. Auditlog (append-only)
-- ---------------------------------------------------------------------

create table app.audit_log (
  id          bigint generated always as identity primary key,
  tijdstip    timestamptz not null default now(),
  gebruiker_id uuid,
  persoon_id  uuid,
  club_id     uuid,
  tabel       text not null,
  actie       text not null,      -- INSERT, UPDATE, DELETE, LEES, NOODDOORBRAAK
  rij_id      text,
  oud         jsonb,
  nieuw       jsonb,
  reden       text
);

create index on app.audit_log (tijdstip desc);

create or replace function app.audit_log_onveranderlijk() returns trigger
language plpgsql as $$
begin
  raise exception 'De auditlog is append-only: % is niet toegestaan', tg_op;
end $$;

create trigger audit_log_geen_wijziging
  before update or delete on app.audit_log
  for each row execute function app.audit_log_onveranderlijk();

create trigger audit_log_geen_truncate
  before truncate on app.audit_log
  for each statement execute function app.audit_log_onveranderlijk();

create or replace function app.schrijf_audit(p_tabel text, p_actie text, p_rij_id text,
                                             p_oud jsonb, p_nieuw jsonb, p_reden text default null)
returns void
language sql security definer set search_path = app, pg_temp as $$
  insert into app.audit_log (gebruiker_id, persoon_id, club_id, tabel, actie, rij_id, oud, nieuw, reden)
  values (app.huidige_gebruiker(), app.mijn_persoon_id(), app.mijn_club(),
          p_tabel, p_actie, p_rij_id, p_oud, p_nieuw, p_reden)
$$;

create or replace function app.audit_trigger() returns trigger
language plpgsql security definer set search_path = app, pg_temp as $$
declare
  v_oud   jsonb := case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end;
  v_nieuw jsonb := case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end;
begin
  perform app.schrijf_audit(tg_table_schema || '.' || tg_table_name, tg_op,
                            coalesce(v_nieuw, v_oud) ->> 'id', v_oud, v_nieuw);
  return coalesce(new, old);
end $$;

-- ---------------------------------------------------------------------
-- 7. Medisch schema (gescheiden) en nooddoorbraak
-- ---------------------------------------------------------------------

create table medisch.blessure (
  id               uuid primary key default gen_random_uuid(),
  persoon_id       uuid not null references app.persoon(id) on delete cascade,
  omschrijving     text not null,
  startdatum       date not null default current_date,
  verwacht_herstel date,
  status           text not null default 'geblesseerd'
                   check (status in ('geblesseerd', 'beperkt', 'hersteld')),
  aangemaakt_op    timestamptz not null default now()
);



-- Enkel een Super Administrator, met reden, max. 1 uur, altijd gelogd
create or replace function app.start_nooddoorbraak(p_reden text) returns uuid
language plpgsql security definer set search_path = app, pg_temp as $$
declare v_id uuid;
begin
  if not app.is_super() then
    raise exception 'Enkel een Super Administrator kan een nooddoorbraak starten';
  end if;
  if not app.module_actief('medisch') then
    raise exception 'De module Medische opvolging is niet actief';
  end if;
  insert into app.nooddoorbraak (persoon_id, reden) values (app.mijn_persoon_id(), p_reden)
  returning id into v_id;
  perform app.schrijf_audit('medisch', 'NOODDOORBRAAK', v_id::text, null, null, p_reden);
  return v_id;
end $$;

-- Trainers zien enkel een afgeleide beschikbaarheid, nooit de diagnose
create or replace function app.beschikbaarheid(p_persoon uuid) returns text
language sql stable security definer set search_path = app, medisch, pg_temp as $$
  select case
    when not app.mag_persoon_zien(p_persoon) then null
    when exists (select 1 from medisch.blessure b where b.persoon_id = p_persoon
                 and b.status = 'geblesseerd') then 'niet beschikbaar'
    when exists (select 1 from medisch.blessure b where b.persoon_id = p_persoon
                 and b.status = 'beperkt') then 'beperkt beschikbaar'
    else 'beschikbaar'
  end
$$;

-- Medisch dossier lezen: recht 'medisch B' voor een team van de speler.
-- Elke lezing komt in de auditlog.
create or replace function app.medisch_dossier(p_persoon uuid)
returns table (id uuid, omschrijving text, startdatum date, verwacht_herstel date, status text)
language plpgsql security definer set search_path = app, medisch, pg_temp as $$
begin
  if not exists (select 1 from app.persoon p where p.id = p_persoon and p.club_id = app.mijn_club())
     or not (
       app.heeft_recht('medisch', 'B')
       or exists (select 1 from app.speler_team_historiek h
                  where h.persoon_id = p_persoon and (h.tot is null or h.tot >= current_date)
                    and app.heeft_recht('medisch', 'B', h.team_id))) then
    raise exception 'Geen toegang tot medische gegevens';
  end if;
  perform app.schrijf_audit('medisch.blessure', 'LEES', p_persoon::text, null, null);
  return query select b.id, b.omschrijving, b.startdatum, b.verwacht_herstel, b.status
    from medisch.blessure b where b.persoon_id = p_persoon order by b.startdatum desc;
end $$;

-- Spelerslijst van het actieve seizoen met beschikbaarheid.
-- security invoker: RLS op persoon en historiek bepaalt wie zichtbaar is.
create or replace function app.spelerslijst(p_team uuid default null)
returns table (persoon_id uuid, voornaam text, achternaam text, geboortedatum date,
               team_id uuid, team text, rugnummer int, beschikbaarheid text)
language sql stable security invoker set search_path = app, pg_temp as $$
  select p.id, p.voornaam, p.achternaam, p.geboortedatum, t.id, t.naam, h.rugnummer,
         app.beschikbaarheid(p.id)
  from app.speler_team_historiek h
  join app.persoon p on p.id = h.persoon_id
  join app.team t on t.id = h.team_id
  join app.seizoen s on s.id = t.seizoen_id
  where s.status = 'actief'
    and (h.tot is null or h.tot >= current_date)
    and (p_team is null or h.team_id = p_team)
    and not p.gearchiveerd
  order by t.naam, h.rugnummer nulls last, p.achternaam, p.voornaam
$$;

-- Rechten van een rol in een keer vervangen (atomair). security invoker:
-- de RLS-policies op app.recht gelden (admin W; medisch enkel door Super).
-- p_rechten: array van 'module:handeling', bv. {'spelers:B','spelers:W'}
create or replace function app.rechten_instellen(p_rol uuid, p_rechten text[]) returns int
language plpgsql security invoker set search_path = app, pg_temp as $$
declare v_n int;
begin
  if not app.heeft_recht('admin', 'W') then
    raise exception 'Geen recht om rollen te wijzigen';
  end if;
  if exists (select 1 from app.rol where id = p_rol and is_super) then
    raise exception 'De rechten van de Super Administrator liggen vast';
  end if;
  -- Medische rechten blijven ongewijzigd voor wie geen Super Administrator is
  delete from app.recht where rol_id = p_rol and (module_code <> 'medisch' or app.is_super());
  insert into app.recht (rol_id, module_code, handeling)
  select p_rol, split_part(r, ':', 1), split_part(r, ':', 2)
  from unnest(p_rechten) r
  where split_part(r, ':', 1) <> 'medisch' or app.is_super()
  on conflict do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- ---------------------------------------------------------------------
-- 8. Import met voorbeeld (preview) en rollback
-- ---------------------------------------------------------------------

create or replace function app.lees_datum(p text) returns date
language plpgsql immutable as $$
begin
  if p is null or trim(p) = '' then return null; end if;
  if p ~ '^\d{4}-\d{2}-\d{2}$' then return p::date; end if;
  if p ~ '^\d{1,2}[/.-]\d{1,2}[/.-]\d{4}$' then
    return to_date(regexp_replace(p, '[/.-]', '/', 'g'), 'DD/MM/YYYY');
  end if;
  raise exception 'ongeldige datum';
exception when others then
  raise exception 'ongeldige datum';
end $$;

-- p_rijen: json-array van objecten met voornaam, achternaam,
-- geboortedatum, email, telefoon, team (naam in het actieve seizoen)
create or replace function app.import_voorbeeld(p_soort text, p_bestandsnaam text, p_rijen jsonb)
returns uuid
language plpgsql security definer set search_path = app, pg_temp as $$
declare
  v_batch uuid;
  v_club  uuid := app.mijn_club();
  v_rij   jsonb;
  v_nr    int := 0;
  v_fouten text[];
  v_datum date;
begin
  if not app.heeft_recht('clubadministratie', 'A') then
    raise exception 'Geen recht om te importeren';
  end if;
  if p_soort <> 'spelers' then
    raise exception 'Onbekend importtype %', p_soort;
  end if;
  if jsonb_typeof(p_rijen) <> 'array' or jsonb_array_length(p_rijen) = 0 then
    raise exception 'Het bestand bevat geen rijen';
  end if;
  if jsonb_array_length(p_rijen) > 5000 then
    raise exception 'Maximaal 5000 rijen per import';
  end if;

  insert into app.import_batch (club_id, soort, bestandsnaam, aangemaakt_door)
  values (v_club, p_soort, p_bestandsnaam, app.huidige_gebruiker())
  returning id into v_batch;

  for v_rij in select * from jsonb_array_elements(p_rijen) loop
    v_nr := v_nr + 1;
    v_fouten := '{}';
    v_datum := null;

    if coalesce(trim(v_rij ->> 'voornaam'), '') = '' then
      v_fouten := array_append(v_fouten, ('voornaam ontbreekt')::text); end if;
    if coalesce(trim(v_rij ->> 'achternaam'), '') = '' then
      v_fouten := array_append(v_fouten, ('achternaam ontbreekt')::text); end if;

    begin
      v_datum := app.lees_datum(v_rij ->> 'geboortedatum');
      if v_datum is null then v_fouten := array_append(v_fouten, ('geboortedatum ontbreekt')::text);
      elsif v_datum > current_date or v_datum < date '1900-01-01' then
        v_fouten := array_append(v_fouten, ('geboortedatum onmogelijk')::text); end if;
    exception when others then
      v_fouten := array_append(v_fouten, ('geboortedatum ongeldig (gebruik JJJJ-MM-DD of DD/MM/JJJJ)')::text);
    end;

    if coalesce(v_rij ->> 'email', '') <> ''
       and (v_rij ->> 'email') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
      v_fouten := array_append(v_fouten, ('e-mailadres ongeldig')::text); end if;

    if coalesce(v_rij ->> 'email', '') <> '' and exists (
         select 1 from app.persoon p where p.club_id = v_club and lower(p.email) = lower(v_rij ->> 'email')) then
      v_fouten := array_append(v_fouten, ('e-mailadres bestaat al')::text); end if;

    if coalesce(trim(v_rij ->> 'team'), '') <> '' and not exists (
         select 1 from app.team t join app.seizoen s on s.id = t.seizoen_id
         where t.club_id = v_club and s.status = 'actief' and lower(t.naam) = lower(trim(v_rij ->> 'team'))) then
      v_fouten := array_append(v_fouten, (('team "' || trim(v_rij ->> 'team') || '" bestaat niet in het actieve seizoen'))::text); end if;

    if v_datum is not null and exists (
         select 1 from app.persoon p where p.club_id = v_club
           and lower(p.voornaam) = lower(trim(v_rij ->> 'voornaam'))
           and lower(p.achternaam) = lower(trim(v_rij ->> 'achternaam'))
           and p.geboortedatum = v_datum) then
      v_fouten := array_append(v_fouten, ('speler bestaat al (zelfde naam en geboortedatum)')::text); end if;

    if exists (
         select 1 from app.import_rij r where r.batch_id = v_batch
           and lower(r.gegevens ->> 'voornaam') = lower(trim(v_rij ->> 'voornaam'))
           and lower(r.gegevens ->> 'achternaam') = lower(trim(v_rij ->> 'achternaam'))
           and r.gegevens ->> 'geboortedatum' = coalesce(v_datum::text, '')) then
      v_fouten := array_append(v_fouten, ('dubbele rij in het bestand')::text); end if;

    insert into app.import_rij (batch_id, rijnummer, gegevens, fouten)
    values (v_batch, v_nr, jsonb_build_object(
              'voornaam', trim(v_rij ->> 'voornaam'),
              'achternaam', trim(v_rij ->> 'achternaam'),
              'geboortedatum', coalesce(v_datum::text, ''),
              'email', nullif(trim(coalesce(v_rij ->> 'email', '')), ''),
              'telefoon', nullif(trim(coalesce(v_rij ->> 'telefoon', '')), ''),
              'team', nullif(trim(coalesce(v_rij ->> 'team', '')), '')),
            v_fouten);
  end loop;

  return v_batch;
end $$;

create or replace function app.import_toepassen(p_batch uuid) returns int
language plpgsql security definer set search_path = app, pg_temp as $$
declare
  v_b   app.import_batch;
  v_r   app.import_rij;
  v_p   uuid;
  v_n   int := 0;
begin
  select * into v_b from app.import_batch where id = p_batch for update;
  if v_b.id is null or v_b.club_id is distinct from app.mijn_club()
     or not app.heeft_recht('clubadministratie', 'A') then
    raise exception 'Geen toegang tot deze import';
  end if;
  if v_b.status <> 'voorbeeld' then
    raise exception 'Deze import is al %', v_b.status;
  end if;
  if exists (select 1 from app.import_rij where batch_id = p_batch and cardinality(fouten) > 0) then
    raise exception 'De import bevat nog fouten; corrigeer het bestand en laad opnieuw';
  end if;

  for v_r in select * from app.import_rij where batch_id = p_batch order by rijnummer loop
    insert into app.persoon (club_id, voornaam, achternaam, geboortedatum, email, telefoon, import_batch_id)
    values (v_b.club_id, v_r.gegevens ->> 'voornaam', v_r.gegevens ->> 'achternaam',
            (v_r.gegevens ->> 'geboortedatum')::date, v_r.gegevens ->> 'email',
            v_r.gegevens ->> 'telefoon', p_batch)
    returning id into v_p;

    if v_r.gegevens ->> 'team' is not null then
      insert into app.speler_team_historiek (persoon_id, team_id, import_batch_id)
      select v_p, t.id, p_batch
      from app.team t join app.seizoen s on s.id = t.seizoen_id
      where t.club_id = v_b.club_id and s.status = 'actief'
        and lower(t.naam) = lower(v_r.gegevens ->> 'team')
      limit 1;
    end if;

    update app.import_rij set persoon_id = v_p where id = v_r.id;
    v_n := v_n + 1;
  end loop;

  update app.import_batch set status = 'toegepast', toegepast_op = now() where id = p_batch;
  return v_n;
end $$;

-- Rollback: verwijdert alles wat deze import aanmaakte, behalve
-- personen die intussen een account kregen (die blijven, met melding).
create or replace function app.import_terugdraaien(p_batch uuid) returns int
language plpgsql security definer set search_path = app, pg_temp as $$
declare
  v_b app.import_batch;
  v_n int;
begin
  select * into v_b from app.import_batch where id = p_batch for update;
  if v_b.id is null or v_b.club_id is distinct from app.mijn_club()
     or not app.heeft_recht('clubadministratie', 'V') then
    raise exception 'Geen toegang tot deze import';
  end if;
  if v_b.status <> 'toegepast' then
    raise exception 'Enkel een toegepaste import kan teruggedraaid worden';
  end if;
  if exists (select 1 from app.persoon where import_batch_id = p_batch and user_id is not null) then
    raise exception 'Een of meer geimporteerde personen hebben al een account; draai die eerst handmatig terug';
  end if;

  delete from app.speler_team_historiek where import_batch_id = p_batch;
  delete from app.persoon where import_batch_id = p_batch;
  get diagnostics v_n = row_count;
  update app.import_batch set status = 'teruggedraaid', teruggedraaid_op = now() where id = p_batch;
  return v_n;
end $$;

-- Seizoen kopieren: maakt een nieuw (gepland) seizoen met dezelfde teams
create or replace function app.seizoen_kopieren(p_bron uuid, p_naam text, p_start date, p_einde date)
returns uuid
language plpgsql security definer set search_path = app, pg_temp as $$
declare v_nieuw uuid; v_club uuid;
begin
  select club_id into v_club from app.seizoen where id = p_bron;
  if v_club is distinct from app.mijn_club() or not app.heeft_recht('clubadministratie', 'A') then
    raise exception 'Geen recht om seizoenen te kopieren';
  end if;
  insert into app.seizoen (club_id, naam, startdatum, einddatum, status)
  values (v_club, p_naam, p_start, p_einde, 'gepland') returning id into v_nieuw;
  insert into app.team (club_id, seizoen_id, leeftijdscategorie_id, naam, soort, competitieniveau)
  select club_id, v_nieuw, leeftijdscategorie_id, naam, soort, competitieniveau
  from app.team where seizoen_id = p_bron and actief;
  return v_nieuw;
end $$;

-- Een seizoen activeren archiveert het vorige actieve seizoen
create or replace function app.seizoen_activeren(p_seizoen uuid) returns void
language plpgsql security definer set search_path = app, pg_temp as $$
declare v_club uuid;
begin
  select club_id into v_club from app.seizoen where id = p_seizoen;
  if v_club is distinct from app.mijn_club() or not app.heeft_recht('clubadministratie', 'W') then
    raise exception 'Geen recht om seizoenen te activeren';
  end if;
  update app.seizoen set status = 'gearchiveerd' where club_id = v_club and status = 'actief';
  update app.seizoen set status = 'actief' where id = p_seizoen;
end $$;

-- ---------------------------------------------------------------------
-- 9. Aanmelden enkel op uitnodiging
-- ---------------------------------------------------------------------
-- Een nieuw auth-account wordt enkel aanvaard als er een persoon met
-- hetzelfde e-mailadres bestaat zonder account. Zo kan niemand zich
-- zelf registreren, ook niet als publieke registratie per ongeluk aan staat.

create or replace function app.koppel_nieuwe_gebruiker() returns trigger
language plpgsql security definer set search_path = app, pg_temp as $$
declare v_n int;
begin
  update app.persoon set user_id = new.id
  where lower(email) = lower(new.email) and user_id is null
    and not geblokkeerd and not gearchiveerd;
  get diagnostics v_n = row_count;
  if v_n = 0 then
    raise exception 'RAC ONE: aanmelden kan enkel op uitnodiging van de club';
  end if;
  if v_n > 1 then
    raise exception 'RAC ONE: e-mailadres is aan meerdere personen gekoppeld';
  end if;
  return new;
end $$;

drop trigger if exists rac_one_koppel_gebruiker on auth.users;
create trigger rac_one_koppel_gebruiker
  after insert on auth.users
  for each row execute function app.koppel_nieuwe_gebruiker();

-- ---------------------------------------------------------------------
-- 10. Audit-triggers, Row Level Security en grants
-- ---------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array[
    'app.club','app.seizoen','app.leeftijdscategorie','app.team','app.persoon',
    'app.speler_team_historiek','app.ouder_koppeling','app.module','app.rol','app.recht',
    'app.gebruiker_rol','app.import_batch','app.nooddoorbraak','medisch.blessure']
  loop
    execute format('create trigger audit after insert or update or delete on %s
                    for each row execute function app.audit_trigger()', t);
  end loop;
end $$;

alter table app.club                  enable row level security;
alter table app.seizoen               enable row level security;
alter table app.leeftijdscategorie    enable row level security;
alter table app.team                  enable row level security;
alter table app.persoon               enable row level security;
alter table app.speler_team_historiek enable row level security;
alter table app.ouder_koppeling       enable row level security;
alter table app.module                enable row level security;
alter table app.rol                   enable row level security;
alter table app.recht                 enable row level security;
alter table app.gebruiker_rol         enable row level security;
alter table app.audit_log             enable row level security;
alter table app.import_batch          enable row level security;
alter table app.import_rij            enable row level security;
alter table app.nooddoorbraak         enable row level security;
alter table medisch.blessure          enable row level security;

-- club
create policy club_lezen on app.club for select to authenticated
  using (id = app.mijn_club());
create policy club_wijzigen on app.club for update to authenticated
  using (id = app.mijn_club() and app.heeft_recht('admin', 'W'))
  with check (id = app.mijn_club());

-- seizoen, leeftijdscategorie, team: alle clubleden lezen, beheer via recht
create policy seizoen_lezen on app.seizoen for select to authenticated
  using (club_id = app.mijn_club());
create policy seizoen_aanmaken on app.seizoen for insert to authenticated
  with check (club_id = app.mijn_club() and app.heeft_recht('clubadministratie', 'A'));
create policy seizoen_wijzigen on app.seizoen for update to authenticated
  using (club_id = app.mijn_club() and app.heeft_recht('clubadministratie', 'W'))
  with check (club_id = app.mijn_club());
create policy seizoen_verwijderen on app.seizoen for delete to authenticated
  using (club_id = app.mijn_club() and app.heeft_recht('clubadministratie', 'V'));

create policy leeftijd_lezen on app.leeftijdscategorie for select to authenticated
  using (club_id = app.mijn_club());
create policy leeftijd_aanmaken on app.leeftijdscategorie for insert to authenticated
  with check (club_id = app.mijn_club() and app.heeft_recht('clubadministratie', 'A'));
create policy leeftijd_wijzigen on app.leeftijdscategorie for update to authenticated
  using (club_id = app.mijn_club() and app.heeft_recht('clubadministratie', 'W'))
  with check (club_id = app.mijn_club());
create policy leeftijd_verwijderen on app.leeftijdscategorie for delete to authenticated
  using (club_id = app.mijn_club() and app.heeft_recht('clubadministratie', 'V'));

create policy team_lezen on app.team for select to authenticated
  using (club_id = app.mijn_club());
create policy team_aanmaken on app.team for insert to authenticated
  with check (club_id = app.mijn_club() and app.heeft_recht('clubadministratie', 'A'));
create policy team_wijzigen on app.team for update to authenticated
  using (club_id = app.mijn_club() and app.heeft_recht('clubadministratie', 'W'))
  with check (club_id = app.mijn_club());
create policy team_verwijderen on app.team for delete to authenticated
  using (club_id = app.mijn_club() and app.heeft_recht('clubadministratie', 'V'));

-- persoon
create policy persoon_lezen on app.persoon for select to authenticated
  using (club_id = app.mijn_club()
         and (app.heeft_recht('clubadministratie', 'B') or app.mag_persoon_zien(id)));
create policy persoon_aanmaken on app.persoon for insert to authenticated
  with check (club_id = app.mijn_club() and app.heeft_recht('clubadministratie', 'A') and user_id is null);
create policy persoon_wijzigen on app.persoon for update to authenticated
  using (app.mag_persoon_wijzigen(id))
  with check (club_id = app.mijn_club());
create policy persoon_verwijderen on app.persoon for delete to authenticated
  using (club_id = app.mijn_club() and app.heeft_recht('clubadministratie', 'V'));

-- Wie geen clubadministratie-recht heeft, mag user_id, blokkering en
-- archivering niet aanpassen (een trainer wijzigt enkel contactgegevens)
create or replace function app.persoon_bescherm_velden() returns trigger
language plpgsql security definer set search_path = app, pg_temp as $$
begin
  if app.huidige_gebruiker() is null then return new; end if;  -- service/migraties
  if new.user_id is distinct from old.user_id then
    raise exception 'user_id wordt enkel via uitnodiging gekoppeld';
  end if;
  if (new.geblokkeerd is distinct from old.geblokkeerd or new.gearchiveerd is distinct from old.gearchiveerd
      or new.club_id is distinct from old.club_id)
     and not app.heeft_recht('clubadministratie', 'W') then
    raise exception 'Geen recht om status of club te wijzigen';
  end if;
  if old.id = app.mijn_persoon_id() and (new.geblokkeerd or new.gearchiveerd) then
    raise exception 'U kan uw eigen account niet blokkeren of archiveren';
  end if;
  return new;
end $$;

create trigger persoon_bescherm before update on app.persoon
  for each row execute function app.persoon_bescherm_velden();

-- spelershistoriek
create policy historiek_lezen on app.speler_team_historiek for select to authenticated
  using (app.mag_persoon_zien(persoon_id));
create policy historiek_aanmaken on app.speler_team_historiek for insert to authenticated
  with check (app.heeft_recht('clubadministratie', 'A') or app.heeft_recht('spelers', 'A', team_id));
create policy historiek_wijzigen on app.speler_team_historiek for update to authenticated
  using (app.heeft_recht('clubadministratie', 'W') or app.heeft_recht('spelers', 'W', team_id))
  with check (app.heeft_recht('clubadministratie', 'W') or app.heeft_recht('spelers', 'W', team_id));
create policy historiek_verwijderen on app.speler_team_historiek for delete to authenticated
  using (app.heeft_recht('clubadministratie', 'V'));

-- ouderkoppeling
create policy ouder_lezen on app.ouder_koppeling for select to authenticated
  using (ouder_id = app.mijn_persoon_id() or (app.mag_persoon_zien(kind_id) and app.heeft_recht('clubadministratie', 'B')));
create policy ouder_beheren on app.ouder_koppeling for all to authenticated
  using (app.heeft_recht('clubadministratie', 'W') and app.mag_persoon_zien(kind_id))
  with check (app.heeft_recht('clubadministratie', 'W') and app.mag_persoon_zien(kind_id) and app.mag_persoon_zien(ouder_id));

-- modules
create policy module_lezen on app.module for select to authenticated
  using (app.mijn_club() is not null);
create policy module_wijzigen on app.module for update to authenticated
  using (app.heeft_recht('admin', 'W')) with check (app.heeft_recht('admin', 'W'));

-- rollen en rechten: lezen voor clubleden, beheer via Administration Center
create policy rol_lezen on app.rol for select to authenticated
  using (club_id = app.mijn_club());
create policy rol_aanmaken on app.rol for insert to authenticated
  with check (club_id = app.mijn_club() and app.heeft_recht('admin', 'A') and (not is_super or app.is_super()));
create policy rol_wijzigen on app.rol for update to authenticated
  using (club_id = app.mijn_club() and app.heeft_recht('admin', 'W') and (not is_super or app.is_super()))
  with check (club_id = app.mijn_club() and (not is_super or app.is_super()));
create policy rol_verwijderen on app.rol for delete to authenticated
  using (club_id = app.mijn_club() and app.heeft_recht('admin', 'V') and not systeem);

create policy recht_lezen on app.recht for select to authenticated
  using (exists (select 1 from app.rol r where r.id = rol_id and r.club_id = app.mijn_club()));
create policy recht_beheren on app.recht for all to authenticated
  using (app.heeft_recht('admin', 'W')
         and exists (select 1 from app.rol r where r.id = rol_id and r.club_id = app.mijn_club()))
  with check (app.heeft_recht('admin', 'W')
         and exists (select 1 from app.rol r where r.id = rol_id and r.club_id = app.mijn_club())
         -- medische rechten enkel toekennen door een Super Administrator
         and (module_code <> 'medisch' or app.is_super()));

-- gebruiker_rol: eigen rollen zien; toekennen via clubadministratie.
-- Super-rollen enkel door een Super Administrator; eigen rollen enkel door Super.
create policy gr_lezen on app.gebruiker_rol for select to authenticated
  using (persoon_id = app.mijn_persoon_id()
         or (app.heeft_recht('clubadministratie', 'B') and app.mag_persoon_zien(persoon_id)));
create policy gr_beheren on app.gebruiker_rol for all to authenticated
  using (app.heeft_recht('clubadministratie', 'W') and app.mag_persoon_zien(persoon_id)
         and (persoon_id <> app.mijn_persoon_id() or app.is_super())
         and (not exists (select 1 from app.rol r where r.id = rol_id and r.is_super) or app.is_super()))
  with check (app.heeft_recht('clubadministratie', 'W') and app.mag_persoon_zien(persoon_id)
         and (persoon_id <> app.mijn_persoon_id() or app.is_super())
         and exists (select 1 from app.rol r where r.id = rol_id and r.club_id = app.mijn_club()
                     and (not r.is_super or app.is_super())));

-- auditlog: enkel lezen met recht; schrijven gebeurt via triggers
create policy audit_lezen on app.audit_log for select to authenticated
  using (club_id = app.mijn_club() and app.heeft_recht('audit', 'B'));

-- import: lezen met clubadministratie A; schrijven enkel via functies
create policy import_lezen on app.import_batch for select to authenticated
  using (club_id = app.mijn_club() and app.heeft_recht('clubadministratie', 'A'));
create policy import_rij_lezen on app.import_rij for select to authenticated
  using (exists (select 1 from app.import_batch b where b.id = batch_id
                 and b.club_id = app.mijn_club() and app.heeft_recht('clubadministratie', 'A')));

-- nooddoorbraak: lezen voor wie de auditlog mag zien
create policy nood_lezen on app.nooddoorbraak for select to authenticated
  using (persoon_id = app.mijn_persoon_id() or app.heeft_recht('audit', 'B'));

-- medisch.blessure: geen policies voor authenticated = geen directe toegang.
-- Lezen via app.medisch_dossier() (gelogd), beschikbaarheid via app.beschikbaarheid().

-- Grants (RLS bepaalt welke rijen)
grant usage on schema app to authenticated, service_role;
grant select, insert, update, delete on all tables in schema app to authenticated;
revoke insert, update, delete on app.audit_log, app.import_batch, app.import_rij, app.nooddoorbraak from authenticated;
grant select on app.audit_log, app.import_batch, app.import_rij, app.nooddoorbraak to authenticated;
grant all on all tables in schema app to service_role;
revoke update, delete, truncate on app.audit_log from service_role;
grant execute on all functions in schema app to authenticated, service_role;
revoke execute on function app.koppel_nieuwe_gebruiker(), app.audit_trigger(),
  app.schrijf_audit(text, text, text, jsonb, jsonb, text) from public, authenticated;

revoke all on schema medisch from public, anon, authenticated;
grant usage on schema medisch to service_role;
grant all on all tables in schema medisch to service_role;

revoke all on schema app from anon;
