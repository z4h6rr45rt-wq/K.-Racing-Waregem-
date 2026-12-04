import Link from "next/link";
import { notFound } from "next/navigation";
import { haalSessie, heeft } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { Badge, Kaart, Knop, Melding, PaginaKop } from "@/components/ui";
import { BeschikbaarheidBadge } from "@/components/beschikbaarheid";
import { datumNl, param } from "@/lib/params";
import { nooddoorbraakStarten, spelerOpslaan } from "./acties";

type Historiek = {
  id: string;
  van: string;
  tot: string | null;
  rugnummer: number | null;
  team: { naam: string; seizoen: { naam: string } | null } | null;
};

type Blessure = {
  id: string;
  omschrijving: string;
  startdatum: string;
  verwacht_herstel: string | null;
  status: string;
};

export default async function SpelerDetail({ params, searchParams }: PageProps<"/spelers/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const sessie = await haalSessie();
  const supabase = await supabaseServer();

  const { data: persoon } = await supabase
    .from("persoon")
    .select("id, voornaam, achternaam, geboortedatum, email, telefoon")
    .eq("id", id)
    .maybeSingle();
  if (!persoon) notFound(); // bestaat niet of geen recht (RLS)

  const [{ data: historiek }, { data: beschikbaarheid }] = await Promise.all([
    supabase
      .from("speler_team_historiek")
      .select("id, van, tot, rugnummer, team(naam, seizoen(naam))")
      .eq("persoon_id", id)
      .order("van", { ascending: false }),
    supabase.rpc("beschikbaarheid", { p_persoon: id }),
  ]);

  // Medisch dossier enkel op uitdrukkelijke vraag laden: elke lezing wordt gelogd
  const toonDossier = param(sp, "dossier") === "1";
  let dossier: Blessure[] | null = null;
  let dossierFout = false;
  if (toonDossier) {
    const res = await supabase.rpc("medisch_dossier", { p_persoon: id });
    if (res.error) dossierFout = true;
    else dossier = res.data as Blessure[];
  }
  const magMedisch = heeft(sessie, "medisch", "B");
  const medischActief = sessie.modules.some((m) => m.code === "medisch" && m.actief);

  return (
    <>
      <PaginaKop titel={`${persoon.voornaam} ${persoon.achternaam}`} uitleg="Spelersdossier">
        <Link href="/spelers" className="text-sm text-gedempt hover:text-rood">← Alle spelers</Link>
      </PaginaKop>
      <Melding ok={param(sp, "ok")} fout={param(sp, "fout")} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Kaart>
          <h2 className="mb-3 font-semibold">Gegevens</h2>
          <form action={spelerOpslaan} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="id" value={persoon.id} />
            <div>
              <label className="label" htmlFor="voornaam">Voornaam</label>
              <input id="voornaam" name="voornaam" defaultValue={persoon.voornaam} required className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="achternaam">Achternaam</label>
              <input id="achternaam" name="achternaam" defaultValue={persoon.achternaam} required className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="geboortedatum">Geboortedatum</label>
              <input id="geboortedatum" name="geboortedatum" type="date" defaultValue={persoon.geboortedatum ?? ""} className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="telefoon">Telefoon</label>
              <input id="telefoon" name="telefoon" defaultValue={persoon.telefoon ?? ""} className="veld" />
            </div>
            <div className="sm:col-span-2 text-xs text-gedempt">
              E-mail: {persoon.email ?? "geen"} (wijzigen via Administration Center)
            </div>
            <div className="sm:col-span-2">
              <Knop type="submit">Opslaan</Knop>
              <span className="ml-3 text-xs text-gedempt">Enkel mogelijk met wijzigrecht voor dit team.</span>
            </div>
          </form>
        </Kaart>

        <Kaart>
          <h2 className="mb-3 font-semibold">Beschikbaarheid</h2>
          <BeschikbaarheidBadge waarde={beschikbaarheid as string | null} />
          <p className="mt-2 text-xs text-gedempt">
            Trainers zien enkel deze status, nooit de medische details.
          </p>

          <h2 className="mb-2 mt-6 font-semibold">Teamhistoriek</h2>
          <ul className="space-y-1 text-sm">
            {((historiek ?? []) as unknown as Historiek[]).map((h) => (
              <li key={h.id} className="flex justify-between gap-2">
                <span>
                  {h.team?.naam} <span className="text-gedempt">({h.team?.seizoen?.naam})</span>
                  {h.rugnummer ? ` · nr. ${h.rugnummer}` : ""}
                </span>
                <span className="text-gedempt">
                  {datumNl(h.van)} – {h.tot ? datumNl(h.tot) : "nu"}
                </span>
              </li>
            ))}
          </ul>
        </Kaart>

        {medischActief && (magMedisch || sessie.isSuper) && (
          <Kaart className="lg:col-span-2">
            <h2 className="mb-1 font-semibold">Medisch dossier</h2>
            <p className="mb-3 text-xs text-gedempt">
              Afzonderlijk beveiligd. Elke inzage wordt in de auditlog bewaard.
            </p>
            {!toonDossier && (
              <Link href={`/spelers/${id}?dossier=1`} className="text-sm font-medium text-rood hover:underline">
                Dossier openen (wordt gelogd)
              </Link>
            )}
            {toonDossier && dossierFout && (
              <p className="text-sm text-rood">Geen toegang tot medische gegevens.</p>
            )}
            {dossier && (dossier.length === 0 ? (
              <p className="text-sm text-gedempt">Geen medische registraties.</p>
            ) : (
              <table className="tabel">
                <thead>
                  <tr><th>Omschrijving</th><th>Start</th><th>Verwacht herstel</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {dossier.map((b) => (
                    <tr key={b.id}>
                      <td>{b.omschrijving}</td>
                      <td>{datumNl(b.startdatum)}</td>
                      <td>{datumNl(b.verwacht_herstel)}</td>
                      <td><Badge kleur={b.status === "hersteld" ? "groen" : "rood"}>{b.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}
            {sessie.isSuper && !magMedisch && (
              <form action={nooddoorbraakStarten} className="mt-4 border-t border-rand pt-4">
                <input type="hidden" name="id" value={id} />
                <label className="label" htmlFor="reden">
                  Nooddoorbraak (Super Administrator): reden
                </label>
                <div className="flex flex-wrap gap-2">
                  <input id="reden" name="reden" required minLength={10} className="veld max-w-md" placeholder="Waarom is inzage nu nodig?" />
                  <Knop type="submit" variant="gevaar">Start nooddoorbraak (1 uur)</Knop>
                </div>
              </form>
            )}
          </Kaart>
        )}
      </div>
    </>
  );
}
