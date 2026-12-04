// Stuurt een uitnodiging naar een persoon die al in app.persoon staat.
// Gebruik voor de EERSTE Super Administrator (daarna via het Administration Center):
//   node --env-file=.env.local scripts/uitnodigen.mjs naam@club.be
import { createClient } from "@supabase/supabase-js";

const email = process.argv[2];
if (!email) {
  console.error("Gebruik: node --env-file=.env.local scripts/uitnodigen.mjs <e-mailadres>");
  process.exit(1);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
if (!url || !key) {
  console.error("NEXT_PUBLIC_SUPABASE_URL en SUPABASE_SECRET_KEY moeten ingevuld zijn.");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });
const { error } = await supabase.auth.admin.inviteUserByEmail(email, {
  redirectTo: `${site}/auth/confirm?next=/wachtwoord`,
});
if (error) {
  console.error("Uitnodigen mislukt:", error.message);
  console.error("Bestaat er een persoon met dit e-mailadres in app.persoon, zonder account?");
  process.exit(1);
}
console.log(`Uitnodiging verstuurd naar ${email}.`);
