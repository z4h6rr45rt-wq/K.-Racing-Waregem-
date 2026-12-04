import Link from "next/link";
import { haalSessie, heeft } from "@/lib/auth";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { Badge, Kaart, Knop, Melding, PaginaKop } from "@/components/ui";
import { param } from "@/lib/params";
import { rolAanmaken } from "../acties";

export const metadata = { title: "Rollen en rechten" };

type Rol = {
  id: string;
  naam: string;
  is_super: boolean;
  mfa_verplicht: boolean;
  systeem: boolean;
  recht: { module_code: string }[];
  gebruiker_rol: { id: string }[];
};

export default async function Rollen({ searchParams }: PageProps<"/admin/rollen">) {
  const s = await haalSessie();
  if (!heeft(s, "clubadministratie") && !heeft(s, "admin", "W")) redirect("/admin");
  const sp = await searchParams;
  const supabase = await supabaseServer();
  const { data } = await supabase
    .from("rol")
    .select("id, naam, is_super, mfa_verplicht, systeem, recht(module_code), gebruiker_rol(id)")
    .order("naam");
  const rollen = (data ?? []) as unknown as Rol[];

  return (
    <>
      <PaginaKop
        titel="Rollen en rechten"
        uitleg="Een gebruiker kan meerdere rollen hebben; rechten tellen op. De scope (team, leeftijd, seizoen) kiest u bij het toekennen."
      />
      <Melding ok={param(sp, "ok")} fout={param(sp, "fout")} />
      <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
        <Kaart className="overflow-x-auto p-0">
          <table className="tabel">
            <thead>
              <tr><th>Rol</th><th>Modules met rechten</th><th>MFA</th><th>Toegekend</th></tr>
            </thead>
            <tbody>
              {rollen.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link href={`/admin/rollen/${r.id}`} className="font-medium hover:text-rood">{r.naam}</Link>
                    {r.systeem && <span className="ml-2 text-xs text-gedempt">systeem</span>}
                  </td>
                  <td>{r.is_super ? "alles behalve medisch" : new Set(r.recht.map((x) => x.module_code)).size}</td>
                  <td>{r.mfa_verplicht ? <Badge kleur="geel">verplicht</Badge> : ""}</td>
                  <td>{r.gebruiker_rol.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Kaart>
        {heeft(s, "admin", "A") && (
          <Kaart className="h-fit">
            <h2 className="mb-3 font-semibold">Nieuwe rol</h2>
            <form action={rolAanmaken} className="space-y-3">
              <div>
                <label className="label" htmlFor="naam">Naam</label>
                <input id="naam" name="naam" required className="veld" placeholder="bv. Materiaalmeester" />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="mfa" /> MFA verplicht
              </label>
              <Knop type="submit" className="w-full">Aanmaken</Knop>
            </form>
          </Kaart>
        )}
      </div>
    </>
  );
}
