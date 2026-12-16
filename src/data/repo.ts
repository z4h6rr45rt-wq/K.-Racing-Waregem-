import { leesDoel, type Sjabloon } from './wordsjabloon'
import { LIJSTEN, type Item, type LijstSleutel } from './schema'
import type { Store } from './store'
import { leesRechten } from './rechten'
import { MODULES, ROLLEN, STANDAARD_LEEFTIJDEN, rechtenNaarTekst } from './startgegevens'
import type { ImportRij } from './importcontrole'
import { SOORTEN, type Activiteit } from './planning'
import { leesSchets } from './schets'
import { leesSoort as leesPrestatieSoort, type Afrekening, type Afsluiting, type Instellingen as FinInstellingen, type Prestatie, type Tarief, leesStaf, type StafStatus } from './financieel'
import {
  leesAanvraagStatus,
  leesCategorie,
  leesDefectStatus,
  leesEenheid,
  leesHistoriek,
  leesPlaats,
  type Aanvraag,
  type Defect,
  type Materiaal,
  type Onderhoud,
  type Uitlening,
} from './infrastructuur'
import { leesKeuzeSoort, leesPunten, type Bezoek, type Bijscholing, type Diploma, type Keuze } from './trainers'
import { leesFase as leesEvFase, leesSoort as leesEvSoort, leesStatus as leesEvStatus, leesTaakStatus, type Evenement, type Taak as EvTaak } from './evenementen'
import { leesSoort as leesTekenSoort, type Tekening } from './tekentool'
import { isOnderdeel, isThema, leesLijst, leesNiveaus, leesPeriodes, onderdeelVan, type Jaarplan, type Leerdoel } from './opleiding'
import { leesDoelen as leesPlanDoelen, leesRustweken, leesWeken } from './jaarplanWeken'
import { leesResultaten, leesTestOpties, leesWaarden, type Belasting, type Test, type Testmoment } from './performance'
import { leesMomenten, type Opname } from './video'
import { leesFiche, type SpelersFiche } from './spelersfiche'
import { leesAfspraken, opbouwUitTekst, type Kader } from './kader'
import { leesDoelgroep, type Lezing, type Mededeling } from './communicatie'
import { leesAntwoorden, leesInzendingStatus, leesSoort as leesFormulierSoort, leesStatus as leesFormulierStatus, leesVragen, type Formulier as Vragenlijst, type Inzending } from './formulieren'
import { leesDocumenten, leesFase, leesFaseStappen, leesNotities, type MedischDossier } from './medisch'
import { isRichting, leesActies, leesAkkoord, leesSoort, type Dossier, type Stap } from './rekrutering'
import {
  leesCompetenties, leesTekstblokken, leesTeksten as leesTeTeksten, leesInvuller, leesLeeftijden as leesTeLeeftijden, leesLijstJson, leesMoment as leesTeMoment, leesNiveaus as leesTeNiveaus, leesObject, leesScoresTe, leesSpelvorm as leesTeSpelvorm, leesStatus as leesTeStatus, schaalUit,
  type Logregel, type Niveau, type Observatie, type Opvolging, type TrainerEvaluatie, type Werkpunt,
} from './trainersevaluatie'
import { leesPlanning as leesTornooiPlanning, leesSoort as leesTornooiSoort, leesStatus as leesEditieStatus, leesTeams as leesTornooiTeams, type Editie as TornooiEditie, type Tornooi } from './tornooien'
import { leesAdvies, leesGetal as leesScoutGetal, leesParcours, leesFase as leesScoutFase, leesTijdlijn, leesGeboortejaar, leesOpdrachtStatus, leesScores as leesScoutScores, leesSpelerStatus, leesVoet, type ExterneSpeler, type Opdracht, type Verslag } from './scouting'
import { leesFeedbackAdvies, leesLijst as leesTrainers, leesTestSoort, leesTestStatus, type Feedback, type Testtraining } from './testtraining'
import { leesSpelers as leesHuiswerkSpelers, type Inzending as HuiswerkInzending, type Opdracht as HuiswerkOpdracht } from './huiswerk'
import { leesDoelen, leesOpvolging, leesSjabloonDoelen, type Iop, type IopSjabloon } from './iop'
import { isStatus, leesCriteria, leesNamen, leesSchaal, leesScores, leesStafSoort, leesStafStatus, leesTeksten, leesVoor, type Doelgroep, type Evaluatie, type Formulier, type Moment, type StafEvaluatie } from './evaluaties'
import { leesAfwezig, leesDuur, leesGebeurtenissen, leesOpstelling, leesScore, leesSelectie, type Fiche } from './wedstrijden'
import { AANWEZIGHEID, CATEGORIEEN, leesBlokken, leesDelen, leesOpbouw, type Aanwezigheid, type Oefening, type Trainingsplan } from './training'

// ------------------------------------------------------------------ typen

export type Seizoen = { id: string; naam: string; start: string; einde: string; status: string }
export type Leeftijd = { id: string; code: string; naam: string; volgorde: number }
export type Team = {
  id: string
  naam: string
  seizoenId: string
  leeftijdId: string | null
  soort: string
  niveau: string
  actief: boolean
  volgorde: number | null
}
export type Persoon = {
  id: string
  voornaam: string
  achternaam: string
  geboortedatum: string
  email: string
  telefoon: string
  gearchiveerd: boolean
  importId: string
  fiche: SpelersFiche // optionele spelersfiche; leeg bij oude items
  /** Trainersfiche: bij de club sinds (datum), leeg = onbekend */
  clubSinds?: string
}
export type SpelerTeam = {
  id: string
  persoonId: string
  teamId: string
  van: string
  tot: string
  rugnummer: number | null
  importId: string
}
/** functie: hoe de rol als functie in Medewerkers verschijnt ('' = standaard volgens de code) */
export type Rol = { id: string; naam: string; code: string; rechten: Set<string>; isSuper: boolean; systeem: boolean; functie: '' | 'team' | 'club' | 'geen' }
export type GebruikerRol = {
  id: string
  persoonId: string
  rolId: string
  teamId: string | null
  leeftijdId: string | null
  seizoenId: string | null
}
export type Module = { id: string; code: string; naam: string; nummer: number | null; fase: number; actief: boolean }
export type Beschikbaarheid = { id: string; persoonId: string; status: string; tot: string; beperking: string }
export type ImportBatch = {
  id: string
  bestandsnaam: string
  status: string
  aantal: number
  rijen: ImportRij[]
  aangemaakt: string
}
export type AuditRegel = {
  id: string
  actie: string
  lijst: string
  itemId: string
  door: string
  details: string
  tijd: string
}
export type Blessure = MedischDossier

