-- =====================================================================
-- RAC ONE - startgegevens (ook voor productie)
-- De club, 23 modules en de 17 rollen met de rechtenmatrix uit de
-- blauwdruk (sectie 6). Aanpasbaar nadien in het Administration Center.
-- Bevat GEEN personen.
-- =====================================================================

-- Vaste id voor de club, zodat scripts en tests ernaar kunnen verwijzen
insert into app.club (id, naam, slogan)
values ('00000000-0000-0000-0000-00000000c1ab', 'K. Racing Waregem', '1 club, 1 DNA');

-- ---------------------------------------------------------------------
-- Modules (20 uit de blauwdruk + Administration Center + auditlog)
-- Actief in fase 1: dashboard, clubadministratie, spelers, admin, audit
-- ---------------------------------------------------------------------
insert into app.module (code, nummer, naam, fase, actief, volgorde) values
  ('dashboard',            1, 'Dashboard',                         2, true,   1),
  ('clubadministratie',    2, 'Clubadministratie',                 1, true,   2),
  ('spelers',              3, 'Spelersbeheer',                     1, true,   3),
  ('planning',             4, 'Planning en kalender',              2, false,  4),
  ('training',             5, 'Trainingsmanagement',               2, false,  5),
  ('opleidingsplan',       6, 'Opleidingsplan en leerlijnen',      2, false,  6),
  ('wedstrijden',          7, 'Wedstrijdmanagement',               3, false,  7),
  ('evaluaties',           8, 'Evaluaties',                        3, false,  8),
  ('iop',                  9, 'IOP',                               3, false,  9),
  ('performance',         10, 'Performance en fysieke testing',    4, false, 10),
  ('scouting',            11, 'Scouting',                          5, false, 11),
  ('rekrutering',         12, 'Rekrutering en transfers',          5, false, 12),
  ('medisch',             13, 'Medische opvolging',                4, false, 13),
  ('video',               14, 'Video en wedstrijdanalyse',         5, false, 14),
  ('communicatie',        15, 'Communicatie',                      4, false, 15),
  ('formulieren',         16, 'Formulieren en enquetes',           3, false, 16),
  ('evenementen',         17, 'Evenementen en clubactiviteiten',   6, false, 17),
  ('trainersontwikkeling',18, 'Trainersontwikkeling',              6, false, 18),
  ('infrastructuur',      19, 'Infrastructuur en materiaal',       6, false, 19),
  ('rapportage',          20, 'Rapportage en BI',                  6, false, 20),
  ('financieel',        null, 'Financieel',                        6, false, 21),
  ('admin',             null, 'Administration Center',             1, true,  90),
  ('audit',             null, 'Auditlog',                          1, true,  91);

-- ---------------------------------------------------------------------
-- 17 rollen
-- ---------------------------------------------------------------------
insert into app.rol (club_id, code, naam, is_super, mfa_verplicht, systeem) values
  ('00000000-0000-0000-0000-00000000c1ab', 'super_admin',          'Super Administrator',  true,  true,  true),
  ('00000000-0000-0000-0000-00000000c1ab', 'clubadministrator',    'Clubadministrator',    false, true,  true),
  ('00000000-0000-0000-0000-00000000c1ab', 'bestuurslid',          'Bestuurslid',          false, false, true),
  ('00000000-0000-0000-0000-00000000c1ab', 'tvjo',                 'TVJO',                 false, true,  true),
  ('00000000-0000-0000-0000-00000000c1ab', 'sportief_coordinator', 'Sportief coordinator', false, false, true),
  ('00000000-0000-0000-0000-00000000c1ab', 'jeugdcoordinator',     'Jeugdcoordinator',     false, false, true),
  ('00000000-0000-0000-0000-00000000c1ab', 'hoofdtrainer',         'Hoofdtrainer',         false, false, true),
  ('00000000-0000-0000-0000-00000000c1ab', 'assistent_trainer',    'Assistent-trainer',    false, false, true),
  ('00000000-0000-0000-0000-00000000c1ab', 'keeperstrainer',       'Keeperstrainer',       false, false, true),
  ('00000000-0000-0000-0000-00000000c1ab', 'fysieke_trainer',      'Fysieke trainer',      false, false, true),
  ('00000000-0000-0000-0000-00000000c1ab', 'scout',                'Scout',                false, false, true),
  ('00000000-0000-0000-0000-00000000c1ab', 'medisch',              'Medische medewerker',  false, true,  true),
  ('00000000-0000-0000-0000-00000000c1ab', 'teamafgevaardigde',    'Teamafgevaardigde',    false, false, true),
  ('00000000-0000-0000-0000-00000000c1ab', 'speler',               'Speler',               false, false, true),
  ('00000000-0000-0000-0000-00000000c1ab', 'ouder',                'Ouder',                false, false, true),
  ('00000000-0000-0000-0000-00000000c1ab', 'vrijwilliger',         'Vrijwilliger',         false, false, true),
  ('00000000-0000-0000-0000-00000000c1ab', 'externe_partner',      'Externe partner',      false, false, true);

