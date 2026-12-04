import Link from "next/link";
import { notFound } from "next/navigation";
import { heeft, vereisRecht } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { Badge, Kaart, Knop, Melding, PaginaKop } from "@/components/ui";
import { datumNl, param, tijdNl } from "@/lib/params";
import { importTerugdraaien, importToepassen } from "../../acties";

type Rij = {
  rijnummer: number;
  gegevens: Record<string, string | null>;
  fouten: string[];
};

export default async function ImportDetail({ params, searchParams }: PageProps<"/admin/import/[id]">) {
  const s = await vereisRecht("clubadministratie", "A");
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await supabaseServer();

  const [{ data: b }, { data: rijen }] = await Promise.all([
    supabase.from("import_batch").select("id, bestandsnaam, status, aangemaakt_op, toegepast_op, teruggedraaid_op").eq("id", id).maybeSingle(),
    supabase.from("import_rij").select("rijnummer, gegevens, fouten").eq("batch_id", id).order("rijnummer"),
  ]);
  if (!b) notFound();
  const lijst = (rijen ?? []) as Rij[];
  const metFout = lijst.filter((r) => r.fouten.length > 0).length;

  return (
    <>
      <PaginaKop titel={`Import: ${b.bestandsnaam}`} uitleg={`Geladen op ${tijdNl(b.aangemaakt_op)}`}>
        <Link href="/admin/import" className="text-sm text-gedempt hover:text-rood">← Alle imports</Link>
      </PaginaKop>
      <Melding ok={param(sp, "ok")} fout={param(sp, "fout")} />

      <Kaart className="mb-4 flex flex-wrap items-center gap-4">
        <Badge kleur={b.status === "toegepast" ? "groen" : b.status === "voorbeeld" ? "geel" : "grijs"}>{b.status}</Badge>
        <span className="text-sm">{lijst.length} rijen · {metFout} met fouten</span>
        {b.status === "voorbeeld" && (
          metFout > 0 ? (
            <span className="text-sm text-rood">2. Corrigeer het bestand en laad het opnieuw.</span>
          ) : (
            <form action={importToepassen}>
              <input type="hidden" name="id" value={b.id} />
              <Knop type="submit">3. Toepassen ({lijst.length} spelers aanmaken)</Knop>
            </form>
          )
        )}
        {b.status === "toegepast" && heeft(s, "clubadministratie", "V") && (
          <form action={importTerugdraaien}>
            <input type="hidden" name="id" value={b.id} />
            <Knop type="submit" variant="gevaar">Terugdraaien</Knop>
          </form>
        )}
        {b.toegepast_op && <span className="text-xs text-gedempt">Toegepast {tijdNl(b.toegepast_op)}</span>}
        {b.teruggedraaid_op && <span className="text-xs text-gedempt">Teruggedraaid {tijdNl(b.teruggedraaid_op)}</span>}
      </Kaart>

      <Kaart className="overflow-x-auto p-0">
        <table className="tabel">
          <thead>
            <tr><th>Rij</th><th>Voornaam</th><th>Achternaam</th><th>Geboortedatum</th><th>E-mail</th><th>Team</th><th>Controle</th></tr>
          </thead>
          <tbody>
            {lijst.map((r) => (
              <tr key={r.rijnummer} className={r.fouten.length ? "bg-rood/5" : ""}>
                <td>{r.rijnummer}</td>
                <td>{r.gegevens.voornaam}</td>
                <td>{r.gegevens.achternaam}</td>
                <td>{datumNl(r.gegevens.geboortedatum)}</td>
                <td>{r.gegevens.email ?? ""}</td>
                <td>{r.gegevens.team ?? ""}</td>
                <td>
                  {r.fouten.length ? (
                    <ul className="text-xs text-rood">{r.fouten.map((f) => <li key={f}>{f}</li>)}</ul>
                  ) : (
                    <Badge kleur="groen">ok</Badge>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Kaart>
    </>
  );
}
