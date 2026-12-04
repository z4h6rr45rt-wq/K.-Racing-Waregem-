import Link from "next/link";
import { vereisRecht } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { Kaart, PaginaKop } from "@/components/ui";
import { BeschikbaarheidBadge } from "@/components/beschikbaarheid";
import { datumNl, param } from "@/lib/params";

type Speler = {
  persoon_id: string;
  voornaam: string;
  achternaam: string;
  geboortedatum: string | null;
  team_id: string;
  team: string;
  rugnummer: number | null;
  beschikbaarheid: string | null;
};

export const metadata = { title: "Spelers" };

export default async function Spelers({ searchParams }: PageProps<"/spelers">) {
  await vereisRecht("spelers", "B");
  const sp = await searchParams;
  const teamFilter = param(sp, "team");
  const zoek = (param(sp, "zoek") ?? "").trim().toLowerCase();
  const supabase = await supabaseServer();

  const { data, error } = await supabase.rpc("spelerslijst", teamFilter ? { p_team: teamFilter } : {});
  let spelers = (data ?? []) as Speler[];
  if (zoek) {
    spelers = spelers.filter((s) => `${s.voornaam} ${s.achternaam}`.toLowerCase().includes(zoek));
  }

  // Teams waarvan de gebruiker spelers ziet (voor de filter)
  const { data: alle } = await supabase.rpc("spelerslijst");
  const teams = Array.from(
    new Map(((alle ?? []) as Speler[]).map((s) => [s.team_id, s.team])).entries(),
  ).sort((a, b) => a[1].localeCompare(b[1]));

  return (
    <>
      <PaginaKop
        titel="Spelers"
        uitleg="Actief seizoen. U ziet enkel de spelers van de teams waarvoor u bevoegd bent."
      />
      <Kaart className="mb-4">
        <form className="flex flex-wrap items-end gap-3">
          <div>
            <label className="label" htmlFor="team">Team</label>
            <select id="team" name="team" defaultValue={teamFilter ?? ""} className="veld min-w-40">
              <option value="">Alle teams</option>
              {teams.map(([id, naam]) => (
                <option key={id} value={id}>{naam}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="zoek">Naam</label>
            <input id="zoek" name="zoek" defaultValue={zoek} className="veld" placeholder="Zoeken..." />
          </div>
          <button className="rounded-md bg-rood px-3 py-2 text-sm font-medium text-white">Filteren</button>
        </form>
      </Kaart>

      <Kaart className="overflow-x-auto p-0">
        {error ? (
          <p className="p-5 text-sm text-rood">Spelers konden niet geladen worden.</p>
        ) : spelers.length === 0 ? (
          <p className="p-5 text-sm text-gedempt">Geen spelers gevonden.</p>
        ) : (
          <table className="tabel">
            <thead>
              <tr>
                <th>Team</th>
                <th>Nr.</th>
                <th>Naam</th>
                <th className="hidden sm:table-cell">Geboortedatum</th>
                <th>Beschikbaarheid</th>
              </tr>
            </thead>
            <tbody>
              {spelers.map((s) => (
                <tr key={s.persoon_id + s.team_id}>
                  <td className="whitespace-nowrap">{s.team}</td>
                  <td>{s.rugnummer ?? ""}</td>
                  <td>
                    <Link href={`/spelers/${s.persoon_id}`} className="font-medium hover:text-rood">
                      {s.achternaam}, {s.voornaam}
                    </Link>
                  </td>
                  <td className="hidden sm:table-cell">{datumNl(s.geboortedatum)}</td>
                  <td><BeschikbaarheidBadge waarde={s.beschikbaarheid} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Kaart>
      <p className="mt-3 text-xs text-gedempt">{spelers.length} speler(s)</p>
    </>
  );
}
