import Link from "next/link";
import { vereisRecht, heeft } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { Badge, Kaart, Knop, Melding, PaginaKop } from "@/components/ui";
import { param } from "@/lib/params";
import { persoonAanmaken } from "../acties";

export const metadata = { title: "Gebruikers" };

type Rij = {
  id: string;
  voornaam: string;
  achternaam: string;
  email: string | null;
  user_id: string | null;
  geblokkeerd: boolean;
  gearchiveerd: boolean;
  gebruiker_rol: { rol: { naam: string } | null; team: { naam: string } | null }[];
};

export default async function Gebruikers({ searchParams }: PageProps<"/admin/gebruikers">) {
  const sessie = await vereisRecht("clubadministratie", "B");
  const sp = await searchParams;
  const toon = param(sp, "toon") ?? "met-rol";
  const zoek = (param(sp, "zoek") ?? "").trim();
  const supabase = await supabaseServer();

  let q = supabase
    .from("persoon")
    .select("id, voornaam, achternaam, email, user_id, geblokkeerd, gearchiveerd, gebruiker_rol(rol(naam), team(naam))")
    .order("achternaam")
    .limit(500);
  q = toon === "gearchiveerd" ? q.eq("gearchiveerd", true) : q.eq("gearchiveerd", false);
  if (zoek) q = q.or(`voornaam.ilike.%${zoek.replace(/[%,()]/g, "")}%,achternaam.ilike.%${zoek.replace(/[%,()]/g, "")}%,email.ilike.%${zoek.replace(/[%,()]/g, "")}%`);
  const { data } = await q;
  let rijen = (data ?? []) as unknown as Rij[];
  if (toon === "met-rol") rijen = rijen.filter((r) => r.gebruiker_rol.length > 0 || r.email);

  const magAanmaken = heeft(sessie, "clubadministratie", "A");

  return (
    <>
      <PaginaKop titel="Gebruikers" uitleg="Aanmelden kan enkel op uitnodiging. Eerst persoon aanmaken, dan rol toekennen, dan uitnodigen." />
      <Melding ok={param(sp, "ok")} fout={param(sp, "fout")} />

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <div>
          <Kaart className="mb-4">
            <form className="flex flex-wrap items-end gap-3">
              <div>
                <label className="label" htmlFor="toon">Toon</label>
                <select id="toon" name="toon" defaultValue={toon} className="veld">
                  <option value="met-rol">Gebruikers (met rol of e-mail)</option>
                  <option value="alle">Alle personen</option>
                  <option value="gearchiveerd">Gearchiveerd</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="zoek">Zoeken</label>
                <input id="zoek" name="zoek" defaultValue={zoek} className="veld" />
              </div>
              <Knop type="submit" variant="secundair">Toon</Knop>
            </form>
          </Kaart>
          <Kaart className="overflow-x-auto p-0">
            <table className="tabel">
              <thead>
                <tr><th>Naam</th><th>E-mail</th><th>Rollen</th><th>Account</th></tr>
              </thead>
              <tbody>
                {rijen.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <Link href={`/admin/gebruikers/${r.id}`} className="font-medium hover:text-rood">
                        {r.achternaam}, {r.voornaam}
                      </Link>
                    </td>
                    <td className="text-gedempt">{r.email ?? ""}</td>
                    <td className="space-x-1">
                      {r.gebruiker_rol.map((g, i) => (
                        <Badge key={i}>{g.rol?.naam}{g.team ? ` · ${g.team.naam}` : ""}</Badge>
                      ))}
                    </td>
                    <td>
                      {r.geblokkeerd ? (
                        <Badge kleur="rood">geblokkeerd</Badge>
                      ) : r.user_id ? (
                        <Badge kleur="groen">account</Badge>
                      ) : (
                        <Badge>geen account</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rijen.length === 0 && <p className="p-5 text-sm text-gedempt">Niemand gevonden.</p>}
          </Kaart>
        </div>

        {magAanmaken && (
          <Kaart className="h-fit">
            <h2 className="mb-3 font-semibold">Nieuwe persoon</h2>
            <form action={persoonAanmaken} className="space-y-3">
              <div>
                <label className="label" htmlFor="voornaam">Voornaam</label>
                <input id="voornaam" name="voornaam" required className="veld" />
              </div>
              <div>
                <label className="label" htmlFor="achternaam">Achternaam</label>
                <input id="achternaam" name="achternaam" required className="veld" />
              </div>
              <div>
                <label className="label" htmlFor="email">E-mailadres</label>
                <input id="email" name="email" type="email" className="veld" />
              </div>
              <div>
                <label className="label" htmlFor="telefoon">Telefoon</label>
                <input id="telefoon" name="telefoon" className="veld" />
              </div>
              <div>
                <label className="label" htmlFor="geboortedatum">Geboortedatum</label>
                <input id="geboortedatum" name="geboortedatum" type="date" className="veld" />
              </div>
              <Knop type="submit" className="w-full">Aanmaken</Knop>
            </form>
          </Kaart>
        )}
      </div>
    </>
  );
}
