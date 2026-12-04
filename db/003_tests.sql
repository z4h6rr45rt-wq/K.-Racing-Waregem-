-- =====================================================================
-- RAC ONE - tests voor rechten, RLS, MFA, medisch, audit en import.
-- Draait volledig in een transactie en eindigt met ROLLBACK:
-- er blijft niets achter. Verwacht resultaat: "ALLE TESTS GESLAAGD".
-- Vereist 001 en 002. Lokaal ook 000 (stub van Supabase auth).
-- =====================================================================

\set ON_ERROR_STOP 1
\set QUIET 1

begin;

-- Hulpfunctie (als postgres): doe alsof <email> aangemeld is
create function pg_temp.als(p_email text, p_aal text default 'aal2') returns void
language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', (select id from auth.users where email = p_email),
                      'aal', p_aal, 'role', 'authenticated')::text, true);
$$;

-- ---------------------------------------------------------------------
-- T01 Aanmelden enkel op uitnodiging
-- ---------------------------------------------------------------------
do $$
begin
  begin
    insert into auth.users (id, email) values (gen_random_uuid(), 'onbekende@voorbeeld.test');
    raise exception 'T01 MISLUKT: onbekend e-mailadres kon een account maken';
  exception when others then
    if sqlerrm like 'T01%' then raise; end if;
  end;
  raise notice 'OK T01 registratie zonder uitnodiging geweigerd';
end $$;

insert into auth.users (id, email)
select gen_random_uuid(), email from app.persoon where email like '%@racone.test';

do $$
begin
  if (select count(*) from app.persoon where email like '%@racone.test' and user_id is not null) <> 7 then
    raise exception 'T02 MISLUKT: uitgenodigde personen niet gekoppeld';
  end if;
  raise notice 'OK T02 uitgenodigde accounts gekoppeld aan persoon';
end $$;

-- ---------------------------------------------------------------------
-- T03 MFA: Super Administrator zonder MFA (aal1) heeft geen rechten
-- ---------------------------------------------------------------------
select pg_temp.als('superadmin@racone.test', 'aal1') \g /dev/null
set local role authenticated;
do $$
begin
  if app.heeft_recht('admin', 'W') then
    raise exception 'T03 MISLUKT: super admin met aal1 heeft adminrecht';
  end if;
  if not app.mfa_vereist() then
    raise exception 'T03 MISLUKT: mfa_vereist() moet true zijn';
  end if;
  raise notice 'OK T03 rollen met verplichte MFA werken niet zonder MFA';
end $$;
reset role;

-- ---------------------------------------------------------------------
-- T04 Super Administrator met MFA: alles, behalve medisch
-- ---------------------------------------------------------------------
select pg_temp.als('superadmin@racone.test', 'aal2') \g /dev/null
set local role authenticated;
do $$
begin
  if not app.heeft_recht('admin', 'W') or not app.heeft_recht('audit', 'B') then
    raise exception 'T04 MISLUKT: super admin mist adminrechten';
  end if;
  if (select count(*) from app.persoon) < 90 then
    raise exception 'T04 MISLUKT: super admin ziet niet alle personen';
  end if;
  begin
    perform * from app.medisch_dossier((select persoon_id from app.speler_team_historiek limit 1));
    raise exception 'T04 MISLUKT: super admin las medisch dossier zonder nooddoorbraak';
  exception when others then
    if sqlerrm like 'T04%' then raise; end if;
  end;
  raise notice 'OK T04 super admin: alles behalve medisch';
end $$;
reset role;

