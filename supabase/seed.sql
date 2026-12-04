-- =====================================================================
-- RAC ONE - FICTIEVE testgegevens, ENKEL LOKAAL of in een testproject.
-- Seizoen 2026-2027, teams en fictieve personen en spelers.
-- NOOIT uitvoeren in productie. Geen echte spelersgegevens tot DPIA,
-- verwerkersovereenkomsten en toestemmingen in orde zijn.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Clubstructuur
-- ---------------------------------------------------------------------
insert into app.seizoen (id, club_id, naam, startdatum, einddatum, status) values
  ('00000000-0000-0000-0000-0000000005e1', '00000000-0000-0000-0000-00000000c1ab',
   '2026-2027', '2026-07-01', '2027-06-30', 'actief');

insert into app.leeftijdscategorie (club_id, code, naam, volgorde)
select '00000000-0000-0000-0000-00000000c1ab', 'U' || n, 'Onder ' || n, n
from generate_series(6, 21) n;

insert into app.team (club_id, seizoen_id, leeftijdscategorie_id, naam, competitieniveau)
select '00000000-0000-0000-0000-00000000c1ab', '00000000-0000-0000-0000-0000000005e1', lc.id, t.naam, t.niveau
from (values
  ('U10', 'U10 A', 'gewestelijk'),
  ('U12', 'U12 A', 'provinciaal'),
  ('U12', 'U12 B', 'gewestelijk'),
  ('U13', 'U13 A', 'provinciaal'),
  ('U14', 'U14 A', 'provinciaal'),
  ('U16', 'U16 A', 'provinciaal'),
  ('U17', 'U17 A', 'interprovinciaal')
) t(cat, naam, niveau)
join app.leeftijdscategorie lc on lc.code = t.cat and lc.club_id = '00000000-0000-0000-0000-00000000c1ab';

-- ---------------------------------------------------------------------
-- Fictieve personen (e-mails op het gereserveerde domein .test)
-- ---------------------------------------------------------------------
insert into app.persoon (club_id, voornaam, achternaam, email) values
  ('00000000-0000-0000-0000-00000000c1ab', 'Sam',   'Beheerder',  'superadmin@racone.test'),
  ('00000000-0000-0000-0000-00000000c1ab', 'Lien',  'Secretaris', 'clubadmin@racone.test'),
  ('00000000-0000-0000-0000-00000000c1ab', 'Tom',   'Opleiding',  'tvjo@racone.test'),
  ('00000000-0000-0000-0000-00000000c1ab', 'Kris',  'Trainer',    'trainer.u12a@racone.test'),
  ('00000000-0000-0000-0000-00000000c1ab', 'Joke',  'Assistent',  'assistent.u12a@racone.test'),
  ('00000000-0000-0000-0000-00000000c1ab', 'Ann',   'Kine',       'medisch@racone.test'),
  ('00000000-0000-0000-0000-00000000c1ab', 'Pieter','Ouder',      'ouder@racone.test');

insert into app.gebruiker_rol (persoon_id, rol_id, seizoen_id, team_id)
select p.id, r.id, '00000000-0000-0000-0000-0000000005e1',
       case when x.team is not null then (select id from app.team where naam = x.team) end
from (values
  ('superadmin@racone.test',     'super_admin',       null),
  ('clubadmin@racone.test',      'clubadministrator', null),
  ('tvjo@racone.test',           'tvjo',              null),
  ('trainer.u12a@racone.test',   'hoofdtrainer',      'U12 A'),
  ('assistent.u12a@racone.test', 'assistent_trainer', 'U12 A'),
  ('medisch@racone.test',        'medisch',           null),
  ('ouder@racone.test',          'ouder',             null)
) x(email, rol, team)
join app.persoon p on p.email = x.email
join app.rol r on r.code = x.rol;

-- Fictieve spelers: 12 per team, voornamen en familienamen verzonnen
with namen as (
  select array['Arne','Bram','Cas','Daan','Elias','Finn','Gust','Hugo','Ibe','Jules','Kobe','Lars',
               'Mats','Noah','Otis','Pim','Rune','Siebe','Thibo','Vic','Warre','Xander','Yorben','Zeno'] v,
         array['Peeters','Maes','Claes','Wouters','Jacobs','Mertens','Willems','Goossens',
               'Dubois','Lambert','Hermans','Smets','Lemmens','Vermeulen','Desmet','Verhoeven'] a
), t as (
  select t.id, t.naam, lc.volgorde as leeftijd, row_number() over (order by t.naam) as tn
  from app.team t join app.leeftijdscategorie lc on lc.id = t.leeftijdscategorie_id
), nieuw as (
  insert into app.persoon (club_id, voornaam, achternaam, geboortedatum)
  select '00000000-0000-0000-0000-00000000c1ab',
         n.v[(1 + ((t.tn * 7 + i) % 24))::int],
         n.a[(1 + ((t.tn * 3 + i * 5) % 16))::int] || ' (fictief)',
         make_date(2026 - t.leeftijd, 1 + (i % 12), (1 + ((i * 3 + t.tn) % 27))::int)
  from t, namen n, generate_series(1, 12) i
  returning id
)
select count(*) from nieuw;

-- Spelers aan teams koppelen: per leeftijd verdeeld over de teams van die leeftijd
with sp as (
  select p.id, 2026 - extract(year from p.geboortedatum)::int as leeftijd,
         row_number() over (partition by extract(year from p.geboortedatum)
                            order by p.achternaam, p.voornaam, p.id) - 1 as rn
  from app.persoon p where p.achternaam like '%(fictief)'
), tm as (
  select t.id, lc.volgorde as leeftijd,
         row_number() over (partition by lc.volgorde order by t.naam) - 1 as idx,
         count(*) over (partition by lc.volgorde) as aantal
  from app.team t join app.leeftijdscategorie lc on lc.id = t.leeftijdscategorie_id
)
insert into app.speler_team_historiek (persoon_id, team_id, van, rugnummer)
select sp.id, tm.id, '2026-07-01',
       (row_number() over (partition by tm.id order by sp.rn))::int
from sp join tm on tm.leeftijd = sp.leeftijd and tm.idx = sp.rn % tm.aantal;

-- Ouder Pieter is ouder van de eerste speler van U12 A
insert into app.ouder_koppeling (ouder_id, kind_id)
select (select id from app.persoon where email = 'ouder@racone.test'),
       (select h.persoon_id from app.speler_team_historiek h join app.team t on t.id = h.team_id
        where t.naam = 'U12 A' order by h.rugnummer limit 1);

-- Een fictieve blessure om de scheiding medisch/beschikbaarheid te tonen
insert into medisch.blessure (persoon_id, omschrijving, status, verwacht_herstel)
select h.persoon_id, 'Verstuikte enkel (fictief)', 'geblesseerd', current_date + 14
from app.speler_team_historiek h join app.team t on t.id = h.team_id
where t.naam = 'U12 A' order by h.rugnummer offset 1 limit 1;
