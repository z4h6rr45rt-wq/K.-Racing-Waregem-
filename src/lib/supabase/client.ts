"use client";
import { createBrowserClient } from "@supabase/ssr";
import { supabasePublicKey, supabaseUrl } from "./config";

// Enkel voor aanmelden, MFA en wachtwoord. Gegevens worden op de server opgehaald.
export function supabaseBrowser() {
  return createBrowserClient(supabaseUrl, supabasePublicKey);
}
