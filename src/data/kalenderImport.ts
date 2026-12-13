// Speelkalender importeren in de planning: zuivere functies (getest in kalenderImport.test.ts).
// Bronnen: een agenda-bestand (.ics) of een tabel (Excel/CSV), bv. uit de downloads van Voetbal Vlaanderen.
// Het juiste formaat van die downloads is niet vastgelegd: kolommen worden op hun naam herkend.

import type { Activiteit } from './planning'

export type KalenderRij = {
  externId: string // UID of wedstrijdnummer uit de bron; leeg als die er niet is
  datum: string // JJJJ-MM-DD
  start: string // UU:MM of leeg (uur onbekend)
  einde: string // UU:MM of leeg
  thuis: string
  uit: string
  locatie: string
  reeks: string
  afgelast: boolean
}

export type Tabel = { rijen: KalenderRij[]; herkend: Record<string, string>; fouten: string[] }

// ---------- hulpjes ----------

const twee = (n: number) => String(n).padStart(2, '0')
export const normaal = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** "Thuis - Uit" (ook –, vs, vs.) in twee delen; anders [tekst, ''] */
export function splitsWedstrijd(t: string): [string, string] {
  const m = t.match(/^(.+?)\s+(?:-|–|—|vs\.?|tegen)\s+(.+)$/i)
  return m ? [m[1].trim(), m[2].trim()] : [t.trim(), '']
}

const isAfgelast = (t: string) => /afgelast|uitgesteld|geannuleerd|cancel|forfait|remis|annul/i.test(t)

/** Datum uit tekst, Date of Excel-getal naar JJJJ-MM-DD */
export function leesDatum(w: unknown): string {
  if (w instanceof Date && !isNaN(w.getTime())) return `${w.getUTCFullYear()}-${twee(w.getUTCMonth() + 1)}-${twee(w.getUTCDate())}`
  if (typeof w === 'number' && w > 20000 && w < 80000) return new Date(Date.UTC(1899, 11, 30) + Math.floor(w) * 864e5).toISOString().slice(0, 10)
  const t = String(w ?? '').trim()
  let m = t.match(/(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (m) return `${m[1]}-${twee(+m[2])}-${twee(+m[3])}`
  m = t.match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/)
  if (m) {
    const j = m[3].length === 2 ? 2000 + +m[3] : +m[3]
    if (+m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31) return `${j}-${twee(+m[2])}-${twee(+m[1])}`
  }
  return ''
}

/** Uur uit tekst (15:00, 15u00, 15h, 15.30), Date of Excel-fractie naar UU:MM */
export function leesUur(w: unknown): string {
  if (w instanceof Date && !isNaN(w.getTime())) return `${twee(w.getUTCHours())}:${twee(w.getUTCMinutes())}`
  if (typeof w === 'number' && w >= 0 && w < 1) {
    const min = Math.round(w * 1440)
    return `${twee(Math.floor(min / 60) % 24)}:${twee(min % 60)}`
  }
  const t = String(w ?? '').trim()
  const m = t.match(/(?:^|\D)(\d{1,2})\s*[:uUhH.]\s*(\d{2})?(?!\d)/) ?? t.match(/^(\d{1,2})$/)
  if (!m) return ''
  const u = +m[1]
  const mi = m[2] ? +m[2] : 0
  return u < 24 && mi < 60 ? `${twee(u)}:${twee(mi)}` : ''
}

export function plusMinuten(uur: string, min: number): string {
  if (!uur) return ''
  const t = Math.min(23 * 60 + 59, +uur.slice(0, 2) * 60 + +uur.slice(3, 5) + min)
  return `${twee(Math.floor(t / 60))}:${twee(t % 60)}`
}

// ---------- ICS ----------

const ontsnap = (t: string) => t.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim()

/** Tijdstip uit een ICS-waarde naar lokale datum en uur van de club (Europe/Brussels) */
function icsTijd(waarde: string, params: string): { datum: string; uur: string } {
  const m = waarde.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/)
  if (!m) return { datum: '', uur: '' }
  if (!m[4] || /VALUE=DATE(?!-)/i.test(params)) return { datum: `${m[1]}-${m[2]}-${m[3]}`, uur: '' }
  if (m[7]) {
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]))
    const delen = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d)
    const p = (k: string) => delen.find((x) => x.type === k)?.value ?? ''
    return { datum: `${p('year')}-${p('month')}-${p('day')}`, uur: `${p('hour')}:${p('minute')}` }
  }
  return { datum: `${m[1]}-${m[2]}-${m[3]}`, uur: `${m[4]}:${m[5]}` }
}

