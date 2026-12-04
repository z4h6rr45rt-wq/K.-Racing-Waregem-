"use server";

import { haalSessie, heeft } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/supabase/config";
import { foutTekst, ofNull, tekst, terug } from "@/lib/acties";

// Alle acties gebruiken de client van de aangemelde gebruiker: de database
// controleert de rechten (RLS). Enkel voor e-mailaccounts (uitnodigen,
// blokkeren) is de beheerclient nodig; daar controleren we eerst zelf.

// ---------------------------------------------------------------- gebruikers

export async function persoonAanmaken(form: FormData) {
  const sessie = await haalSessie();
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("persoon")
    .insert({
      club_id: sessie.persoon.club_id,
      voornaam: tekst(form, "voornaam"),
      achternaam: tekst(form, "achternaam"),
      email: ofNull(tekst(form, "email").toLowerCase()),
      telefoon: ofNull(tekst(form, "telefoon")),
      geboortedatum: ofNull(tekst(form, "geboortedatum")),
    })
    .select("id")
    .single();
  if (error) terug("/admin/gebruikers", { fout: foutTekst(error) });
  terug(`/admin/gebruikers/${data!.id}`, { ok: "Persoon aangemaakt. Ken een rol toe en nodig uit." });
}

export async function persoonUitnodigen(form: FormData) {
  const id = tekst(form, "id");
  const pad = `/admin/gebruikers/${id}`;
  const sessie = await haalSessie();
  if (!heeft(sessie, "clubadministratie", "A")) terug(pad, { fout: "U heeft geen recht om uit te nodigen." });

  // Via RLS: enkel personen die deze beheerder mag zien
  const supabase = await supabaseServer();
  const { data: p } = await supabase.from("persoon").select("email, user_id, geblokkeerd").eq("id", id).maybeSingle();
  if (!p) terug(pad, { fout: "Persoon niet gevonden." });
  if (!p!.email) terug(pad, { fout: "Vul eerst een e-mailadres in." });
  if (p!.user_id) terug(pad, { fout: "Deze persoon heeft al een account." });
  if (p!.geblokkeerd) terug(pad, { fout: "Deze persoon is geblokkeerd." });

  let fout: string | null = null;
  try {
    const { error } = await supabaseAdmin().auth.admin.inviteUserByEmail(p!.email, {
      redirectTo: `${siteUrl}/auth/confirm?next=/wachtwoord`,
    });
    if (error) fout = "Uitnodigen mislukt: " + error.message;
  } catch (e) {
    fout = e instanceof Error ? e.message : "Uitnodigen mislukt";
  }
  if (fout) terug(pad, { fout });
  terug(pad, { ok: `Uitnodiging verstuurd naar ${p!.email}.` });
}

export async function persoonWijzigen(form: FormData) {
  const id = tekst(form, "id");
  const pad = `/admin/gebruikers/${id}`;
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("persoon")
    .update({
      voornaam: tekst(form, "voornaam"),
      achternaam: tekst(form, "achternaam"),
      email: ofNull(tekst(form, "email").toLowerCase()),
      telefoon: ofNull(tekst(form, "telefoon")),
      geboortedatum: ofNull(tekst(form, "geboortedatum")),
    })
    .eq("id", id)
    .select("id");
  if (error) terug(pad, { fout: foutTekst(error) });
  if (!data?.length) terug(pad, { fout: "U heeft geen recht om deze persoon te wijzigen." });
  terug(pad, { ok: "Opgeslagen." });
}

export async function persoonStatus(form: FormData) {
  const id = tekst(form, "id");
  const veld = tekst(form, "veld") as "geblokkeerd" | "gearchiveerd";
  const waarde = tekst(form, "waarde") === "true";
  const pad = `/admin/gebruikers/${id}`;
  if (veld !== "geblokkeerd" && veld !== "gearchiveerd") terug(pad, { fout: "Ongeldige actie." });

  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("persoon")
    .update({ [veld]: waarde })
    .eq("id", id)
    .select("user_id");
  if (error) terug(pad, { fout: foutTekst(error) });
  if (!data?.length) terug(pad, { fout: "U heeft geen recht om dit te wijzigen." });

  // Ook het account blokkeren, zodat aanmelden niet meer lukt
  const userId = data![0].user_id as string | null;
  if (userId) {
    try {
      await supabaseAdmin().auth.admin.updateUserById(userId, {
        ban_duration: waarde ? "876000h" : "none",
      });
    } catch {
      terug(pad, { fout: "Status opgeslagen, maar het account kon niet (de)geblokkeerd worden." });
    }
  }
  const woord = veld === "geblokkeerd" ? (waarde ? "Geblokkeerd" : "Gedeblokkeerd") : waarde ? "Gearchiveerd" : "Teruggezet";
  terug(pad, { ok: woord + "." });
}

