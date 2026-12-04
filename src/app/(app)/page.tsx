import Link from "next/link";
import { haalSessie, heeft } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { Badge, Kaart, Melding, PaginaKop } from "@/components/ui";
import { param } from "@/lib/params";

export default async function Start({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const sessie = await haalSessie();
  const supabase = await supabaseServer();

  const [seizoenRes, teamsRes, spelersRes] = await Promise.all([
    supabase.from("seizoen").select("id, naam").eq("status", "actief").maybeSingle(),
    supabase.from("team").select("id, seizoen!inner(status)", { count: "exact", head: true }).eq("seizoen.status", "actief"),
    heeft(sessie, "spelers")
      ? supabase.from("speler_team_historiek").select("persoon_id", { count: "exact", head: true }).is("tot", null)
      : Promise.resolve({ count: null }),
  ]);

  const tegels = [
    { titel: "Actief seizoen", waarde: seizoenRes.data?.naam ?? "geen" },
    { titel: "Teams dit seizoen", waarde: String(teamsRes.count ?? 0) },
    ...(spelersRes.count !== null
      ? [{ titel: "Spelers die u mag zien", waarde: String(spelersRes.count), href: "/spelers" }]
      : []),
  ];

  return (
    <>
      <PaginaKop
        titel={`Welkom, ${sessie.persoon.voornaam}`}
        uitleg="RAC ONE - intern platform van K. Racing Waregem. Fase 1: fundament."
      />
      <Melding ok={param(sp, "ok")} fout={param(sp, "fout")} />

      {sessie.aal !== "aal2" && (
        <div className="mb-5 rounded-md border border-geel bg-geel/15 px-4 py-3 text-sm">
          U bent aangemeld zonder tweestapsverificatie.{" "}
          <Link href="/mfa" className="font-semibold text-rood hover:underline">
            MFA instellen
          </Link>
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {tegels.map((t) => (
          <Kaart key={t.titel}>
            <div className="text-xs uppercase tracking-wide text-gedempt">{t.titel}</div>
            <div className="mt-1 text-3xl font-bold">
              {"href" in t && t.href ? <Link href={t.href} className="hover:text-rood">{t.waarde}</Link> : t.waarde}
            </div>
          </Kaart>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Kaart>
          <h2 className="mb-3 font-semibold">Mijn rollen</h2>
          {sessie.rollen.length === 0 ? (
            <p className="text-sm text-gedempt">Nog geen rol toegekend.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {sessie.rollen.map((r, i) => (
                <li key={i} className="flex justify-between">
                  <span>{r.rol}</span>
                  <Badge>{r.scope}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Kaart>

        <Kaart>
          <h2 className="mb-3 font-semibold">Modules</h2>
          <ul className="grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
            {sessie.modules
              .filter((m) => m.nummer !== null)
              .map((m) => (
                <li key={m.code} className="flex items-center justify-between gap-2">
                  <span className={m.actief ? "" : "text-gedempt"}>
                    {String(m.nummer).padStart(2, "0")} {m.naam}
                  </span>
                  {m.actief ? <Badge kleur="groen">actief</Badge> : <Badge>fase {m.fase}</Badge>}
                </li>
              ))}
          </ul>
        </Kaart>
      </div>
    </>
  );
}
