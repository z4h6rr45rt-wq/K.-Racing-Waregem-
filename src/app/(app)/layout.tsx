import Link from "next/link";
import { haalSessie, heeft } from "@/lib/auth";
import { Logo } from "@/components/ui";
import { Navigatie, type NavItem } from "./navigatie";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const sessie = await haalSessie();

  const items: NavItem[] = [{ href: "/", label: "Start" }];
  if (heeft(sessie, "spelers")) items.push({ href: "/spelers", label: "Spelers" });

  // Modules van latere fasen: zichtbaar maar nog niet beschikbaar
  const later = sessie.modules
    .filter((m) => m.nummer !== null && !m.actief && m.fase !== null && m.fase > 1)
    .slice(0, 6)
    .map((m) => ({ label: m.naam, fase: m.fase as number }));

  const admin =
    heeft(sessie, "clubadministratie") || heeft(sessie, "admin", "W") || heeft(sessie, "audit");
  if (admin) items.push({ href: "/admin", label: "Administration Center" });

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col bg-rood text-white md:sticky md:top-0 md:h-screen md:w-64">
        <Link href="/" className="flex items-center gap-3 px-5 py-4">
          <Logo />
          <div>
            <div className="font-extrabold tracking-tight">RAC ONE</div>
            <div className="text-[11px] text-white/75">1 club, 1 DNA</div>
          </div>
        </Link>
        <Navigatie items={items} later={later} />
        <div className="mt-auto hidden border-t border-white/15 px-5 py-4 text-xs md:block">
          <div className="font-semibold">
            {sessie.persoon.voornaam} {sessie.persoon.achternaam}
          </div>
          <div className="truncate text-white/70">{sessie.email}</div>
          <div className="mt-1 text-white/70">
            {sessie.aal === "aal2" ? "Aangemeld met MFA" : "Zonder MFA"}
          </div>
          <form action="/auth/afmelden" method="post" className="mt-3">
            <button type="submit" className="rounded border border-white/40 px-2 py-1 hover:bg-white hover:text-rood">
              Afmelden
            </button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-5 md:p-8">{children}</main>
    </div>
  );
}