export function leesIcs(tekst: string): KalenderRij[] {
  const regels = tekst.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n')
  const uit: KalenderRij[] = []
  let ev: Record<string, { w: string; p: string }> | null = null
  for (const r of regels) {
    if (r === 'BEGIN:VEVENT') ev = {}
    else if (r === 'END:VEVENT' && ev) {
      const start = icsTijd(ev.DTSTART?.w ?? '', ev.DTSTART?.p ?? '')
      const einde = icsTijd(ev.DTEND?.w ?? '', ev.DTEND?.p ?? '')
      const titel = ontsnap(ev.SUMMARY?.w ?? '').replace(/^(afgelast|uitgesteld|cancelled)\s*:\s*/i, '')
      const [thuis, bez] = splitsWedstrijd(titel)
      if (start.datum)
        uit.push({
          externId: ev.UID?.w.trim() ?? '',
          datum: start.datum,
          start: start.uur,
          einde: einde.datum === start.datum ? einde.uur : '',
          thuis,
          uit: bez,
          locatie: ontsnap(ev.LOCATION?.w ?? ''),
          reeks: ontsnap(ev.CATEGORIES?.w ?? ''),
          afgelast: /CANCELLED/i.test(ev.STATUS?.w ?? '') || isAfgelast(ev.SUMMARY?.w.split(':')[0] ?? ''),
        })
      ev = null
    } else if (ev) {
      const i = r.indexOf(':')
      if (i < 1) continue
      const [naam, ...params] = r.slice(0, i).split(';')
      const k = naam.toUpperCase()
      if (!(k in ev)) ev[k] = { w: r.slice(i + 1), p: params.join(';') }
    }
  }
  return uit
}

// ---------- tabel (Excel/CSV) ----------

/** Uur dat mee in de datumkolom staat ("12/09/2026 15:00" of een Excel-datum met tijd) */
function uurInDatum(w: unknown): string {
  if (w instanceof Date) return w.getUTCHours() || w.getUTCMinutes() ? leesUur(w) : ''
  if (typeof w === 'number') return w % 1 ? leesUur(w % 1) : ''
  return leesUur(String(w ?? '').replace(/^\S+\s*/, ''))
}

const KOPPEN: Record<string, string[]> = {
  datum: ['datum', 'date', 'wedstrijddatum', 'speeldatum', 'dag'],
  uur: ['uur', 'tijd', 'aanvang', 'aanvangsuur', 'aftrap', 'beginuur', 'heure', 'time', 'kick off'],
  thuis: ['thuis', 'thuisploeg', 'thuisclub', 'thuisteam', 'home', 'locaux', 'visites', 'equipe a', 'ploeg a'],
  uit: ['uit', 'uitploeg', 'bezoekers', 'bezoekende ploeg', 'bezoeker', 'away', 'visiteurs', 'equipe b', 'ploeg b'],
  wedstrijd: ['wedstrijd', 'match', 'ontmoeting', 'rencontre'],
  locatie: ['terrein', 'locatie', 'adres', 'stadion', 'plaats', 'terrain', 'accommodatie', 'sportpark'],
  reeks: ['reeks', 'competitie', 'afdeling', 'serie', 'reeksnaam', 'division', 'categorie', 'competition'],
  nummer: ['nummer', 'wedstrijdnummer', 'wedstrijdnr', 'matchnummer', 'matchnr', 'nr', 'id', 'numero'],
  status: ['status', 'opmerking', 'statut'],
}

function zoekKolommen(kop: string[]): Record<string, number> {
  const n = kop.map((k) => normaal(k))
  const uit: Record<string, number> = {}
  const vrij = (i: number) => i >= 0 && !Object.values(uit).includes(i)
  // eerst exacte namen, daarna kolommen die met een (langere) naam beginnen
  for (const [veld, namen] of Object.entries(KOPPEN)) {
    const i = n.findIndex((k) => namen.includes(k))
    if (vrij(i)) uit[veld] = i
  }
  for (const [veld, namen] of Object.entries(KOPPEN)) {
    if (veld in uit) continue
    const i = n.findIndex((k, j) => vrij(j) && !!k && namen.some((x) => x.length > 3 && k.startsWith(x)))
    if (vrij(i)) uit[veld] = i
  }
  return uit
}

/** Tabel met een kopregel (eerste regel waarin een datumkolom herkend wordt, binnen de eerste 10) */
export function leesTabel(data: unknown[][]): Tabel {
  const fouten: string[] = []
  const kopIndex = data.slice(0, 10).findIndex((r) => {
    const k = zoekKolommen(r.map((c) => String(c ?? '')))
    return 'datum' in k && ('thuis' in k || 'wedstrijd' in k)
  })
  if (kopIndex < 0) {
    fouten.push('Geen kopregel gevonden met een kolom Datum en een kolom Thuis/Bezoekers of Wedstrijd.')
    return { rijen: [], herkend: {}, fouten }
  }
  const kop = data[kopIndex].map((c) => String(c ?? '').trim())
  const k = zoekKolommen(kop)
  const herkend = Object.fromEntries(Object.entries(k).map(([veld, i]) => [veld, kop[i]]))
  const rijen: KalenderRij[] = []
  for (const r of data.slice(kopIndex + 1)) {
    const cel = (veld: string) => (veld in k ? r[k[veld]] : '')
    const tekst = (veld: string) => String(cel(veld) ?? '').trim()
    const datum = leesDatum(cel('datum'))
    if (!datum) continue
    let [thuis, bez] = [tekst('thuis'), tekst('uit')]
    if (!thuis && 'wedstrijd' in k) [thuis, bez] = splitsWedstrijd(tekst('wedstrijd'))
    if (!thuis && !bez) continue
    rijen.push({
      externId: tekst('nummer'),
      datum,
      start: 'uur' in k ? leesUur(cel('uur')) : uurInDatum(cel('datum')),
      einde: '',
      thuis,
      uit: bez,
      locatie: tekst('locatie'),
      reeks: tekst('reeks'),
      afgelast: isAfgelast(tekst('status')),
    })
  }
  if (!rijen.length) fouten.push('Geen wedstrijden gevonden onder de kopregel.')
  return { rijen, herkend, fouten }
}