-- ---------------------------------------------------------------------
-- T05 Hoofdtrainer U12 A ziet enkel zijn eigen spelers
-- ---------------------------------------------------------------------
select pg_temp.als('trainer.u12a@racone.test', 'aal1') \g /dev/null
set local role authenticated;
do $$
declare v_u12a int; v_ander int;
begin
  select count(*) into v_u12a from app.persoon p
    join app.speler_team_historiek h on h.persoon_id = p.id
    join app.team t on t.id = h.team_id where t.naam = 'U12 A';
  select count(*) into v_ander from app.persoon p
    join app.speler_team_historiek h on h.persoon_id = p.id
    join app.team t on t.id = h.team_id where t.naam <> 'U12 A';
  if v_u12a <> 12 then raise exception 'T05 MISLUKT: trainer ziet % spelers van U12 A i.p.v. 12', v_u12a; end if;
  if v_ander <> 0 then raise exception 'T05 MISLUKT: trainer ziet % spelers van andere teams', v_ander; end if;
  if (select count(*) from app.persoon) <> 13 then
    raise exception 'T05 MISLUKT: trainer ziet % personen i.p.v. 13 (12 spelers + zichzelf)', (select count(*) from app.persoon);
  end if;
  if (select count(*) from app.audit_log) <> 0 then
    raise exception 'T05 MISLUKT: trainer kan de auditlog lezen';
  end if;
  if (select count(*) from app.spelerslijst()) <> 12
     or (select count(*) from app.spelerslijst() where beschikbaarheid = 'niet beschikbaar') <> 1 then
    raise exception 'T05 MISLUKT: spelerslijst voor trainer klopt niet';
  end if;
  raise notice 'OK T05 trainer ziet enkel eigen team (RLS op rij-niveau)';
end $$;

-- T06 Trainer mag geen spelers wijzigen (enkel B) en geen teams aanmaken
do $$
declare v_n int;
begin
  update app.persoon set telefoon = '000' where id in (
    select h.persoon_id from app.speler_team_historiek h join app.team t on t.id = h.team_id where t.naam = 'U12 A');
  get diagnostics v_n = row_count;
  if v_n <> 0 then raise exception 'T06 MISLUKT: trainer wijzigde % spelers', v_n; end if;
  begin
    insert into app.team (club_id, seizoen_id, naam)
    values ('00000000-0000-0000-0000-00000000c1ab', '00000000-0000-0000-0000-0000000005e1', 'Hackteam');
    raise exception 'T06 MISLUKT: trainer kon een team aanmaken';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK T06 trainer kan niet wijzigen of aanmaken zonder recht';
end $$;

-- T07 Trainer ziet beschikbaarheid, maar geen diagnose
do $$
declare v_geblesseerd uuid;
begin
  select h.persoon_id into v_geblesseerd from app.speler_team_historiek h
    join app.team t on t.id = h.team_id where t.naam = 'U12 A' order by h.rugnummer offset 1 limit 1;
  if app.beschikbaarheid(v_geblesseerd) <> 'niet beschikbaar' then
    raise exception 'T07 MISLUKT: beschikbaarheid = %', app.beschikbaarheid(v_geblesseerd);
  end if;
  begin
    perform * from app.medisch_dossier(v_geblesseerd);
    raise exception 'T07 MISLUKT: trainer las het medisch dossier';
  exception when others then
    if sqlerrm like 'T07%' then raise; end if;
  end;
  begin
    perform * from medisch.blessure;
    raise exception 'T07 MISLUKT: trainer las medisch.blessure rechtstreeks';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK T07 trainer: beschikbaarheid ja, diagnose nee';
end $$;

-- T08 Trainer kan zichzelf niet blokkeren of user_id wijzigen
do $$
begin
  begin
    update app.persoon set user_id = gen_random_uuid() where id = app.mijn_persoon_id();
    -- zonder recht W ziet de update de rij niet; geen fout = ook goed
  exception when others then null;
  end;
  if (select user_id from app.persoon where id = app.mijn_persoon_id()) is distinct from app.huidige_gebruiker() then
    raise exception 'T08 MISLUKT: user_id gewijzigd';
  end if;
  raise notice 'OK T08 kritieke velden beschermd';
end $$;
reset role;

