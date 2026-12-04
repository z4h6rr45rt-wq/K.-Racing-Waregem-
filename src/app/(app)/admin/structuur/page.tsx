import { heeft, vereisRecht } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { Badge, Kaart, Knop, Melding, PaginaKop } from "@/components/ui";
import { datumNl, param } from "@/lib/params";
import { leeftijdAanmaken, seizoenActiveren, seizoenAanmaken, teamActief, teamAanmaken } from "../acties";

export const metadata = { title: "Clubstructuur" };

type Team = {
  id: string;
  naam: string;
  soort: string;
  competitieniveau: string | null;
  actief: boolean;
  leeftijdscategorie: { code: string } | null;
  speler_team_historiek: { id: string }[];
};

export default async function Structuur({ searchParams }: PageProps<"/admin/structuur">) {
  const s = await vereisRecht("clubadministratie", "B");
  const sp = await searchParams;
  const supabase = await supabaseServer();

  const { data: seizoenen } = await supabase
    .from("seizoen")
    .select("id, naam, startdatum, einddatum, status")
    .order("startdatum", { ascending: false });
  const gekozen = param(sp, "seizoen") ?? seizoenen?.find((x) => x.status === "actief")?.id ?? seizoenen?.[0]?.id;

  const [{ data: leeftijden }, { data: teams }] = await Promise.all([
    supabase.from("leeftijdscategorie").select("id, code, naam, volgorde").order("volgorde"),
    gekozen
      ? supabase
          .from("team")
          .select("id, naam, soort, competitieniveau, actief, leeftijdscategorie(code), speler_team_historiek(id)")
          .eq("seizoen_id", gekozen)
          .order("naam")
      : Promise.resolve({ data: [] }),
  ]);

  const magA = heeft(s, "clubadministratie", "A");
  const magW = heeft(s, "clubadministratie", "W");

  return (
    <>
      <PaginaKop titel="Clubstructuur" uitleg="Seizoenen, leeftijdscategorieën en teams. Niets is hardgecodeerd." />
      <Melding ok={param(sp, "ok")} fout={param(sp, "fout")} />

      <div className="grid gap-4 xl:grid-cols-2">
        <Kaart>
          <h2 className="mb-3 font-semibold">Seizoenen</h2>
          <table className="tabel mb-4">
            <thead><tr><th>Seizoen</th><th>Periode</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {(seizoenen ?? []).map((z) => (
                <tr key={z.id}>
                  <td><a href={`?seizoen=${z.id}`} className="font-medium hover:text-rood">{z.naam}</a></td>
                  <td>{datumNl(z.startdatum)} – {datumNl(z.einddatum)}</td>
                  <td>
                    <Badge kleur={z.status === "actief" ? "groen" : z.status === "gepland" ? "geel" : "grijs"}>{z.status}</Badge>
                  </td>
                  <td className="text-right">
                    {magW && z.status === "gepland" && (
                      <form action={seizoenActiveren}>
                        <input type="hidden" name="id" value={z.id} />
                        <Knop type="submit" variant="stil">Activeren</Knop>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {magA && (
            <form action={seizoenAanmaken} className="grid items-end gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="s-naam">Nieuw seizoen</label>
                <input id="s-naam" name="naam" required placeholder="2027-2028" className="veld" />
              </div>
              <div>
                <label className="label" htmlFor="s-bron">Teams kopiëren van</label>
                <select id="s-bron" name="bron" className="veld">
                  <option value="">Niet kopiëren</option>
                  {(seizoenen ?? []).map((z) => <option key={z.id} value={z.id}>{z.naam}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="s-start">Start</label>
                <input id="s-start" name="start" type="date" required className="veld" />
              </div>
              <div>
                <label className="label" htmlFor="s-einde">Einde</label>
                <input id="s-einde" name="einde" type="date" required className="veld" />
              </div>
              <Knop type="submit">Seizoen toevoegen</Knop>
            </form>
          )}
        </Kaart>

        <Kaart>
          <h2 className="mb-3 font-semibold">Leeftijdscategorieën</h2>
          <div className="mb-4 flex flex-wrap gap-1">
            {(leeftijden ?? []).map((l) => <Badge key={l.id}>{l.code}</Badge>)}
          </div>
          {magA && (
            <form action={leeftijdAanmaken} className="grid items-end gap-3 sm:grid-cols-4">
              <div>
                <label className="label" htmlFor="l-code">Code</label>
                <input id="l-code" name="code" required placeholder="U23" className="veld" />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="l-naam">Naam</label>
                <input id="l-naam" name="naam" placeholder="Beloften" className="veld" />
              </div>
              <div>
                <label className="label" htmlFor="l-volgorde">Volgorde</label>
                <input id="l-volgorde" name="volgorde" type="number" className="veld" />
              </div>
              <Knop type="submit">Toevoegen</Knop>
            </form>
          )}
        </Kaart>

        <Kaart className="xl:col-span-2">
          <h2 className="mb-3 font-semibold">
            Teams en groepen · {seizoenen?.find((z) => z.id === gekozen)?.naam ?? "geen seizoen"}
          </h2>
          <table className="tabel mb-4">
            <thead><tr><th>Naam</th><th>Leeftijd</th><th>Soort</th><th>Niveau</th><th>Spelers</th><th></th></tr></thead>
            <tbody>
              {((teams ?? []) as unknown as Team[]).map((t) => (
                <tr key={t.id} className={t.actief ? "" : "text-gedempt"}>
                  <td className="font-medium">{t.naam}</td>
                  <td>{t.leeftijdscategorie?.code ?? ""}</td>
                  <td>{t.soort}</td>
                  <td>{t.competitieniveau ?? ""}</td>
                  <td>{t.speler_team_historiek.length}</td>
                  <td className="text-right">
                    {magW && (
                      <form action={teamActief}>
                        <input type="hidden" name="id" value={t.id} />
                        <input type="hidden" name="waarde" value={String(!t.actief)} />
                        <Knop type="submit" variant="stil">{t.actief ? "Deactiveren" : "Activeren"}</Knop>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {magA && gekozen && (
            <form action={teamAanmaken} className="grid items-end gap-3 sm:grid-cols-5">
              <input type="hidden" name="seizoen_id" value={gekozen} />
              <div>
                <label className="label" htmlFor="t-naam">Naam</label>
                <input id="t-naam" name="naam" required placeholder="U12 C" className="veld" />
              </div>
              <div>
                <label className="label" htmlFor="t-leeftijd">Leeftijd</label>
                <select id="t-leeftijd" name="leeftijdscategorie_id" className="veld">
                  <option value="">-</option>
                  {(leeftijden ?? []).map((l) => <option key={l.id} value={l.id}>{l.code}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="t-soort">Soort</label>
                <select id="t-soort" name="soort" className="veld">
                  <option value="wedstrijdteam">Wedstrijdteam</option>
                  <option value="trainingsgroep">Trainingsgroep</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="t-niveau">Niveau</label>
                <input id="t-niveau" name="niveau" placeholder="provinciaal" className="veld" />
              </div>
              <Knop type="submit">Team toevoegen</Knop>
            </form>
          )}
        </Kaart>
      </div>
    </>
  );
}
