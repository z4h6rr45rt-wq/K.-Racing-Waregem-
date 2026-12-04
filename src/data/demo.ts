import type { Item } from './schema'
import { MODULES, ROLLEN, STANDAARD_LEEFTIJDEN, rechtenNaarTekst } from './startgegevens'

// FICTIEVE gegevens voor de demomodus (bewaard in de browser).

export const DEMO_GEBRUIKERS = [
  { email: 'superadmin@racone.test', voornaam: 'Sam', achternaam: 'Beheerder', rol: 'super_admin', team: null },
  { email: 'clubadmin@racone.test', voornaam: 'Lien', achternaam: 'Secretaris', rol: 'clubadministrator', team: null },
  { email: 'tvjo@racone.test', voornaam: 'Tom', achternaam: 'Opleiding', rol: 'tvjo', team: null },
  { email: 'trainer.u12a@racone.test', voornaam: 'Kris', achternaam: 'Trainer', rol: 'hoofdtrainer', team: 'U12 A' },
  { email: 'assistent.u12a@racone.test', voornaam: 'Joke', achternaam: 'Assistent', rol: 'assistent_trainer', team: 'U12 A' },
  { email: 'medisch@racone.test', voornaam: 'Ann', achternaam: 'Kine', rol: 'medisch', team: null },
] as const

const VOORNAMEN = ['Arne', 'Bram', 'Cas', 'Daan', 'Elias', 'Finn', 'Gust', 'Hugo', 'Ibe', 'Jules', 'Kobe', 'Lars', 'Mats', 'Noah', 'Otis', 'Pim', 'Rune', 'Siebe', 'Thibo', 'Vic', 'Warre', 'Xander', 'Yorben', 'Zeno']
const ACHTERNAMEN = ['Peeters', 'Maes', 'Claes', 'Wouters', 'Jacobs', 'Mertens', 'Willems', 'Goossens', 'Dubois', 'Lambert', 'Hermans', 'Smets', 'Lemmens', 'Vermeulen', 'Desmet', 'Verhoeven']

export function demoStartgegevens(): Record<string, Item[]> {
  let id = 1
  const nieuw = (v: Record<string, unknown>): Item => ({ ...v, id: String(id++), Created: new Date().toISOString() })

  const modules = MODULES.map((m) => nieuw({ Title: m.naam, Code: m.code, Nummer: m.nummer, Fase: m.fase, Actief: m.actief }))
  const rollen = ROLLEN.map((r) =>
    nieuw({ Title: r.naam, Code: r.code, Rechten: rechtenNaarTekst(r.rechten), IsSuper: Boolean(r.isSuper), Systeem: true }),
  )
  const leeftijden = STANDAARD_LEEFTIJDEN.map((l) => nieuw({ Title: l.code, Naam: l.naam, Volgorde: l.volgorde }))
  const seizoen = nieuw({ Title: '2026-2027', Start: '2026-07-01', Einde: '2027-06-30', Status: 'actief' })
  const leeftijdId = (code: string) => leeftijden.find((l) => l.Title === code)!.id

  const teamDefs: [string, string, string][] = [
    ['U10', 'U10 A', 'gewestelijk'],
    ['U12', 'U12 A', 'provinciaal'],
    ['U12', 'U12 B', 'gewestelijk'],
    ['U13', 'U13 A', 'provinciaal'],
    ['U14', 'U14 A', 'provinciaal'],
    ['U16', 'U16 A', 'provinciaal'],
    ['U17', 'U17 A', 'interprovinciaal'],
  ]
  const teams = teamDefs.map(([cat, naam, niveau]) =>
    nieuw({ Title: naam, SeizoenId: seizoen.id, LeeftijdId: leeftijdId(cat), Soort: 'wedstrijdteam', Niveau: niveau, Actief: true }),
  )

  const personen: Item[] = []
  const spelerTeams: Item[] = []
  const gebruikerRollen: Item[] = []

  for (const g of DEMO_GEBRUIKERS) {
    const p = nieuw({ Title: `${g.voornaam} ${g.achternaam}`, Voornaam: g.voornaam, Achternaam: g.achternaam, Email: g.email, Gearchiveerd: false })
    personen.push(p)
    gebruikerRollen.push(
      nieuw({
        Title: g.email,
        PersoonId: p.id,
        RolId: rollen.find((r) => r.Code === g.rol)!.id,
        TeamId: g.team ? teams.find((t) => t.Title === g.team)!.id : '',
        SeizoenId: seizoen.id,
      }),
    )
  }

  teams.forEach((t, ti) => {
    const leeftijd = Number(String(teamDefs[ti][0]).slice(1))
    for (let i = 1; i <= 12; i++) {
      const p = nieuw({
        Title: '',
        Voornaam: VOORNAMEN[(ti * 7 + i) % 24],
        Achternaam: `${ACHTERNAMEN[(ti * 3 + i * 5) % 16]} (fictief)`,
        Geboortedatum: `${2026 - leeftijd}-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + ((i * 3 + ti) % 27)).padStart(2, '0')}`,
        Gearchiveerd: false,
      })
      p.Title = `${p.Voornaam} ${p.Achternaam}`
      personen.push(p)
      spelerTeams.push(nieuw({ Title: p.id, PersoonId: p.id, TeamId: t.id, Van: '2026-07-01', Rugnummer: i }))
    }
  })

  const u12a = teams.find((t) => t.Title === 'U12 A')!.id
  const geblesseerd = spelerTeams.filter((st) => st.TeamId === u12a)[1].PersoonId
  const herstel = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10)

  return {
    modules,
    rollen,
    leeftijden,
    seizoenen: [seizoen],
    teams,
    personen,
    spelerTeams,
    gebruikerRollen,
    beschikbaarheid: [nieuw({ Title: String(geblesseerd), PersoonId: geblesseerd, Status: 'niet beschikbaar', Tot: herstel })],
    blessures: [nieuw({ Title: 'Verstuikte enkel (fictief)', PersoonId: geblesseerd, Start: '2026-11-28', VerwachtHerstel: herstel, Status: 'geblesseerd' })],
    imports: [],
    audit: [],
  }
}
