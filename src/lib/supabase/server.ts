import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabasePublicKey, supabaseUrl } from "./config";

// Client in naam van de aangemelde gebruiker: alle rechten worden in de
// database afgedwongen via Row Level Security.
export async function supabaseServer() {
  const cookieStore = await cookies();
  return createServerClient(supabaseUrl, supabasePublicKey, {
    db: { schema: "app" },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Aangeroepen vanuit een Server Component: de proxy ververst de sessie.
        }
      },
    },
  });
}
