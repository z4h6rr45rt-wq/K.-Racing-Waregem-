import type { Item } from './schema'
import { vanSjabloon, SJABLONEN } from './formulieren'
import { takenVanSjabloon } from './evenementen'
import { MODULES, ROLLEN, STANDAARD_LEEFTIJDEN, rechtenNaarTekst } from './startgegevens'
import { plusDagen, weekStart } from './planning'
import { standaardFormulieren } from './evaluaties'
import { standaardTests } from './performance'
import { standaardStappen } from './rekrutering'
import { spelersOpVeld, standaardDuur } from './wedstrijden'
import { afronden, maandVan, plusMaanden, teAfsluiten } from './financieel'

// FICTIEVE gegevens voor de demomodus (bewaard in de browser).

export const DEMO_GEBRUIKERS = [
  { email: 'superadmin@racone.test', voornaam: 'Sam', achternaam: 'Beheerder', rol: 'super_admin', team: null },
  { email: 'clubadmin@racone.test', voornaam: 'Lien', achternaam: 'Secretaris', rol: 'clubadministrator', team: null },
  { email: 'tvjo@racone.test', voornaam: 'Tom', achternaam: 'Opleiding', rol: 'tvjo', team: null },
  { email: 'trainer.u12a@racone.test', voornaam: 'Kris', achternaam: 'Trainer', rol: 'hoofdtrainer', team: 'U12 A' },
  { email: 'assistent.u12a@racone.test', voornaam: 'Joke', achternaam: 'Assistent', rol: 'assistent_trainer', team: 'U12 A' },
  { email: 'medisch@racone.test', voornaam: 'Ann', achternaam: 'Kine', rol: 'medisch', team: null },
  { email: 'afgevaardigde.u12a@racone.test', voornaam: 'Piet', achternaam: 'Afgevaardigde', rol: 'teamafgevaardigde', team: 'U12 A' },
  { email: 'scout@racone.test', voornaam: 'Bart', achternaam: 'Scout', rol: 'scout', team: null },
  { email: 'hoofdscout@racone.test', voornaam: 'Hanne', achternaam: 'Hoofdscout', rol: 'hoofdscout', team: null },
  { email: 'keepers@racone.test', voornaam: 'Kevin', achternaam: 'Keeper', rol: 'keeperstrainer', team: null },
  { email: 'materiaal@racone.test', voornaam: 'Mo', achternaam: 'Materiaal', rol: 'materiaalverantwoordelijke', team: null },
] as const

/** Spelersportaal (Huiswerk): fictieve speler van U12 A en een fictieve ouder, gekoppeld via het contact-e-mailadres */
export const DEMO_PORTAAL = [
  { email: 'speler.u12a@racone.test', naam: 'Speler van U12 A', rol: 'speler' },
  { email: 'ouder.u12a@racone.test', naam: 'Ouder van een speler van U12 A', rol: 'ouder' },
] as const

const VOORNAMEN = ['Arne', 'Bram', 'Cas', 'Daan', 'Elias', 'Finn', 'Gust', 'Hugo', 'Ibe', 'Jules', 'Kobe', 'Lars', 'Mats', 'Noah', 'Otis', 'Pim', 'Rune', 'Siebe', 'Thibo', 'Vic', 'Warre', 'Xander', 'Yorben', 'Zeno']
const ACHTERNAMEN = ['Peeters', 'Maes', 'Claes', 'Wouters', 'Jacobs', 'Mertens', 'Willems', 'Goossens', 'Dubois', 'Lambert', 'Hermans', 'Smets', 'Lemmens', 'Vermeulen', 'Desmet', 'Verhoeven']

