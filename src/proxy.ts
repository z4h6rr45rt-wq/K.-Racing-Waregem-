import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const OPENBAAR = ["/login", "/auth", "/wachtwoord-vergeten", "/instellen"];

// Ververst de Supabase-sessie bij elk verzoek en stuurt niet-aangemelde
// bezoekers naar /login. De echte rechtencontrole gebeurt in de database.
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const pad = request.nextUrl.pathname;
  if (!url || !key) {
    if (pad === "/instellen") return NextResponse.next();
    return NextResponse.redirect(new URL("/instellen", request.url));
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && !OPENBAAR.some((p) => pad === p || pad.startsWith(p + "/"))) {
    const login = new URL("/login", request.url);
    return NextResponse.redirect(login);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|ico)$).*)"],
};
