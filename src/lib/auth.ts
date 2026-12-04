import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";

export type Handeling = "B" | "A" | "W" | "V" | "G" | "P" | "E";

export type Sessie = {
  userId: string;
  email: string;
  persoon: { id: string; voornaam: string; achternaam: string; club_id: string };
  aal: "aal1" | "aal2";
  isSuper: boolean;
  rechten: Set<string>;
  rollen: { rol: string; scope: string }[];
  modules: { code: string; naam: string; actief: boolean; fase: number | null; nummer: number | null }[];
};

// Leest de aangemelde gebruiker, zijn persoon, rollen en rechten.
// Wordt per verzoek een keer uitgevoerd (React cache).
export const haalSessie = cache(async (): Promise<Sessie> => {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const aal = (aalData?.currentLevel ?? "aal1") as "aal1" | "aal2";

  // Heeft de gebruiker MFA ingesteld, dan moet hij die ook gebruiken
  if (aalData?.nextLevel === "aal2" && aal !== "aal2") redirect("/mfa");

  const { data: mfaVereist } = await supabase.rpc("mfa_vereist");
  if (mfaVereist && aal !== "aal2") redirect("/mfa");

  const { data: persoon } = await supabase
    .from("persoon")
    .select("id, voornaam, achternaam, club_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!persoon) redirect("/geen-toegang");

  const [rechtenRes, rollenRes, modulesRes, superRes] = await Promise.all([
    supabase.rpc("mijn_rechten"),
    supabase
      .from("gebruiker_rol")
      .select("rol(naam), team(naam), leeftijdscategorie(code)")
      .eq("persoon_id", persoon.id),
    supabase.from("module").select("code, naam, actief, fase, nummer").order("volgorde"),
    supabase.rpc("is_super"),
  ]);

  const rechten = new Set<string>(
    ((rechtenRes.data ?? []) as { module_code: string; handeling: string }[]).map(
      (r) => `${r.module_code}:${r.handeling}`,
    ),
  );

  type RolRij = {
    rol: { naam: string } | null;
    team: { naam: string } | null;
    leeftijdscategorie: { code: string } | null;
  };
  const rollen = ((rollenRes.data ?? []) as unknown as RolRij[]).map((r) => ({
    rol: r.rol?.naam ?? "?",
    scope: r.team?.naam ?? r.leeftijdscategorie?.code ?? "clubbreed",
  }));

  return {
    userId: user.id,
    email: user.email ?? "",
    persoon,
    aal,
    isSuper: Boolean(superRes.data),
    rechten,
    rollen,
    modules: modulesRes.data ?? [],
  };
});

export function heeft(sessie: Sessie, module: string, handeling: Handeling = "B"): boolean {
  return sessie.rechten.has(`${module}:${handeling}`);
}

// Gebruik bovenaan een pagina of server action. De database controleert
// opnieuw (RLS); dit vermijdt enkel lege of verwarrende schermen.
export async function vereisRecht(module: string, handeling: Handeling = "B"): Promise<Sessie> {
  const sessie = await haalSessie();
  if (!heeft(sessie, module, handeling)) {
    redirect("/?fout=" + encodeURIComponent("U heeft geen toegang tot dit onderdeel."));
  }
  return sessie;
}