-- ---------------------------------------------------------------------
-- T09 Ouder ziet enkel het eigen kind
-- ---------------------------------------------------------------------
select pg_temp.als('ouder@racone.test', 'aal1') \g /dev/null
set local role authenticated;
do $$
begin
  if (select count(*) from app.persoon) <> 2 then
    raise exception 'T09 MISLUKT: ouder ziet % personen i.p.v. 2', (select count(*) from app.persoon);
  end if;
  raise notice 'OK T09 ouder ziet enkel zichzelf en het eigen kind';
end $$;
reset role;

-- ---------------------------------------------------------------------
-- T10 Clubadministrator: gebruikers en rollen, maar geen super-rol
-- ---------------------------------------------------------------------
select pg_temp.als('clubadmin@racone.test', 'aal2') \g /dev/null
set local role authenticated;
do $$
declare v_p uuid;
begin
  insert into app.persoon (club_id, voornaam, achternaam, email)
  values ('00000000-0000-0000-0000-00000000c1ab', 'Nieuwe', 'Trainer', 'nieuw@racone.test')
  returning id into v_p;

  insert into app.gebruiker_rol (persoon_id, rol_id, team_id)
  values (v_p, (select id from app.rol where code = 'hoofdtrainer'),
          (select id from app.team where naam = 'U12 B'));

  begin
    insert into app.gebruiker_rol (persoon_id, rol_id)
    values (v_p, (select id from app.rol where code = 'super_admin'));
    raise exception 'T10 MISLUKT: clubadmin kon super-rol toekennen';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into app.recht (rol_id, module_code, handeling)
    values ((select id from app.rol where code = 'hoofdtrainer'), 'medisch', 'B');
    raise exception 'T10 MISLUKT: clubadmin kon medische rechten geven';
  exception when insufficient_privilege then null;
  end;

  begin
    update app.persoon set geblokkeerd = true where id = app.mijn_persoon_id();
    raise exception 'T10 MISLUKT: clubadmin kon zichzelf blokkeren';
  exception when others then
    if sqlerrm like 'T10%' then raise; end if;
  end;
  begin
    perform app.rechten_instellen((select id from app.rol where code = 'hoofdtrainer'), array['spelers:W']);
    raise exception 'T10 MISLUKT: clubadmin kon rechten van een rol wijzigen';
  exception when others then
    if sqlerrm like 'T10%' then raise; end if;
  end;
  raise notice 'OK T10 clubadmin beheert gebruikers, geen escalatie naar super of medisch';
end $$;
reset role;

-- ---------------------------------------------------------------------
-- T11 Medische medewerker leest dossier; lezing staat in de auditlog
-- ---------------------------------------------------------------------
update app.module set actief = true where code = 'medisch';
select pg_temp.als('medisch@racone.test', 'aal2') \g /dev/null
set local role authenticated;
do $$
declare v_p uuid;
begin
  select h.persoon_id into v_p from app.speler_team_historiek h
    join app.team t on t.id = h.team_id where t.naam = 'U12 A' order by h.rugnummer offset 1 limit 1;
  if (select count(*) from app.medisch_dossier(v_p)) <> 1 then
    raise exception 'T11 MISLUKT: medisch dossier niet leesbaar';
  end if;
  raise notice 'OK T11 medische medewerker leest dossier';
end $$;
reset role;

do $$
begin
  if not exists (select 1 from app.audit_log where actie = 'LEES' and tabel = 'medisch.blessure') then
    raise exception 'T12 MISLUKT: medische lezing niet gelogd';
  end if;
  raise notice 'OK T12 medische lezing staat in de auditlog';
end $$;