export type Terrein = { id: string; naam: string; actief: boolean }
export type Aanwezigheden = { id: string; activiteitId: string; statussen: Record<string, Aanwezigheid>; staf: Record<string, StafStatus> }

const s = (v: unknown) => (v === null || v === undefined ? '' : String(v))
const n = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v))
const b = (v: unknown) => v === true || v === 'true' || v === 1
const leegNull = (v: unknown) => (s(v) === '' ? null : s(v))

export const map = {
  seizoen: (i: Item): Seizoen => ({ id: i.id, naam: s(i.Title), start: s(i.Start), einde: s(i.Einde), status: s(i.Status) || 'gepland' }),
  leeftijd: (i: Item): Leeftijd => ({ id: i.id, code: s(i.Title), naam: s(i.Naam), volgorde: n(i.Volgorde) ?? 0 }),
  team: (i: Item): Team => ({
    id: i.id,
    naam: s(i.Title),
    seizoenId: s(i.SeizoenId),
    leeftijdId: leegNull(i.LeeftijdId),
    soort: s(i.Soort) || 'wedstrijdteam',
    niveau: s(i.Niveau),
    actief: i.Actief === undefined || i.Actief === null ? true : b(i.Actief),
    volgorde: n(i.Volgorde),
  }),
  persoon: (i: Item): Persoon => ({
    id: i.id,
    voornaam: s(i.Voornaam),
    achternaam: s(i.Achternaam),
    geboortedatum: s(i.Geboortedatum),
    email: s(i.Email),
    telefoon: s(i.Telefoon),
    gearchiveerd: b(i.Gearchiveerd),
    importId: s(i.ImportId),
    clubSinds: s(i.ClubSinds),
    fiche: leesFiche(i),
  }),
  spelerTeam: (i: Item): SpelerTeam => ({
    id: i.id,
    persoonId: s(i.PersoonId),
    teamId: s(i.TeamId),
    van: s(i.Van),
    tot: s(i.Tot),
    rugnummer: n(i.Rugnummer),
    importId: s(i.ImportId),
  }),
  rol: (i: Item): Rol => ({
    id: i.id,
    naam: s(i.Title),
    code: s(i.Code),
    rechten: leesRechten(i.Rechten),
    isSuper: b(i.IsSuper),
    systeem: b(i.Systeem),
    functie: i.Functie === 'team' || i.Functie === 'club' || i.Functie === 'geen' ? i.Functie : '',
  }),
  gebruikerRol: (i: Item): GebruikerRol => ({
    id: i.id,
    persoonId: s(i.PersoonId),
    rolId: s(i.RolId),
    teamId: leegNull(i.TeamId),
    leeftijdId: leegNull(i.LeeftijdId),
    seizoenId: leegNull(i.SeizoenId),
  }),
  module: (i: Item): Module => ({
    id: i.id,
    code: s(i.Code),
    // standaardmodules krijgen hun huidige naam (bv. Scouting en rekrutering), ook in een oudere installatie
    naam: MODULES.find((m) => m.code === s(i.Code))?.naam ?? s(i.Title),
    // oudere installaties bewaarden Financieel zonder nummer: neem dan het standaardnummer
    nummer: n(i.Nummer) ?? MODULES.find((m) => m.code === s(i.Code))?.nummer ?? null,
    fase: n(i.Fase) ?? 1,
    actief: b(i.Actief),
  }),
  beschikbaarheid: (i: Item): Beschikbaarheid => ({ id: i.id, persoonId: s(i.PersoonId), status: s(i.Status), tot: s(i.Tot), beperking: s(i.Beperking) }),
  importBatch: (i: Item): ImportBatch => {
    let rijen: ImportRij[] = []
    try {
      rijen = JSON.parse(s(i.Rijen) || '[]') as ImportRij[]
    } catch {
      rijen = []
    }
    return { id: i.id, bestandsnaam: s(i.Title), status: s(i.Status), aantal: n(i.Aantal) ?? 0, rijen, aangemaakt: s(i.Created) }
  },
  audit: (i: Item): AuditRegel => ({
    id: i.id,
    actie: s(i.Title),
    lijst: s(i.Lijst),
    itemId: s(i.ItemId),
    door: s(i.Door),
    details: s(i.Details),
    tijd: s(i.Created),
  }),
  activiteit: (i: Item): Activiteit => ({
    id: i.id,
    titel: s(i.Title),
    soort: (SOORTEN as readonly string[]).includes(s(i.Soort)) ? (s(i.Soort) as Activiteit['soort']) : 'activiteit',
    datum: s(i.Datum),
    start: s(i.Start) || '00:00',
    einde: s(i.Einde) || s(i.Start) || '00:00',
    teamIds: s(i.TeamIds).split(',').map((x) => x.trim()).filter(Boolean),
    locatie: s(i.Locatie),
    tegenstander: s(i.Tegenstander),
    thuisUit: s(i.ThuisUit) === 'uit' ? 'uit' : s(i.ThuisUit) === 'thuis' ? 'thuis' : '',
    status: s(i.Status) === 'afgelast' ? 'afgelast' : 'gepland',
    notitie: s(i.Notitie),
    reeksId: s(i.ReeksId),
    door: s(i.Door),
    externId: s(i.ExternId),
  }),
  oefening: (i: Item): Oefening => ({
    id: i.id,
    titel: s(i.Title),
    categorie: (CATEGORIEEN as readonly string[]).includes(s(i.Categorie)) ? (s(i.Categorie) as Oefening['categorie']) : 'spelvorm',
    leeftijden: s(i.Leeftijden).split(',').map((x) => x.trim()).filter(Boolean),
    duur: n(i.Duur) ?? 0,
    spelers: s(i.Spelers),
    materiaal: s(i.Materiaal),
    doel: s(i.Doel),
    beschrijving: s(i.Beschrijving),
    coaching: s(i.Coaching),
    schets: leesSchets(i.Schets),
    status: s(i.Status) === 'goedgekeurd' ? 'goedgekeurd' : 'concept',
    door: s(i.Door),
    foto: s(i.Foto),
    video: s(i.Video),
  }),
  evenement: (i: Item): Evenement => ({
    id: i.id,
    titel: s(i.Title),
    soort: leesEvSoort(i.Soort),
    datum: s(i.Datum),
    einddatum: s(i.Einddatum),
    start: s(i.Start),
    einde: s(i.Einde),
    locatie: s(i.Locatie),
    omschrijving: s(i.Omschrijving),
    status: leesEvStatus(i.Status),
    organisator: s(i.Organisator),
    activiteitId: s(i.ActiviteitId),
    door: s(i.Door),
  }),
  evenementTaak: (i: Item): EvTaak => ({
    id: i.id,
    evenementId: s(i.EvenementId),
    titel: s(i.Title),
    fase: leesEvFase(i.Fase),
    deadline: s(i.Deadline),
    verantwoordelijke: s(i.Verantwoordelijke),
    status: leesTaakStatus(i.Status),
    notitie: s(i.Notitie),
  }),
  finInstellingen: (i: Item): FinInstellingen => ({ id: i.id, afsluitdag: n(i.Afsluitdag) ?? 5, herinneringDagen: n(i.HerinneringDagen) ?? 7 }),
  prestatie: (i: Item): Prestatie => ({
    id: i.id,
    trainer: s(i.Trainer),
    datum: s(i.Datum),
    soort: leesPrestatieSoort(i.Soort),
    activiteitId: s(i.ActiviteitId),
    teamId: s(i.TeamId),
    omschrijving: s(i.Omschrijving),
    gemeld: s(i.Gemeld),
    door: s(i.Door),
  }),
  afsluiting: (i: Item): Afsluiting => ({ id: i.id, maand: s(i.Title), op: s(i.Op), door: s(i.Door) }),
  tarief: (i: Item): Tarief => ({ id: i.id, trainer: s(i.Trainer), training: n(i.Training) ?? 0, wedstrijd: n(i.Wedstrijd) ?? 0, andere: n(i.Andere) ?? 0, notitie: s(i.Notitie) }),
  afrekening: (i: Item): Afrekening => ({
    id: i.id,
    maand: s(i.Maand),
    trainer: s(i.Trainer),
    training: n(i.Training) ?? 0,
    wedstrijd: n(i.Wedstrijd) ?? 0,
    andere: n(i.Andere) ?? 0,
    bedrag: n(i.Bedrag) ?? 0,
    correctie: n(i.Correctie) ?? 0,
    reden: s(i.Reden),
    totaal: n(i.Totaal) ?? 0,
  }),
  materiaal: (i: Item): Materiaal => ({
    id: i.id,
    naam: s(i.Title),
    categorie: leesCategorie(i.Categorie),
    aantal: n(i.Aantal) ?? 0,
    minimum: n(i.Minimum) ?? 0,
    locatie: s(i.Locatie),
    notitie: s(i.Notitie),
  }),
  uitlening: (i: Item): Uitlening => ({
    id: i.id,
    materiaalId: s(i.MateriaalId),
    teamId: s(i.TeamId),
    aan: s(i.Aan),
    aantal: n(i.Aantal) ?? 0,
    van: s(i.Van),
    terugOp: s(i.TerugOp),
    terug: n(i.Terug) ?? 0,
    notitie: s(i.Notitie),
    door: s(i.Door),
  }),
  defect: (i: Item): Defect => ({
    id: i.id,
    titel: s(i.Title),
    plaats: leesPlaats(i.Plaats),
    locatie: s(i.Locatie),
    omschrijving: s(i.Omschrijving),
    dringend: b(i.Dringend),
    status: leesDefectStatus(i.Status),
    melder: s(i.Melder),
    gemeld: s(i.Gemeld),
    opgelost: s(i.Opgelost),
    oplossing: s(i.Oplossing),
  }),
  aanvraag: (i: Item): Aanvraag => ({
    id: i.id,
    titel: s(i.Title),
    materiaalId: s(i.MateriaalId),
    aantal: n(i.Aantal) ?? 0,
    teamId: s(i.TeamId),
    reden: s(i.Reden),
    tegen: s(i.Tegen),
    status: leesAanvraagStatus(i.Status),
    aanvrager: s(i.Aanvrager),
    datum: s(i.Datum),
    antwoord: s(i.Antwoord),
  }),
  onderhoud: (i: Item): Onderhoud => ({
    id: i.id,
    titel: s(i.Title),
    locatie: s(i.Locatie),
    om: n(i.Om) ?? 1,
    eenheid: leesEenheid(i.Eenheid),
    volgende: s(i.Volgende),
    verantwoordelijke: s(i.Verantwoordelijke),
    notitie: s(i.Notitie),
    historiek: leesHistoriek(i.Historiek),
  }),
  trainerKeuze: (i: Item): Keuze => ({
    id: i.id,
    soort: leesKeuzeSoort(i.Soort),
    naam: s(i.Title),
    omschrijving: s(i.Omschrijving),
    actief: i.Actief === undefined || i.Actief === null ? true : b(i.Actief),
    volgorde: n(i.Volgorde) ?? 0,
  }),
  trainerDiploma: (i: Item): Diploma => ({
    id: i.id,
    trainer: s(i.Trainer),
    diplomaId: s(i.DiplomaId),
    behaald: s(i.Behaald),
    geldigTot: s(i.GeldigTot),
    notitie: s(i.Notitie),
    door: s(i.Door),
  }),
  trainerBijscholing: (i: Item): Bijscholing => ({
    id: i.id,
    trainer: s(i.Trainer),
    titel: s(i.Title),
    datum: s(i.Datum),
    uren: n(i.Uren) ?? 0,
    organisator: s(i.Organisator),
    notitie: s(i.Notitie),
    door: s(i.Door),
  }),
  trainingsbezoek: (i: Item): Bezoek => ({
    id: i.id,
    trainer: s(i.Trainer),
    bezoeker: s(i.Bezoeker),
    datum: s(i.Datum),
    teamId: s(i.TeamId),
    punten: leesPunten(i.Punten),
    algemeen: s(i.Algemeen),
    gedeeld: b(i.Gedeeld),
    reactie: s(i.Reactie),
    reactieOp: s(i.ReactieOp),
  }),
  tekening: (i: Item): Tekening => ({
    id: i.id,
    titel: s(i.Title),
    soort: leesTekenSoort(i.Soort),
    omschrijving: s(i.Omschrijving),
    schets: leesSchets(i.Schets),
    gedeeld: b(i.Gedeeld),
    door: s(i.Door),
    gewijzigd: s(i.Gewijzigd),
  }),
  kader: (i: Item): Kader => ({
    id: i.id,
    leeftijdId: s(i.LeeftijdId),
    titel: s(i.Title),
    spelvorm: s(i.Spelvorm),
    training: s(i.Training),
    wedstrijd: s(i.Wedstrijd),
    opvolging: s(i.Opvolging),
    accent: s(i.Accent),
    opbouw: opbouwUitTekst(i.Opbouw),
    groepen: n(i.Groepen),
    wissel: n(i.Wissel),
    afspraken: leesAfspraken(i.Afspraken),
  }),
  trainingsplan: (i: Item): Trainingsplan => ({
    id: i.id,
    activiteitId: s(i.ActiviteitId),
    thema: s(i.Title),
    doel: s(i.Doel),
    blokken: leesBlokken(i.Blokken),
    evaluatie: s(i.Evaluatie),
    door: s(i.Door),
    leerdoelIds: leesLijst(i.LeerdoelIds),
    opbouw: leesOpbouw(i.Opbouw),
    delen: leesDelen(i.Delen),
  }),
  evaluatieformulier: (i: Item): Formulier => ({
    id: i.id,
    naam: s(i.Title),
    leeftijden: s(i.Leeftijden).split(',').map((x) => x.trim()).filter(Boolean),
    doelgroep: (['alle', 'veldspelers', 'keepers'] as const).includes(s(i.Doelgroep) as Doelgroep) ? (s(i.Doelgroep) as Doelgroep) : 'alle',
    schaal: leesSchaal(i.Schaal),
    criteria: leesCriteria(i.Criteria),
    actief: i.Actief === undefined || i.Actief === null ? true : b(i.Actief),
    door: s(i.Door),
    zelfscore: b(i.Zelfscore),
    voor: leesVoor(i.Voor),
    categorieen: leesNamen(i.Categorieen),
    nvt: b(i.Nvt),
  }),
  trainerevalTemplate: (i: Item) => ({
    id: i.id, soort: s(i.Soort), naam: s(i.Title), nummer: Number(i.Nummer) || 0, omschrijving: s(i.Omschrijving), criteria: s(i.Criteria),
    niveaus: leesTeNiveaus(i.Niveaus), diploma: s(i.Diploma), accentInhoud: s(i.AccentInhoud), accentWedstrijd: s(i.AccentWedstrijd),
    leeftijden: leesTeLeeftijden(i.Leeftijden), actief: i.Actief === undefined || i.Actief === null ? true : b(i.Actief), volgorde: Number(i.Volgorde) || 0,
    invuller: leesInvuller(i.Invuller),
  }),
  trainerevalEvaluator: (i: Item) => ({ id: i.id, evaluatorId: s(i.EvaluatorId), trainerIds: leesTeLeeftijden(i.TrainerIds) }),
  sjabloon: (i: Item): Sjabloon => ({
    id: i.id, naam: s(i.Title), doel: leesDoel(i.Doel), formulierId: s(i.FormulierId), bestandsnaam: s(i.Bestandsnaam), bestand: s(i.Bestand), actief: i.Actief !== false, door: s(i.Door),
  }),
  trainerEvaluatie: (i: Item): TrainerEvaluatie => ({
    id: i.id, trainerId: s(i.TrainerId), teamId: s(i.TeamId), evaluatorId: s(i.EvaluatorId), seizoenId: s(i.SeizoenId), moment: leesTeMoment(i.Moment),
    gespreksdatum: s(i.Gespreksdatum), status: leesTeStatus(i.Status), spelvorm: leesTeSpelvorm(i.Spelvorm), behaaldDiploma: s(i.BehaaldDiploma),
    competenties: leesCompetenties(i.Competenties), schaal: schaalUit(leesLijstJson<Niveau>(i.Schaal)), scores: leesScoresTe(i.Scores),
    observaties: leesLijstJson<Observatie>(i.Observaties), sterktes: s(i.Sterktes), werkpunten: leesLijstJson<Werkpunt>(i.Werkpunten),
    opvolging: leesObject<Opvolging>(i.Opvolging), akkoordTrainer: s(i.AkkoordTrainer), akkoordEvaluator: s(i.AkkoordEvaluator),
    log: leesLijstJson<Logregel>(i.Log), gearchiveerd: b(i.Gearchiveerd), door: s(i.Door), zonderZelf: b(i.ZonderZelf), tekstblokken: leesTekstblokken(i.Tekstblokken), teksten: leesTeTeksten(i.Teksten),
  }),
  stafEvaluatie: (i: Item): StafEvaluatie => ({
    id: i.id, soort: leesStafSoort(i.Soort), persoonId: s(i.PersoonId), teamId: s(i.TeamId), formulierId: s(i.FormulierId), periode: s(i.Title),
    datum: s(i.Datum), scores: leesScores(i.Scores), opmerkingen: leesTeksten(i.Opmerkingen), sterktes: s(i.Sterktes), werkpunten: s(i.Werkpunten),
    status: leesStafStatus(i.Status), door: s(i.Door), gedeeld: s(i.Gedeeld),
  }),
  evaluatiemoment: (i: Item): Moment => ({
    id: i.id,
    naam: s(i.Title),
    seizoenId: s(i.SeizoenId),
    van: s(i.Van),
    tot: s(i.Tot),
    leeftijden: s(i.Leeftijden).split(',').map((x) => x.trim()).filter(Boolean),
    door: s(i.Door),
  }),
  evaluatie: (i: Item): Evaluatie => ({
    id: i.id,
    persoonId: s(i.PersoonId),
    teamId: s(i.TeamId),
    formulierId: s(i.FormulierId),
    periode: s(i.Title),
    datum: s(i.Datum),
    scores: leesScores(i.Scores),
    zelfscores: leesScores(i.Zelfscores),
    momentId: s(i.MomentId),
    opmerkingen: leesTeksten(i.Opmerkingen),
    nvt: leesNamen(i.Nvt),
    sterktes: s(i.Sterktes),
    werkpunten: s(i.Werkpunten),
    status: isStatus(i.Status) ? i.Status : 'concept',
    door: s(i.Door),
    goedgekeurdDoor: s(i.GoedgekeurdDoor),
    feedback: s(i.Feedback),
  }),
  test: (i: Item): Test => ({
    id: i.id,
    naam: s(i.Title),
    uitleg: s(i.Uitleg),
    actief: i.Actief === undefined || i.Actief === null ? true : b(i.Actief),
    ...leesTestOpties(i),
  }),
  testmoment: (i: Item): Testmoment => ({
    id: i.id,
    titel: s(i.Title),
    datum: s(i.Datum),
    teamId: s(i.TeamId),
    testIds: s(i.TestIds).split(',').map((x) => x.trim()).filter(Boolean),
    resultaten: leesResultaten(i.Resultaten),
    notitie: s(i.Notitie),
    door: s(i.Door),
  }),
  belasting: (i: Item): Belasting => ({
    id: i.id,
    titel: s(i.Title),
    teamId: s(i.TeamId),
    datum: s(i.Datum),
    duur: n(i.Duur) ?? 0,
    activiteitId: s(i.ActiviteitId),
    waarden: leesWaarden(i.Waarden),
    door: s(i.Door),
  }),
  scoutspeler: (i: Item): ExterneSpeler => ({
    id: i.id,
    naam: s(i.Title),
    geboortejaar: leesGeboortejaar(i.Geboortejaar),
    club: s(i.Club),
    positie: s(i.Positie),
    voet: leesVoet(i.Voet),
    status: leesSpelerStatus(i.Status),
    notitie: s(i.Notitie),
    door: s(i.Door),
    aangemaakt: s(i.Aangemaakt) || s(i.Created).slice(0, 10),
    geslacht: i.Geslacht === 'jongen' || i.Geslacht === 'meisje' ? i.Geslacht : '',
    geboortedatum: s(i.Geboortedatum),
    woonplaats: s(i.Woonplaats),
    niveau: s(i.Niveau),
    positie2: s(i.Positie2),
    bron: s(i.Bron),
    bronInfo: s(i.BronInfo),
    clubContact: s(i.ClubContact),
    nooitAangesloten: b(i.NooitAangesloten),
    doelTeamId: s(i.DoelTeamId),
    contactNaam: s(i.ContactNaam),
    contactRelatie: s(i.ContactRelatie),
    contactTelefoon: s(i.ContactTelefoon),
    contactEmail: s(i.ContactEmail),
    toestemming: s(i.Toestemming),
    nationaliteit: s(i.Nationaliteit),
    adres: s(i.Adres),
    postcode: s(i.Postcode),
    parcours: leesParcours(i.Parcours),
    wedstrijdenElite: leesScoutGetal(i.WedstrijdenElite),
    wedstrijdenInterprov: leesScoutGetal(i.WedstrijdenInterprov),
    selectiesNationaal: leesScoutGetal(i.SelectiesNationaal),
    selectiesProvinciaal: leesScoutGetal(i.SelectiesProvinciaal),
    positie3: s(i.Positie3),
    schoolNaam: s(i.SchoolNaam),
    schoolGemeente: s(i.SchoolGemeente),
    onderwijsvorm: s(i.Onderwijsvorm),
    leerjaar: s(i.Leerjaar),
    richting: s(i.Richting),
    lengte: leesScoutGetal(i.Lengte),
    gewicht: leesScoutGetal(i.Gewicht),
    vma: leesScoutGetal(i.Vma),
    fase: leesScoutFase(i.Fase),
    stand: s(i.Stand),
    volgendeActie: s(i.VolgendeActie),
    volgendeDatum: s(i.VolgendeDatum),
    verantwoordelijke: s(i.Verantwoordelijke),
    tijdlijn: leesTijdlijn(i.Tijdlijn),
    reden: s(i.Reden),
    persoonId: s(i.PersoonId),
    gewijzigd: s(i.Gewijzigd),
  }),
  testtraining: (i: Item): Testtraining => ({
    id: i.id,
    spelerId: s(i.SpelerId),
    spelerNaam: s(i.Title),
    geboortejaar: leesGeboortejaar(i.Geboortejaar),
    positie: s(i.Positie),
    club: s(i.Club),
    soort: leesTestSoort(i.Soort),
    datum: s(i.Datum),
    start: s(i.Start),
    teamId: s(i.TeamId),
    activiteitId: s(i.ActiviteitId),
    plaats: s(i.Plaats),
    trainers: leesTrainers(i.Trainers),
    status: leesTestStatus(i.Status),
    notitie: s(i.Notitie),
    door: s(i.Door),
  }),
  testfeedback: (i: Item): Feedback => ({
    id: i.id,
    testId: s(i.TestId),
    spelerId: s(i.SpelerId),
    door: s(i.Door),
    op: s(i.Op),
    scores: leesScoutScores(i.Scores),
    advies: leesFeedbackAdvies(i.Advies),
    sterktes: s(i.Sterktes),
    werkpunten: s(i.Werkpunten),
    opmerking: s(i.Opmerking),
  }),
  scoutopdracht: (i: Item): Opdracht => ({
    id: i.id,
    titel: s(i.Title),
    datum: s(i.Datum),
    plaats: s(i.Plaats),
    leeftijd: s(i.Leeftijd),
    scout: s(i.Scout),
    spelerIds: s(i.SpelerIds).split(',').map((x) => x.trim()).filter(Boolean),
    uitleg: s(i.Uitleg),
    status: leesOpdrachtStatus(i.Status),
    door: s(i.Door),
  }),
  scoutverslag: (i: Item): Verslag => ({
    id: i.id,
    spelerId: s(i.SpelerId),
    opdrachtId: s(i.OpdrachtId),
    datum: s(i.Datum),
    context: s(i.Context),
    scores: leesScoutScores(i.Scores),
    sterktes: s(i.Sterktes),
    werkpunten: s(i.Werkpunten),
    advies: leesAdvies(i.Advies),
    door: s(i.Door),
  }),
  vragenlijst: (i: Item): Vragenlijst => ({
    id: i.id,
    titel: s(i.Title),
    uitleg: s(i.Uitleg),
    soort: leesFormulierSoort(i.Soort),
    vragen: leesVragen(i.Vragen),
    doelgroep: leesDoelgroep(i.Doelgroep),
    status: leesFormulierStatus(i.Status),
    tot: s(i.Tot),
    door: s(i.Door),
  }),
  inzending: (i: Item): Inzending => ({
    id: i.id,
    formulierId: s(i.FormulierId),
    email: s(i.Email) || s(i.Title),
    ingediend: s(i.Ingediend) || s(i.Created),
    antwoorden: leesAntwoorden(i.Antwoorden),
    status: leesInzendingStatus(i.Status),
    notitie: s(i.Notitie),
  }),
  mededeling: (i: Item): Mededeling => ({
    id: i.id,
    titel: s(i.Title),
    tekst: s(i.Tekst),
    doelgroep: leesDoelgroep(i.Doelgroep),
    belangrijk: b(i.Belangrijk),
    vastgepind: b(i.Vastgepind),
    datum: s(i.Datum),
    tot: s(i.Tot),
    versie: Math.max(1, n(i.Versie) ?? 1),
    door: s(i.Door),
  }),
  lezing: (i: Item): Lezing => ({ id: i.id, mededelingId: s(i.MededelingId), email: s(i.Email) || s(i.Title), versie: n(i.Versie) ?? 1, op: s(i.Op) }),
  opname: (i: Item): Opname => ({
    id: i.id,
    titel: s(i.Title),
    activiteitId: s(i.ActiviteitId),
    teamId: s(i.TeamId),
    datum: s(i.Datum),
    url: s(i.Url),
    aftrap: n(i.Aftrap),
    tweedeHelft: n(i.TweedeHelft),
    momenten: leesMomenten(i.Momenten),
    door: s(i.Door),
  }),
  rekruteringsstap: (i: Item): Stap => ({
    id: i.id,
    naam: s(i.Title),
    volgorde: n(i.Volgorde) ?? 0,
    richting: isRichting(i.Richting) ? i.Richting : 'inkomend',
    soort: leesSoort(i.Soort),
    akkoord: b(i.Akkoord),
  }),
  rekrutering: (i: Item): Dossier => ({
    id: i.id,
    naam: s(i.Title),
    richting: isRichting(i.Richting) ? i.Richting : 'inkomend',
    scoutSpelerId: s(i.ScoutSpelerId),
    persoonId: s(i.PersoonId),
    geboortejaar: leesGeboortejaar(i.Geboortejaar),
    club: s(i.Club),
    positie: s(i.Positie),
    doelseizoen: s(i.Doelseizoen),
    leeftijd: s(i.Leeftijd),
    stapId: s(i.StapId),
    verantwoordelijke: s(i.Verantwoordelijke),
    contactNaam: s(i.ContactNaam),
    contactTelefoon: s(i.ContactTelefoon),
    contactEmail: s(i.ContactEmail),
    toestemming: s(i.Toestemming),
    akkoord: leesAkkoord(i.Akkoord),
    akkoordDoor: s(i.AkkoordDoor),
    acties: leesActies(i.Acties),
    volgendeActie: s(i.VolgendeActie),
    volgendeDatum: s(i.VolgendeDatum),
    reden: s(i.Reden),
    gewijzigd: s(i.Gewijzigd) || s(i.Created).slice(0, 10),
    door: s(i.Door),
  }),
  iop: (i: Item): Iop => ({
    id: i.id,
    persoonId: s(i.PersoonId),
    teamId: s(i.TeamId),
    seizoenId: s(i.SeizoenId),
    doelen: leesDoelen(i.Doelen),
    opvolging: leesOpvolging(i.Opvolging),
    afspraken: s(i.Afspraken),
    besproken: s(i.Besproken),
    status: s(i.Status) === 'afgerond' ? 'afgerond' : 'actief',
    door: s(i.Door),
  }),
  huiswerk: (i: Item): HuiswerkOpdracht => ({
    id: i.id,
    titel: s(i.Title),
    uitleg: s(i.Uitleg),
    teamId: s(i.TeamId),
    spelers: leesHuiswerkSpelers(i.Spelers),
    van: s(i.Van),
    deadline: s(i.Deadline),
    voorbeeld: s(i.Voorbeeld),
    door: s(i.Door),
  }),
  huiswerkInzending: (i: Item): HuiswerkInzending => {
    const st = n(i.Sterren)
    return {
      id: i.id,
      opdrachtId: s(i.OpdrachtId),
      persoonId: s(i.PersoonId),
      video: s(i.Video),
      op: s(i.Op),
      door: s(i.Door),
      opmerking: s(i.Opmerking),
      sterren: st && st >= 1 && st <= 5 ? Math.round(st) : null,
      feedback: s(i.Feedback),
      beoordeeldDoor: s(i.BeoordeeldDoor),
      beoordeeldOp: s(i.BeoordeeldOp),
      gedeeld: b(i.Gedeeld),
    }
  },
  avatar: (i: Item) => ({ id: i.id, persoonId: s(i.PersoonId), avatar: s(i.Avatar) }),
  profielfoto: (i: Item) => ({ id: i.id, persoonId: s(i.PersoonId), foto: s(i.Foto) }),
  tornooi: (i: Item): Tornooi => ({
    id: i.id, naam: s(i.Title), soort: leesTornooiSoort(i.Soort), organisator: s(i.Organisator), locatie: s(i.Locatie),
    leeftijden: s(i.Leeftijden), link: s(i.Link), notitie: s(i.Notitie), door: s(i.Door),
  }),
  tornooiEditie: (i: Item): TornooiEditie => ({
    id: i.id, tornooiId: s(i.TornooiId), naam: s(i.Title), van: s(i.Van), tot: s(i.Tot), status: leesEditieStatus(i.Status),
    teamIds: leesTornooiTeams(i.TeamIds), inschrijvenTot: s(i.InschrijvenTot), kost: s(i.Kost), link: s(i.Link), beheerLink: s(i.BeheerLink),
    notitie: s(i.Notitie), evaluatie: s(i.Evaluatie), planning: leesTornooiPlanning(i.Planning), door: s(i.Door),
  }),
  scoutcontact: (i: Item) => ({
    id: i.id,
    club: s(i.Title),
    naam: s(i.Naam),
    functie: s(i.Functie),
    telefoon: s(i.Telefoon),
    email: s(i.Email),
    notitie: s(i.Notitie),
    laatsteContact: s(i.LaatsteContact),
    door: s(i.Door),
    gewijzigd: s(i.Gewijzigd),
  }),
  iopSjabloon: (i: Item): IopSjabloon => ({
    id: i.id,
    titel: s(i.Title),
    omschrijving: s(i.Omschrijving),
    leeftijdId: s(i.LeeftijdId),
    doelen: leesSjabloonDoelen(i.Doelen),
    afspraken: s(i.Afspraken),
    door: s(i.Door),
  }),
  wedstrijdfiche: (i: Item): Fiche => ({
    id: i.id,
    activiteitId: s(i.ActiviteitId),
    selectie: leesSelectie(i.Selectie),
    afwezig: leesAfwezig(i.Afwezig),
    formatie: s(i.Formatie),
    opstelling: leesOpstelling(i.Opstelling),
    gebeurtenissen: leesGebeurtenissen(i.Gebeurtenissen),
    scoreVoor: leesScore(i.ScoreVoor),
    scoreTegen: leesScore(i.ScoreTegen),
    duur: leesDuur(i.Duur, 0),
    verslag: s(i.Verslag),
    door: s(i.Door),
  }),
  aanwezigheden: (i: Item): Aanwezigheden => {
    let ruw: Record<string, unknown> = {}
    try {
      ruw = JSON.parse(s(i.Statussen) || '{}') as Record<string, unknown>
    } catch {
      ruw = {}
    }
    const statussen: Record<string, Aanwezigheid> = {}
    for (const [k, v] of Object.entries(ruw)) if ((AANWEZIGHEID as readonly unknown[]).includes(v)) statussen[k] = v as Aanwezigheid
    return { id: i.id, activiteitId: s(i.ActiviteitId), statussen, staf: leesStaf(i.Staf) }
  },
  leerdoel: (i: Item): Leerdoel => ({
    id: i.id,
    titel: s(i.Title),
    thema: isThema(i.Thema) ? i.Thema : 'balbezit',
    omschrijving: s(i.Omschrijving),
    niveaus: leesNiveaus(i.Niveaus),
    volgorde: n(i.Volgorde) ?? 0,
    onderdeel: isOnderdeel(i.Onderdeel) ? i.Onderdeel : onderdeelVan(isThema(i.Thema) ? i.Thema : 'balbezit'),
    subthema: s(i.Subthema),
    spelfasen: leesLijst(i.Spelfasen),
    principes: leesLijst(i.Principes),
    bron: s(i.Bron),
  }),
  jaarplan: (i: Item): Jaarplan => ({
    id: i.id,
    seizoenId: s(i.SeizoenId),
    leeftijdId: s(i.LeeftijdId),
    periodes: leesPeriodes(i.Periodes),
    door: s(i.Door),
    weken: leesWeken(i.Weken),
    start: /^\d{4}-\d{2}-\d{2}$/.test(s(i.Start)) ? s(i.Start) : '',
    rustweken: leesRustweken(i.Rustweken),
    doelen: leesPlanDoelen(i.Doelen),
  }),
  terrein: (i: Item): Terrein => ({
    id: i.id,
    naam: s(i.Title),
    actief: i.Actief === undefined || i.Actief === null ? true : b(i.Actief),
  }),
  blessure: (i: Item): Blessure => ({
    id: i.id,
    omschrijving: s(i.Title),
    persoonId: s(i.PersoonId),
    start: s(i.Start),
    verwachtHerstel: s(i.VerwachtHerstel),
    status: i.Status === 'hersteld' || i.Status === 'beperkt' ? i.Status : 'geblesseerd',
    soort: s(i.Soort) || 'blessure',
    context: s(i.Context),
    lichaamsdeel: s(i.Lichaamsdeel),
    fase: leesFase(i.Fase, i.Status),
    fasen: leesFaseStappen(i.Fasen),
    beperking: s(i.Beperking),
    hersteld: s(i.Hersteld),
    notities: leesNotities(i.Notities),
    documenten: leesDocumenten(i.Documenten),
  }),
}

