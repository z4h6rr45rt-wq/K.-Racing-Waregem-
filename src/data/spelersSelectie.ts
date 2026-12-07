// Spelersbeheer: meerdere spelers tegelijk bewerken (rugnummers, team).
export type SelRij = { stId: string; persoonId: string; teamId: string; rugnummer: number | null; naam: string }

/** Nieuwe rugnummers nakijken: 1 tot 99 en uniek binnen het team (ook tegenover wie niet geselecteerd is) */
export function rugnummerFouten(alle: SelRij[], nieuw: Record<string, string>): string[] {
  const f: string[] = []
  const na = alle.map((r) => {
    if (!(r.stId in nieuw)) return r
    const v = nieuw[r.stId].trim()
    if (v && !/^\d{1,2}$/.test(v)) f.push(`${r.naam}: rugnummer ${v} is ongeldig (1 tot 99).`)
    return { ...r, rugnummer: v && /^\d{1,2}$/.test(v) && Number(v) > 0 ? Number(v) : null }
  })
  const gezien = new Map<string, SelRij>()
  for (const r of na) {
    if (r.rugnummer === null) continue
    const k = `${r.teamId}|${r.rugnummer}`
    const ander = gezien.get(k)
    if (ander && (r.stId in nieuw || ander.stId in nieuw)) f.push(`Rugnummer ${r.rugnummer} staat twee keer in hetzelfde team (${ander.naam} en ${r.naam}).`)
    gezien.set(k, r)
  }
  return f
}

/**
 * Wat er gebeurt als de selectie naar een team gaat. Wie er al in zit, slaan we over.
 * Het rugnummer gaat mee als het in het doelteam nog vrij is.
 */
export function naarTeamPlan(selectie: SelRij[], doelTeamId: string, alle: SelRij[]) {
  const inDoel = new Set(alle.filter((r) => r.teamId === doelTeamId).map((r) => r.persoonId))
  const bezet = new Set(alle.filter((r) => r.teamId === doelTeamId).map((r) => r.rugnummer))
  const mee: { rij: SelRij; rugnummer: number | null }[] = []
  const overgeslagen: SelRij[] = []
  for (const r of selectie) {
    if (r.teamId === doelTeamId || inDoel.has(r.persoonId)) {
      overgeslagen.push(r)
      continue
    }
    inDoel.add(r.persoonId)
    const rug = r.rugnummer !== null && !bezet.has(r.rugnummer) ? r.rugnummer : null
    if (rug !== null) bezet.add(rug)
    mee.push({ rij: r, rugnummer: rug })
  }
  return { mee, overgeslagen }
}
