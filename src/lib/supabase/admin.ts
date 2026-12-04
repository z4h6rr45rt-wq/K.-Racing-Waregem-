import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseUrl } from "./config";

// Beheerclient met de geheime sleutel. ENKEL gebruiken voor accountbeheer
// (uitnodigen, blokkeren) en ALTIJD pas nadat het recht van de aangemelde
// gebruiker in de database is gecontroleerd.
export function supabaseAdmin() {
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) {
    throw new Error("SUPABASE_SECRET_KEY ontbreekt: uitnodigen en blokkeren zijn niet mogelijk");
  }
  return createClient(supabaseUrl, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
