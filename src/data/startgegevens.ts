// Startgegevens: modules en de 17 rollen met de rechtenmatrix uit de
// blauwdruk (sectie 6). Worden bij het inrichten in SharePoint gezet en
// zijn nadien aanpasbaar in het Administration Center.

/** Plaats in het menu als die afwijkt van het modulenummer: de tekentool staat onder trainingsmanagement */
export const MENU_PLAATS: Record<string, number> = { tekentool: 5.5, cluboverzicht: 1.5, tornooien: 17.5, trainersevaluatie: 18.5 }
export const menuPlaats = (m: { code: string; nummer: number | null }) => MENU_PLAATS[m.code] ?? m.nummer ?? 99

export const MODULES: { code: string; nummer: number | null; naam: string; fase: number; actief: boolean }[] = [
  { code: 'dashboard', nummer: 1, naam: 'Dashboard', fase: 2, actief: true },
  { code: 'clubadministratie', nummer: 2, naam: 'Clubadministratie', fase: 1, actief: true },
  { code: 'spelers', nummer: 3, naam: 'Spelersbeheer', fase: 1, actief: true },
  { code: 'planning', nummer: 4, naam: 'Planning en kalender', fase: 2, actief: false },
  { code: 'training', nummer: 5, naam: 'Trainingsmanagement', fase: 2, actief: false },
  { code: 'opleidingsplan', nummer: 6, naam: 'Opleidingsplan en leerlijnen', fase: 2, actief: false },
  { code: 'wedstrijden', nummer: 7, naam: 'Wedstrijdmanagement', fase: 3, actief: false },
  { code: 'evaluaties', nummer: 8, naam: 'Evaluaties', fase: 3, actief: false },
  { code: 'iop', nummer: 9, naam: 'POP/PAP', fase: 3, actief: false },
  { code: 'performance', nummer: 10, naam: 'Performance en fysieke testing', fase: 4, actief: false },
  { code: 'scouting', nummer: 11, naam: 'Scouting en rekrutering', fase: 5, actief: false },
  { code: 'rekrutering', nummer: 12, naam: 'Vertrekkende spelers', fase: 5, actief: false },
  { code: 'medisch', nummer: 13, naam: 'Medische opvolging', fase: 1, actief: true },
  { code: 'video', nummer: 14, naam: 'Video en wedstrijdanalyse', fase: 5, actief: false },
  { code: 'communicatie', nummer: 15, naam: 'Communicatie', fase: 4, actief: false },
  { code: 'formulieren', nummer: 16, naam: 'Formulieren en enquêtes', fase: 3, actief: false },
  { code: 'tekentool', nummer: 21, naam: 'Tekentool', fase: 2, actief: false },
  { code: 'evenementen', nummer: 17, naam: 'Evenementen en clubactiviteiten', fase: 6, actief: false },
  { code: 'trainersontwikkeling', nummer: 18, naam: 'Trainersontwikkeling', fase: 6, actief: false },
  { code: 'infrastructuur', nummer: 19, naam: 'Infrastructuur en materiaal', fase: 6, actief: false },
  { code: 'rapportage', nummer: 20, naam: 'Rapportage en BI', fase: 6, actief: false },
  { code: 'financieel', nummer: 22, naam: 'Financieel en vergoedingen', fase: 6, actief: false },
  { code: 'huiswerk', nummer: 23, naam: 'Huiswerk', fase: 3, actief: false },
  { code: 'cluboverzicht', nummer: 24, naam: 'Cluboverzicht', fase: 1, actief: true },
  { code: 'tornooien', nummer: 25, naam: 'Tornooien', fase: 1, actief: true },
  { code: 'trainersevaluatie', nummer: 26, naam: 'Trainersevaluatie', fase: 3, actief: true },
  { code: 'admin', nummer: null, naam: 'Administration Center', fase: 1, actief: true },
  { code: 'audit', nummer: null, naam: 'Auditlog', fase: 1, actief: true },
]

// Modules die niet uitgeschakeld kunnen worden
export const VASTE_MODULES = ['admin', 'audit', 'clubadministratie']

type Rol = { code: string; naam: string; isSuper?: boolean; rechten: Record<string, string> }

