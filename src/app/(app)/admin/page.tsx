import Link from "next/link";
import { haalSessie, heeft } from "@/lib/auth";
import { Kaart, PaginaKop } from "@/components/ui";

export const metadata = { title: "Administration Center" };

export default async function AdminOverzicht() {
  const s = await haalSessie();
  const onderdelen = [
    { href: "/admin/gebruikers", titel: "Gebruikers", uitleg: "Personen aanmaken, uitnodigen, blokkeren, archiveren en rollen toekennen.", ok: heeft(s, "clubadministratie") },
    { href: "/admin/rollen", titel: "Rollen en rechten", uitleg: "Rollen aanmaken en per module bepalen wat een rol mag (B A W V G P E).", ok: heeft(s, "clubadministratie") || heeft(s, "admin", "W") },
    { href: "/admin/structuur", titel: "Clubstructuur", uitleg: "Seizoenen (kopiëren, activeren), leeftijdscategorieën en teams.", ok: heeft(s, "clubadministratie") },
    { href: "/admin/modules", titel: "Modules", uitleg: "Modules activeren of uitschakelen.", ok: heeft(s, "admin", "W") },
    { href: "/admin/import", titel: "Import", uitleg: "Spelers importeren uit Excel/CSV met voorbeeld en terugdraaien.", ok: heeft(s, "clubadministratie", "A") },
    { href: "/admin/audit", titel: "Auditlog", uitleg: "Wie wat wanneer deed. Kan niet gewijzigd of gewist worden.", ok: heeft(s, "audit") },
  ].filter((o) => o.ok);

  return (
    <>
      <PaginaKop titel="Administration Center" uitleg="Instellen zonder code. Alle wijzigingen worden gelogd." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {onderdelen.map((o) => (
          <Link key={o.href} href={o.href}>
            <Kaart className="h-full transition-colors hover:border-rood">
              <h2 className="mb-1 font-semibold">{o.titel}</h2>
              <p className="text-sm text-gedempt">{o.uitleg}</p>
            </Kaart>
          </Link>
        ))}
      </div>
    </>
  );
}
