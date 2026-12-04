import Link from "next/link";
import { vereisRecht } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { Badge, Kaart, Melding, PaginaKop } from "@/components/ui";
import { param, tijdNl } from "@/lib/params";
import { ImportUpload } from "./upload";

export const metadata = { title: "Import" };

export default async function Import({ searchParams }: PageProps<"/admin/import">) {
  await vereisRecht("clubadministratie", "A");
  const sp = await searchParams;
  const supabase = await supabaseServer();
  const { data: batches } = await supabase
    .from("import_batch")
    .select("id, bestandsnaam, status, aangemaakt_op, import_rij(id)")
    .order("aangemaakt_op", { ascending: false })
    .limit(30);

  return (
    <>
      <PaginaKop
        titel="Import"
        uitleg="Spelers importeren in 3 stappen: bestand kiezen, voorbeeld controleren, toepassen. Een import kan nadien volledig teruggedraaid worden."
      />
      <Melding ok={param(sp, "ok")} fout={param(sp, "fout")} />
      <div className="grid gap-4 xl:grid-cols-[360px_1fr]">
        <Kaart className="h-fit">
          <h2 className="mb-2 font-semibold">1. Bestand kiezen</h2>
          <p className="mb-3 text-sm text-gedempt">
            CSV met kolommen voornaam, achternaam, geboortedatum (verplicht), email, telefoon, team.
            Vanuit Excel: Bestand › Opslaan als › CSV. Enkel fictieve gegevens tot DPIA en toestemmingen
            in orde zijn.
          </p>
          <ImportUpload />
        </Kaart>
        <Kaart className="overflow-x-auto p-0">
          <table className="tabel">
            <thead><tr><th>Bestand</th><th>Rijen</th><th>Status</th><th>Datum</th></tr></thead>
            <tbody>
              {(batches ?? []).map((b) => (
                <tr key={b.id}>
                  <td><Link href={`/admin/import/${b.id}`} className="font-medium hover:text-rood">{b.bestandsnaam}</Link></td>
                  <td>{(b.import_rij as unknown[]).length}</td>
                  <td>
                    <Badge kleur={b.status === "toegepast" ? "groen" : b.status === "voorbeeld" ? "geel" : "grijs"}>{b.status}</Badge>
                  </td>
                  <td className="text-gedempt">{tijdNl(b.aangemaakt_op)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {(batches ?? []).length === 0 && <p className="p-5 text-sm text-gedempt">Nog geen imports.</p>}
        </Kaart>
      </div>
    </>
  );
}
