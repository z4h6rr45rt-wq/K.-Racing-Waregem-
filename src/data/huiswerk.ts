// Huiswerk (module 23): opdrachten die spelers thuis uitvoeren en filmen, met sterren van de trainer
// en een avatar die spelers vrijspelen. Zuivere functies, getest in huiswerk.test.ts.
//
// Wie ziet wat:
// - staf met recht op het team: alle opdrachten, inzendingen en filmpjes;
// - speler (of ouder van de speler): de eigen opdrachten en het eigen filmpje, van de ploegmaats
//   enkel óf ze ingediend hebben, en hun filmpje alleen als de trainer het gedeeld heeft.

export type Opdracht = {
  id: string
  titel: string
  uitleg: string
  teamId: string
  spelers: string[] // leeg = heel het team
  van: string // vanaf wanneer zichtbaar (JJJJ-MM-DD)
  deadline: string
  voorbeeld: string // optionele link naar een voorbeeld
  door: string
}

export type Inzending = {
  id: string
  opdrachtId: string
  persoonId: string
  video: string // sleutel van het filmpje
  op: string // datum van indienen
  door: string // e-mail van wie uploadde (speler of ouder)
  opmerking: string
  sterren: number | null // 1-5, van de trainer
  feedback: string
  beoordeeldDoor: string
  beoordeeldOp: string
  gedeeld: boolean // trainer laat het team het filmpje zien
}

export type Lid = { teamId: string; persoonId: string; van: string; tot: string | null }

/** Spelers die vandaag in het team zitten */
export const teamSpelers = (st: Lid[], teamId: string, nu: string) =>
  [...new Set(st.filter((x) => x.teamId === teamId && x.van <= nu && (!x.tot || x.tot >= nu)).map((x) => x.persoonId))]

/** Voor wie is de opdracht: de gekozen spelers, of heel het team */
export const voorWie = (o: Pick<Opdracht, 'spelers'>, teamSpelerIds: string[]) => (o.spelers.length ? o.spelers : teamSpelerIds)

export const isVoor = (o: Pick<Opdracht, 'spelers' | 'teamId'>, persoonId: string, teamVan: (teamId: string) => string[]) =>
  o.spelers.length ? o.spelers.includes(persoonId) : teamVan(o.teamId).includes(persoonId)

/** Laatste inzending van een speler voor een opdracht (opnieuw indienen vervangt de vorige) */
export function inzendingVan(inz: Inzending[], opdrachtId: string, persoonId: string): Inzending | undefined {
  return inz.filter((x) => x.opdrachtId === opdrachtId && x.persoonId === persoonId).sort((a, b) => b.op.localeCompare(a.op) || b.id.localeCompare(a.id))[0]
}

export type Stand = 'open' | 'te laat' | 'ingediend' | 'beoordeeld'
export function stand(o: Pick<Opdracht, 'deadline'>, i: Inzending | undefined, nu: string): Stand {
  if (i) return i.sterren ? 'beoordeeld' : 'ingediend'
  return o.deadline && o.deadline < nu ? 'te laat' : 'open'
}

/** Mag deze kijker het filmpje zien? Staf altijd; de speler zelf (of zijn ouder); ploegmaats enkel als de trainer het deelde */
export function magFilmpjeZien(i: Pick<Inzending, 'persoonId' | 'gedeeld'>, kijker: { staf: boolean; eigen: string[]; ploegmaat: boolean }) {
  return kijker.staf || kijker.eigen.includes(i.persoonId) || (i.gedeeld && kijker.ploegmaat)
}

/** Sterren per speler: som van de sterren van de beoordeelde inzendingen (één per opdracht, de laatste) */
export function sterrenVan(inz: Inzending[], persoonId: string): number {
  const perOpdracht = new Map<string, Inzending>()
  for (const x of inz.filter((y) => y.persoonId === persoonId)) {
    const al = perOpdracht.get(x.opdrachtId)
    if (!al || x.op > al.op || (x.op === al.op && x.id > al.id)) perOpdracht.set(x.opdrachtId, x)
  }
  return [...perOpdracht.values()].reduce((t, x) => t + (x.sterren ?? 0), 0)
}

/** Opdrachten die al zichtbaar zijn voor spelers, nieuwste deadline eerst */
export const zichtbaarVoorSpelers = (o: Pick<Opdracht, 'van'>, nu: string) => !o.van || o.van <= nu

export function leesSpelers(v: unknown): string[] {
  return String(v ?? '').split(',').map((x) => x.trim()).filter(Boolean)
}

type PortaalPersoon = { id: string; email: string; gearchiveerd: boolean; fiche: { contactEmail: string; contact2Email: string } }

/** Voor wie een portaalgebruiker huiswerk doet: zichzelf (speler) en/of de kinderen (ouder, via het contact-e-mailadres) */
export function portaalKinderen(personen: PortaalPersoon[], ik: PortaalPersoon, speler: boolean, ouder: boolean): string[] {
  const mail = ik.email.toLowerCase()
  const kids = ouder
    ? personen
        .filter((p) => !p.gearchiveerd && p.id !== ik.id && [p.fiche.contactEmail, p.fiche.contact2Email].some((e) => e && e.toLowerCase() === mail))
        .map((p) => p.id)
    : []
  return [...(speler ? [ik.id] : []), ...kids]
}