export function demoStartgegevens(): Record<string, Item[]> {
  let id = 1
  const nieuw = (v: Record<string, unknown>): Item => ({ ...v, id: String(id++), Created: new Date().toISOString() })

  // In de demo staan planning, trainingsmanagement, opleidingsplan (fase 2) en wedstrijdmanagement (fase 3) al aan om ze te kunnen bekijken
  const modules = MODULES.map((m) =>
    nieuw({ Title: m.naam, Code: m.code, Nummer: m.nummer, Fase: m.fase, Actief: m.actief || ['planning', 'training', 'opleidingsplan', 'wedstrijden', 'evaluaties', 'iop', 'performance', 'scouting', 'rekrutering', 'video', 'communicatie', 'formulieren', 'tekentool', 'evenementen', 'trainersontwikkeling', 'infrastructuur', 'rapportage', 'financieel', 'huiswerk'].includes(m.code) }),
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
  // Spelersportaal: de eerste speler van U12 A meldt zich zelf aan; een ouder via het contact-e-mailadres
  const portaalSpeler = personen.find((p) => p.id === spelerTeams.find((st) => st.TeamId === u12a)!.PersoonId)!
  Object.assign(portaalSpeler, { Email: DEMO_PORTAAL[0].email, ContactNaam: 'Ouder (fictief)', ContactRelatie: 'moeder', ContactEmail: DEMO_PORTAAL[1].email })
  const portaalOuder = nieuw({ Title: 'Ouder (fictief)', Voornaam: 'Ouder', Achternaam: '(fictief)', Email: DEMO_PORTAAL[1].email, Gearchiveerd: false })
  personen.push(portaalOuder)
  gebruikerRollen.push(
    nieuw({ Title: DEMO_PORTAAL[0].email, PersoonId: portaalSpeler.id, RolId: rollen.find((r) => r.Code === 'speler')!.id, TeamId: u12a, SeizoenId: seizoen.id }),
    nieuw({ Title: DEMO_PORTAAL[1].email, PersoonId: portaalOuder.id, RolId: rollen.find((r) => r.Code === 'ouder')!.id, TeamId: '', SeizoenId: seizoen.id }),
  )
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
    // vorige week (gespeeld), deze en volgende week
    for (const week of [-7, 0, 7])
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
  // Fictieve wedstrijdfiche van de gespeelde wedstrijd van U12 A (8v8, 60 minuten)
  const gespeeld = activiteiten.find((a) => a.Soort === 'wedstrijd' && a.TeamIds === u12a && a.Datum === plusDagen(maandag, -2))!
  const u12 = spelerTeams.filter((st) => st.TeamId === u12a).map((st) => String(st.PersoonId))
  const opstelling = Object.fromEntries(['K', '1', '2', '3', '4', '5', '6', '7'].map((k, i) => [k, u12[i === 1 ? 8 : i]]))
  const wedstrijdfiches = [
    nieuw({
      Title: gespeeld.Title,
      ActiviteitId: gespeeld.id,
      Selectie: JSON.stringify(u12.filter((p) => p !== u12[1] && p !== u12[11])),
      Afwezig: JSON.stringify({ [u12[1]]: 'geblesseerd', [u12[11]]: 'afwezig' }),
      Formatie: '3-3-1',
      Opstelling: JSON.stringify(opstelling),
      Gebeurtenissen: JSON.stringify([
        { minuut: 12, soort: 'doelpunt', persoonId: u12[7], assistId: u12[5] },
        { minuut: 20, soort: 'wissel', persoonId: u12[2], inId: u12[9] },
        { minuut: 30, soort: 'wissel', persoonId: u12[6], inId: u12[10] },
        { minuut: 38, soort: 'geel', persoonId: u12[3] },
        { minuut: 41, soort: 'doelpunt', persoonId: u12[10] },
        { minuut: 45, soort: 'wissel', persoonId: u12[9], inId: u12[2] },
      ]),
      ScoreVoor: 2,
      ScoreTegen: 1,
      Duur: 60,
      Verslag: 'Fictief verslag: goede eerste helft, na de rust minder druk op de bal. Aandachtspunt: omschakelen na balverlies.',
      Door: 'trainer.u12a@racone.test',
    }),
  ]

  activiteiten.push(
    nieuw({ Title: 'Trainersvergadering', Soort: 'vergadering', Datum: plusDagen(maandag, 2), Start: '20:30', Einde: '22:00', TeamIds: '', Locatie: 'Kantine', Status: 'gepland', Door: door }),
  )

  // Fictieve trainingsbibliotheek, met schetsen en animaties
  type El = Record<string, unknown>
  const A = (veld: string, items: El[], stappen: El[] = [{}]) => JSON.stringify({ v: 2, veld, items, stappen })
  const oef = (v: Record<string, unknown>) =>
    nieuw({ Status: 'goedgekeurd', Door: door, Materiaal: '', Coaching: '', Leeftijden: '', Spelers: '', ...v })
  const oefeningen: Item[] = [
    oef({
      Title: 'Rondo 4 tegen 1', Categorie: 'positiespel', Leeftijden: 'U10,U12,U13', Duur: 12, Spelers: '5 per groep', Materiaal: '4 hoedjes, 1 bal, 1 hesje',
      Doel: 'Balbezit onder druk, aanspeelbaar zijn', Beschrijving: 'Vier spelers in een vierkant van 10x10 m houden de bal bij tegen één verdediger. Wie de bal verliest, wordt verdediger.',
      Coaching: 'Open lichaamshouding\nIn twee keer raken\nBewegen na de pass',
      Schets: A('zone', [
        { id: 'z', t: 'zone', x: 30, y: 12, x2: 70, y2: 52, k: 'wit', l: '10 x 10 m' },
        { id: 'h1', t: 'hoedje', x: 30, y: 12 }, { id: 'h2', t: 'hoedje', x: 70, y: 12 }, { id: 'h3', t: 'hoedje', x: 30, y: 52 }, { id: 'h4', t: 'hoedje', x: 70, y: 52 },
        { id: 'a', t: 'speler', x: 50, y: 13, l: '1' }, { id: 'b', t: 'speler', x: 69, y: 32, l: '2', r: 270 }, { id: 'c', t: 'speler', x: 50, y: 51, l: '3', r: 180 }, { id: 'd', t: 'speler', x: 31, y: 32, l: '4', r: 90 },
        { id: 'v', t: 'speler', x: 50, y: 32, k: 'blauw', l: 'V' },
        { id: 'bal', t: 'bal', x: 50, y: 16.5 },
        { id: 'p1', t: 'pass', x: 51, y: 17, x2: 65.5, y2: 30, bx: 1.5, by: -1.5 },
        { id: 'p2', t: 'pass', x: 67, y: 35, x2: 53.5, y2: 47.5, bx: 1.5, by: 1.5 },
        { id: 'p3', t: 'pass', x: 47, y: 47.5, x2: 34.5, y2: 34, bx: -1.5, by: 1.5 },
      ], [
        { z: { p1: false, p2: false, p3: false } },
        { p: { bal: { x: 65.5, y: 31 }, v: { x: 58, y: 26 } }, z: { p1: true } },
        { p: { bal: { x: 50, y: 47.5 }, v: { x: 56, y: 40 } }, z: { p1: false, p2: true } },
        { p: { bal: { x: 34.5, y: 32 }, v: { x: 41, y: 37 } }, z: { p2: false, p3: true } },
      ]),
    }),
    oef({
      Title: 'Passen in driehoek', Categorie: 'passing', Leeftijden: 'U10,U12', Duur: 15, Spelers: '3 per groep', Materiaal: '3 kegels, 1 bal',
      Doel: 'Correcte passing en aanname met de verste voet', Beschrijving: 'Driehoek met zijden van 12 m. Pass en volg je bal naar de volgende kegel.',
      Coaching: 'Aanname weg van de kegel\nPass op de juiste voet',
      Schets: A('zone', [
        { id: 'k1', t: 'kegel', x: 30, y: 50 }, { id: 'k2', t: 'kegel', x: 70, y: 50 }, { id: 'k3', t: 'kegel', x: 50, y: 14 },
        { id: 'a', t: 'speler', x: 26, y: 54, l: 'A', r: 60 }, { id: 'b', t: 'speler', x: 74, y: 54, l: 'B', r: 300 }, { id: 'c', t: 'speler', x: 50, y: 9, l: 'C', r: 180 },
        { id: 'bal', t: 'bal', x: 29, y: 54 },
        { id: 'p1', t: 'pass', x: 30, y: 54, x2: 70, y2: 54.5 },
        { id: 'l1', t: 'loop', x: 25, y: 51, x2: 64, y2: 57, bx: 0, by: 4 },
        { id: 'p2', t: 'pass', x: 72, y: 51, x2: 53, y2: 12 },
        { id: 'l2', t: 'loop', x: 77, y: 51, x2: 56, y2: 9, bx: 4, by: -2 },
      ], [
        { z: { p1: false, l1: false, p2: false, l2: false } },
        { p: { bal: { x: 71, y: 54 }, a: { x: 64, y: 57 } }, z: { p1: true, l1: true } },
        { p: { bal: { x: 52, y: 12 }, b: { x: 56, y: 9 }, a: { x: 74, y: 54 } }, z: { p1: false, l1: false, p2: true, l2: true } },
      ]),
    }),
    oef({
      Title: 'Afwerken na combinatie', Categorie: 'afwerking', Leeftijden: 'U12,U13,U14,U16', Duur: 20, Spelers: '8-12', Materiaal: 'doel, 2 poppen, kegels, ballen',
      Doel: 'Snel afwerken na een kaats', Beschrijving: 'Speler A speelt in op B, krijgt de kaats voorbij de poppen en werkt af op doel. Wissel van rij.',
      Coaching: 'Eerste aanname richting doel\nLaag en hard in de hoek\nTiming van de loopactie',
      Schets: A('half', [
        { id: 'k', t: 'keeper', x: 50, y: 6, l: '1', r: 180 },
        { id: 'm1', t: 'pop', x: 46, y: 24 }, { id: 'm2', t: 'pop', x: 51, y: 24 },
        { id: 'r1', t: 'kegel', x: 29, y: 59 }, { id: 'r2', t: 'kegel', x: 66, y: 36 },
        { id: 'a', t: 'speler', x: 38, y: 53, l: 'A' }, { id: 'a2', t: 'speler', x: 33, y: 56, l: 'A' },
        { id: 'b', t: 'speler', x: 63, y: 31, l: 'B', r: 240 },
        { id: 'bal', t: 'bal', x: 40.5, y: 51 },
        { id: 'p1', t: 'pass', x: 41, y: 50, x2: 60.5, y2: 33 },
        { id: 'l1', t: 'loop', x: 38, y: 49, x2: 41, y2: 32, bx: -2, by: 0 },
        { id: 'p2', t: 'pass', x: 61, y: 31, x2: 52, y2: 28.5, bx: 0, by: -1 },
        { id: 's', t: 'schot', x: 51, y: 27, x2: 46, y2: 3.5 },
      ], [
        { z: { p1: false, l1: false, p2: false, s: false } },
        { d: 1.2, p: { bal: { x: 60.5, y: 33.5 }, a: { x: 41, y: 33 } }, z: { p1: true, l1: true } },
        { d: 1, p: { bal: { x: 52, y: 28.5 }, a: { x: 50.5, y: 30.5 } }, z: { p1: false, l1: false, p2: true } },
        { d: 0.8, p: { bal: { x: 46, y: 4 }, k: { x: 48.5, y: 6 } }, z: { p2: false, s: true } },
      ]),
    }),
    oef({
      Title: 'Coördinatie en dribbelparcours', Categorie: 'techniek', Leeftijden: 'U10,U12', Duur: 12, Spelers: '2 rijen', Materiaal: 'loopladder, 3 hoepels, 5 slalompalen, ballen',
      Doel: 'Voetenwerk, balvaardigheid, binnen- en buitenkant voet', Beschrijving: 'Loopladder (twee voeten per vak), hoepels hinkelen, bal oppikken en slalom tussen de palen. Terug met een sprint zonder bal.',
      Coaching: 'Op de voorvoeten\nKleine balcontacten\nKijk op tussen de palen',
      Schets: A('zone', [
        { id: 'lad', t: 'ladder', x: 21, y: 32 },
        { id: 'h1', t: 'hoepel', x: 37, y: 32 }, { id: 'h2', t: 'hoepel', x: 43.5, y: 32 }, { id: 'h3', t: 'hoepel', x: 50, y: 32 },
        ...[64, 70, 76, 82, 88].map((x, i) => ({ id: `p${i}`, t: 'paal', x, y: 32 })),
        { id: 'kg', t: 'kegel', x: 95, y: 32 },
        { id: 'sp', t: 'speler', x: 8, y: 32, l: '7', r: 90 }, { id: 'sp2', t: 'speler', x: 8, y: 40, l: '8', r: 90 },
        { id: 'bal', t: 'bal', x: 58, y: 33.5 },
        { id: 'l1', t: 'loop', x: 11, y: 29, x2: 54, y2: 29 },
        { id: 'dr', t: 'dribbel', x: 59, y: 35, x2: 93, y2: 35, bx: 0, by: 1 },
        { id: 'tx', t: 'tekst', x: 21, y: 26, l: 'Ladder' }, { id: 'tx2', t: 'tekst', x: 76, y: 26, l: 'Slalom' },
      ], [
        { z: { l1: false, dr: false } },
        { p: { sp: { x: 33, y: 32 } }, z: { l1: true } },
        { p: { sp: { x: 56, y: 32 } } },
        { d: 2.5, p: { sp: { x: 92, y: 32 }, bal: { x: 94, y: 33.5 } }, z: { l1: false, dr: true } },
      ]),
    }),
    oef({
      Title: 'Opwarming met bal', Categorie: 'opwarming', Duur: 10, Spelers: 'hele groep', Materiaal: '1 bal per speler, 4 hoedjes',
      Doel: 'Activeren, veel balcontacten', Beschrijving: 'Vrij dribbelen in een zone; op signaal van de trainer een opdracht (stop, draai, versnellen).',
      Schets: A('zone', [
        { id: 'z', t: 'zone', x: 20, y: 8, x2: 80, y2: 56, k: 'geel', l: '20 x 15 m' },
        ...[[20, 8], [80, 8], [20, 56], [80, 56]].map(([x, y], i) => ({ id: `h${i}`, t: 'hoedje', x, y })),
        ...[[32, 20, 30], [52, 16, 120], [68, 26, 200], [40, 34, 300], [60, 42, 60], [30, 46, 150], [72, 48, 240], [48, 26, 10]].flatMap(([x, y, r], i) => [
          { id: `s${i}`, t: 'speler', x, y, r, l: String(i + 2) },
          { id: `b${i}`, t: 'bal', x: x + 2.2 * Math.sin((r * Math.PI) / 180), y: y - 2.2 * Math.cos((r * Math.PI) / 180) },
        ]),
        { id: 'tr', t: 'trainer', x: 88, y: 32 },
      ]),
    }),
    oef({
      Title: 'Spelvorm 4 tegen 4 op 4 doeltjes', Categorie: 'spelvorm', Leeftijden: 'U10,U12,U13', Duur: 20, Spelers: '8', Materiaal: '4 minidoelen, hesjes',
      Doel: 'Omschakelen en breed spelen', Beschrijving: 'Veld 30x20 m. Elk team verdedigt twee doeltjes en scoort op de andere twee.',
      Coaching: 'Kijk naar de vrije kant\nNa balverlies meteen druk',
      Schets: A('zone', [
        { id: 'z', t: 'zone', x: 6, y: 4, x2: 94, y2: 60, k: 'wit', l: '30 x 20 m' },
        { id: 'g1', t: 'minidoel', x: 6, y: 16 }, { id: 'g2', t: 'minidoel', x: 6, y: 48 }, { id: 'g3', t: 'minidoel', x: 94, y: 16, r: 180 }, { id: 'g4', t: 'minidoel', x: 94, y: 48, r: 180 },
        { id: 'r1', t: 'speler', x: 24, y: 20, l: '2', r: 90 }, { id: 'r2', t: 'speler', x: 24, y: 44, l: '3', r: 90 }, { id: 'r3', t: 'speler', x: 44, y: 32, l: '6', r: 90 }, { id: 'r4', t: 'speler', x: 60, y: 12, l: '9', r: 90 },
        { id: 'y1', t: 'speler', x: 76, y: 20, k: 'blauw', l: '2', r: 270 }, { id: 'y2', t: 'speler', x: 76, y: 44, k: 'blauw', l: '3', r: 270 }, { id: 'y3', t: 'speler', x: 56, y: 32, k: 'blauw', l: '6', r: 270 }, { id: 'y4', t: 'speler', x: 40, y: 52, k: 'blauw', l: '9', r: 270 },
        { id: 'bal', t: 'bal', x: 46.5, y: 34 },
        { id: 'p1', t: 'pass', x: 46, y: 30, x2: 59, y2: 14.5, bx: -1.5, by: -1 },
        { id: 's', t: 'schot', x: 63, y: 13, x2: 92.5, y2: 16 },
        { id: 'l1', t: 'loop', x: 24, y: 41, x2: 40, y2: 46, bx: 0, by: 2 },
      ], [
        { z: { p1: false, s: false, l1: false } },
        { p: { bal: { x: 59, y: 14.5 }, y3: { x: 52, y: 24 }, y1: { x: 72, y: 16 }, r2: { x: 40, y: 46 } }, z: { p1: true, l1: true } },
        { d: 1, p: { bal: { x: 92, y: 16 }, r4: { x: 70, y: 14 }, y1: { x: 80, y: 14 } }, z: { p1: false, l1: false, s: true } },
      ]),
    }),
    oef({
      Title: 'Keeper: duiken laag', Categorie: 'keeper', Duur: 15, Spelers: 'keepers', Materiaal: 'doel, ballen',
      Doel: 'Lage ballen klemmen na een zijwaartse duik', Beschrijving: 'Trainer schiet laag naast de keeper, afwisselend links en rechts. Keeper staat telkens snel weer recht.',
      Coaching: 'Eerst handen naar de bal\nLaag blijven\nBal klemmen tegen de grond',
      Schets: A('half', [
        { id: 'k', t: 'keeper', x: 50, y: 8, l: '1', r: 180 },
        { id: 'tr', t: 'trainer', x: 50, y: 32 },
        { id: 'b1', t: 'bal', x: 48, y: 30 }, { id: 'b2', t: 'bal', x: 52, y: 30 },
        { id: 'h1', t: 'hoedje', x: 41, y: 9 }, { id: 'h2', t: 'hoedje', x: 59, y: 9 },
        { id: 's1', t: 'schot', x: 48, y: 28, x2: 43, y2: 9.5 },
        { id: 's2', t: 'schot', x: 52, y: 28, x2: 57, y2: 9.5 },
        { id: 't', t: 'tekst', x: 50, y: 44, l: '11 m' },
      ], [
        { z: { s1: false, s2: false } },
        { d: 0.8, p: { b1: { x: 43.5, y: 9.5 }, k: { x: 45, y: 9 } }, z: { s1: true } },
        { p: { k: { x: 50, y: 8 }, b1: { x: 40, y: 13 } }, z: { s1: false, b1: false } },
        { d: 0.8, p: { b2: { x: 56.5, y: 9.5 }, k: { x: 55, y: 9 } }, z: { s2: true } },
      ]),
    }),
    oef({
      Title: 'Pressing in 3 tegen 2 (voorstel)', Categorie: 'verdedigen', Leeftijden: 'U14,U16,U17', Duur: 15, Spelers: '5',
      Doel: 'Samen druk zetten', Beschrijving: 'Concept van een trainer, wacht op goedkeuring.', Status: 'concept', Door: 'trainer.u12a@racone.test',
      Schets: A('zone', [
        { id: 'z', t: 'cirkel', x: 30, y: 14, x2: 70, y2: 54, k: 'rood', l: 'Pressingzone' },
        { id: 'a', t: 'speler', x: 40, y: 32, k: 'blauw' }, { id: 'b', t: 'speler', x: 60, y: 32, k: 'blauw' },
        { id: 'bal', t: 'bal', x: 42.5, y: 33.5 },
        { id: 'r1', t: 'speler', x: 25, y: 20, l: '7' }, { id: 'r2', t: 'speler', x: 25, y: 44, l: '9' }, { id: 'r3', t: 'speler', x: 50, y: 56, l: '10' },
        { id: 'l1', t: 'loop', x: 27, y: 22, x2: 37, y2: 29 }, { id: 'l2', t: 'loop', x: 27, y: 42, x2: 37, y2: 35 }, { id: 'l3', t: 'loop', x: 50, y: 53, x2: 50, y2: 36 },
      ]),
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

  // Historiek voor de rapportage (fictief): 2 tot 6 weken geleden trainingen met aanwezigheden en gespeelde wedstrijden met fiche
  const toeval = (n: number) => {
    const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453
    return x - Math.floor(x)
  }
  let zaad = 1
  teamDefs.forEach(([cat, team], ti) => {
    const tId = teamId(team)
    const spelers = spelerTeams.filter((st) => st.TeamId === tId).map((st) => String(st.PersoonId))
    const dagen = trainingen.find((t) => t[0] === team)!
    for (let w = 2; w <= 6; w++) {
      for (const d of dagen[1]) {
        const tr = nieuw({ Title: `Training ${team}`, Soort: 'training', Datum: plusDagen(maandag, -7 * w + d), Start: dagen[2], Einde: dagen[3], TeamIds: tId, Locatie: dagen[4], Status: 'gepland', ReeksId: '', Door: door })
        activiteiten.push(tr)
        // een team vult niet elke keer de aanwezigheden in
        if (ti === 6 && w % 2 === 0) continue
        aanwezigheden.push(nieuw({
          Title: 'Aanwezigheden', ActiviteitId: tr.id,
          Statussen: JSON.stringify(Object.fromEntries(spelers.map((p, i) => {
            const r = toeval(zaad++ + i * 7)
            const kans = 0.06 + (i % 4) * 0.04 + ti * 0.01
            return [p, r < kans ? 'afwezig' : r < kans + 0.05 ? 'verontschuldigd' : r < kans + 0.08 ? 'geblesseerd' : 'aanwezig']
          }))),
        }))
      }
      const thuis = (ti + w) % 2 === 0
      const tegen = tegenstanders[(ti + w) % 4]
      const wed = nieuw({
        Title: thuis ? `${team} - ${tegen}` : `${tegen} - ${team}`, Soort: 'wedstrijd', Datum: plusDagen(maandag, -7 * w + 5), Start: `${String(9 + ti).padStart(2, '0')}:00`,
        Einde: `${String(10 + ti).padStart(2, '0')}:30`, TeamIds: tId, Locatie: thuis ? 'Terrein 1 (kunstgras)' : `Bij ${tegen}`, Tegenstander: tegen, ThuisUit: thuis ? 'thuis' : 'uit', Status: 'gepland', Door: door,
      })
      activiteiten.push(wed)
      if (team === 'U12 A' || (ti === 6 && w === 3)) continue // U12 A: enkel de fiche van vorige week; U17 A: een fiche niet ingevuld
      const opVeld = spelersOpVeld(cat)
      const duur = standaardDuur(cat)
      const selectie = spelers.filter((_, i) => (i + w) % 12 !== 0).slice(0, opVeld + 4)
      const basis = selectie.slice((w * 3) % 4, ((w * 3) % 4) + opVeld)
      const bank = selectie.filter((p) => !basis.includes(p))
      const wissels = bank.map((inId, i) => ({ minuut: Math.round(duur / 2) + i * 5, soort: 'wissel', persoonId: basis[basis.length - 1 - i], inId }))
      const voor = Math.floor(toeval(zaad++) * 4)
      const tegenScore = Math.floor(toeval(zaad++ * 31) * 4)
      wedstrijdfiches.push(nieuw({
        Title: wed.Title, ActiviteitId: wed.id, Selectie: JSON.stringify(selectie), Afwezig: '{}', Formatie: '',
        Opstelling: JSON.stringify(Object.fromEntries(basis.map((p, i) => [String(i + 1), p]))),
        Gebeurtenissen: JSON.stringify([...wissels, ...Array.from({ length: voor }, (_, i) => ({ minuut: 10 + i * 15, soort: 'doelpunt', persoonId: selectie[(i + w) % selectie.length] }))]),
        ScoreVoor: voor, ScoreTegen: tegenScore, Duur: duur,
      }))
    }
  })

  // Fictieve leerlijnen: "U8a U10i U13b" = aanleren vanaf U8, inoefenen vanaf U10, beheersen vanaf U13 (tot U19)
  const CODES = STANDAARD_LEEFTIJDEN.map((l) => l.code).filter((c) => Number(c.slice(1)) <= 19)
  const niveaus = (spec: string) => {
    const delen = spec.split(' ').map((x) => [x.slice(0, -1), x.slice(-1)] as const)
    const uit: Record<string, string> = {}
    for (const code of CODES) {
      const n = Number(code.slice(1))
      const geldig = delen.filter(([c]) => Number(c.slice(1)) <= n).at(-1)
      if (geldig) uit[code] = geldig[1]
    }
    return JSON.stringify(uit)
  }
  const leerdoelDefs: [string, string, string, string][] = [
    ['balbezit', 'Aanspeelbaar zijn: vrijlopen in de ruimte', 'U8a U10i U13b', 'Uit de schaduw van de tegenstander, op tijd en op de juiste afstand.'],
    ['balbezit', 'Open lichaamshouding bij de aanname', 'U9a U11i U13b', 'Aanname met de verste voet, zicht op het veld.'],
    ['balbezit', 'Breedte en diepte in de opbouw', 'U11a U13i U16b', ''],
    ['balbezit', 'Opbouw van achteruit, met de keeper', 'U12a U14i U16b', ''],
    ['balbezit', 'Derde man en kaatsen', 'U12a U13i U15b', ''],
    ['balverlies', 'Onmiddellijk druk zetten na balverlies', 'U10a U12i U14b', 'De dichtste speler valt aan, de rest sluit de ruimte.'],
    ['balverlies', 'Verdedigend duel 1 tegen 1', 'U8a U10i U12b', 'Afstand, lichaamshouding, niet springen.'],
    ['balverlies', 'Compact verdedigen als blok', 'U13a U14i U16b', ''],
    ['balverlies', 'Pressing op signaal', 'U14a U16i U17b', 'Terugspeelbal, slechte aanname, bal naar de zijlijn.'],
    ['omschakeling', 'Snel diep spelen na balwinst', 'U11a U13i U15b', ''],
    ['omschakeling', 'Na balverlies eerst de diepte afschermen', 'U12a U13i U15b', ''],
    ['techniek', 'Dribbelen met binnen- en buitenkant voet', 'U6a U8i U10b', ''],
    ['techniek', 'Korte pass met de binnenkant voet', 'U6a U8i U11b', ''],
    ['techniek', 'Lange bal en wissel van speelkant', 'U12a U13i U15b', ''],
    ['techniek', 'Afwerken: laag en in de hoek', 'U8a U10i U12b', ''],
    ['techniek', 'Kopspel', 'U12a U14i U16b', ''],
    ['fysiek', 'Coördinatie en loopschool', 'U6a U9i U11b', ''],
    ['fysiek', 'Snelheid en wendbaarheid', 'U10a U12i U14b', ''],
    ['fysiek', 'Kracht met eigen lichaamsgewicht', 'U14a U16i U18b', ''],
    ['mentaal', 'Communicatie: medespelers coachen', 'U10a U12i U14b', ''],
    ['mentaal', 'Omgaan met fouten en tegenslag', 'U8a U10i U13b', ''],
    ['keeper', 'Basishouding en vangtechniek', 'U8a U10i U12b', ''],
    ['keeper', 'Opbouw met de voet', 'U10a U12i U14b', ''],
  ]
  const leerdoelen = leerdoelDefs.map(([thema, titel, spec, oms], i) =>
    nieuw({ Title: titel, Thema: thema, Niveaus: niveaus(spec), Omschrijving: oms, Volgorde: i }),
  )
  const ldId = (titel: string) => leerdoelen.find((l) => l.Title === titel)!.id
  const P = (id: string, van: string, tot: string, titel: string, thema: string, doelen: string[], rust = false, notitie = '', inhoud: Record<string, string> = {}) => ({
    id, van, tot, titel, thema, leerdoelIds: doelen.map(ldId), notitie, rust, inhoud,
  })
  const jaarplannen = [
    nieuw({
      Title: 'U12 2026-2027', SeizoenId: seizoen.id, LeeftijdId: leeftijdId('U12'), Door: door,
      Periodes: JSON.stringify([
        P('p1', '2026-08-03', '2026-08-30', 'Voorbereiding: balgevoel en coördinatie', 'techniek', ['Dribbelen met binnen- en buitenkant voet', 'Korte pass met de binnenkant voet', 'Coördinatie en loopschool']),
        P('p2', '2026-08-31', '2026-09-27', 'Aanspeelbaar zijn', 'balbezit', ['Aanspeelbaar zijn: vrijlopen in de ruimte', 'Open lichaamshouding bij de aanname']),
        P('p3', '2026-09-28', '2026-10-25', 'Druk zetten na balverlies', 'balverlies', ['Onmiddellijk druk zetten na balverlies', 'Verdedigend duel 1 tegen 1']),
        P('p4', '2026-10-26', '2026-11-01', 'Herfstvakantie', '', [], true),
        P('p5', '2026-11-02', '2026-11-29', 'Omschakelen naar de aanval', 'omschakeling', ['Snel diep spelen na balwinst', 'Snelheid en wendbaarheid']),
        P('p6', '2026-11-30', '2026-12-20', 'Opbouw van achteruit', 'balbezit', ['Opbouw van achteruit, met de keeper', 'Breedte en diepte in de opbouw', 'Opbouw met de voet'], false, 'Elke training een positiespel met keeper.', {
          basics: 'Pass en aanname met de binnenkant voet over 10 tot 15 meter; aanname met de verste voet, open draaien.',
          teamtactics: 'Opbouw van achteruit met de keeper: centrale verdedigers gaan breed, flankspelers hoog en breed, middenvelder zakt tussen de lijnen.',
          fysiek: 'Wendbaarheid: korte sprints met richtingsverandering in de opwarming.',
          mentaal: 'Durven de bal vragen, ook na balverlies.',
        }),
        P('p7', '2026-12-21', '2027-01-03', 'Kerstvakantie', '', [], true),
        P('p8', '2027-01-04', '2027-01-31', 'Afwerken', 'techniek', ['Afwerken: laag en in de hoek', 'Derde man en kaatsen']),
        P('p9', '2027-02-01', '2027-02-28', 'Duels en communicatie', 'balverlies', ['Verdedigend duel 1 tegen 1', 'Communicatie: medespelers coachen']),
      ]),
      // Fictief weekplan (voorbeeld): het echte sportief jaarplan van de club komt via de Excel-import
      // week 1 = drie weken geleden, zodat deze week (week 4) in het voorbeeld valt
      Start: plusDagen(maandag, -21),
      Rustweken: JSON.stringify([plusDagen(maandag, 14)]),
      Weken: JSON.stringify([
        { nr: 1, blok: 1, velden: { teamfase: 'OPBOUW', situatie: 'Keeper heeft de bal na een terugspeelbal', teamtactics: 'Centrale verdedigers gaan breed', basics: 'Pass met binnenkant voet\nOpen aanname', cyclus: 'Voorbeeldcyclus A', mentaal: 'Durven de bal vragen' } },
        { nr: 2, blok: 1, velden: { teamfase: 'OPBOUW', situatie: 'Middenvelder krijgt de bal tussen de lijnen', teamtactics: 'Indraaien naar de vrije ruimte', basics: 'Aanname met de verste voet\nScannen voor de aanname' } },
        { nr: 3, blok: 1, velden: { teamfase: 'VERDEDIGEN', situatie: 'Tegenstander dribbelt op ons af', teamtactics: 'Remmend verdedigen', basics: 'Verdedigende houding\nDuel 1 tegen 1' } },
        { nr: 4, blok: 1, velden: { teamfase: 'OMSCHAKELING', situatie: 'Net na balverlies', teamtactics: 'Onmiddellijk druk op de bal', basics: 'Sprint na balverlies' } },
        { nr: 5, blok: 2, velden: { teamfase: 'AANVALLEN', situatie: 'Ruimte achter de verdediging', teamtactics: 'Diepteloop op het juiste moment', basics: 'Lange pass\nAfwerken in één tijd', cyclus: 'Voorbeeldcyclus B' } },
        { nr: 6, blok: 2, velden: { teamfase: 'AANVALLEN', situatie: 'Overtal op de flank', teamtactics: 'Kaatsen en doorlopen', basics: 'Korte combinatie\nVoorzet', notitie: 'Fictieve voorbeeldweek.' } },
        { nr: 7, blok: 2, velden: { teamfase: 'STILSTAANDE FASES', situatie: 'Hoekschop tegen', teamtactics: 'Zonedekking aan de eerste paal', basics: 'Koppen' } },
        { nr: 8, blok: 2, velden: { teamfase: 'VERDEDIGEN', situatie: 'Tegenstander bouwt op', teamtactics: 'Samen druk zetten op de flank', basics: 'Speelhoek afsluiten' } },
      ]),
      Doelen: JSON.stringify({
        fase: 'Voorbeeldfase', hoofddoel: 'Fictief hoofddoel voor de demo', accenten: ['Veel balcontacten', 'Samenwerken'],
        vakken: { technisch: ['Pass en aanname'], tactisch: ['Vrijlopen'], mentaal: ['Durf tonen'], fysiek: ['Coördinatie'] },
        trainingsopbouw: ['Opwarming', 'Tussenvormen', 'Wedstrijdvormen', 'Cooling down'],
        begrippen: [{ term: 'TT', uitleg: 'Teamtactics' }],
      }),
    }),
  ]

  // Evaluaties (fictief): standaardformulieren, gepubliceerde tussentijdse evaluaties van U12 A,
  // een winterevaluatie die wacht op goedkeuring en een concept van de assistent
  const evaluatieformulieren = standaardFormulieren().map((f) =>
    nieuw({ Title: f.naam, Leeftijden: f.leeftijden.join(','), Doelgroep: f.doelgroep, Schaal: JSON.stringify(f.schaal), Criteria: JSON.stringify(f.criteria), Actief: f.actief, Door: door }),
  )
  const formVeld = evaluatieformulieren[0]
  const formKeeper = evaluatieformulieren[2]
  const criteriaVan = (f: Item) => JSON.parse(String(f.Criteria)) as { id: string }[]
  const evaluatie = (spelerNr: number, periode: string, datum: string, status: string, van: string, plus = 0) => {
    const f = spelerNr === 0 ? formKeeper : formVeld
    const scores = Object.fromEntries(criteriaVan(f).map((c, k) => [c.id, Math.min(4, ((spelerNr * 7 + k * 5) % 3) + 2 + (k % 4 === 0 ? plus : 0))]))
    return nieuw({
      Title: periode, PersoonId: u12aSpelers[spelerNr], TeamId: teamId('U12 A'), FormulierId: f.id, Datum: datum, Scores: JSON.stringify(scores), Opmerkingen: '{}',
      Sterktes: spelerNr % 2 ? 'Durft de bal te vragen, goede inzet.' : 'Rustig aan de bal, ziet de vrije medespeler.',
      Werkpunten: spelerNr % 2 ? 'Aanname met de verste voet.' : 'Meer communiceren bij balverlies.',
      Status: status, Door: van, GoedgekeurdDoor: status === 'gepubliceerd' || status === 'goedgekeurd' ? door : '', Feedback: '',
    })
  }
  const evaluaties = [
    ...[0, 2, 3, 4, 5, 6].map((nr) => evaluatie(nr, 'Tussentijds oktober', '2026-10-20', 'gepubliceerd', 'trainer.u12a@racone.test')),
    evaluatie(2, 'Winterevaluatie', plusDagen(maandag, -3), 'ingediend', 'trainer.u12a@racone.test', 1),
    evaluatie(4, 'Winterevaluatie', plusDagen(maandag, -2), 'concept', 'assistent.u12a@racone.test', 1),
  ]

  // POP/PAP (fictief) voor drie spelers van U12 A
  const iopDoel = (id: string, titel: string, rubriek: string, status: string, deadline: string, acties: string, bron = '') => ({ id, titel, rubriek, toelichting: '', acties, deadline, status, bron })
  const iop = (spelerNr: number, doelen: object[], opvolging: object[], afspraken: string, besproken: string) =>
    nieuw({
      Title: 'POP/PAP 2026-2027', PersoonId: u12aSpelers[spelerNr], TeamId: teamId('U12 A'), SeizoenId: seizoen.id,
      Doelen: JSON.stringify(doelen), Opvolging: JSON.stringify(opvolging), Afspraken: afspraken, Besproken: besproken, Status: 'actief', Door: 'trainer.u12a@racone.test',
    })
  const iops = [
    iop(3, [
      iopDoel('d1', 'Aanname met de verste voet', 'techniek', 'loopt', plusDagen(maandag, 40), 'Elke training 5 minuten extra aannamevormen; thuis tegen de muur.', 'Tussentijds oktober: Balcontrole en aanname (2/4)'),
      iopDoel('d2', 'Meer communiceren bij balverlies', 'mentaal', 'open', plusDagen(maandag, -5), 'Rol als "coach" in de rondo; trainer geeft feedback na de wedstrijd.'),
      iopDoel('d3', 'Coördinatie: loopschool', 'fysiek', 'bereikt', '2026-11-15', 'Loopschool in de opwarming.'),
    ], [
      { id: 'o1', datum: '2026-10-25', door: 'trainer.u12a@racone.test', tekst: 'POP/PAP besproken met speler en ouders. Speler wil vooral aan de aanname werken.', doelId: '' },
      { id: 'o2', datum: plusDagen(maandag, -4), door: 'trainer.u12a@racone.test', tekst: 'Aanname gaat beter onder lage druk, onder hoge druk nog niet.', doelId: 'd1' },
    ], 'Speler oefent twee keer per week thuis 10 minuten tegen de muur. Ouders volgen op.', '2026-10-25'),
    iop(5, [
      iopDoel('d1', 'Kopspel', 'techniek', 'open', plusDagen(maandag, 60), 'Extra kopvormen na de training.'),
    ], [], '', ''),
    iop(0, [
      iopDoel('d1', 'Opbouw met de voet', 'keeper', 'loopt', plusDagen(maandag, 30), 'Keeperstraining: passing onder druk; meedoen in de rondo.'),
      iopDoel('d2', 'Uitkomen bij hoge ballen', 'keeper', 'open', plusDagen(maandag, 75), 'Keeperstrainer: elke week een blok hoge ballen.'),
    ], [{ id: 'o1', datum: plusDagen(maandag, -11), door: 'tvjo@racone.test', tekst: 'Durft al meer mee te voetballen in de opbouw.', doelId: 'd1' }], '', '2026-10-28'),
  ]

  // Performance (fictief): testcatalogus, twee testmomenten van U12 A en één van U12 B, en sessie-RPE van de laatste weken
  const tests = standaardTests().map((t) =>
    nieuw({ Title: t.naam, Categorie: t.categorie, Eenheid: t.eenheid, HogerBeter: t.hogerBeter, Pogingen: t.pogingen, Telt: t.telt, Decimalen: t.decimalen, Uitleg: t.uitleg, Actief: true }),
  )
  const testId = (naam: string) => tests.find((t) => t.Title === naam)!.id
  const r2 = (x: number) => Math.round(x * 100) / 100
  const meting = (i: number, beter: number): Record<string, number[]> => ({
    [testId('Sprint 10 m')]: [r2(2.08 + (i % 5) * 0.06 - beter * 0.05), r2(2.12 + (i % 5) * 0.06 - beter * 0.05)],
    [testId('Sprint 30 m')]: [r2(4.95 + (i % 6) * 0.11 - beter * 0.08), r2(5.0 + (i % 6) * 0.11 - beter * 0.08)],
    [testId('Verspringen uit stand')]: [148 + ((i * 7) % 35) + beter * 6, 152 + ((i * 7) % 35) + beter * 4, 145 + ((i * 7) % 35) + beter * 5],
    [testId('Slalom met bal')]: [r2(12.4 + (i % 4) * 0.45 - beter * 0.3), r2(12.6 + (i % 4) * 0.45 - beter * 0.3)],
    [testId('Intermitterende looptest')]: [760 + ((i * 97) % 520) + beter * 80],
  })
  const moment = (team: string, titel: string, datum: string, spelers: string[], beter: number, zonder: number[] = []) =>
    nieuw({
      Title: titel, Datum: datum, TeamId: teamId(team), Door: 'tvjo@racone.test', Notitie: '',
      TestIds: ['Sprint 10 m', 'Sprint 30 m', 'Verspringen uit stand', 'Slalom met bal', 'Intermitterende looptest'].map(testId).join(','),
      Resultaten: JSON.stringify(Object.fromEntries(spelers.map((p, i) => [p, meting(i, beter)]).filter((_, i) => !zonder.includes(i)))),
    })
  const u12bSpelers = spelerTeams.filter((st) => st.TeamId === teamId('U12 B')).map((st) => String(st.PersoonId))
  const testmomenten = [
    moment('U12 A', 'Testbatterij september', '2026-09-08', u12aSpelers, 0),
    moment('U12 A', 'Testbatterij november', '2026-11-17', u12aSpelers, 1, [1]),
    moment('U12 B', 'Testbatterij november', '2026-11-18', u12bSpelers, 0.5),
  ]
  // Sessie-RPE: vijf weken trainingen (2 per week) en wedstrijden; deze week een sprong voor één speler
  const belasting: Item[] = []
  for (let w = -5; w <= 0; w++)
    for (const [d, duur, soort] of [[1, 90, 'Training'], [3, 90, 'Training'], [5, 70, 'Wedstrijd']] as const) {
      const datum = plusDagen(maandag, w * 7 + d)
      if (datum >= vandaagIso) continue
      belasting.push(nieuw({
        Title: `${soort} U12 A`, TeamId: teamId('U12 A'), Datum: datum, Duur: duur, ActiviteitId: '', Door: 'trainer.u12a@racone.test',
        Waarden: JSON.stringify(Object.fromEntries(u12aSpelers.filter((_, i) => i !== 1).map((p, i) => [p, w === 0 && i === 4 ? 9 : 4 + ((i + d + w + 10) % 3)]))),
      }))
    }
  // Vandaag nog een selectietornooi voor die ene speler: zo is de sprong elke dag van de week zichtbaar, ook op maandag
  belasting.push(nieuw({
    Title: 'Provinciaal selectietornooi (fictief)', TeamId: teamId('U12 A'), Datum: vandaagIso, Duur: 240, ActiviteitId: '', Door: 'trainer.u12a@racone.test',
    Waarden: JSON.stringify({ [u12aSpelers.filter((_, i) => i !== 1)[4]]: 9 }),
  }))

  // Scouting en rekrutering (fictief): spelerfiches in elke fase, opdrachten, verslagen, testtrainingen en feedback
  const SCOUT = 'scout@racone.test'
  const TVJO = 'tvjo@racone.test'
  const HOOFDSCOUT = 'hoofdscout@racone.test'
  const KEEPERS = 'keepers@racone.test'
  const KRIS_T = 'trainer.u12a@racone.test'
  const JOKE_T = 'assistent.u12a@racone.test'
  const g = (dag: number, soort: string, tekst: string, door = TVJO) => ({ id: `g${dag}${soort}`, datum: plusDagen(vandaagIso, dag), soort, tekst, door })
  const extern = (naam: string, jaar: number, club: string, positie: string, voet: string, status: string, door: string, aangemaakt: string, notitie = '', fiche: Record<string, unknown> = {}) =>
    nieuw({
      Title: `${naam} (fictief)`, Geboortejaar: jaar, Club: club, Positie: positie, Voet: voet, Status: status, Notitie: notitie, Door: door, Aangemaakt: aangemaakt,
      Geslacht: 'jongen', Geboortedatum: '', Woonplaats: '', Niveau: '', Positie2: '', Bron: 'scout', DoelTeamId: '', ContactNaam: '', ContactRelatie: '', ContactTelefoon: '', ContactEmail: '', Toestemming: '',
      Fase: 'gespot', Stand: '', VolgendeActie: '', VolgendeDatum: '', Verantwoordelijke: door, Tijdlijn: '[]', Reden: '', PersoonId: '', Gewijzigd: aangemaakt,
      ...fiche,
      ...(fiche.Tijdlijn ? { Tijdlijn: JSON.stringify(fiche.Tijdlijn) } : {}),
    })
  const contact = (naam: string, relatie: string, tel: string, mail = '', dagen = -20) => ({ ContactNaam: naam, ContactRelatie: relatie, ContactTelefoon: tel, ContactEmail: mail, Toestemming: plusDagen(vandaagIso, dagen) })
  const scoutspelers = [
    extern('Lowie Bracke', 2014, 'FC Fictief', 'spits', 'links', 'prioriteit', SCOUT, '2026-09-20', 'Snel in de diepte, goede eerste aanname.', {
      Niveau: 'U13 provinciaal', DoelTeamId: teamId('U13 A'), Woonplaats: 'Fictiefdorp', ...contact('Moeder van Lowie (fictief)', 'moeder', '0470 00 00 01', 'ouder.lowie@voorbeeld.test', -30),
      Nationaliteit: 'Belg', Adres: 'Voorbeeldstraat 1 (fictief)', Postcode: '9999', Positie2: 'flankaanvaller',
      Parcours: JSON.stringify([
        { seizoen: '2026-2027', club: 'FC Fictief', competitie: 'U13 provinciaal', categorie: 'U13', trainer: 'Trainer A (fictief)', coordinator: 'Coördinator A (fictief)' },
        { seizoen: '2025-2026', club: 'VV Testdorp', competitie: 'U12 gewestelijk', categorie: 'U12', trainer: 'Trainer B (fictief)', coordinator: '' },
      ]),
      WedstrijdenElite: 0, WedstrijdenInterprov: 0, SelectiesNationaal: 0, SelectiesProvinciaal: 2,
      SchoolNaam: 'Voorbeeldschool (fictief)', SchoolGemeente: 'Fictiefdorp', Onderwijsvorm: 'lager onderwijs', Leerjaar: '6e leerjaar', Lengte: 152, Gewicht: 41, Vma: 14.5,
      Fase: 'testtraining', Stand: 'Drie testtrainingen achter de rug. Trainers positief, wacht op de beslissing van de TVJO (fictief).', VolgendeActie: 'Beslissen en ouders terugbellen', VolgendeDatum: plusDagen(vandaagIso, 2), Verantwoordelijke: TVJO,
      Tijdlijn: [g(-2, 'testtraining', 'Derde testtraining bij U13 A.'), g(-16, 'fase', 'Naar fase "Testtrainingen".'), g(-30, 'telefoon', 'Moeder gebeld: interesse in een testtraining. Toestemming om contactgegevens te bewaren.')],
    }),
    extern('Matteo Deprez', 2014, 'SK Voorbeeld', 'centrale middenvelder', 'rechts', 'interessant', SCOUT, '2026-10-04', '', {
      Niveau: 'U13 gewestelijk', Fase: 'op te bellen', Stand: 'Ouders nog niet bereikt; via de jeugdwerking van SK Voorbeeld om een nummer gevraagd (fictief).', VolgendeActie: 'Ouders bellen', VolgendeDatum: plusDagen(vandaagIso, -2), Verantwoordelijke: SCOUT,
      Tijdlijn: [g(-9, 'fase', 'Naar fase "Moet opgebeld worden".', SCOUT)],
    }),
    extern('Seppe Lagae', 2014, 'VV Testdorp', 'centrale verdediger', 'rechts', 'volgen', SCOUT, '2026-10-18'),
    extern('Wout Vanhee', 2013, 'FC Fictief', 'flankaanvaller', 'rechts', 'interessant', TVJO, '2026-09-12', '', {
      Niveau: 'U14 provinciaal', DoelTeamId: teamId('U14 A'), ...contact('Vader van Wout (fictief)', 'vader', '0470 00 00 02', '', -40), Fase: 'aanbod', Bron: 'trainer',
      Stand: 'Aanbod gedaan voor volgend seizoen in U15. Vader vraagt bedenktijd tot na de kerstvakantie (fictief).', VolgendeActie: 'Terugbellen na bedenktijd', VolgendeDatum: plusDagen(vandaagIso, 10), Verantwoordelijke: TVJO,
      Tijdlijn: [g(-5, 'fase', 'Naar fase "Aanbod gedaan".'), g(-8, 'gesprek', 'Kennismaking op de club met vader en speler.')],
    }),
    extern('Jasper Coucke', 2014, 'KSV Proefstad', 'doelman', 'rechts', 'volgen', TVJO, '2026-11-02', '', {
      ...contact('Moeder van Jasper (fictief)', 'moeder', '0470 00 00 04', '', -6), Fase: 'opgebeld', Stand: 'Wil graag komen testen, liefst op woensdag (fictief).', VolgendeActie: 'Testtrainingen plannen', VolgendeDatum: plusDagen(vandaagIso, 3), Verantwoordelijke: HOOFDSCOUT,
      Tijdlijn: [g(-6, 'telefoon', 'Opgebeld: moeder enthousiast.', HOOFDSCOUT)],
    }),
    extern('Arno Vervaet', 2015, 'VV Testdorp', 'doelman', 'rechts', 'interessant', KRIS_T, '2026-11-20', 'Tip van de trainer van U12 A.', {
      Bron: 'trainer', DoelTeamId: u12a, ...contact('Vader van Arno (fictief)', 'vader', '0470 00 00 05', 'vader.arno@voorbeeld.test', -14), Fase: 'testtraining', Verantwoordelijke: HOOFDSCOUT,
      Stand: 'Eerste keer bij de keeperstrainer was goed. Vandaag mee met de groep van U12 A (fictief).',
      Tijdlijn: [g(-7, 'testtraining', '1e testtraining bij de keeperstrainers.', HOOFDSCOUT), g(-14, 'telefoon', 'Opgebeld: vader akkoord voor testtrainingen.', HOOFDSCOUT)],
    }),
    extern('Nand Callens', 2015, 'SK Voorbeeld', 'flankaanvaller', 'links', 'volgen', HOOFDSCOUT, '2026-11-10', '', {
      DoelTeamId: u12a, ...contact('Moeder van Nand (fictief)', 'moeder', '0470 00 00 06', '', -12), Fase: 'testtraining', Verantwoordelijke: HOOFDSCOUT, Niveau: 'U12 provinciaal',
      Stand: 'Testtraining 1 gedaan, feedback van Kris ontbreekt nog (fictief).', Tijdlijn: [g(-3, 'testtraining', '1e testtraining bij U12 A.', HOOFDSCOUT)],
    }),
    extern('Robbe Pattyn', 2014, 'SK Voorbeeld', 'aanvallende middenvelder', 'rechts', 'prioriteit', TVJO, '2026-09-01', '', {
      DoelTeamId: teamId('U13 A'), ...contact('Moeder van Robbe (fictief)', 'moeder', '0470 00 00 03', '', -60), Fase: 'akkoord', Geboortedatum: '2014-03-08',
      Stand: 'Akkoord: sluit aan vanaf het volgende seizoen (fictief).', Tijdlijn: [g(-4, 'fase', 'Naar fase "Akkoord".')],
    }),
    extern('Mil Ryckaert', 2014, 'SK Voorbeeld', 'spits', 'rechts', 'niet weerhouden', SCOUT, '2026-03-14', '', { Fase: 'gestopt', Reden: 'Niveau onvoldoende na de testtrainingen.' }),
    extern('Ferre Vandaele', 2012, 'VV Testdorp', 'flankverdediger', 'links', 'volgen', TVJO, '2024-10-05'),
  ]
  const ext = (naam: string) => scoutspelers.find((x) => String(x.Title).startsWith(naam))!.id
  const scoutopdrachten = [
    nieuw({ Title: 'FC Fictief U13 - SK Voorbeeld U13', Datum: plusDagen(maandag, -9), Plaats: 'Sportpark Fictief', Leeftijd: 'U13', Scout: SCOUT, SpelerIds: [ext('Lowie'), ext('Matteo')].join(','), Uitleg: 'Vooral de spits en de nummer 8 van SK Voorbeeld.', Status: 'uitgevoerd', Door: TVJO }),
    nieuw({ Title: 'VV Testdorp U13 - KSV Proefstad U13', Datum: plusDagen(maandag, 5), Plaats: 'Terrein Testdorp', Leeftijd: 'U13', Scout: SCOUT, SpelerIds: [ext('Seppe')].join(','), Uitleg: 'Centrale verdediger opnieuw bekijken: duelkracht en opbouw.', Status: 'open', Door: TVJO }),
    nieuw({ Title: 'Tornooi Proefstad U14', Datum: plusDagen(maandag, 12), Plaats: 'Proefstad', Leeftijd: 'U14', Scout: TVJO, SpelerIds: [ext('Wout')].join(','), Uitleg: '', Status: 'open', Door: TVJO }),
  ]
  const verslag = (speler: string, datum: string, context: string, scores: Record<string, number>, advies: string, door: string, sterktes = '', werkpunten = '', opdracht = '') =>
    nieuw({ Title: context, SpelerId: ext(speler), OpdrachtId: opdracht, Datum: datum, Context: context, Scores: JSON.stringify(scores), Sterktes: sterktes, Werkpunten: werkpunten, Advies: advies, Door: door })
  const scoutverslagen = [
    verslag('Lowie', '2026-09-20', 'Competitie FC Fictief U13', { techniek: 3, inzicht: 3, fysiek: 3, mentaal: 2 }, 'opvolgen', SCOUT, 'Diepgang, afwerking met links.', 'Laat het hoofd hangen na balverlies.'),
    verslag('Lowie', plusDagen(maandag, -9), 'FC Fictief U13 - SK Voorbeeld U13', { techniek: 4, inzicht: 3, fysiek: 3, mentaal: 3 }, 'uitnodigen voor testtraining', SCOUT, 'Twee doelpunten, sterke eerste aanname.', 'Weinig mee verdedigen.', scoutopdrachten[0].id),
    verslag('Lowie', '2026-10-25', 'Tornooi Testdorp', { techniek: 3, inzicht: 4, fysiek: 3, mentaal: 3 }, 'uitnodigen voor testtraining', TVJO, 'Slimme loopacties.'),
    verslag('Matteo', plusDagen(maandag, -9), 'FC Fictief U13 - SK Voorbeeld U13', { techniek: 3, inzicht: 3, fysiek: 2, mentaal: 3 }, 'opvolgen', SCOUT, 'Rustig aan de bal, draait goed in.', 'Fysiek nog licht.', scoutopdrachten[0].id),
    verslag('Seppe', '2026-10-18', 'Competitie VV Testdorp U13', { techniek: 2, inzicht: 3, fysiek: 3, mentaal: 3 }, 'opnieuw bekijken', SCOUT, 'Goede positie.', 'Opbouw onder druk.'),
    verslag('Wout', '2026-09-12', 'Competitie FC Fictief U14', { techniek: 3, inzicht: 2, fysiek: 4, mentaal: 3 }, 'opvolgen', TVJO, 'Explosief, 1 tegen 1.'),
    verslag('Mil', '2026-03-14', 'Competitie SK Voorbeeld U13', { techniek: 2, inzicht: 2, fysiek: 2, mentaal: 2 }, 'niet weerhouden', SCOUT),
  ]
  // Testtrainingen in de map Gegevens: enkel naam, geboortejaar, positie en club
  const spItem = (naam: string) => scoutspelers.find((x) => String(x.Title).startsWith(naam))!
  const test = (speler: string, soort: string, dag: number, team: string, trainers: string[], status = 'gepland') => {
    const sp = spItem(speler)
    return nieuw({
      Title: sp.Title, SpelerId: sp.id, Geboortejaar: sp.Geboortejaar, Positie: sp.Positie, Club: sp.Club, Soort: soort, Datum: plusDagen(vandaagIso, dag), Start: '18:00',
      TeamId: team ? teamId(team) : '', ActiviteitId: '', Plaats: soort === 'keepers' ? 'Terrein 2 (keeperstraining)' : 'Terrein 1 (kunstgras)', Trainers: trainers.join(','), Status: status, Notitie: '', Door: HOOFDSCOUT,
    })
  }
  const testtrainingen = [
    test('Lowie', 'groep', -16, 'U13 A', [TVJO], 'gedaan'),
    test('Lowie', 'groep', -9, 'U13 A', [TVJO], 'gedaan'),
    test('Lowie', 'groep', -2, 'U13 A', [TVJO], 'gedaan'),
    test('Arno', 'keepers', -7, '', [KEEPERS], 'gedaan'),
    test('Arno', 'groep', 0, 'U12 A', [KRIS_T, JOKE_T]),
    test('Nand', 'groep', -3, 'U12 A', [KRIS_T, JOKE_T], 'gedaan'),
    test('Nand', 'groep', 2, 'U12 A', [KRIS_T, JOKE_T]),
  ]
  const fb = (t: Item, door: string, scores: Record<string, number>, advies: string, sterktes: string, werkpunten = '', opmerking = '') =>
    nieuw({ Title: t.Title, TestId: t.id, SpelerId: t.SpelerId, Door: door, Op: `${plusDagen(String(t.Datum), 0)}T20:15`, Scores: JSON.stringify(scores), Advies: advies, Sterktes: sterktes, Werkpunten: werkpunten, Opmerking: opmerking })
  const testfeedback = [
    fb(testtrainingen[0], TVJO, { techniek: 3, inzicht: 3, fysiek: 3, mentaal: 3 }, 'aanraden', 'Past meteen in de groep (fictief).'),
    fb(testtrainingen[1], TVJO, { techniek: 4, inzicht: 3, fysiek: 3, mentaal: 3 }, 'aanraden', 'Scoort makkelijk in de partijvormen (fictief).', 'Meer mee verdedigen.'),
    fb(testtrainingen[2], TVJO, { techniek: 3, inzicht: 4, fysiek: 3, mentaal: 3 }, 'aanraden', 'Slimme loopacties (fictief).'),
    fb(testtrainingen[3], KEEPERS, { techniek: 3, inzicht: 3, fysiek: 2, mentaal: 4 }, 'aanraden', 'Goede handen, durft uit te komen (fictief).', 'Voetenwerk.'),
    fb(testtrainingen[5], JOKE_T, { techniek: 3, inzicht: 2, fysiek: 3, mentaal: 3 }, 'twijfel', 'Snel en direct (fictief).', 'Keuzes in de laatste fase.', 'Wat stil in de groep.'),
  ]

  // Vertrekkende spelers (fictief): de pijplijn voor eigen spelers die (misschien) vertrekken
  const rekruteringsstappen = standaardStappen().map((x) => nieuw({ Title: x.naam, Volgorde: x.volgorde, Richting: x.richting, Soort: x.soort, Akkoord: x.akkoord }))
  const stapId = (naam: string, richting = 'uitgaand') => rekruteringsstappen.find((x) => x.Title === naam && x.Richting === richting)!.id
  const dossier = (v: Record<string, unknown>) =>
    nieuw({
      Richting: 'uitgaand', ScoutSpelerId: '', PersoonId: '', Doelseizoen: '2027-2028', Verantwoordelijke: TVJO, ContactNaam: '', ContactTelefoon: '', ContactEmail: '', Toestemming: '',
      Akkoord: '', AkkoordDoor: '', Acties: '[]', VolgendeActie: '', VolgendeDatum: '', Reden: '', Door: TVJO, Gewijzigd: plusDagen(maandag, -10), ...v,
    })
  const actie = (dag: number, soort: string, tekst: string, door = TVJO) => ({ id: `a${dag}${soort}`, datum: plusDagen(maandag, dag), soort, tekst, door })
  const vertrekker = personen.find((p) => p.id === u12bSpelers[3])!
  const oudVertrek = personen.find((p) => p.id === u12bSpelers[5])!
  const rekrutering = [
    dossier({ Title: `${vertrekker.Voornaam} ${vertrekker.Achternaam}`, PersoonId: vertrekker.id, Club: 'SK Voorbeeld', Leeftijd: 'U12', StapId: stapId('Melding vertrek'),
      Reden: 'Wil dichter bij huis spelen.',
      Acties: JSON.stringify([actie(-6, 'gesprek', 'Ouders melden dat hij volgend seizoen wil vertrekken.', TVJO)]), VolgendeActie: 'Gesprek met speler en ouders', VolgendeDatum: plusDagen(vandaagIso, 4) }),
    dossier({ Title: `${oudVertrek.Voornaam} ${oudVertrek.Achternaam}`, PersoonId: oudVertrek.id, Club: 'VV Testdorp', Leeftijd: 'U12', StapId: stapId('Vertrokken'), Doelseizoen: '2025-2026',
      Reden: 'Verhuisd.', Gewijzigd: '2025-09-15' }),
  ]

  // Medisch (fictief): één speler in behandeling, één beperkt (aangepaste groepstraining) en enkele afgesloten registraties voor de cijfers
  const beperktSpeler = u12aSpelers[6]
  const ander = (team: string, i: number) => spelerTeams.filter((st) => st.TeamId === teamId(team)).map((st) => String(st.PersoonId))[i]
  const medisch = (v: Record<string, unknown>) => nieuw({ Soort: 'blessure', Context: 'training', Hersteld: '', Notities: '[]', Documenten: '[]', Beperking: '', ...v })
  const blessures = [
    medisch({ Title: 'Verstuikte enkel (fictief)', PersoonId: geblesseerd, Start: '2026-11-28', VerwachtHerstel: herstel, Status: 'geblesseerd', Fase: 1, Context: 'wedstrijd', Lichaamsdeel: 'enkel',
      Fasen: JSON.stringify([{ fase: 0, datum: '2026-11-28', door: 'medisch@racone.test' }, { fase: 1, datum: '2026-12-02', door: 'medisch@racone.test' }]),
      Notities: JSON.stringify([{ id: 'n1', datum: '2026-12-02', door: 'medisch@racone.test', tekst: 'Zwelling afgenomen; start oefeningen voor stabiliteit.' }]) }),
    medisch({ Title: 'Kneuzing bovenbeen (fictief)', PersoonId: beperktSpeler, Start: plusDagen(vandaagIso, -12), VerwachtHerstel: plusDagen(vandaagIso, 7), Status: 'beperkt', Fase: 3, Context: 'training', Lichaamsdeel: 'bovenbeen',
      Beperking: 'Geen duels, geen sprints', Fasen: JSON.stringify([{ fase: 0, datum: plusDagen(vandaagIso, -12), door: 'medisch@racone.test' }, { fase: 3, datum: plusDagen(vandaagIso, -2), door: 'medisch@racone.test' }]) }),
    medisch({ Title: 'Overbelasting knie (fictief)', PersoonId: ander('U13 A', 2), Start: '2026-09-15', VerwachtHerstel: '2026-10-05', Status: 'hersteld', Fase: 5, Hersteld: '2026-10-02', Soort: 'overbelasting', Lichaamsdeel: 'knie', Fasen: '[]' }),
    medisch({ Title: 'Griep (fictief)', PersoonId: ander('U12 B', 4), Start: '2026-10-20', VerwachtHerstel: '2026-10-27', Status: 'hersteld', Fase: 5, Hersteld: '2026-10-26', Soort: 'ziekte', Context: 'buiten de club', Lichaamsdeel: 'andere', Fasen: '[]' }),
    medisch({ Title: 'Verstuikte enkel (fictief)', PersoonId: ander('U14 A', 5), Start: '2026-09-27', VerwachtHerstel: '2026-10-20', Status: 'hersteld', Fase: 5, Hersteld: '2026-10-22', Context: 'wedstrijd', Lichaamsdeel: 'enkel', Fasen: '[]' }),
  ]

  // Video (fictief): VEO-opname van de gespeelde wedstrijd van U12 A met enkele gemarkeerde momenten.
  // De link is een voorbeeld; in het echt plakt de staf de link uit VEO.
  const mom = (id: string, tijd: number, tag: string, spelers: string[], notitie: string, bron = '') => ({ id, tijd, tag, spelers, notitie, clip: '', bron, door: 'trainer.u12a@racone.test' })
  const video = [
    nieuw({
      Title: gespeeld.Title, ActiviteitId: gespeeld.id, TeamId: u12a, Datum: gespeeld.Datum, Url: 'https://app.veo.co/matches/voorbeeld-fictief', Aftrap: 95, TweedeHelft: 2280, Door: 'trainer.u12a@racone.test',
      Momenten: JSON.stringify([
        mom('m1', 95 + 6 * 60 + 40, 'pressing', [u12[7], u12[8]], 'Goed samen druk zetten op de centrale verdediger.'),
        mom('m2', 95 + 11 * 60 + 10, 'doelpunt', [u12[7], u12[5]], 'Doelpunt (minuut 12)', 'fiche:0'),
        mom('m3', 2280 + 3 * 60 + 25, 'balverlies', [u12[4]], 'Bal verloren in de opbouw; daarna niet snel genoeg omgeschakeld.'),
        mom('m4', 2280 + 9 * 60 + 5, 'opbouw', [u12[0], u12[4], u12[5]], 'Mooie opbouw van achteruit via de keeper.'),
      ]),
    }),
  ]

  // Communicatie (fictief): mededelingen voor de staf met enkele leesbevestigingen
  const doel = (v: { teams?: string[]; rollen?: string[] }) => JSON.stringify({ iedereen: !v.teams && !v.rollen, teams: v.teams ?? [], rollen: v.rollen ?? [] })
  const mededeling = (v: Record<string, unknown>) => nieuw({ Belangrijk: false, Vastgepind: false, Tot: '', Versie: 1, Doelgroep: doel({}), ...v })
  const mededelingen = [
    mededeling({ Title: 'Afspraken terreingebruik', Datum: plusDagen(vandaagIso, -10), Door: 'clubadmin@racone.test', Vastgepind: true,
      Tekst: 'Terrein 1 (kunstgras) is op maandag en woensdag na 20 uur voorbehouden voor U16 en U17.\nLaat de doelen na de training op de vaste plaats en meld schade aan het secretariaat.\n\n(fictieve mededeling)' }),
    mededeling({ Title: 'Evaluaties eerste seizoenshelft', Datum: plusDagen(vandaagIso, -3), Door: TVJO, Belangrijk: true, Doelgroep: doel({ rollen: ['hoofdtrainer', 'assistent_trainer', 'keeperstrainer'] }),
      Tekst: 'Vul de evaluaties van de eerste seizoenshelft in voor 20 december. Bespreek ze daarna met de speler en de ouders.\n\n(fictieve mededeling)' }),
    mededeling({ Title: 'Vervoer tornooi zaterdag', Datum: plusDagen(vandaagIso, -1), Door: 'trainer.u12a@racone.test', Doelgroep: doel({ teams: [u12a] }),
      Tekst: 'Vertrek om 8.30 uur aan de kantine. Piet regelt de auto\'s.\n\n(fictieve mededeling)' }),
    mededeling({ Title: 'Kerstdrink jeugdwerking', Datum: plusDagen(vandaagIso, -20), Door: 'clubadmin@racone.test', Tot: plusDagen(vandaagIso, -2),
      Tekst: 'Alle stafleden zijn welkom op de kerstdrink in de kantine.\n\n(fictieve mededeling)' }),
  ]
  const gelezen = [
    nieuw({ Title: 'assistent.u12a@racone.test', MededelingId: mededelingen[1].id, Email: 'assistent.u12a@racone.test', Versie: 1, Op: plusDagen(vandaagIso, -2) }),
    nieuw({ Title: 'afgevaardigde.u12a@racone.test', MededelingId: mededelingen[2].id, Email: 'afgevaardigde.u12a@racone.test', Versie: 1, Op: plusDagen(vandaagIso, -1) }),
    nieuw({ Title: 'trainer.u12a@racone.test', MededelingId: mededelingen[0].id, Email: 'trainer.u12a@racone.test', Versie: 1, Op: plusDagen(vandaagIso, -9) }),
  ]

  // Formulieren en enquêtes (fictief): een open bevraging van de trainers, een doorlopende incidentmelding en een gesloten enquête
  const sjabloon = (titel: string) => vanSjabloon(SJABLONEN.find((x) => x.titel === titel)!)
  const bevraging = sjabloon('Bevraging trainers (seizoenshelft)')
  const incident = sjabloon('Incidentmelding')
  const beschikbaar = sjabloon('Beschikbaarheid staf')
  const formulier = (b: ReturnType<typeof sjabloon>, v: Record<string, unknown>) =>
    nieuw({ Title: b.titel, Uitleg: b.uitleg, Soort: b.soort, Vragen: JSON.stringify(b.vragen), Doelgroep: doel({}), Tot: '', ...v })
  const formulieren = [
    formulier(bevraging, { Status: 'open', Door: TVJO, Tot: plusDagen(vandaagIso, 10), Doelgroep: doel({ rollen: ['hoofdtrainer', 'assistent_trainer', 'keeperstrainer'] }) }),
    formulier(incident, { Status: 'open', Door: 'clubadmin@racone.test' }),
    formulier({ ...beschikbaar, titel: 'Beschikbaarheid jeugdtornooi (fictief)' }, { Status: 'gesloten', Door: TVJO, Tot: plusDagen(vandaagIso, -5) }),
  ]
  const inzending = (f: Item, email: string, dagen: number, antwoorden: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
    nieuw({ Title: email, FormulierId: f.id, Email: email, Ingediend: `${plusDagen(vandaagIso, dagen)}T19:30:00.000Z`, Antwoorden: JSON.stringify(antwoorden), Status: 'nieuw', ...extra })
  const inzendingen = [
    inzending(formulieren[0], 'assistent.u12a@racone.test', -1, { v1: '4', v2: '3', v3: ['opbouw', 'omgaan met ouders'], v4: 'Meer ballen per groep (fictief antwoord).' }),
    inzending(formulieren[1], 'afgevaardigde.u12a@racone.test', -2, { v1: plusDagen(vandaagIso, -2), v2: 'schade', v3: 'Terrein 2', v4: 'Net aan het doel bij terrein 2 is gescheurd (fictief).' }),
    inzending(formulieren[2], 'trainer.u12a@racone.test', -12, { v1: 'ja', v2: 'voormiddag' }),
    inzending(formulieren[2], 'assistent.u12a@racone.test', -11, { v1: 'nee', v3: 'Familiefeest (fictief).' }),
  ]

  // Infrastructuur en materiaal (fictief)
  const MO = 'materiaal@racone.test'
  const mat = (naam: string, categorie: string, aantal: number, minimum: number, locatie: string) => nieuw({ Title: naam, Categorie: categorie, Aantal: aantal, Minimum: minimum, Locatie: locatie, Notitie: '' })
  const materiaal = [
    mat('Ballen maat 4', 'ballen', 40, 15, 'Materiaalkot 1'),
    mat('Ballen maat 5', 'ballen', 30, 10, 'Materiaalkot 1'),
    mat('Hesjes geel', 'hesjes', 24, 0, 'Materiaalkot 2'),
    mat('Kleine doeltjes', 'doelen', 8, 4, 'Terrein 3'),
    mat('Kegels (set van 20)', 'kegels en markeerders', 6, 2, 'Materiaalkot 2'),
    mat('EHBO-koffer', 'EHBO', 4, 3, 'Kantine'),
  ]
  const u12b = teams.find((t) => t.Title === 'U12 B')!.id
  const materiaalUitleningen = [
    nieuw({ Title: 'Ballen maat 4', MateriaalId: materiaal[0].id, TeamId: u12a, Aan: '', Aantal: 15, Van: plusDagen(vandaagIso, -90), TerugOp: '', Terug: 0, Notitie: 'seizoensmateriaal', Door: MO }),
    nieuw({ Title: 'Ballen maat 4', MateriaalId: materiaal[0].id, TeamId: u12b, Aan: '', Aantal: 12, Van: plusDagen(vandaagIso, -90), TerugOp: '', Terug: 0, Notitie: 'seizoensmateriaal', Door: MO }),
    nieuw({ Title: 'EHBO-koffer', MateriaalId: materiaal[5].id, TeamId: u12a, Aan: '', Aantal: 1, Van: plusDagen(vandaagIso, -90), TerugOp: '', Terug: 0, Notitie: '', Door: MO }),
    nieuw({ Title: 'Hesjes geel', MateriaalId: materiaal[2].id, TeamId: '', Aan: 'Herfstkamp (fictief)', Aantal: 12, Van: plusDagen(vandaagIso, -40), TerugOp: plusDagen(vandaagIso, -35), Terug: 12, Notitie: '', Door: MO }),
  ]
  const defecten = [
    nieuw({ Title: 'Lamp van mast 3 brandt niet', Plaats: 'verlichting', Locatie: 'Terrein 1', Omschrijving: 'Een kwart van het veld blijft donker (fictief).', Dringend: true, Status: 'open', Melder: 'trainer.u12a@racone.test', Gemeld: plusDagen(vandaagIso, -2), Opgelost: '', Oplossing: '' }),
    nieuw({ Title: 'Douchekop lekt', Plaats: 'kleedkamer', Locatie: 'Kleedkamer 4', Omschrijving: '', Dringend: false, Status: 'in behandeling', Melder: 'afgevaardigde.u12a@racone.test', Gemeld: plusDagen(vandaagIso, -9), Opgelost: '', Oplossing: '' }),
    nieuw({ Title: 'Net klein doeltje gescheurd', Plaats: 'materiaal', Locatie: 'Kleine doeltjes', Omschrijving: '', Dringend: false, Status: 'opgelost', Melder: 'assistent.u12a@racone.test', Gemeld: plusDagen(vandaagIso, -30), Opgelost: plusDagen(vandaagIso, -25), Oplossing: 'Nieuw net gespannen (fictief).' }),
  ]
  const materiaalAanvragen = [
    nieuw({ Title: 'Kegels (set van 20)', MateriaalId: materiaal[4].id, Aantal: 1, TeamId: u12a, Reden: 'Extra set voor de afwerkingsoefeningen (fictief).', Tegen: plusDagen(vandaagIso, 10), Status: 'aangevraagd', Aanvrager: 'trainer.u12a@racone.test', Datum: plusDagen(vandaagIso, -1), Antwoord: '' }),
    nieuw({ Title: 'Agility-ladders', MateriaalId: '', Aantal: 2, TeamId: u12a, Reden: '', Tegen: '', Status: 'goedgekeurd', Aanvrager: 'assistent.u12a@racone.test', Datum: plusDagen(vandaagIso, -14), Antwoord: 'Besteld (fictief).' }),
  ]
  const ond = (titel: string, locatie: string, om: number, eenheid: string, volgende: string, notitie = '') =>
    nieuw({ Title: titel, Locatie: locatie, Om: om, Eenheid: eenheid, Volgende: volgende, Verantwoordelijke: MO, Notitie: notitie, Historiek: JSON.stringify([{ datum: plusDagen(volgende, -30), door: MO, opmerking: '' }]) })
  const onderhoud = [
    ond('AED controleren', 'Kantine', 1, 'maanden', plusDagen(vandaagIso, -3), 'Lampje groen, elektroden niet vervallen'),
    ond('Doelen en verankering nakijken', 'Alle terreinen', 3, 'maanden', plusDagen(vandaagIso, 9)),
    ond('Brandblussers keuren', 'Gebouw', 12, 'maanden', plusDagen(vandaagIso, 120), 'Door een erkende firma'),
  ]

  // Trainersontwikkeling (fictief): voorbeeldlijsten, diploma's, bijscholing en twee bezoeken
  const KRIS = 'trainer.u12a@racone.test'
  const JOKE = 'assistent.u12a@racone.test'
  const keuze = (soort: string, naam: string, volgorde: number, omschrijving = '') => nieuw({ Title: naam, Soort: soort, Omschrijving: omschrijving, Actief: true, Volgorde: volgorde })
  const trainerKeuzes = [
    keuze('diploma', 'Trainersdiploma niveau 1 (voorbeeld)', 1),
    keuze('diploma', 'Trainersdiploma niveau 2 (voorbeeld)', 2),
    keuze('diploma', 'Keeperstrainer (voorbeeld)', 3),
    keuze('diploma', 'EHBO-attest (voorbeeld)', 4),
    keuze('aandachtspunt', 'Organisatie en opbouw van de training', 1, 'Materiaal klaar, vlotte overgangen, weinig wachttijd'),
    keuze('aandachtspunt', 'Coaching en feedback', 2, 'Kort, positief en gericht op het thema van de training'),
    keuze('aandachtspunt', 'Intensiteit en balcontacten', 3),
    keuze('aandachtspunt', 'Omgang met de groep', 4),
  ]
  const [, niv2, , ehbo, p1, p2, p3] = trainerKeuzes
  const trainerDiplomas = [
    nieuw({ Title: niv2.Title, Trainer: KRIS, DiplomaId: niv2.id, Behaald: plusDagen(vandaagIso, -400), GeldigTot: '', Notitie: '', Door: TVJO }),
    nieuw({ Title: ehbo.Title, Trainer: KRIS, DiplomaId: ehbo.id, Behaald: plusDagen(vandaagIso, -1050), GeldigTot: plusDagen(vandaagIso, 40), Notitie: '', Door: KRIS }),
  ]
  const trainerBijscholingen = [
    nieuw({ Title: 'Workshop positiespel (fictief)', Trainer: KRIS, Datum: plusDagen(vandaagIso, -30), Uren: 3, Organisator: 'Club (fictief)', Notitie: '', Door: KRIS }),
  ]
  const trainingsbezoeken = [
    nieuw({
      Title: 'Bezoek', Trainer: KRIS, Bezoeker: TVJO, Datum: plusDagen(vandaagIso, -20), TeamId: u12a, Gedeeld: true, Reactie: '', ReactieOp: '',
      Punten: JSON.stringify([
        { puntId: p1.id, beoordeling: 'sterk', feedback: 'Alles stond klaar bij aankomst, korte uitleg per oefening (fictief).' },
        { puntId: p2.id, beoordeling: 'in orde', feedback: '' },
        { puntId: p3.id, beoordeling: 'werkpunt', feedback: 'Te lang wachten in de rij bij de afwerking: maak twee groepen (fictief).' },
      ]),
      Algemeen: 'Goede training met een duidelijk thema (fictief).',
    }),
    nieuw({ Title: 'Bezoek', Trainer: JOKE, Bezoeker: TVJO, Datum: plusDagen(vandaagIso, -3), TeamId: u12a, Gedeeld: false, Reactie: '', ReactieOp: '', Punten: '[]', Algemeen: 'Nog aan te vullen (fictief).' }),
  ]

  // Evenementen (fictief): een komend jeugdtornooi met draaiboek, een kerstreceptie in concept en een afgelopen eetfestijn
  const LIEN = 'clubadmin@racone.test'
  const evenement = (v: Record<string, unknown>) => nieuw({ Einddatum: '', Start: '', Einde: '', Locatie: '', Omschrijving: '', ActiviteitId: '', Door: v.Organisator, ...v })
  const tornooiDatum = plusDagen(vandaagIso, 26)
  const evenementen = [
    evenement({ Title: 'Jeugdtornooi U10-U13 (fictief)', Soort: 'tornooi', Datum: tornooiDatum, Start: '09:00', Einde: '18:00', Locatie: 'Terrein 1 en 2', Status: 'gepland', Organisator: LIEN,
      Omschrijving: 'Jaarlijks tornooi met 16 ploegen (fictief voorbeeld).' }),
    evenement({ Title: 'Kerstreceptie staf (fictief)', Soort: 'feest', Datum: plusDagen(vandaagIso, 12), Start: '19:30', Einde: '22:30', Locatie: 'Kantine', Status: 'concept', Organisator: TVJO }),
    evenement({ Title: 'Eetfestijn najaar (fictief)', Soort: 'eetfestijn', Datum: plusDagen(vandaagIso, -40), Einddatum: plusDagen(vandaagIso, -39), Locatie: 'Kantine', Status: 'afgelopen', Organisator: LIEN }),
  ]
  const toewijzing: Record<string, [string, string]> = {
    'Datum en terreinen vastleggen': [LIEN, 'klaar'],
    'Ploegen uitnodigen': [LIEN, 'bezig'],
    'Speelschema opmaken': ['trainer.u12a@racone.test', 'bezig'],
    'Onthaal van de ploegen': ['afgevaardigde.u12a@racone.test', 'open'],
  }
  const evenementTaken = [
    ...takenVanSjabloon('tornooi', tornooiDatum, plusDagen(vandaagIso, -70)).map((t) => {
      const [wie, status] = toewijzing[t.titel] ?? ['', 'open']
      // de uitnodiging liep al een week te laat
      const deadline = t.titel === 'Ploegen uitnodigen' ? plusDagen(vandaagIso, -7) : t.titel === 'Datum en terreinen vastleggen' ? plusDagen(vandaagIso, -60) : t.deadline
      return nieuw({ Title: t.titel, EvenementId: evenementen[0].id, Fase: t.fase, Deadline: deadline, Verantwoordelijke: wie, Status: status, Notitie: '' })
    }),
    ...takenVanSjabloon('feest', plusDagen(vandaagIso, 12), plusDagen(vandaagIso, -50)).map((t, i) =>
      nieuw({ Title: t.titel, EvenementId: evenementen[1].id, Fase: t.fase, Deadline: t.deadline, Verantwoordelijke: i === 0 ? TVJO : '', Status: i === 0 ? 'klaar' : 'open', Notitie: '' }),
    ),
    ...takenVanSjabloon('eetfestijn', plusDagen(vandaagIso, -40), plusDagen(vandaagIso, -140)).map((t) =>
      nieuw({ Title: t.titel, EvenementId: evenementen[2].id, Fase: t.fase, Deadline: t.deadline, Verantwoordelijke: LIEN, Status: 'klaar', Notitie: '' }),
    ),
  ]

  // Tekentool (fictief): twee gedeelde tekeningen van de TVJO en een persoonlijke van de trainer van U12 A
  const tekening = (v: Record<string, unknown>) => nieuw({ Omschrijving: '', Gedeeld: true, Door: TVJO, ...v })
  const tekeningen = [
    tekening({
      Title: 'Hoekschop verdedigen zonaal (fictief)', Soort: 'standaardsituatie', Gewijzigd: `${plusDagen(vandaagIso, -6)}T18:00:00.000Z`,
      Omschrijving: 'Vier spelers in zone op de lijn van de doelgebiedlijn, één speler aan de eerste paal.\nDe keeper roept wanneer hij komt.',
      Schets: A('half', [
        { id: 'z', t: 'zone', x: 36, y: 6, x2: 64, y2: 13, k: 'blauw', l: 'zone' },
        { id: 'k', t: 'keeper', x: 50, y: 3, l: '1', r: 180 },
        { id: 'd1', t: 'speler', x: 40, y: 10, k: 'blauw', l: '4' }, { id: 'd2', t: 'speler', x: 46, y: 10, k: 'blauw', l: '5' },
        { id: 'd3', t: 'speler', x: 52, y: 10, k: 'blauw', l: '3' }, { id: 'd4', t: 'speler', x: 58, y: 10, k: 'blauw', l: '6' },
        { id: 'd5', t: 'speler', x: 44, y: 4, k: 'blauw', l: '2' },
        { id: 'a1', t: 'speler', x: 45, y: 17, l: '9' }, { id: 'a2', t: 'speler', x: 55, y: 18, l: '5' }, { id: 'a3', t: 'speler', x: 50, y: 22, l: '8' },
        { id: 'bal', t: 'bal', x: 14, y: 4 },
        { id: 'p', t: 'pass', x: 15, y: 5, x2: 49, y2: 9, bx: 2, by: 5 },
      ]),
    }),
    tekening({
      Title: 'Opbouw van achteruit (fictief)', Soort: 'tactiek', Gewijzigd: `${plusDagen(vandaagIso, -2)}T20:15:00.000Z`,
      Omschrijving: 'De keeper speelt in op de centrale verdediger die openzakt; de flankverdediger schuift door.',
      Schets: A('heel', [
        { id: 'k', t: 'keeper', x: 6, y: 32, l: '1', r: 90 },
        { id: 'c1', t: 'speler', x: 18, y: 22, l: '4', r: 90 }, { id: 'c2', t: 'speler', x: 18, y: 42, l: '3', r: 90 },
        { id: 'f1', t: 'speler', x: 28, y: 8, l: '2', r: 90 }, { id: 'f2', t: 'speler', x: 28, y: 56, l: '5', r: 90 },
        { id: 'm', t: 'speler', x: 32, y: 32, l: '6', r: 90 },
        { id: 't1', t: 'speler', x: 36, y: 22, k: 'blauw', l: '9', r: 270 }, { id: 't2', t: 'speler', x: 40, y: 44, k: 'blauw', l: '10', r: 270 },
        { id: 'bal', t: 'bal', x: 8.5, y: 33 },
        { id: 'p1', t: 'pass', x: 9, y: 32, x2: 15, y2: 15 },
        { id: 'p2', t: 'pass', x: 16, y: 13, x2: 34, y2: 7, bx: 0, by: -2 },
      ], [
        { z: { p1: false, p2: false } },
        { p: { c1: { x: 14, y: 14 }, f1: { x: 36, y: 6 }, bal: { x: 15, y: 15 } }, z: { p1: true } },
        { p: { bal: { x: 34, y: 7 }, t1: { x: 30, y: 16 } }, z: { p1: false, p2: true } },
      ]),
    }),
    tekening({
      Title: 'Idee: drukzetten na balverlies (fictief)', Soort: 'oefening', Gedeeld: false, Door: 'trainer.u12a@racone.test', Gewijzigd: `${plusDagen(vandaagIso, -1)}T21:00:00.000Z`,
      Schets: A('zone', [
        { id: 'z', t: 'zone', x: 25, y: 10, x2: 75, y2: 54, k: 'geel', l: '30 x 25 m' },
        { id: 'a', t: 'speler', x: 40, y: 28, l: '1' }, { id: 'b', t: 'speler', x: 50, y: 36, l: '2' }, { id: 'c', t: 'speler', x: 60, y: 26, l: '3' },
        { id: 'v1', t: 'speler', x: 45, y: 32, k: 'blauw', l: 'A' }, { id: 'v2', t: 'speler', x: 56, y: 32, k: 'blauw', l: 'B' },
        { id: 'bal', t: 'bal', x: 48, y: 33 },
      ]),
    }),
  ]

  // Financieel (fictief): de afsluitdag ligt een paar dagen na vandaag, zodat de herinnering in de demo zichtbaar is.
  // Kris duidde bijna alles aan, Joke nog niets; de maand daarvoor is al afgesloten.
  const dagNu = Number(vandaagIso.slice(8, 10))
  const finDag = Math.min(28, dagNu + 3)
  const finInstellingen = [nieuw({ Title: 'Instellingen', Afsluitdag: finDag, HerinneringDagen: 7 })]
  const openMaand = teAfsluiten(vandaagIso, finDag)
  const dichtMaand = plusMaanden(openMaand, -1)
  const u12Act = (maand: string) =>
    activiteiten
      .filter((a) => maandVan(String(a.Datum)) === maand && String(a.Datum) <= vandaagIso && String(a.TeamIds).split(',').includes(u12a) && ['training', 'wedstrijd'].includes(String(a.Soort)))
      .sort((a, b) => String(a.Datum).localeCompare(String(b.Datum)))
  const prestatie = (trainer: string, a: Item, gemeld: string) =>
    nieuw({ Title: a.Title, Trainer: trainer, Datum: a.Datum, Soort: a.Soort, ActiviteitId: a.id, TeamId: u12a, Omschrijving: '', Gemeld: gemeld, Door: trainer })
  const prestaties = [
    ...u12Act(openMaand).slice(0, -2).map((a) => prestatie(KRIS, a, vandaagIso)),
    ...u12Act(dichtMaand).flatMap((a) => [prestatie(KRIS, a, plusDagen(vandaagIso, -30)), prestatie(JOKE, a, plusDagen(vandaagIso, -30))]),
  ]
  const tarieven = [
    nieuw({ Title: KRIS, Trainer: KRIS, Training: 15, Wedstrijd: 20, Andere: 15, Notitie: '' }),
    nieuw({ Title: JOKE, Trainer: JOKE, Training: 10, Wedstrijd: 12.5, Andere: 10, Notitie: '' }),
  ]
  const maandafsluitingen = [nieuw({ Title: dichtMaand, Op: plusDagen(vandaagIso, -25), Door: LIEN })]
  const dicht = u12Act(dichtMaand)
  const nT = dicht.filter((a) => a.Soort === 'training').length
  const nW = dicht.length - nT
  const afrekeningen = [
    [KRIS, 15, 20, 0, ''],
    [JOKE, 10, 12.5, 10, 'Begeleiding stage (fictief)'],
  ].map(([t, tr, w, cor, reden]) => {
    const bedrag = afronden(nT * Number(tr) + nW * Number(w))
    return nieuw({ Title: `${dichtMaand} ${t}`, Maand: dichtMaand, Trainer: t, Training: nT, Wedstrijd: nW, Andere: 0, Bedrag: bedrag, Correctie: cor, Reden: reden, Totaal: afronden(bedrag + Number(cor)) })
  })

  // Huiswerk: een fictieve opdracht voor U12 A, met een beoordeelde inzending van een ploegmaat
  const u12ids = spelerTeams.filter((st) => st.TeamId === u12a).map((st) => String(st.PersoonId))
  const huiswerk = [
    nieuw({
      Title: 'Hooghouden: 10 keer links en rechts afwisselen', Uitleg: 'Hou de bal hoog en wissel telkens af tussen je linker- en rechtervoet. Laat iemand je van opzij filmen, met heel je lichaam in beeld.',
      TeamId: u12a, Spelers: '', Van: plusDagen(vandaagIso, -3), Deadline: plusDagen(vandaagIso, 4), Voorbeeld: '', Door: KRIS,
    }),
  ]
  const huiswerkInzendingen = [
    nieuw({ Title: huiswerk[0].Title, OpdrachtId: huiswerk[0].id, PersoonId: u12ids[2], Video: 'lokaal:demo-voorbeeld', Op: `${plusDagen(vandaagIso, -2)}T18:00:00.000Z`, Door: 'ouder@racone.test', Opmerking: '', Sterren: 4, Feedback: 'Mooi ritme! Probeer nu ook met je zwakkere voet te starten.', BeoordeeldDoor: KRIS, BeoordeeldOp: `${plusDagen(vandaagIso, -1)}T09:00:00.000Z`, Gedeeld: false }),
    nieuw({ Title: huiswerk[0].Title, OpdrachtId: huiswerk[0].id, PersoonId: u12ids[3], Video: 'lokaal:demo-voorbeeld-2', Op: `${plusDagen(vandaagIso, -1)}T19:00:00.000Z`, Door: 'ouder@racone.test', Opmerking: '', Sterren: null, Feedback: '', BeoordeeldDoor: '', BeoordeeldOp: '', Gedeeld: false }),
  ]

  return {
    huiswerk,
    huiswerkInzendingen,
    avatars: [],
    finInstellingen,
    prestaties,
    tarieven,
    maandafsluitingen,
    afrekeningen,
    materiaal,
    materiaalUitleningen,
    defecten,
    materiaalAanvragen,
    onderhoud,
    trainerKeuzes,
    trainerDiplomas,
    trainerBijscholingen,
    trainingsbezoeken,
    evenementen,
    evenementTaken,
    tekeningen,
    formulieren,
    inzendingen,
    mededelingen,
    gelezen,
    video,
    rekruteringsstappen,
    rekrutering,
    scoutspelers,
    testtrainingen,
    testfeedback,
    scoutopdrachten,
    scoutverslagen,
    tests,
    testmomenten,
    belasting,
    iops,
    evaluatieformulieren,
    evaluaties,
    modules,
    leerdoelen,
    jaarplannen,
    oefeningen,
    trainingsplannen,
    aanwezigheden,
    activiteiten,
    wedstrijdfiches,
    terreinen,
    rollen,
    leeftijden,
    seizoenen: [seizoen],
    teams,
    personen,
    spelerTeams,
    gebruikerRollen,
    beschikbaarheid: [
      nieuw({ Title: String(geblesseerd), PersoonId: geblesseerd, Status: 'niet beschikbaar', Tot: herstel, Beperking: '' }),
      nieuw({ Title: String(beperktSpeler), PersoonId: beperktSpeler, Status: 'beperkt beschikbaar', Tot: plusDagen(vandaagIso, 7), Beperking: 'Geen duels, geen sprints' }),
    ],
    blessures,
    imports: [],
    audit: [],
  }
}