export const volledigeNaam = (p: { voornaam: string; achternaam: string }) => `${p.voornaam} ${p.achternaam}`.trim()

// ------------------------------------------------------------------- repo

// Alle schrijfacties gaan via deze klasse en komen in de auditlog.
export class Repo {
  constructor(
    public store: Store,
    public door: string,
  ) {}

  async lijst<T>(lijst: LijstSleutel, f: (i: Item) => T): Promise<T[]> {
    return (await this.store.alle(lijst)).map(f)
  }

  private async log(actie: string, lijst: LijstSleutel, itemId: string, details: unknown) {
    // De auditlog blijft bij de gegevens: medische en sportieve details nooit in de map Gegevens
    const site = LIJSTEN[lijst].site
    await this.store.maak(site === 'medisch' ? 'auditMedisch' : site === 'sportief' ? 'auditSportief' : site === 'financieel' ? 'auditFinancieel' : 'audit', {
      Title: actie,
      Lijst: lijst,
      ItemId: itemId,
      Door: this.door,
      Details: typeof details === 'string' ? details : JSON.stringify(details),
    })
  }

  async maak(lijst: LijstSleutel, velden: Record<string, unknown>): Promise<Item> {
    const item = await this.store.maak(lijst, velden)
    await this.log('AANGEMAAKT', lijst, item.id, velden)
    return item
  }