-- ---------------------------------------------------------------------
-- T13 Nooddoorbraak: super admin krijgt tijdelijk leestoegang, gelogd
-- ---------------------------------------------------------------------
select pg_temp.als('superadmin@racone.test', 'aal2') \g /dev/null
set local role authenticated;
do $$
declare v_p uuid;
begin
  select h.persoon_id into v_p from app.speler_team_historiek h
    join app.team t on t.id = h.team_id where t.naam = 'U12 A' order by h.rugnummer offset 1 limit 1;
  begin
    perform app.start_nooddoorbraak('kort');
    raise exception 'T13 MISLUKT: nooddoorbraak zonder voldoende reden';
  exception when check_violation then null;
  end;
  perform app.start_nooddoorbraak('Speler onwel op training, ouders onbereikbaar');
  if (select count(*) from app.medisch_dossier(v_p)) <> 1 then
    raise exception 'T13 MISLUKT: nooddoorbraak geeft geen toegang';
  end if;
  if not exists (select 1 from app.audit_log where actie = 'NOODDOORBRAAK') then
    raise exception 'T13 MISLUKT: nooddoorbraak niet gelogd';
  end if;
  raise notice 'OK T13 nooddoorbraak werkt en is gelogd';
  -- Super wijzigt rechten van een rol atomair
  perform app.rechten_instellen((select id from app.rol where code = 'teamafgevaardigde'),
                                array['dashboard:B', 'spelers:B', 'spelers:W']);
  if (select count(*) from app.recht r join app.rol o on o.id = r.rol_id where o.code = 'teamafgevaardigde') <> 3 then
    raise exception 'T13b MISLUKT: rechten_instellen';
  end if;
  raise notice 'OK T13b rechten van een rol instellen';
end $$;
reset role;

select pg_temp.als('trainer.u12a@racone.test', 'aal1') \g /dev/null
set local role authenticated;
do $$
begin
  begin
    perform app.start_nooddoorbraak('Ik wil graag even meekijken in het dossier');
    raise exception 'T14 MISLUKT: trainer kon nooddoorbraak starten';
  exception when others then
    if sqlerrm like 'T14%' then raise; end if;
  end;
  raise notice 'OK T14 enkel super admin kan nooddoorbraak starten';
end $$;
reset role;

-- ---------------------------------------------------------------------
-- T15 Auditlog is append-only, ook voor de eigenaar
-- ---------------------------------------------------------------------
do $$
begin
  begin
    update app.audit_log set actie = 'X' where id = (select min(id) from app.audit_log);
    raise exception 'T15 MISLUKT: auditlog kon gewijzigd worden';
  exception when others then
    if sqlerrm like 'T15%' then raise; end if;
  end;
  begin
    delete from app.audit_log;
    raise exception 'T15 MISLUKT: auditlog kon gewist worden';
  exception when others then
    if sqlerrm like 'T15%' then raise; end if;
  end;
  if not exists (select 1 from app.audit_log where tabel = 'app.gebruiker_rol' and actie = 'INSERT'
                 and persoon_id = (select id from app.persoon where email = 'clubadmin@racone.test')) then
    raise exception 'T15 MISLUKT: roltoekenning door clubadmin niet gelogd met persoon';
  end if;
  raise notice 'OK T15 auditlog append-only en met uitvoerder';
end $$;

