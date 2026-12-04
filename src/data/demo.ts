import type { Item } from './schema'
import { MODULES, ROLLEN, STANDAARD_LEEFTIJDEN, rechtenNaarTekst } from './startgegevens'
import { plusDagen, weekStart } from './planning'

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

  // In de demo staan planning en trainingsmanagement (fase 2) al aan om ze te kunnen bekijken
  const modules = MODULES.map((m) =>
    nieuw({ Title: m.naam, Code: m.code, Nummer: m.nummer, Fase: m.fase, Actief: m.actief || m.code === 'planning' || m.code === 'training' }),
  )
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

  // Fictieve planning: deze en volgende week
  const terreinen = ['Terrein 1 (kunstgras)', 'Terrein 2', 'Terrein 3', 'Sporthal'].map((n) => nieuw({ Title: n, Actief: true }))
  const maandag = weekStart(new Date().toISOString().slice(0, 10))
  const teamId = (naam: string) => teams.find((t) => t.Title === naam)!.id
  const door = 'tvjo@racone.test'
  const activiteiten: Item[] = []
  const trainingen: [string, number[], string, string, string][] = [
    ['U10 A', [1, 3], '17:30', '18:45', 'Terrein 3'],
    ['U12 A', [1, 3], '18:00', '19:30', 'Terrein 1 (kunstgras)'],
    ['U12 B', [1, 3], '18:00', '19:30', 'Terrein 2'],
    ['U13 A', [0, 2], '18:00', '19:30', 'Terrein 1 (kunstgras)'],
    ['U14 A', [0, 2], '19:00', '20:30', 'Terrein 2'],
    ['U16 A', [1, 3], '19:30', '21:00', 'Terrein 1 (kunstgras)'],
    ['U17 A', [0, 2], '19:30', '21:00', 'Terrein 1 (kunstgras)'],
  ]
  for (const [team, dagen, start, einde, locatie] of trainingen) {
    const reeks = `demo-${team}`
    for (const week of [0, 7])
      for (const d of dagen)
        activiteiten.push(
          nieuw({ Title: `Training ${team}`, Soort: 'training', Datum: plusDagen(maandag, week + d), Start: start, Einde: einde, TeamIds: teamId(team), Locatie: locatie, Status: 'gepland', ReeksId: reeks, Door: door }),
        )
  }
  const tegenstanders = ['SV Fictief', 'FC Voorbeeld', 'KVC Demo', 'Sporting Test']
  ;['U10 A', 'U12 A', 'U12 B', 'U13 A', 'U14 A', 'U16 A', 'U17 A'].forEach((team, i) => {
    const thuis = i % 2 === 0
    const tegen = tegenstanders[i % 4]
    for (const week of [0, 7])
      activiteiten.push(
        nieuw({
          Title: thuis ? `${team} - ${tegen}` : `${tegen} - ${team}`,
          Soort: 'wedstrijd',
          Datum: plusDagen(maandag, week + 5),
          Start: `${String(9 + i).padStart(2, '0')}:00`,
          Einde: `${String(10 + i).padStart(2, '0')}:30`,
          TeamIds: teamId(team),
          Locatie: thuis ? (i % 4 === 0 ? 'Terrein 1 (kunstgras)' : 'Terrein 2') : `Bij ${tegen}`,
          Tegenstander: tegen,
          ThuisUit: thuis ? 'thuis' : 'uit',
          Status: 'gepland',
          Door: door,
        }),
      )
  })
  activiteiten.push(
    nieuw({ Title: 'Trainersvergadering', Soort: 'vergadering', Datum: plusDagen(maandag, 2), Start: '20:30', Einde: '22:00', TeamIds: '', Locatie: 'Kantine', Status: 'gepland', Door: door }),
  )

  // Fictieve trainingsbibliotheek
  const S = (items: unknown[]) => JSON.stringify(items)
  const oef = (v: Record<string, unknown>) =>
    nieuw({ Status: 'goedgekeurd', Door: door, Materiaal: '', Coaching: '', Leeftijden: '', Spelers: '', ...v })
  const oefeningen: Item[] = [
    oef({
      Title: 'Rondo 4 tegen 1', Categorie: 'positiespel', Leeftijden: 'U10,U12,U13', Duur: 12, Spelers: '5 per groep', Materiaal: '4 kegels, 1 bal',
      Doel: 'Balbezit onder druk, aanspeelbaar zijn', Beschrijving: 'Vier spelers in een vierkant van 10x10 m houden de bal bij tegen één verdediger. Wie de bal verliest, wordt verdediger.',
      Coaching: 'Open lichaamshouding\nIn twee keer raken\nBewegen na de pass',
      Schets: S([{ t: 'kegel', x: 35, y: 17 }, { t: 'kegel', x: 65, y: 17 }, { t: 'kegel', x: 35, y: 47 }, { t: 'kegel', x: 65, y: 47 }, { t: 'rood', x: 50, y: 15 }, { t: 'rood', x: 67, y: 32 }, { t: 'rood', x: 50, y: 49 }, { t: 'rood', x: 33, y: 32 }, { t: 'geel', x: 50, y: 32 }, { t: 'bal', x: 47, y: 18 }, { t: 'pass', x: 50, y: 17, x2: 65, y2: 30 }, { t: 'pass', x: 66, y: 34, x2: 52, y2: 47 }]),
    }),
    oef({
      Title: 'Passen in driehoek', Categorie: 'passing', Leeftijden: 'U10,U12', Duur: 15, Spelers: '3 per groep', Materiaal: '3 kegels, 1 bal',
      Doel: 'Correcte passing en aanname met de verste voet', Beschrijving: 'Driehoek met zijden van 12 m. Pass en volg je bal naar de volgende kegel.',
      Coaching: 'Aanname weg van de kegel\nPass op de juiste voet',
      Schets: S([{ t: 'kegel', x: 30, y: 50 }, { t: 'kegel', x: 70, y: 50 }, { t: 'kegel', x: 50, y: 14 }, { t: 'rood', x: 27, y: 53 }, { t: 'rood', x: 73, y: 53 }, { t: 'rood', x: 50, y: 10 }, { t: 'bal', x: 31, y: 47 }, { t: 'pass', x: 32, y: 49, x2: 67, y2: 49 }, { t: 'loop', x: 28, y: 46, x2: 46, y2: 16 }]),
    }),
    oef({
      Title: 'Afwerken na combinatie', Categorie: 'afwerking', Leeftijden: 'U12,U13,U14,U16', Duur: 20, Spelers: '8-12', Materiaal: 'doel, 4 kegels, ballen',
      Doel: 'Snel afwerken na een kaats', Beschrijving: 'Speler A speelt in op B, krijgt de kaats en werkt af op doel. Wissel van rij.',
      Coaching: 'Eerste aanname richting doel\nLaag en hard in de hoek',
      Schets: S([{ t: 'doel', x: 94, y: 32 }, { t: 'rood', x: 30, y: 32 }, { t: 'rood', x: 60, y: 20 }, { t: 'bal', x: 33, y: 33 }, { t: 'pass', x: 32, y: 31, x2: 58, y2: 21 }, { t: 'pass', x: 60, y: 23, x2: 66, y2: 34 }, { t: 'loop', x: 31, y: 35, x2: 64, y2: 36 }, { t: 'pass', x: 67, y: 35, x2: 90, y2: 30 }]),
    }),
    oef({
      Title: 'Dribbelparcours', Categorie: 'techniek', Leeftijden: 'U10', Duur: 10, Spelers: 'onbeperkt', Materiaal: '6 kegels per rij',
      Doel: 'Balvaardigheid, binnen- en buitenkant voet', Beschrijving: 'Slalom tussen de kegels, terug met een sprint zonder bal.',
      Schets: S([...[22, 34, 46, 58, 70, 82].map((x) => ({ t: 'kegel', x, y: 32 })), { t: 'rood', x: 10, y: 32 }, { t: 'dribbel', x: 13, y: 30, x2: 86, y2: 34 }]),
    }),
    oef({
      Title: 'Opwarming met bal', Categorie: 'opwarming', Duur: 10, Spelers: 'hele groep', Materiaal: '1 bal per speler',
      Doel: 'Activeren, veel balcontacten', Beschrijving: 'Vrij dribbelen in een zone; op signaal van de trainer een opdracht (stop, draai, versnellen).',
    }),
    oef({
      Title: 'Spelvorm 4 tegen 4 op 4 doeltjes', Categorie: 'spelvorm', Leeftijden: 'U10,U12,U13', Duur: 20, Spelers: '8', Materiaal: '4 kleine doeltjes, hesjes',
      Doel: 'Omschakelen en breed spelen', Beschrijving: 'Veld 30x20 m. Elk team verdedigt twee doeltjes en scoort op de andere twee.',
      Coaching: 'Kijk naar de vrije kant\nNa balverlies meteen druk',
      Schets: S([{ t: 'doel', x: 4, y: 16 }, { t: 'doel', x: 4, y: 48 }, { t: 'doel', x: 96, y: 16 }, { t: 'doel', x: 96, y: 48 }, { t: 'rood', x: 25, y: 20 }, { t: 'rood', x: 25, y: 44 }, { t: 'rood', x: 45, y: 32 }, { t: 'rood', x: 60, y: 12 }, { t: 'geel', x: 75, y: 20 }, { t: 'geel', x: 75, y: 44 }, { t: 'geel', x: 55, y: 32 }, { t: 'geel', x: 40, y: 52 }, { t: 'bal', x: 48, y: 33 }]),
    }),
    oef({
      Title: 'Keeper: duiken laag', Categorie: 'keeper', Duur: 15, Spelers: 'keepers', Materiaal: 'doel, ballen',
      Doel: 'Lage ballen klemmen na een zijwaartse duik', Beschrijving: 'Trainer gooit of schiet laag naast de keeper, afwisselend links en rechts.',
    }),
    oef({
      Title: 'Pressing in 3 tegen 2 (voorstel)', Categorie: 'verdedigen', Leeftijden: 'U14,U16,U17', Duur: 15, Spelers: '5',
      Doel: 'Samen druk zetten', Beschrijving: 'Concept van een trainer, wacht op goedkeuring.', Status: 'concept', Door: 'trainer.u12a@racone.test',
    }),
  ]
  // Voorbereiding voor de eerstvolgende training van U12 A, en aanwezigheden van vorige week
  const nu = new Date()
  const vandaagIso = `${nu.getFullYear()}-${String(nu.getMonth() + 1).padStart(2, '0')}-${String(nu.getDate()).padStart(2, '0')}`
  const u12aTraining = activiteiten
    .filter((a) => a.TeamIds === teamId('U12 A') && a.Soort === 'training')
    .sort((a, b) => String(a.Datum).localeCompare(String(b.Datum)))
    .find((a) => String(a.Datum) >= vandaagIso)!
  const oefId = (titel: string) => oefeningen.find((o) => o.Title === titel)!.id
  const trainingsplannen = [
    nieuw({
      Title: 'Balbezit en aanspeelbaar zijn', ActiviteitId: u12aTraining.id, Door: 'trainer.u12a@racone.test',
      Doel: 'Spelers durven de bal vragen en houden onder druk.',
      Blokken: JSON.stringify([
        { oefeningId: oefId('Opwarming met bal'), titel: 'Opwarming met bal', duur: 10, notitie: '' },
        { oefeningId: oefId('Rondo 4 tegen 1'), titel: 'Rondo 4 tegen 1', duur: 15, notitie: '3 groepen' },
        { oefeningId: oefId('Passen in driehoek'), titel: 'Passen in driehoek', duur: 15, notitie: '' },
        { oefeningId: oefId('Spelvorm 4 tegen 4 op 4 doeltjes'), titel: 'Spelvorm 4 tegen 4 op 4 doeltjes', duur: 35, notitie: 'Wissel elke 5 minuten' },
        { oefeningId: '', titel: 'Cooling-down en afspraken', duur: 10, notitie: '' },
      ]),
    }),
  ]
  const vorigeWeek = nieuw({
    Title: 'Training U12 A', Soort: 'training', Datum: plusDagen(maandag, -4), Start: '18:00', Einde: '19:30', TeamIds: teamId('U12 A'),
    Locatie: 'Terrein 1 (kunstgras)', Status: 'gepland', ReeksId: 'demo-U12 A', Door: door,
  })
  activiteiten.push(vorigeWeek)
  const u12aSpelers = spelerTeams.filter((st) => st.TeamId === teamId('U12 A')).map((st) => String(st.PersoonId))
  const aanwezigheden = [
    nieuw({
      Title: 'Aanwezigheden', ActiviteitId: vorigeWeek.id,
      Statussen: JSON.stringify(Object.fromEntries(u12aSpelers.map((p, i) => [p, i === 1 ? 'geblesseerd' : i === 5 ? 'verontschuldigd' : i === 8 ? 'afwezig' : 'aanwezig']))),
    }),
  ]

  return {
    modules,
    oefeningen,
    trainingsplannen,
    aanwezigheden,
    activiteiten,
    terreinen,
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