  async wijzig(lijst: LijstSleutel, id: string, velden: Record<string, unknown>): Promise<void> {
    await this.store.wijzig(lijst, id, velden)
    await this.log('GEWIJZIGD', lijst, id, velden)
  }

  async bulk(lijst: LijstSleutel, nieuw: Record<string, unknown>[], wijzigingen: { id: string; velden: Record<string, unknown> }[], omschrijving: string) {
    const n = await this.store.bulk(lijst, nieuw, wijzigingen)
    await this.log('IMPORT', lijst, '', `${omschrijving}: ${nieuw.length} nieuw, ${wijzigingen.length} bijgewerkt`)
    return n
  }

  async verwijder(lijst: LijstSleutel, id: string, omschrijving = ''): Promise<void> {
    await this.store.verwijder(lijst, id)
    await this.log('VERWIJDERD', lijst, id, omschrijving)
  }

  async logLezing(lijst: LijstSleutel, itemId: string, details: string) {
    await this.log('GELEZEN', lijst, itemId, details)
  }

  // ------------------------------------------------------------ import

  async importOpslaan(bestandsnaam: string, rijen: ImportRij[]): Promise<string> {
    const item = await this.maak('imports', {
      Title: bestandsnaam,
      Status: 'voorbeeld',
      Aantal: rijen.length,
      Rijen: JSON.stringify(rijen),
    })
    return item.id
  }

