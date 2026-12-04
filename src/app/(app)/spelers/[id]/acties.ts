"use server";

import { supabaseServer } from "@/lib/supabase/server";
import { foutTekst, ofNull, tekst, terug } from "@/lib/acties";

export async function spelerOpslaan(form: FormData) {
  const id = tekst(form, "id");
  const pad = `/spelers/${id}`;
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("persoon")
    .update({
      voornaam: tekst(form, "voornaam"),
      achternaam: tekst(form, "achternaam"),
      geboortedatum: ofNull(tekst(form, "geboortedatum")),
      telefoon: ofNull(tekst(form, "telefoon")),
    })
    .eq("id", id)
    .select("id");
  if (error) terug(pad, { fout: foutTekst(error) });
  if (!data?.length) terug(pad, { fout: "U heeft geen recht om deze speler te wijzigen." });
  terug(pad, { ok: "Gegevens opgeslagen." });
}

export async function nooddoorbraakStarten(form: FormData) {
  const id = tekst(form, "id");
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("start_nooddoorbraak", { p_reden: tekst(form, "reden") });
  if (error) {
    terug(`/spelers/${id}`, {
      fout: error.code === "23514" ? "Geef een reden van minstens 10 tekens." : foutTekst(error),
    });
  }
  terug(`/spelers/${id}?dossier=1`, { ok: "Nooddoorbraak gestart: 1 uur leestoegang, gelogd." });
}
