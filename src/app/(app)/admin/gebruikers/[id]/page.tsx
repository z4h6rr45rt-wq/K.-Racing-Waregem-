import Link from "next/link";
import { notFound } from "next/navigation";
import { heeft, vereisRecht } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { Badge, Kaart, Knop, Melding, PaginaKop } from "@/components/ui";
import { datumNl, param } from "@/lib/params";
import { persoonStatus, persoonUitnodigen, persoonWijzigen, rolIntrekken, rolToekennen } from "../../acties";

type GR = {
  id: string;
  van: string;
  tot: string | null;
  rol: { naam: string; is_super: boolean } | null;
  team: { naam: string } | null;
  leeftijdscategorie: { code: string } | null;
  seizoen: { naam: string } | null;
};

export default async function GebruikerDetail({ params, searchParams }: PageProps<"/admin/gebruikers/[id]">) {
  const sessie = await vereisRecht("clubadministratie", "B");
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await supabaseServer();

  const { data: p } = await supabase
    .from("persoon")
    .select("id, voornaam, achternaam, email, telefoon, geboortedatum, user_id, geblokkeerd, gearchiveerd")
    .eq("id", id)
    .maybeSingle();
  if (!p) notFound();

  const [{ data: rollen }, { data: alleRollen }, { data: teams }, { data: leeftijden }, { data: seizoenen }] =
    await Promise.all([
      supabase
        .from("gebruiker_rol")
        .select("id, van, tot, rol(naam, is_super), team(naam), leeftijdscategorie(code), seizoen(naam)")
        .eq("persoon_id", id),
      supabase.from("rol").select("id, naam, is_super").order("naam"),
      supabase.from("team").select("id, naam, seizoen!inner(status)").eq("seizoen.status", "actief").order("naam"),
      supabase.from("leeftijdscategorie").select("id, code").order("volgorde"),
      supabase.from("seizoen").select("id, naam, status").neq("status", "gearchiveerd").order("startdatum"),
    ]);

  const magWijzigen = heeft(sessie, "clubadministratie", "W");
  const actiefSeizoen = (seizoenen ?? []).find((s) => s.status === "actief");

  return (
    <>
      <PaginaKop titel={`${p.voornaam} ${p.achternaam}`} uitleg="Gebruiker en rollen">
        <Link href="/admin/gebruikers" className="text-sm text-gedempt hover:text-rood">← Alle gebruikers</Link>
      </PaginaKop>
      <Melding ok={param(sp, "ok")} fout={param(sp, "fout")} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Kaart>
          <h2 className="mb-3 font-semibold">Gegevens</h2>
          <form action={persoonWijzigen} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="id" value={p.id} />
            <div>
              <label className="label" htmlFor="voornaam">Voornaam</label>
              <input id="voornaam" name="voornaam" defaultValue={p.voornaam} required className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="achternaam">Achternaam</label>
              <input id="achternaam" name="achternaam" defaultValue={p.achternaam} required className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="email">E-mailadres</label>
              <input id="email" name="email" type="email" defaultValue={p.email ?? ""} disabled={Boolean(p.user_id)} className="veld" />
              {p.user_id && <input type="hidden" name="email" value={p.email ?? ""} />}
            </div>
            <div>
              <label className="label" htmlFor="telefoon">Telefoon</label>
              <input id="telefoon" name="telefoon" defaultValue={p.telefoon ?? ""} className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="geboortedatum">Geboortedatum</label>
              <input id="geboortedatum" name="geboortedatum" type="date" defaultValue={p.geboortedatum ?? ""} className="veld" />
            </div>
            {magWijzigen && (
              <div className="flex items-end">
                <Knop type="submit">Opslaan</Knop>
              </div>
            )}
          </form>
        </Kaart>

        <Kaart>
          <h2 className="mb-3 font-semibold">Account</h2>
          <div className="mb-4 flex flex-wrap gap-2">
            {p.user_id ? <Badge kleur="groen">account aangemaakt</Badge> : <Badge>geen account</Badge>}
            {p.geblokkeerd && <Badge kleur="rood">geblokkeerd</Badge>}
            {p.gearchiveerd && <Badge>gearchiveerd</Badge>}
          </div>
          <div className="flex flex-wrap gap-2">
            {!p.user_id && heeft(sessie, "clubadministratie", "A") && (
              <form action={persoonUitnodigen}>
                <input type="hidden" name="id" value={p.id} />
                <Knop type="submit" disabled={!p.email || p.geblokkeerd}>Uitnodigen per e-mail</Knop>
              </form>
            )}
            {magWijzigen && p.id !== sessie.persoon.id && (
              <>
                <form action={persoonStatus}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="veld" value="geblokkeerd" />
                  <input type="hidden" name="waarde" value={String(!p.geblokkeerd)} />
                  <Knop type="submit" variant="gevaar">{p.geblokkeerd ? "Deblokkeren" : "Blokkeren"}</Knop>
                </form>
                <form action={persoonStatus}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="veld" value="gearchiveerd" />
                  <input type="hidden" name="waarde" value={String(!p.gearchiveerd)} />
                  <Knop type="submit" variant="secundair">{p.gearchiveerd ? "Terugzetten" : "Archiveren"}</Knop>
                </form>
              </>
            )}
          </div>
          <p className="mt-3 text-xs text-gedempt">
            Blokkeren stopt de toegang onmiddellijk, ook voor een lopende sessie. Archiveren bewaart de
            gegevens maar verbergt de persoon.
          </p>
        </Kaart>

        <Kaart className="lg:col-span-2">
          <h2 className="mb-3 font-semibold">Rollen</h2>
          {(rollen ?? []).length === 0 ? (
            <p className="mb-4 text-sm text-gedempt">Nog geen rollen.</p>
          ) : (
            <table className="tabel mb-4">
              <thead>
                <tr><th>Rol</th><th>Scope</th><th>Seizoen</th><th>Geldig</th><th></th></tr>
              </thead>
              <tbody>
                {((rollen ?? []) as unknown as GR[]).map((r) => (
                  <tr key={r.id}>
                    <td>{r.rol?.naam}</td>
                    <td>{r.team?.naam ?? r.leeftijdscategorie?.code ?? "clubbreed"}</td>
                    <td>{r.seizoen?.naam ?? "alle"}</td>
                    <td>{datumNl(r.van)} – {r.tot ? datumNl(r.tot) : "…"}</td>
                    <td className="text-right">
                      {magWijzigen && (
                        <form action={rolIntrekken}>
                          <input type="hidden" name="id" value={r.id} />
                          <input type="hidden" name="persoon_id" value={p.id} />
                          <Knop type="submit" variant="stil">Intrekken</Knop>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {magWijzigen && (
            <form action={rolToekennen} className="grid items-end gap-3 sm:grid-cols-4">
              <input type="hidden" name="persoon_id" value={p.id} />
              <div>
                <label className="label" htmlFor="rol_id">Rol</label>
                <select id="rol_id" name="rol_id" required className="veld">
                  {(alleRollen ?? [])
                    .filter((r) => !r.is_super || sessie.isSuper)
                    .map((r) => (
                      <option key={r.id} value={r.id}>{r.naam}</option>
                    ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="scope">Scope</label>
                <select id="scope" name="scope" className="veld">
                  <option value="">Clubbreed</option>
                  <optgroup label="Team (actief seizoen)">
                    {(teams ?? []).map((t) => (
                      <option key={t.id} value={`team:${t.id}`}>{t.naam}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Leeftijdscategorie">
                    {(leeftijden ?? []).map((l) => (
                      <option key={l.id} value={`leeftijd:${l.id}`}>{l.code}</option>
                    ))}
                  </optgroup>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="seizoen_id">Seizoen</label>
                <select id="seizoen_id" name="seizoen_id" defaultValue={actiefSeizoen?.id ?? ""} className="veld">
                  <option value="">Alle seizoenen</option>
                  {(seizoenen ?? []).map((s) => (
                    <option key={s.id} value={s.id}>{s.naam}</option>
                  ))}
                </select>
              </div>
              <Knop type="submit">Rol toekennen</Knop>
            </form>
          )}
        </Kaart>
      </div>
    </>
  );
}
