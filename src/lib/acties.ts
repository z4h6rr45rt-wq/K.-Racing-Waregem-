import "server-only";
import { redirect } from "next/navigation";

// Na een server action terug naar de pagina met een melding (?ok= of ?fout=)
export function terug(pad: string, melding: { ok?: string; fout?: string }): never {
  const url = new URL(pad, "http://x");
  url.searchParams.delete("ok");
  url.searchParams.delete("fout");
  if (melding.ok) url.searchParams.set("ok", melding.ok);
  if (melding.fout) url.searchParams.set("fout", melding.fout);
  redirect(url.pathname + url.search);
}

// Zet een databasefout om in een begrijpelijke melding zonder technische details
export function foutTekst(error: { message?: string; code?: string } | null): string {
  if (!error) return "Onbekende fout";
  if (error.code === "42501" || /row-level security|permission denied/i.test(error.message ?? "")) {
    return "U heeft geen recht om dit te doen.";
  }
  if (error.code === "23505") return "Dit bestaat al (dubbele waarde).";
  if (error.code === "23503") return "Dit is nog in gebruik en kan niet verwijderd worden.";
  if (error.code === "P0001" && error.message) return error.message;
  return "De actie is mislukt.";
}

export function tekst(form: FormData, naam: string): string {
  return String(form.get(naam) ?? "").trim();
}

export function ofNull(waarde: string): string | null {
  return waarde === "" ? null : waarde;
}
