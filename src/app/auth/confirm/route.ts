import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabaseServer } from "@/lib/supabase/server";

// Verwerkt de link uit de uitnodigings- en wachtwoordmail.
// E-mailtemplate in Supabase:
//   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/wachtwoord
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";
  // Enkel interne paden toestaan (geen open redirect)
  const doel = next.startsWith("/") && !next.startsWith("//") ? next : "/";

  const supabase = await supabaseServer();
  let fout: unknown = null;

  if (tokenHash && type) {
    ({ error: fout } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash }));
  } else if (code) {
    ({ error: fout } = await supabase.auth.exchangeCodeForSession(code));
  } else {
    fout = "geen token";
  }

  if (fout) {
    return NextResponse.redirect(new URL("/login?fout=link", request.url));
  }
  return NextResponse.redirect(new URL(doel, request.url));
}