// ---------- vergelijken met de planning ----------

export type Voorstel = {
  sleutel: string
  rij: KalenderRij
  thuisUit: 'thuis' | 'uit'
  tegenstander: string
  einde: string
  soort: 'nieuw' | 'gewijzigd' | 'zelfde'
  bestaand?: Activiteit
  verschillen: string[]
}

/** Hoort de wedstrijd bij onze club? (zoekwoord in thuis- of bezoekende ploeg) */
export function vanOnzeClub(r: KalenderRij, zoek: string) {
  const z = normaal(zoek)
  return !z || normaal(r.thuis).includes(z) || normaal(r.uit).includes(z)
}

export function voorstellen(
  rijen: KalenderRij[],
  bestaande: Activiteit[],
  o: { teamId: string; zoek: string; duur: number; vanaf?: string; reeks?: string },
): Voorstel[] {
  const z = normaal(o.zoek)
  const vanTeam = bestaande.filter((a) => a.soort === 'wedstrijd' && a.teamIds.includes(o.teamId))
  const gezien = new Set<string>()
  const uit: Voorstel[] = []
  for (const r of rijen) {
    if (!vanOnzeClub(r, o.zoek)) continue
    if (o.vanaf && r.datum < o.vanaf) continue
    if (o.reeks && r.reeks !== o.reeks) continue
    const thuis = !z || normaal(r.thuis).includes(z) || !r.uit
    const tegenstander = thuis ? r.uit : r.thuis
    const sleutel = r.externId || `${r.datum}|${normaal(tegenstander)}`
    if (gezien.has(sleutel)) continue
    gezien.add(sleutel)
    const einde = r.einde || (r.start ? plusMinuten(r.start, o.duur) : '')
    const bestaand =
      (r.externId && vanTeam.find((a) => a.externId === r.externId)) ||
      vanTeam.find((a) => a.datum === r.datum && normaal(a.tegenstander) === normaal(tegenstander)) ||
      undefined
    const verschillen: string[] = []
    if (bestaand) {
      if (bestaand.datum !== r.datum) verschillen.push(`datum ${bestaand.datum} → ${r.datum}`)
      if (r.start && bestaand.start !== r.start) verschillen.push(`uur ${bestaand.start} → ${r.start}`)
      if (r.locatie && bestaand.locatie !== r.locatie) verschillen.push(`terrein ${bestaand.locatie || '-'} → ${r.locatie}`)
      if (r.afgelast !== (bestaand.status === 'afgelast')) verschillen.push(r.afgelast ? 'afgelast' : 'niet meer afgelast')
    }
    uit.push({ sleutel, rij: r, thuisUit: thuis ? 'thuis' : 'uit', tegenstander, einde, soort: !bestaand ? 'nieuw' : verschillen.length ? 'gewijzigd' : 'zelfde', bestaand, verschillen })
  }
  return uit.sort((a, b) => (a.rij.datum + a.rij.start).localeCompare(b.rij.datum + b.rij.start))
}

/** Velden voor een nieuwe wedstrijd in RO_Activiteiten */
export function nieuweWedstrijd(v: Voorstel, teamId: string, titel: string, door: string) {
  return {
    Title: titel,
    Soort: 'wedstrijd',
    Datum: v.rij.datum,
    Start: v.rij.start,
    Einde: v.einde || v.rij.start,
    TeamIds: teamId,
    Locatie: v.rij.locatie,
    Tegenstander: v.tegenstander,
    ThuisUit: v.thuisUit,
    Status: v.rij.afgelast ? 'afgelast' : 'gepland',
    Notitie: v.rij.start ? '' : 'Uur nog niet gekend in de speelkalender.',
    ReeksId: '',
    Door: door,
    ExternId: v.rij.externId,
  }
}

/** Enkel de gewijzigde velden van een bestaande wedstrijd (titel, notitie, selectie ... blijven) */
export function wijzigingen(v: Voorstel): Record<string, string> {
  const b = v.bestaand!
  const w: Record<string, string> = {}
  if (b.datum !== v.rij.datum) w.Datum = v.rij.datum
  if (v.rij.start && b.start !== v.rij.start) {
    w.Start = v.rij.start
    w.Einde = v.einde || v.rij.start
  }
  if (v.rij.locatie && b.locatie !== v.rij.locatie) w.Locatie = v.rij.locatie
  if (v.rij.afgelast !== (b.status === 'afgelast')) w.Status = v.rij.afgelast ? 'afgelast' : 'gepland'
  if (v.rij.externId && !b.externId) w.ExternId = v.rij.externId
  return w
}