  async importToepassen(batch: ImportBatch): Promise<number> {
    if (batch.status !== 'voorbeeld') throw new Error(`Deze import is al ${batch.status}.`)
    if (batch.rijen.some((r) => r.fouten.length)) throw new Error('De import bevat nog fouten.')
    await this.wijzig('imports', batch.id, { Status: 'bezig' })
    let aantal = 0
    try {
      for (const r of batch.rijen) {
        const p = await this.store.maak('personen', {
          Title: `${r.voornaam} ${r.achternaam}`,
          Voornaam: r.voornaam,
          Achternaam: r.achternaam,
          Geboortedatum: r.geboortedatum,
          Email: r.email,
          Telefoon: r.telefoon,
          Gearchiveerd: false,
          ImportId: batch.id,
        })
        if (r.teamId) {
          await this.store.maak('spelerTeams', {
            Title: p.id,
            PersoonId: p.id,
            TeamId: r.teamId,
            Van: new Date().toISOString().slice(0, 10),
            ImportId: batch.id,
          })
        }
        aantal++
      }
    } catch (e) {
      await this.wijzig('imports', batch.id, { Status: 'onvolledig' })
      throw new Error(`Import gestopt na ${aantal} rij(en): ${(e as Error).message}. U kan hem terugdraaien.`)
    }
    await this.wijzig('imports', batch.id, { Status: 'toegepast' })
    await this.log('IMPORT', 'imports', batch.id, `${aantal} spelers aangemaakt`)
    return aantal
  }