-- ---------------------------------------------------------------------
-- Rechtenmatrix (startvoorstel blauwdruk sectie 6; aanpasbaar in het
-- Administration Center). Scope (*) zit op gebruiker_rol, niet hier.
-- ---------------------------------------------------------------------
insert into app.recht (rol_id, module_code, handeling)
select r.id, m.module, regexp_split_to_table(m.handelingen, '')
from (values
  ('clubadministrator',    'dashboard',         'B'),
  ('clubadministrator',    'clubadministratie', 'BAWVE'),
  ('clubadministrator',    'spelers',           'BAWE'),
  ('clubadministrator',    'planning',          'BAWVE'),
  ('clubadministrator',    'training',          'BAWE'),
  ('clubadministrator',    'evaluaties',        'B'),
  ('clubadministrator',    'financieel',        'BAWVE'),
  ('bestuurslid',          'dashboard',         'B'),
  ('bestuurslid',          'spelers',           'B'),
  ('bestuurslid',          'planning',          'B'),
  ('bestuurslid',          'training',          'B'),
  ('bestuurslid',          'evaluaties',        'B'),
  ('bestuurslid',          'financieel',        'BE'),
  ('tvjo',                 'dashboard',         'B'),
  ('tvjo',                 'clubadministratie', 'B'),
  ('tvjo',                 'spelers',           'BAWVGPE'),
  ('tvjo',                 'planning',          'BAWVE'),
  ('tvjo',                 'training',          'BAWVGE'),
  ('tvjo',                 'opleidingsplan',    'BAWVGPE'),
  ('tvjo',                 'evaluaties',        'BAWVGPE'),
  ('tvjo',                 'formulieren',       'BAW'),
  ('sportief_coordinator', 'dashboard',         'B'),
  ('sportief_coordinator', 'spelers',           'BAW'),
  ('sportief_coordinator', 'planning',          'BAWV'),
  ('sportief_coordinator', 'training',          'BAWG'),
  ('sportief_coordinator', 'opleidingsplan',    'BAWG'),
  ('sportief_coordinator', 'evaluaties',        'BAWGP'),
  ('jeugdcoordinator',     'dashboard',         'B'),
  ('jeugdcoordinator',     'spelers',           'BAW'),
  ('jeugdcoordinator',     'planning',          'BAWV'),
  ('jeugdcoordinator',     'training',          'BAWG'),
  ('jeugdcoordinator',     'opleidingsplan',    'BAWG'),
  ('jeugdcoordinator',     'evaluaties',        'BW'),
  ('hoofdtrainer',         'dashboard',         'B'),
  ('hoofdtrainer',         'spelers',           'B'),
  ('hoofdtrainer',         'planning',          'BA'),
  ('hoofdtrainer',         'training',          'BAW'),
  ('hoofdtrainer',         'opleidingsplan',    'B'),
  ('hoofdtrainer',         'evaluaties',        'BAW'),
  ('assistent_trainer',    'dashboard',         'B'),
  ('assistent_trainer',    'spelers',           'B'),
  ('assistent_trainer',    'planning',          'B'),
  ('assistent_trainer',    'training',          'BA'),
  ('assistent_trainer',    'evaluaties',        'A'),
  ('keeperstrainer',       'dashboard',         'B'),
  ('keeperstrainer',       'spelers',           'B'),
  ('keeperstrainer',       'planning',          'B'),
  ('keeperstrainer',       'training',          'BAW'),
  ('keeperstrainer',       'evaluaties',        'A'),
  ('fysieke_trainer',      'dashboard',         'B'),
  ('fysieke_trainer',      'spelers',           'B'),
  ('fysieke_trainer',      'planning',          'B'),
  ('fysieke_trainer',      'training',          'BAW'),
  ('fysieke_trainer',      'evaluaties',        'A'),
  ('fysieke_trainer',      'performance',       'BAW'),
  ('scout',                'dashboard',         'B'),
  ('scout',                'planning',          'B'),
  ('scout',                'scouting',          'BAW'),
  ('medisch',              'dashboard',         'B'),
  ('medisch',              'spelers',           'B'),
  ('medisch',              'planning',          'B'),
  ('medisch',              'medisch',           'BAWVE'),
  ('teamafgevaardigde',    'dashboard',         'B'),
  ('teamafgevaardigde',    'spelers',           'B'),
  ('teamafgevaardigde',    'planning',          'B'),
  ('speler',               'dashboard',         'B'),
  ('ouder',                'dashboard',         'B'),
  ('vrijwilliger',         'dashboard',         'B'),
  ('vrijwilliger',         'planning',          'B'),
  ('externe_partner',      'planning',          'B')
) as m(rol, module, handelingen)
join app.rol r on r.code = m.rol and r.club_id = '00000000-0000-0000-0000-00000000c1ab';
