// Spelersbeheer: de staf van het gekozen team tonen en meteen een nieuw staflid toevoegen
// (trainer, assistent, keeperstrainer, fysieke trainer, afgevaardigde).
import { Link } from 'react-router-dom'
import { useSessie } from '../sessie'
import { map } from '../data/repo'
import { FUNCTIENAAM, TEAMFUNCTIES, stafPerTeam, staflidVoorTeam, teamToekenningen } from '../data/medewerkers'
import { hoofdletter } from '../data/tekst'
import { Kaart, Knop, Melding, useActie, useLaden } from '../ui'
import { useMagStafToevoegen } from './stafRecht'

export function StafVanTeam({ teamId, open, sluit }: { teamId: string; open: boolean; sluit: () => void }) {
  const s = useSessie()
  const actie = useActie()
  const mag = useMagStafToevoegen()
  const { data, herlaad } = useLaden(async () => {
    const [ps, gr] = await Promise.all([s.repo.lijst('personen', map.persoon), s.repo.lijst('gebruikerRollen', map.gebruikerRol)])
    return { personen: ps, toekenningen: gr }
  }, [s])
  const teams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && t.actief)
  const functies = TEAMFUNCTIES.map((c) => s.rollen.find((r) => r.code === c)).filter((r): r is NonNullable<typeof r> => Boolean(r))
  const staf = data && teamId ? (stafPerTeam(data.toekenningen, data.personen, s.rollen).get(teamId) ?? []) : []
  const teamNaam = (id: string) => hoofdletter(s.teams.find((t) => t.id === id)?.naam ?? '')

  function toevoegen(f: FormData) {
    void actie.voer(async () => {
      if (!data) throw new Error('Even geduld, de gegevens worden nog geladen.')
      const v = (k: string) => String(f.get(k) ?? '')
      const invoer = { email: v('email'), voornaam: v('voornaam'), achternaam: v('achternaam'), rolId: v('functie'), teamId: v('team') }
      const plan = staflidVoorTeam(invoer, data.personen, new Set(data.toekenningen.map((t) => t.persoonId)))
      const rol = s.rollen.find((r) => r.id === invoer.rolId)
      const functie = rol ? (FUNCTIENAAM[rol.code] ?? hoofdletter(rol.naam)) : ''
      let p = plan.bestaand
      if (plan.nieuw) {
        const item = await s.repo.maak('personen', plan.nieuw)
        p = { id: item.id, email: String(plan.nieuw.Email), voornaam: String(plan.nieuw.Voornaam) }
      }
      if (!p) throw new Error('Kon het staflid niet toevoegen.')
      const items = teamToekenningen(p, invoer.rolId, [invoer.teamId], s.actiefSeizoen?.id ?? '', data.toekenningen)
      if (!items.length) throw new Error(`${p.voornaam} is al ${functie.toLowerCase()} van ${teamNaam(invoer.teamId)}.`)
      for (const item of items) await s.repo.maak('gebruikerRollen', item)
      herlaad()
      sluit()
      return `${p.voornaam} ${plan.bestaand ? 'is nu ook' : 'toegevoegd als'} ${functie.toLowerCase()} van ${teamNaam(invoer.teamId)}.$${!p.email ? ' Zonder e-mailadres kan die zich nog niet aanmelden: vul het later aan in Administration Center → Gebruikers.' : plan.nieuw ? ' Laat de M365-beheerder de SharePoint-toegang geven.' : ''}`
    })
  }

  if (!teamId && !open && !actie.ok) return null
  return (
    <>
      <Melding ok={actie.ok} fout={actie.fout} />
      {teamId && data && !open && (
        <Kaart className="mb-4 text-sm" role="region" aria-label={`Staf van ${teamNaam(teamId)}`}>
          <span className="font-semibold">Staf van {teamNaam(teamId)}: </span>
          {staf.length ? (
            staf.map((x, i) => (
              <span key={`${x.persoonId}-${x.functie}`}>
                {i > 0 && ', '}
                {mag ? <Link to={`/admin/gebruikers/${x.persoonId}`} className="hover:text-rood">{x.naam}</Link> : x.naam} <span className="text-gedempt">({x.functie})</span>
              </span>
            ))
          ) : (
            <span className="text-gedempt">nog niemand gekoppeld.</span>
          )}
        </Kaart>
      )}
      {open && mag && (
        <Kaart className="mb-4 border-geel" role="region" aria-label="Nieuw staflid">
          <h2 className="mb-1 font-semibold">Nieuw staflid</h2>
          <p className="mb-3 text-sm text-gedempt">
            Trainer of afgevaardigde aan een team koppelen. Het e-mailadres is het Microsoft 365-account waarmee het staflid zich aanmeldt; het mag voorlopig leeg blijven (aanvullen kan later in Administration Center → Gebruikers), maar zonder e-mailadres kan het staflid zich niet aanmelden. Bestaat het e-mailadres of het staflid met die naam al, dan krijgt die persoon enkel de functie bij het team erbij. Clubbrede functies (TVJO, coördinator, ...) geef je in Administration Center → Gebruikers.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              toevoegen(new FormData(e.currentTarget))
            }}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
          >
            <div>
              <label className="label" htmlFor="st-email">E-mailadres <span className="font-normal text-gedempt">(optioneel)</span></label>
              <input id="st-email" name="email" type="email" className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="st-voornaam">Voornaam <span className="text-rood">*</span></label>
              <input id="st-voornaam" name="voornaam" className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="st-achternaam">Achternaam <span className="text-rood">*</span></label>
              <input id="st-achternaam" name="achternaam" className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="st-functie">Functie <span className="text-rood">*</span></label>
              <select id="st-functie" name="functie" required className="veld" defaultValue="">
                <option value="" disabled>Kies...</option>
                {functies.map((r) => <option key={r.id} value={r.id}>{FUNCTIENAAM[r.code] ?? hoofdletter(r.naam)}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="st-team">Team <span className="text-rood">*</span></label>
              <select id="st-team" name="team" required className="veld" defaultValue={teams.some((t) => t.id === teamId) ? teamId : ''}>
                <option value="" disabled>Kies...</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{hoofdletter(t.naam)}</option>)}
              </select>
            </div>
            <p className="text-xs text-gedempt sm:col-span-2 lg:col-span-3"><span className="text-rood">*</span> verplicht voor een nieuw staflid (bij een bestaand e-mailadres niet nodig). Enkel fictieve gegevens in de proefomgeving.</p>
            <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
              <Knop type="submit" disabled={actie.bezig}>Staflid toevoegen</Knop>
              <Knop type="button" variant="secundair" onClick={sluit}>Annuleren</Knop>
            </div>
          </form>
        </Kaart>
      )}
    </>
  )
}