// Opleidingsplan: leerlijnen en jaarplannen opstellen doen TVJO en coordinatoren;
// trainers en staf bekijken.
// Wedstrijdmanagement: trainers en assistenten vullen de wedstrijdfiche van hun team in;
// de teamafgevaardigde bekijkt enkel; coordinatie en administratie voor alle teams.
// Planning: enkel coordinatoren, TVJO en administratoren plannen (aanmaken,
// wijzigen, verwijderen); alle andere rollen bekijken enkel.
export const ROLLEN: Rol[] = [
  { code: 'super_admin', naam: 'Super Administrator', isSuper: true, rechten: {} },
  {
    code: 'clubadministrator',
    naam: 'Clubadministrator',
    rechten: { tornooien: 'BAWVE', cluboverzicht: 'B', huiswerk: 'B', dashboard: 'B', clubadministratie: 'BAWVE', spelers: 'BAWE', planning: 'BAWVE', training: 'BAWE', opleidingsplan: 'BE', evaluaties: 'B', financieel: 'BAWVE', wedstrijden: 'BAWVE', iop: 'B', rekrutering: 'BW', formulieren: 'BAWVE', evenementen: 'BAWVE', communicatie: 'BAWV', infrastructuur: 'BAWVE', rapportage: 'BE' },
  },
  {
    code: 'bestuurslid',
    naam: 'Bestuurslid',
    rechten: { tornooien: 'B', cluboverzicht: 'B', dashboard: 'B', spelers: 'B', planning: 'B', training: 'B', opleidingsplan: 'B', evaluaties: 'B', wedstrijden: 'B', formulieren: 'BA', evenementen: 'BAE', communicatie: 'BA', infrastructuur: 'BA', rapportage: 'B' },
  },
  {
    code: 'tvjo',
    naam: 'TVJO',
    rechten: { trainersevaluatie: 'BAWVGE', tornooien: 'BAWVE', cluboverzicht: 'BW', huiswerk: 'BAWVE', dashboard: 'B', clubadministratie: 'B', spelers: 'BAWVGPE', planning: 'BAWVE', training: 'BAWVGE', opleidingsplan: 'BAWVGPE', evaluaties: 'BAWVGPE', wedstrijden: 'BAWVE', iop: 'BAWVE', performance: 'BAWVE', scouting: 'BAWVGE', rekrutering: 'BAWVGE', video: 'BAWVE', formulieren: 'BAWVE', tekentool: 'BAWVE', evenementen: 'BAWVE', communicatie: 'BAWV', trainersontwikkeling: 'BAWVE', infrastructuur: 'BA', rapportage: 'BE', financieel: 'BA' },
  },
  {
    code: 'sportief_coordinator',
    naam: 'Sportief coordinator',
    rechten: { trainersevaluatie: 'BA', tornooien: 'BAWV', cluboverzicht: 'B', huiswerk: 'BAWV', dashboard: 'B', spelers: 'BAW', planning: 'BAWV', training: 'BAWG', opleidingsplan: 'BAWG', evaluaties: 'BAWGP', wedstrijden: 'BAW', iop: 'BAWV', performance: 'BAW', scouting: 'BAWVG', rekrutering: 'BAWVG', video: 'BAWV', formulieren: 'BAWVE', tekentool: 'BAWVE', evenementen: 'BA', communicatie: 'BAWV', trainersontwikkeling: 'BAWE', infrastructuur: 'BA', rapportage: 'BE', financieel: 'BA' },
  },
  {
    code: 'jeugdcoordinator',
    naam: 'Jeugdcoordinator',
    rechten: { tornooien: 'BAW', cluboverzicht: 'B', huiswerk: 'BAWV', dashboard: 'B', spelers: 'BAW', planning: 'BAWV', training: 'BAWG', opleidingsplan: 'BAWG', evaluaties: 'BW', wedstrijden: 'BAW', iop: 'BAW', performance: 'B', rekrutering: 'BAW', video: 'B', formulieren: 'BAWV', tekentool: 'BAWVE', evenementen: 'BA', communicatie: 'BAWV', trainersontwikkeling: 'BAWE', infrastructuur: 'BA', rapportage: 'BE', financieel: 'BA' },
  },
  {
    code: 'hoofdtrainer',
    naam: 'Hoofdtrainer',
    rechten: { trainersevaluatie: 'B', tornooien: 'B', cluboverzicht: 'B', huiswerk: 'BAWV', dashboard: 'B', spelers: 'B', planning: 'B', training: 'BAW', opleidingsplan: 'B', evaluaties: 'BAW', wedstrijden: 'BAW', iop: 'BAW', performance: 'BAW', video: 'BAWV', formulieren: 'B', tekentool: 'BAE', evenementen: 'B', communicatie: 'BAWV', trainersontwikkeling: 'BA', infrastructuur: 'BA', rapportage: 'BE', financieel: 'BA' },
  },
  {
    code: 'assistent_trainer',
    naam: 'Assistent-trainer',
    rechten: { trainersevaluatie: 'B', tornooien: 'B', cluboverzicht: 'B', huiswerk: 'BAW', dashboard: 'B', spelers: 'B', planning: 'B', training: 'BA', opleidingsplan: 'B', evaluaties: 'A', wedstrijden: 'BAW', iop: 'BAW', performance: 'BA', video: 'BAW', formulieren: 'B', tekentool: 'BAE', evenementen: 'B', communicatie: 'B', trainersontwikkeling: 'BA', infrastructuur: 'BA', rapportage: 'B', financieel: 'BA' },
  },
  {
    code: 'keeperstrainer',
    naam: 'Keeperstrainer',
    rechten: { trainersevaluatie: 'B', tornooien: 'B', cluboverzicht: 'B', huiswerk: 'BAW', dashboard: 'B', spelers: 'B', planning: 'B', training: 'BAW', opleidingsplan: 'B', evaluaties: 'A', wedstrijden: 'B', iop: 'BAW', performance: 'B', video: 'BAW', formulieren: 'B', tekentool: 'BAE', evenementen: 'B', communicatie: 'B', trainersontwikkeling: 'BA', infrastructuur: 'BA', rapportage: 'B', financieel: 'BA' },
  },
  {
    code: 'fysieke_trainer',
    naam: 'Fysieke trainer',
    rechten: { trainersevaluatie: 'B', tornooien: 'B', cluboverzicht: 'B', huiswerk: 'BAW', dashboard: 'B', spelers: 'B', planning: 'B', training: 'BAW', opleidingsplan: 'B', evaluaties: 'A', performance: 'BAW', wedstrijden: 'B', iop: 'BAW', video: 'B', formulieren: 'B', tekentool: 'BAE', evenementen: 'B', communicatie: 'B', trainersontwikkeling: 'BA', infrastructuur: 'BA', rapportage: 'B', financieel: 'BA' },
  },
  { code: 'scout', naam: 'Scout', rechten: { dashboard: 'B', planning: 'B', scouting: 'BAW', formulieren: 'B', evenementen: 'B', communicatie: 'B' } }, // scout: enkel de eigen dossiers
  { code: 'hoofdscout', naam: 'Hoofdscout', rechten: { cluboverzicht: 'B', dashboard: 'B', planning: 'B', spelers: 'B', scouting: 'BAWVGE', formulieren: 'B', evenementen: 'B', communicatie: 'B' } }, // ziet alle spelerfiches en de feedback na testtrainingen
  {
    code: 'medisch',
    naam: 'Medische medewerker',
    rechten: { cluboverzicht: 'B', dashboard: 'B', spelers: 'B', planning: 'B', medisch: 'BAWVE', wedstrijden: 'B', performance: 'B', formulieren: 'B', evenementen: 'B', communicatie: 'B', infrastructuur: 'BA' },
  },
  { code: 'teamafgevaardigde', naam: 'Teamafgevaardigde', rechten: { tornooien: 'B', cluboverzicht: 'B', dashboard: 'B', spelers: 'B', planning: 'B', wedstrijden: 'B', formulieren: 'B', evenementen: 'B', communicatie: 'B', infrastructuur: 'B' } }, // enkel lezen, voor de eigen teams
  {
    code: 'materiaalverantwoordelijke',
    naam: 'Materiaalverantwoordelijke',
    rechten: { dashboard: 'B', planning: 'B', infrastructuur: 'BAWVE', formulieren: 'B', evenementen: 'B', communicatie: 'B' },
  },
  { code: 'speler', naam: 'Speler', rechten: { huiswerk: 'B', dashboard: 'B' } },
  { code: 'ouder', naam: 'Ouder', rechten: { huiswerk: 'B', dashboard: 'B' } },
  { code: 'vrijwilliger', naam: 'Vrijwilliger', rechten: { dashboard: 'B', planning: 'B', formulieren: 'B', evenementen: 'B', communicatie: 'B', infrastructuur: 'BA' } },
  { code: 'externe_partner', naam: 'Externe partner', rechten: { planning: 'B' } },
]

// "spelers:B;spelers:W;..." zoals bewaard in de kolom Rechten
export function rechtenNaarTekst(r: Record<string, string>): string {
  return Object.entries(r)
    .flatMap(([m, h]) => h.split('').map((x) => `${m}:${x}`))
    .join(';')
}

export const STANDAARD_LEEFTIJDEN = Array.from({ length: 16 }, (_, i) => i + 6).map((n) => ({
  code: `U${n}`,
  naam: `Onder ${n}`,
  volgorde: n,
}))
