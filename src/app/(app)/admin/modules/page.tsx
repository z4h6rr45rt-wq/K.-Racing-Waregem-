import { vereisRecht } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { Badge, Kaart, Knop, Melding, PaginaKop } from "@/components/ui";
import { param } from "@/lib/params";
import { moduleZetten } from "../acties";

export const metadata = { title: "Modules" };

const VAST = ["admin", "audit", "clubadministratie"];

export default async function Modules({ searchParams }: PageProps<"/admin/modules">) {
  await vereisRecht("admin", "W");
  const sp = await searchParams;
  const supabase = await supabaseServer();
  const { data: modules } = await supabase.from("module").select("code, nummer, naam, fase, actief").order("volgorde");

  return (
    <>
      <PaginaKop
        titel="Modules"
        uitleg="Een uitgeschakelde module geeft niemand rechten, ook niet als de rol ze heeft. Modules van latere fasen worden pas bruikbaar als ze gebouwd zijn."
      />
      <Melding ok={param(sp, "ok")} fout={param(sp, "fout")} />
      <Kaart className="overflow-x-auto p-0">
        <table className="tabel">
          <thead><tr><th>#</th><th>Module</th><th>Fase</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {(modules ?? []).map((m) => (
              <tr key={m.code}>
                <td>{m.nummer ?? ""}</td>
                <td className="font-medium">{m.naam}</td>
                <td>{m.fase}</td>
                <td>{m.actief || VAST.includes(m.code) ? <Badge kleur="groen">actief</Badge> : <Badge>uit</Badge>}</td>
                <td className="text-right">
                  {VAST.includes(m.code) ? (
                    <span className="text-xs text-gedempt">altijd actief</span>
                  ) : (
                    <form action={moduleZetten}>
                      <input type="hidden" name="code" value={m.code} />
                      <input type="hidden" name="waarde" value={String(!m.actief)} />
                      <Knop type="submit" variant="stil">{m.actief ? "Uitschakelen" : "Activeren"}</Knop>
                    </form>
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
