// Leest de Supabase-instellingen. Ondersteunt zowel de nieuwe sleutelnamen
// (publishable/secret) als de oudere (anon/service_role).
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabasePublicKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  "";

export function supabaseIngesteld(): boolean {
  return supabaseUrl.startsWith("http") && supabasePublicKey.length > 0;
}

export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
