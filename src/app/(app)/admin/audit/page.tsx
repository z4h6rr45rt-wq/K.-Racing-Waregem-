import { vereisRecht } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { Badge, Kaart, Knop, PaginaKop } from "@/components/ui";
import { param, tijdNl } from "@/lib/params";

export const metadata = { title: "Auditlog" };

type Rij = {
  id: number;
  tijdstip: string;
  persoon_id: string | null;
  tabel: string;
  actie: string;
  rij_id: string | null;
  oud: Record<string, unknown> | null;
  nieuw: Record<string, unknown> | null;
  reden: string | null;
};

// Toont enkel welke velden wijzigden, niet de volledige rij
function wijzigingen(r: Rij): string {
  if (r.actie === "UPDATE" && r.oud && r.nieuw) {
    return Object.keys(r.nieuw)
      .filter((k) => JSON.stringify(r.nieuw![k]) !== JSON.stringify(r.oud![k]))
      .join(", ");
  }
  return r.reden ?? "";
}

export default async function Audit({ searchParams }: PageProps<"/admin/audit">) {
  await vereisRecht("audit", "B");
  const sp = await searchParams;
  const tabel = param(sp, "tabel") ?? "";
  const actie = param(sp, "actie") ?? "";
  const supabase = await supabaseServer();

  let q = supabase
    .from("audit_log")
    .select("id, tijdstip, persoon_id, tabel, actie, rij_id, oud, nieuw, reden")
    .order("id", { ascending: false })
    .limit(200);
  if (tabel) q = q.eq("tabel", tabel);
  if (actie) q = q.eq("actie", actie);
  const { data } = await q;
  const rijen = (data ?? []) as Rij[];

  const ids = Array.from(new Set(rijen.map((r) => r.persoon_id).filter(Boolean))) as string[];
  const { data: personen } = ids.length
    ? await supabase.from("persoon").select("id, voornaam, achternaam").in("id", ids)
    : { data: [] };
  const naam = new Map((personen ?? []).map((p) => [p.id, `${p.voornaam} ${p.achternaam}`]));

  return (
    <>
      <PaginaKop titel="Auditlog" uitleg="Laatste 200 gebeurtenissen. De log kan door niemand gewijzigd of gewist worden." />
      <Kaart className="mb-4">
        <form className="flex flex-wrap items-end gap-3">
          <div>
            <label className="label" htmlFor="tabel">Tabel</label>
            <select id="tabel" name="tabel" defaultValue={tabel} className="veld">
              <option value="">Alle</option>
              {["app.persoon", "app.gebruiker_rol", "app.recht", "app.rol", "app.team", "app.seizoen", "app.module", "app.import_batch", "medisch.blessure", "medisch"].map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="actie">Actie</label>
            <select id="actie" name="actie" defaultValue={actie} className="veld">
              <option value="">Alle</option>
              {["INSERT", "UPDATE", "DELETE", "LEES", "NOODDOORBRAAK"].map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
          <Knop type="submit" variant="secundair">Filteren</Knop>
        </form>
      </Kaart>
      <Kaart className="overflow-x-auto p-0">
        <table className="tabel">
          <thead><tr><th>Tijdstip</th><th>Door</th><th>Actie</th><th>Tabel</th><th>Velden / reden</th></tr></thead>
          <tbody>
            {rijen.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap text-gedempt">{tijdNl(r.tijdstip)}</td>
                <td>{r.persoon_id ? naam.get(r.persoon_id) ?? "onbekend" : "systeem"}</td>
                <td>
                  <Badge kleur={r.actie === "DELETE" || r.actie === "NOODDOORBRAAK" ? "rood" : r.actie === "LEES" ? "geel" : "grijs"}>
                    {r.actie}
                  </Badge>
                </td>
                <td className="font-mono text-xs">{r.tabel}</td>
                <td className="text-xs text-gedempt">{wijzigingen(r)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rijen.length === 0 && <p className="p-5 text-sm text-gedempt">Geen gebeurtenissen.</p>}
      </Kaart>
    </>
  );
}