export async function rolToekennen(form: FormData) {
  const persoonId = tekst(form, "persoon_id");
  const pad = `/admin/gebruikers/${persoonId}`;
  const scope = tekst(form, "scope"); // "" | "team:<id>" | "leeftijd:<id>"
  const supabase = await supabaseServer();
  const { error } = await supabase.from("gebruiker_rol").insert({
    persoon_id: persoonId,
    rol_id: tekst(form, "rol_id"),
    seizoen_id: ofNull(tekst(form, "seizoen_id")),
    team_id: scope.startsWith("team:") ? scope.slice(5) : null,
    leeftijdscategorie_id: scope.startsWith("leeftijd:") ? scope.slice(9) : null,
  });
  if (error) terug(pad, { fout: foutTekst(error) });
  terug(pad, { ok: "Rol toegekend." });
}

export async function rolIntrekken(form: FormData) {
  const pad = `/admin/gebruikers/${tekst(form, "persoon_id")}`;
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("gebruiker_rol").delete().eq("id", tekst(form, "id")).select("id");
  if (error) terug(pad, { fout: foutTekst(error) });
  if (!data?.length) terug(pad, { fout: "U heeft geen recht om deze rol in te trekken." });
  terug(pad, { ok: "Rol ingetrokken." });
}

// ---------------------------------------------------------- rollen en rechten

export async function rolAanmaken(form: FormData) {
  const sessie = await haalSessie();
  const supabase = await supabaseServer();
  const naam = tekst(form, "naam");
  const code = naam.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  const { data, error } = await supabase
    .from("rol")
    .insert({ club_id: sessie.persoon.club_id, code, naam, mfa_verplicht: form.get("mfa") === "on" })
    .select("id")
    .single();
  if (error) terug("/admin/rollen", { fout: foutTekst(error) });
  terug(`/admin/rollen/${data!.id}`, { ok: "Rol aangemaakt. Stel nu de rechten in." });
}

export async function rechtenOpslaan(form: FormData) {
  const rolId = tekst(form, "rol_id");
  const pad = `/admin/rollen/${rolId}`;
  const rechten = form.getAll("recht").map(String).filter((r) => /^[a-z_]+:[BAWVGPE]$/.test(r));
  const supabase = await supabaseServer();

  const { error: e1 } = await supabase
    .from("rol")
    .update({ naam: tekst(form, "naam"), mfa_verplicht: form.get("mfa") === "on" })
    .eq("id", rolId);
  if (e1) terug(pad, { fout: foutTekst(e1) });

  const { error } = await supabase.rpc("rechten_instellen", { p_rol: rolId, p_rechten: rechten });
  if (error) terug(pad, { fout: foutTekst(error) });
  terug(pad, { ok: "Rechten opgeslagen." });
}

export async function rolVerwijderen(form: FormData) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("rol").delete().eq("id", tekst(form, "id")).select("id");
  if (error) terug(`/admin/rollen/${tekst(form, "id")}`, { fout: foutTekst(error) });
  if (!data?.length) terug(`/admin/rollen/${tekst(form, "id")}`, { fout: "Systeemrollen kunnen niet verwijderd worden." });
  terug("/admin/rollen", { ok: "Rol verwijderd." });
}

// --------------------------------------------------------------- structuur

const STRUCTUUR = "/admin/structuur";

