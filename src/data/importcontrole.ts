// Controle van een spelersimport (CSV) voor het voorbeeld. Zuivere functies.

export type ImportRij = {
  rij: number
  voornaam: string
  achternaam: string
  geboortedatum: string // JJJJ-MM-DD of leeg
  email: string
  telefoon: string
  team: string
  teamId: string | null
  fouten: string[]
}

export function leesDatum(waarde: string): string | null | 'ongeldig' {
  const w = waarde.trim()
  if (!w) return null
  let j: number, m: number, d: number
  let r = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(w)
  if (r) [j, m, d] = [Number(r[1]), Number(r[2]), Number(r[3])]
  else {
    r = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(w)
    if (!r) return 'ongeldig'
    ;[d, m, j] = [Number(r[1]), Number(r[2]), Number(r[3])]
  }
  const dt = new Date(Date.UTC(j, m - 1, d))
  if (dt.getUTCFullYear() !== j || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return 'ongeldig'
  return `${j}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

const sleutel = (v: string, a: string, g: string) => `${v.toLowerCase()}|${a.toLowerCase()}|${g}`

export function controleer(
  invoer: Record<string, string>[],
  bestaand: { voornaam: string; achternaam: string; geboortedatum: string; email: string }[],
  teams: { id: string; naam: string }[],
  vandaag = new Date().toISOString().slice(0, 10),
): ImportRij[] {
  const gekend = new Set(bestaand.map((p) => sleutel(p.voornaam, p.achternaam, p.geboortedatum)))
  const mails = new Set(bestaand.map((p) => p.email.toLowerCase()).filter(Boolean))
  const inBestand = new Set<string>()
  const teamOpNaam = new Map(teams.map((t) => [t.naam.trim().toLowerCase(), t.id]))

  return invoer.map((r, i) => {
    const fouten: string[] = []
    const voornaam = (r.voornaam ?? '').trim()
    const achternaam = (r.achternaam ?? '').trim()
    const email = (r.email ?? '').trim()
    const team = (r.team ?? '').trim()
    if (!voornaam) fouten.push('voornaam ontbreekt')
    if (!achternaam) fouten.push('achternaam ontbreekt')

    const d = leesDatum(r.geboortedatum ?? '')
    let geboortedatum = ''
    // geboortedatum is optioneel; ingevuld moet ze kloppen
    if (d === null) geboortedatum = ''
    else if (d === 'ongeldig') fouten.push('geboortedatum ongeldig (gebruik JJJJ-MM-DD of DD/MM/JJJJ)')
    else if (d > vandaag || d < '1900-01-01') fouten.push('geboortedatum onmogelijk')
    else geboortedatum = d

    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fouten.push('e-mailadres ongeldig')
    else if (email && mails.has(email.toLowerCase())) fouten.push('e-mailadres bestaat al')

    const teamId = team ? teamOpNaam.get(team.toLowerCase()) ?? null : null
    if (team && !teamId) fouten.push(`team "${team}" bestaat niet in het actieve seizoen`)

    if (voornaam && achternaam && (geboortedatum || d === null)) {
      const k = sleutel(voornaam, achternaam, geboortedatum)
      if (gekend.has(k)) fouten.push(geboortedatum ? 'speler bestaat al (zelfde naam en geboortedatum)' : 'speler met dezelfde naam bestaat al (zonder geboortedatum)')
      else if (inBestand.has(k)) fouten.push('dubbele rij in het bestand')
      inBestand.add(k)
    }

    return {
      rij: i + 1,
      voornaam,
      achternaam,
      geboortedatum,
      email,
      telefoon: (r.telefoon ?? '').trim(),
      team,
      teamId,
      fouten,
    }
  })
}

// Kolomnamen die we herkennen (zonder hoofdletters, accenten of spaties)
const KOLOMMEN: Record<string, string> = {
  voornaam: 'voornaam',
  firstname: 'voornaam',
  achternaam: 'achternaam',
  familienaam: 'achternaam',
  naam: 'achternaam',
  lastname: 'achternaam',
  geboortedatum: 'geboortedatum',
  geboorte: 'geboortedatum',
  birthdate: 'geboortedatum',
  email: 'email',
  emailadres: 'email',
  mail: 'email',
  telefoon: 'telefoon',
  gsm: 'telefoon',
  tel: 'telefoon',
  team: 'team',
  ploeg: 'team',
}

export function kolomnaam(kop: string): string {
  const k = kop.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')
  return KOLOMMEN[k] ?? k
}