// ---------------------------------------------------------------- avatar

export type AvatarKeuze = { huid: string; kapsel: string; haarkleur: string; shirt: string; broek: string; extra: string }
type Onderdeel = { id: string; naam: string; sterren: number }

/**
 * Onderdelen van de avatar. Een onderdeel is vrijgespeeld als de speler minstens zoveel sterren heeft;
 * sterren worden niet uitgegeven. Eigen eenvoudig ontwerp.
 */
export const AVATAR: Record<keyof AvatarKeuze, { naam: string; keuzes: Onderdeel[] }> = {
  huid: { naam: 'Huidskleur', keuzes: [['h1', 'Licht'], ['h2', 'Lichtbruin'], ['h3', 'Bruin'], ['h4', 'Donker']].map(([id, naam]) => ({ id, naam, sterren: 0 })) },
  kapsel: {
    naam: 'Kapsel',
    keuzes: [
      { id: 'kort', naam: 'Kort', sterren: 0 },
      { id: 'lang', naam: 'Lang', sterren: 0 },
      { id: 'staart', naam: 'Paardenstaart', sterren: 5 },
      { id: 'krullen', naam: 'Krullen', sterren: 10 },
      { id: 'kuif', naam: 'Kuif', sterren: 20 },
      { id: 'hanenkam', naam: 'Hanenkam', sterren: 35 },
    ],
  },
  haarkleur: {
    naam: 'Haarkleur',
    keuzes: [
      { id: 'zwart', naam: 'Zwart', sterren: 0 },
      { id: 'bruin', naam: 'Bruin', sterren: 0 },
      { id: 'blond', naam: 'Blond', sterren: 0 },
      { id: 'rood', naam: 'Rood', sterren: 0 },
      { id: 'blauw', naam: 'Blauw', sterren: 25 },
      { id: 'goud', naam: 'Goud', sterren: 50 },
    ],
  },
  shirt: {
    naam: 'Shirt',
    keuzes: [
      { id: 'club', naam: 'Clubshirt', sterren: 0 },
      { id: 'training', naam: 'Trainingsshirt', sterren: 3 },
      { id: 'strepen', naam: 'Gestreept', sterren: 8 },
      { id: 'uit', naam: 'Uitshirt', sterren: 15 },
      { id: 'kapitein', naam: 'Met kapiteinsband', sterren: 30 },
      { id: 'goud', naam: 'Gouden shirt', sterren: 60 },
    ],
  },
  broek: {
    naam: 'Broek',
    keuzes: [
      { id: 'zwart', naam: 'Zwart', sterren: 0 },
      { id: 'wit', naam: 'Wit', sterren: 0 },
      { id: 'rood', naam: 'Rood', sterren: 12 },
    ],
  },
  extra: {
    naam: 'Extra',
    keuzes: [
      { id: 'geen', naam: 'Niets', sterren: 0 },
      { id: 'zweetband', naam: 'Zweetband', sterren: 6 },
      { id: 'bal', naam: 'Bal onder de arm', sterren: 18 },
      { id: 'beker', naam: 'Beker', sterren: 40 },
    ],
  },
}

export const STANDAARD_AVATAR: AvatarKeuze = { huid: 'h1', kapsel: 'kort', haarkleur: 'bruin', shirt: 'club', broek: 'zwart', extra: 'geen' }
export const AVATAR_DELEN = Object.keys(AVATAR) as (keyof AvatarKeuze)[]

export function vrij(deel: keyof AvatarKeuze, id: string, sterren: number) {
  const k = AVATAR[deel].keuzes.find((x) => x.id === id)
  return !!k && k.sterren <= sterren
}

/** Avatar uit JSON; onbekende of (nog) niet vrijgespeelde onderdelen vallen terug op de standaard */
export function leesAvatar(v: unknown, sterren = Infinity): AvatarKeuze {
  let ruw: Record<string, unknown> = {}
  try {
    ruw = typeof v === 'string' && v ? JSON.parse(v) : {}
  } catch {
    ruw = {}
  }
  const uit = { ...STANDAARD_AVATAR }
  for (const d of AVATAR_DELEN) {
    const id = String(ruw?.[d] ?? '')
    if (vrij(d, id, sterren)) uit[d] = id
  }
  return uit
}

/** Volgend onderdeel om vrij te spelen (laagste aantal sterren boven het huidige) */
export function volgende(sterren: number): { deel: string; naam: string; sterren: number } | null {
  const alle = AVATAR_DELEN.flatMap((d) => AVATAR[d].keuzes.map((k) => ({ deel: AVATAR[d].naam, naam: k.naam, sterren: k.sterren })))
  return alle.filter((k) => k.sterren > sterren).sort((a, b) => a.sterren - b.sterren)[0] ?? null
}