  async importTerugdraaien(batchId: string): Promise<number> {
    const [teams, personen] = await Promise.all([this.store.alle('spelerTeams'), this.store.alle('personen')])
    for (const t of teams.filter((x) => s(x.ImportId) === batchId)) await this.store.verwijder('spelerTeams', t.id)
    const weg = personen.filter((x) => s(x.ImportId) === batchId)
    for (const p of weg) await this.store.verwijder('personen', p.id)
    await this.wijzig('imports', batchId, { Status: 'teruggedraaid' })
    await this.log('IMPORT TERUGGEDRAAID', 'imports', batchId, `${weg.length} personen verwijderd`)
    return weg.length
  }

  // ---------------------------------------------------------- inrichten

  /** Maakt ontbrekende lijsten en zet de startgegevens. De aanmelder wordt Super Administrator. */
  async inrichten(beheerder: { voornaam: string; achternaam: string; email: string }, melding: (t: string) => void, opties: { alleModulesAan?: boolean } = {}) {
    const ontbrekend = await this.store.ontbrekend()
    // Startgegevens enkel bij een eerste inrichting (bestand net aangemaakt, of nog niemand ingericht).
    // Na een update nooit aanvullen of terugzetten wat de beheerder heeft aangepast of verwijderd.
    const nogNietIngericht = ontbrekend.includes('personen') || (await this.store.alle('personen').catch(() => [])).length === 0
    const startgegevens = async (l: LijstSleutel) => (ontbrekend.includes(l) || nogNietIngericht) && (await this.store.alle(l)).length === 0
    for (const l of ontbrekend) {
      melding(`Bestand ${l} aanmaken...`)
      await this.store.inrichten(l)
    }
    // Ook de afgeschermde mappen Medisch en Sportief meteen aanmaken (met hun eigen auditlog),
    // zodat de beheerder de rechten kan instellen voor er gegevens in komen
    for (const l of ['auditMedisch', 'auditSportief', 'auditFinancieel'] as const) {
      melding(`Map voor ${l === 'auditMedisch' ? 'medische' : l === 'auditSportief' ? 'sportieve' : 'financiële'} gegevens aanmaken...`)
      await this.store.inrichten(l).catch(() => {}) // bestaat al
    }
    if (await startgegevens('modules')) {
      melding('Modules zetten...')
      for (const m of MODULES)
        await this.store.maak('modules', { Title: m.naam, Code: m.code, Nummer: m.nummer, Fase: m.fase, Actief: opties.alleModulesAan || m.actief })
    }
    let rollen = await this.store.alle('rollen')
    if (await startgegevens('rollen')) {
      melding('Rollen en rechten zetten...')
      for (const r of ROLLEN)
        await this.store.maak('rollen', {
          Title: r.naam,
          Code: r.code,
          Rechten: rechtenNaarTekst(r.rechten),
          IsSuper: Boolean(r.isSuper),
          Systeem: true,
        })
      rollen = await this.store.alle('rollen')
    }
    if (await startgegevens('leeftijden')) {
      melding('Leeftijdscategorieen zetten...')
      for (const l of STANDAARD_LEEFTIJDEN)
        await this.store.maak('leeftijden', { Title: l.code, Naam: l.naam, Volgorde: l.volgorde })
    }
    if (await startgegevens('seizoenen')) {
      const nu = new Date()
      const j = nu.getMonth() >= 6 ? nu.getFullYear() : nu.getFullYear() - 1
      await this.store.maak('seizoenen', { Title: `${j}-${j + 1}`, Start: `${j}-07-01`, Einde: `${j + 1}-06-30`, Status: 'actief' })
    }
    const personen = (await this.store.alle('personen')).map(map.persoon)
    let ik = personen.find((p) => p.email.toLowerCase() === beheerder.email.toLowerCase())
    if (!ik) {
      melding('Uzelf als Super Administrator toevoegen...')
      const item = await this.store.maak('personen', {
        Title: `${beheerder.voornaam} ${beheerder.achternaam}`,
        Voornaam: beheerder.voornaam,
        Achternaam: beheerder.achternaam,
        Email: beheerder.email,
        Gearchiveerd: false,
      })
      ik = map.persoon(item)
    }
    const superRol = rollen.map(map.rol).find((r) => r.isSuper)
    const toekenningen = (await this.store.alle('gebruikerRollen')).map(map.gebruikerRol)
    if (superRol && !toekenningen.some((t) => t.persoonId === ik.id && t.rolId === superRol.id)) {
      await this.store.maak('gebruikerRollen', { Title: beheerder.email, PersoonId: ik.id, RolId: superRol.id })
    }
    await this.log('INGERICHT', 'modules', '', `${ontbrekend.length} bestanden aangemaakt`)
    melding('Klaar.')
  }

