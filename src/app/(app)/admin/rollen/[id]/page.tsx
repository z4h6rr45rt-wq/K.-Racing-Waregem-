import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { haalSessie, heeft } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { Kaart, Knop, Melding, PaginaKop } from "@/components/ui";
import { param } from "@/lib/params";
import { rechtenOpslaan, rolVerwijderen } from "../../acties";

const HANDELINGEN = [
  ["B", "Bekijken"],
  ["A", "Aanmaken"],
  ["W", "Wijzigen"],
  ["V", "Verwijderen"],
  ["G", "Goedkeuren"],
  ["P", "Publiceren"],
  ["E", "Exporteren"],
] as const;

export default async function RolDetail({ params, searchParams }: PageProps<"/admin/rollen/[id]">) {
  const s = await haalSessie();
  if (!heeft(s, "clubadministratie") && !heeft(s, "admin", "W")) redirect("/admin");
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await supabaseServer();

  const [{ data: rol }, { data: rechten }, { data: modules }] = await Promise.all([
    supabase.from("rol").select("id, naam, is_super, mfa_verplicht, systeem").eq("id", id).maybeSingle(),
    supabase.from("recht").select("module_code, handeling").eq("rol_id", id),
    supabase.from("module").select("code, naam, nummer, actief").order("volgorde"),
  ]);
  if (!rol) notFound();

  const aan = new Set((rechten ?? []).map((r) => `${r.module_code}:${r.handeling}`));
  const magWijzigen = heeft(s, "admin", "W") && !rol.is_super;

  return (
    <>
      <PaginaKop titel={rol.naam} uitleg={rol.is_super ? "Super Administrator: alle rechten behalve medisch (vast)." : "Rechten per module"}>
        <Link href="/admin/rollen" className="text-sm text-gedempt hover:text-rood">← Alle rollen</Link>
      </PaginaKop>
      <Melding ok={param(sp, "ok")} fout={param(sp, "fout")} />

      <form action={rechtenOpslaan}>
        <input type="hidden" name="rol_id" value={rol.id} />
        <Kaart className="mb-4 flex flex-wrap items-end gap-4">
          <div>
            <label className="label" htmlFor="naam">Naam</label>
            <input id="naam" name="naam" defaultValue={rol.naam} disabled={!magWijzigen} className="veld" />
          </div>
          <label className="flex items-center gap-2 pb-2 text-sm">
            <input type="checkbox" name="mfa" defaultChecked={rol.mfa_verplicht} disabled={!magWijzigen} /> MFA verplicht
          </label>
        </Kaart>

        <Kaart className="overflow-x-auto p-0">
          <table className="tabel">
            <thead>
              <tr>
                <th>Module</th>
                {HANDELINGEN.map(([k, l]) => (
                  <th key={k} title={l} className="text-center">{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(modules ?? []).map((m) => {
                const medisch = m.code === "medisch";
                const uit = !magWijzigen || (medisch && !s.isSuper);
                return (
                  <tr key={m.code}>
                    <td className={m.actief ? "" : "text-gedempt"}>
                      {m.naam}
                      {!m.actief && <span className="ml-1 text-xs">(niet actief)</span>}
                      {medisch && <span className="ml-1 text-xs text-rood">enkel Super Administrator</span>}
                    </td>
                    {HANDELINGEN.map(([k, l]) => (
                      <td key={k} className="text-center">
                        <input
                          type="checkbox"
                          name="recht"
                          value={`${m.code}:${k}`}
                          defaultChecked={rol.is_super ? !medisch : aan.has(`${m.code}:${k}`)}
                          disabled={uit}
                          aria-label={`${m.naam}: ${l}`}
                          className="h-4 w-4 accent-[#c8102e]"
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Kaart>
        <p className="mt-2 text-xs text-gedempt">
          B bekijken · A aanmaken · W wijzigen · V verwijderen · G goedkeuren · P publiceren · E exporteren
        </p>
        {magWijzigen && (
          <div className="mt-4 flex gap-3">
            <Knop type="submit">Rechten opslaan</Knop>
          </div>
        )}
      </form>

      {magWijzigen && !rol.systeem && heeft(s, "admin", "V") && (
        <form action={rolVerwijderen} className="mt-6">
          <input type="hidden" name="id" value={rol.id} />
          <Knop type="submit" variant="gevaar">Rol verwijderen</Knop>
        </form>
      )}
    </>
  );
}