export async function seizoenAanmaken(form: FormData) {
  const sessie = await haalSessie();
  const supabase = await supabaseServer();
  const bron = tekst(form, "bron");
  const waarden = { naam: tekst(form, "naam"), start: tekst(form, "start"), einde: tekst(form, "einde") };
  const { error } = bron
    ? await supabase.rpc("seizoen_kopieren", {
        p_bron: bron, p_naam: waarden.naam, p_start: waarden.start, p_einde: waarden.einde,
      })
    : await supabase.from("seizoen").insert({
        club_id: sessie.persoon.club_id, naam: waarden.naam, startdatum: waarden.start, einddatum: waarden.einde,
      });
  if (error) terug(STRUCTUUR, { fout: foutTekst(error) });
  terug(STRUCTUUR, { ok: bron ? "Seizoen gekopieerd met alle teams." : "Seizoen aangemaakt." });
}

export async function seizoenActiveren(form: FormData) {
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("seizoen_activeren", { p_seizoen: tekst(form, "id") });
  if (error) terug(STRUCTUUR, { fout: foutTekst(error) });
  terug(STRUCTUUR, { ok: "Seizoen geactiveerd; het vorige is gearchiveerd." });
}

export async function leeftijdAanmaken(form: FormData) {
  const sessie = await haalSessie();
  const supabase = await supabaseServer();
  const { error } = await supabase.from("leeftijdscategorie").insert({
    club_id: sessie.persoon.club_id,
    code: tekst(form, "code"),
    naam: tekst(form, "naam") || tekst(form, "code"),
    volgorde: Number(tekst(form, "volgorde") || 0),
  });
  if (error) terug(STRUCTUUR, { fout: foutTekst(error) });
  terug(STRUCTUUR, { ok: "Leeftijdscategorie toegevoegd." });
}

export async function teamAanmaken(form: FormData) {
  const sessie = await haalSessie();
  const supabase = await supabaseServer();
  const { error } = await supabase.from("team").insert({
    club_id: sessie.persoon.club_id,
    seizoen_id: tekst(form, "seizoen_id"),
    leeftijdscategorie_id: ofNull(tekst(form, "leeftijdscategorie_id")),
    naam: tekst(form, "naam"),
    soort: tekst(form, "soort") || "wedstrijdteam",
    competitieniveau: ofNull(tekst(form, "niveau")),
  });
  if (error) terug(STRUCTUUR, { fout: foutTekst(error) });
  terug(STRUCTUUR, { ok: "Team toegevoegd." });
}

export async function teamActief(form: FormData) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("team")
    .update({ actief: tekst(form, "waarde") === "true" })
    .eq("id", tekst(form, "id"))
    .select("id");
  if (error) terug(STRUCTUUR, { fout: foutTekst(error) });
  if (!data?.length) terug(STRUCTUUR, { fout: "U heeft geen recht om teams te wijzigen." });
  terug(STRUCTUUR, { ok: "Team bijgewerkt." });
}

// ----------------------------------------------------------------- modules

export async function moduleZetten(form: FormData) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("module")
    .update({ actief: tekst(form, "waarde") === "true" })
    .eq("code", tekst(form, "code"))
    .select("code");
  if (error) terug("/admin/modules", { fout: foutTekst(error) });
  if (!data?.length) terug("/admin/modules", { fout: "U heeft geen recht om modules te wijzigen." });
  terug("/admin/modules", { ok: "Module bijgewerkt." });
}

// ------------------------------------------------------------------ import

export async function importVoorbeeld(bestandsnaam: string, rijen: Record<string, string>[]) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc("import_voorbeeld", {
    p_soort: "spelers",
    p_bestandsnaam: bestandsnaam,
    p_rijen: rijen,
  });
  if (error) return { fout: foutTekst(error) };
  return { id: data as string };
}

export async function importToepassen(form: FormData) {
  const id = tekst(form, "id");
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc("import_toepassen", { p_batch: id });
  if (error) terug(`/admin/import/${id}`, { fout: foutTekst(error) });
  terug(`/admin/import/${id}`, { ok: `${data} speler(s) geimporteerd.` });
}

export async function importTerugdraaien(form: FormData) {
  const id = tekst(form, "id");
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc("import_terugdraaien", { p_batch: id });
  if (error) terug(`/admin/import/${id}`, { fout: foutTekst(error) });
  terug(`/admin/import/${id}`, { ok: `Import teruggedraaid: ${data} persoon/personen verwijderd.` });
}
