// Staf van het actieve seizoen met hun rollen en teams, voor doelgroepen (mededelingen, enquêtes).
import { map, volledigeNaam } from '../../data/repo'
import { profielVan, type Ik } from '../../data/communicatie'
import type { useSessie } from '../../sessie'

type Sessie = ReturnType<typeof useSessie>

/** Stafleden met een rol die het recht `<module>:B` geeft, plus mijn eigen profiel */
export async function laadStaf(s: Sessie, module: string) {
  const [tk, ps] = await Promise.all([s.repo.lijst('gebruikerRollen', map.gebruikerRol), s.repo.lijst('personen', map.persoon)])
  const seizoenId = s.actiefSeizoen?.id ?? null
  const rolCode = new Map(s.rollen.map((r) => [r.id, r.code]))
  const mag = new Set(s.rollen.filter((r) => r.isSuper || r.rechten.has(`${module}:B`)).map((r) => r.id))
  const staf = ps
    .filter((p) => !p.gearchiveerd && p.email && tk.some((t) => t.persoonId === p.id && mag.has(t.rolId) && (!t.seizoenId || t.seizoenId === seizoenId)))
    .map((p) => ({ persoon: p, email: p.email, profiel: profielVan(p.id, p.email, tk, rolCode, s.teams, seizoenId) }))
    .sort((a, b) => volledigeNaam(a.persoon).localeCompare(volledigeNaam(b.persoon)))
  const ik: Ik = profielVan(s.persoon.id, s.email, tk, rolCode, s.teams, seizoenId)
  const perEmail = new Map(ps.filter((p) => p.email).map((p) => [p.email.toLowerCase(), p]))
  const naamVan = (email: string) => {
    const p = perEmail.get(email.toLowerCase())
    return p ? volledigeNaam(p) : email
  }
  return { staf, ik, perEmail, naamVan }
}