-- ---------------------------------------------------------------------
-- T16 Import: voorbeeld met fouten, toepassen, terugdraaien
-- ---------------------------------------------------------------------
select pg_temp.als('clubadmin@racone.test', 'aal2') \g /dev/null
set local role authenticated;
do $$
declare v_b uuid; v_b2 uuid; v_n int; v_voor int;
begin
  v_b := app.import_voorbeeld('spelers', 'fout.csv', '[
    {"voornaam":"Jan","achternaam":"Test","geboortedatum":"31/02/2015","team":"U12 A"},
    {"voornaam":"","achternaam":"Leeg","geboortedatum":"2015-03-01","team":"U99"}
  ]'::jsonb);
  if (select count(*) from app.import_rij where batch_id = v_b and cardinality(fouten) > 0) <> 2 then
    raise exception 'T16 MISLUKT: fouten niet gedetecteerd';
  end if;
  begin
    perform app.import_toepassen(v_b);
    raise exception 'T16 MISLUKT: import met fouten werd toegepast';
  exception when others then
    if sqlerrm like 'T16%' then raise; end if;
  end;

  select count(*) into v_voor from app.persoon;
  v_b := app.import_voorbeeld('spelers', 'goed.csv', '[
    {"voornaam":"Jan","achternaam":"Import","geboortedatum":"01/03/2015","team":"U12 B","email":"jan.import@racone.test"},
    {"voornaam":"Piet","achternaam":"Import","geboortedatum":"2014-05-20","team":"u13 a"},
    {"voornaam":"Mo","achternaam":"Import","geboortedatum":"2016-09-09"}
  ]'::jsonb);
  v_n := app.import_toepassen(v_b);
  if v_n <> 3 or (select count(*) from app.persoon) <> v_voor + 3 then
    raise exception 'T16 MISLUKT: toepassen maakte % personen', v_n;
  end if;
  if (select count(*) from app.speler_team_historiek where import_batch_id = v_b) <> 2 then
    raise exception 'T16 MISLUKT: teamkoppeling bij import';
  end if;

  -- zelfde bestand opnieuw: alles is dubbel
  v_b2 := app.import_voorbeeld('spelers', 'goed.csv', '[
      {"voornaam":"Piet","achternaam":"Import","geboortedatum":"2014-05-20"}]'::jsonb);
  if (select count(*) from app.import_rij where batch_id = v_b2 and cardinality(fouten) > 0) <> 1 then
    raise exception 'T16 MISLUKT: dubbele speler niet gedetecteerd';
  end if;

  v_n := app.import_terugdraaien(v_b);
  if v_n <> 3 or (select count(*) from app.persoon) <> v_voor then
    raise exception 'T16 MISLUKT: terugdraaien verwijderde % personen', v_n;
  end if;
  raise notice 'OK T16 import: voorbeeld, validatie, toepassen en rollback';
end $$;
reset role;

-- Trainer mag niet importeren
select pg_temp.als('trainer.u12a@racone.test', 'aal1') \g /dev/null
set local role authenticated;
do $$
begin
  begin
    perform app.import_voorbeeld('spelers', 'x.csv', '[{"voornaam":"a","achternaam":"b","geboortedatum":"2015-01-01"}]');
    raise exception 'T17 MISLUKT: trainer kon importeren';
  exception when others then
    if sqlerrm like 'T17%' then raise; end if;
  end;
  raise notice 'OK T17 import enkel met recht';
end $$;
reset role;

-- ---------------------------------------------------------------------
-- T18 Geblokkeerde gebruiker heeft geen toegang meer
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '', true) \g /dev/null
update app.persoon set geblokkeerd = true where email = 'trainer.u12a@racone.test';
select pg_temp.als('trainer.u12a@racone.test', 'aal1') \g /dev/null
set local role authenticated;
do $$
begin
  if (select count(*) from app.persoon) <> 0 or app.heeft_recht_ergens('spelers', 'B') then
    raise exception 'T18 MISLUKT: geblokkeerde gebruiker ziet nog gegevens';
  end if;
  raise notice 'OK T18 geblokkeerde gebruiker ziet niets';
end $$;
reset role;

-- ---------------------------------------------------------------------
-- T19 Niet aangemeld (anon) en uitgeschakelde module
-- ---------------------------------------------------------------------
set local role anon;
do $$
begin
  begin
    perform 1 from app.persoon limit 1;
    raise exception 'T19 MISLUKT: anon kan app.persoon lezen';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK T19 niet-aangemelde bezoeker heeft geen toegang';
end $$;
reset role;

update app.module set actief = false where code = 'spelers';
select pg_temp.als('tvjo@racone.test', 'aal2') \g /dev/null
set local role authenticated;
do $$
begin
  if app.heeft_recht('spelers', 'B') then
    raise exception 'T20 MISLUKT: recht in uitgeschakelde module';
  end if;
  raise notice 'OK T20 uitgeschakelde module geeft geen rechten';
end $$;
reset role;

do $$ begin raise notice '================ ALLE TESTS GESLAAGD ================'; end $$;

rollback;
