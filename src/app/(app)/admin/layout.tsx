import { redirect } from "next/navigation";
import { haalSessie, heeft } from "@/lib/auth";
import { Navigatie } from "./subnav";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const s = await haalSessie();
  const items = [
    { href: "/admin", label: "Overzicht", ok: true },
    { href: "/admin/gebruikers", label: "Gebruikers", ok: heeft(s, "clubadministratie") },
    { href: "/admin/rollen", label: "Rollen en rechten", ok: heeft(s, "clubadministratie") || heeft(s, "admin", "W") },
    { href: "/admin/structuur", label: "Clubstructuur", ok: heeft(s, "clubadministratie") },
    { href: "/admin/modules", label: "Modules", ok: heeft(s, "admin", "W") },
    { href: "/admin/import", label: "Import", ok: heeft(s, "clubadministratie", "A") },
    { href: "/admin/audit", label: "Auditlog", ok: heeft(s, "audit") },
  ].filter((i) => i.ok);
  if (items.length === 1) redirect("/?fout=" + encodeURIComponent("Geen toegang tot het Administration Center."));

  return (
    <>
      <Navigatie items={items.map(({ href, label }) => ({ href, label }))} />
      {children}
    </>
  );
}
