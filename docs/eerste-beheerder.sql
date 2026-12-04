-- RAC ONE - eerste Super Administrator aanmaken in PRODUCTIE.
-- Uitvoeren in Supabase > SQL Editor, na de migraties.
-- Vervang naam en e-mailadres (gebruik het clubmailadres van de beheerder).

with p as (
  insert into app.persoon (club_id, voornaam, achternaam, email)
  values ('00000000-0000-0000-0000-00000000c1ab', 'Voornaam', 'Achternaam', 'beheerder@racingwaregem.be')
  returning id
)
insert into app.gebruiker_rol (persoon_id, rol_id)
select p.id, r.id from p, app.rol r where r.code = 'super_admin';

-- Daarna de uitnodiging versturen (vanaf een computer met de code en .env.local
-- ingevuld met de PRODUCTIE-sleutels):
--   npm run uitnodigen -- beheerder@racingwaregem.be
-- Of in Supabase > Authentication > Users > Invite user.
