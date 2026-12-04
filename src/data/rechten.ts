// Rechtenlogica (zonder afhankelijkheden, getest in rechten.test.ts).
// Let op: in de versie zonder server is dit een filter in de app. De echte
// afscherming zit in de SharePoint-rechten (zie README, "Beveiliging").

export type Handeling = 'B' | 'A' | 'W' | 'V' | 'G' | 'P' | 'E'
export const HANDELINGEN: [Handeling, string][] = [
  ['B', 'Bekijken'],
  ['A', 'Aanmaken'],
  ['W', 'Wijzigen'],
  ['V', 'Verwijderen'],
  ['G', 'Goedkeuren'],
  ['P', 'Publiceren'],
  ['E', 'Exporteren'],
]

export type RolDef = { id: string; naam: string; isSuper: boolean; rechten: Set<string> }
export type Toekenning = {
  rolId: string
  teamId?: string | null
  leeftijdId?: string | null
  seizoenId?: string | null
}
export type Context = {
  rollen: Map<string, RolDef>
  toekenningen: Toekenning[]
  actieveModules: Set<string>
  actiefSeizoenId: string | null
  /** teamId -> leeftijdId, om leeftijdsscope toe te passen */
  teamLeeftijd: Map<string, string | null>
}

export function leesRechten(tekst: unknown): Set<string> {
  return new Set(
    String(tekst ?? '')
      .split(/[;,\s]+/)
      .map((s) => s.trim())
      .filter((s) => /^[a-z_]+:[BAWVGPE]$/.test(s)),
  )
}

function geldig(t: Toekenning, ctx: Context): boolean {
  return !t.seizoenId || t.seizoenId === ctx.actiefSeizoenId
}

function rolGeeft(rol: RolDef | undefined, module: string, h: Handeling): boolean {
  if (!rol) return false
  if (rol.isSuper) return module !== 'medisch'
  return rol.rechten.has(`${module}:${h}`)
}

/** Recht voor de hele club (teamId leeg) of voor een bepaald team */
export function heeftRecht(ctx: Context, module: string, h: Handeling, teamId?: string | null): boolean {
  if (!ctx.actieveModules.has(module)) return false
  return ctx.toekenningen.some((t) => {
    if (!geldig(t, ctx) || !rolGeeft(ctx.rollen.get(t.rolId), module, h)) return false
    const clubbreed = !t.teamId && !t.leeftijdId
    if (clubbreed) return true
    if (!teamId) return false
    return t.teamId === teamId || (!!t.leeftijdId && ctx.teamLeeftijd.get(teamId) === t.leeftijdId)
  })
}

/** Recht in minstens een scope (voor menu's) */
export function heeftRechtErgens(ctx: Context, module: string, h: Handeling): boolean {
  if (!ctx.actieveModules.has(module)) return false
  return ctx.toekenningen.some((t) => geldig(t, ctx) && rolGeeft(ctx.rollen.get(t.rolId), module, h))
}

export function isSuper(ctx: Context): boolean {
  return ctx.toekenningen.some((t) => geldig(t, ctx) && ctx.rollen.get(t.rolId)?.isSuper)
}

/** Teams waarvoor de gebruiker een recht heeft; null = alle teams */
export function zichtbareTeams(ctx: Context, module: string, h: Handeling, alleTeams: string[]): Set<string> | null {
  if (heeftRecht(ctx, module, h)) return null
  return new Set(alleTeams.filter((t) => heeftRecht(ctx, module, h, t)))
}