  /**
   * Eerste inrichting met de gegevens uit de proefomgeving (een back-upbestand): elke lijst die hier nog
   * leeg is, krijgt de items met hun id. Bestaande gegevens worden nooit overschreven. Wie inricht en in de
   * back-up met dezelfde voor- en achternaam staat, krijgt het e-mailadres van de aanmelding.
   */
  async overzetten(data: Record<string, Item[]>, beheerder: { voornaam: string; achternaam: string; email: string }, melding: (t: string) => void) {
    for (const l of await this.store.ontbrekend()) {
      melding(`Bestand ${l} aanmaken...`)
      await this.store.inrichten(l)
    }
    let aantal = 0
    for (const l of Object.keys(LIJSTEN) as LijstSleutel[]) {
      const items = data[l]
      if (!Array.isArray(items) || !items.length || l === 'audit' || l === 'auditMedisch' || l === 'auditSportief' || l === 'auditFinancieel') continue
      melding(`${LIJSTEN[l].naam}: ${items.length} overzetten...`)
      if (await this.store.vulLeeg(l, items)) aantal++
      else melding(`${LIJSTEN[l].naam} bevat al gegevens: niet overschreven.`)
    }
    const klein = (s: unknown) => String(s ?? '').trim().toLowerCase()
    const personen = await this.store.alle('personen')
    if (!personen.some((p) => klein(p.Email) === klein(beheerder.email))) {
      // In de proefomgeving had u een verzonnen adres (bv. beheerder@racone.test): dezelfde naam (één persoon) krijgt het adres van de aanmelding
      const zelfde = personen.filter((p) => !p.Gearchiveerd && klein(p.Voornaam) === klein(beheerder.voornaam) && klein(p.Achternaam) === klein(beheerder.achternaam))
      if (zelfde.length === 1) {
        melding(`${String(zelfde[0].Title)} krijgt het e-mailadres ${beheerder.email}...`)
        await this.store.wijzig('personen', zelfde[0].id, { Email: beheerder.email })
      }
    }
    await this.inrichten(beheerder, melding)
    await this.log('OVERGEZET', 'modules', '', `${aantal} lijsten uit de proefomgeving overgezet`)
  }
}
