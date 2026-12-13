import { describe, expect, it } from 'vitest'
import { dubbels, leesPositie, leesScoutLijst, raadKoppeling } from './scoutingImport'
import type { ExterneSpeler } from './scouting'

// Fictieve spelers
const BESTAND = [
  ['Scoutinglijst (fictief)'],
  ['Voornaam', 'Achternaam', 'Geboortedatum', 'Club', 'Positie', 'Voorkeursvoet', 'GSM ouder', 'E-mail', 'Opmerkingen', 'Lengte'],
  ['Lou', 'Verzonnen', '14/03/2015', 'FC Fictief', 'keeper', 'L', '0470 00 00 00', 'Ouder@Voorbeeld.test', 'Goede reflexen', '142'],
  ['Mo', 'Bedacht', '', 'SV Voorbeeld', 'rechtsbuiten', 'rechts', '', 'geen-adres', '', 'groot'],
  ['', '', '', '', '', '', '', '', '', ''],
  ['', '', '2016-01-01', 'FC Fictief', '', '', '', '', '', ''],
  ['Lou', 'Verzonnen', '2015-03-14', '', '', '', '', '', '', ''],
]

describe('scoutinglijst lezen', () => {
  it('kolommen op naam, voornaam en achternaam samen, positie en voet vertaald', () => {
    const r = leesScoutLijst(BESTAND)
    expect(r.herkend).toMatchObject({ voornaam: 'Voornaam', achternaam: 'Achternaam', geboortedatum: 'Geboortedatum', voet: 'Voorkeursvoet', contactEmail: 'E-mail', notitie: 'Opmerkingen' })
    expect(r.rijen).toHaveLength(4)
    expect(r.rijen[0]).toMatchObject({ rij: 3, naam: 'Lou Verzonnen', geboortedatum: '2015-03-14', geboortejaar: 2015, positie: 'doelman', voet: 'links', contactEmail: 'ouder@voorbeeld.test', lengte: 142, fout: '' })
    expect(r.rijen[1]).toMatchObject({ positie: 'flankaanvaller', voet: 'rechts', lengte: null, fout: 'e-mailadres "geen-adres" klopt niet' })
    expect(r.rijen[2].fout).toBe('geen naam')
  })
  it('posities: lijst van de app, synoniemen, anders de tekst zelf', () => {
    expect(leesPositie('Spits')).toBe('spits')
    expect(leesPositie('CV')).toBe('centrale verdediger')
    expect(leesPositie('libero links')).toBe('centrale verdediger')
    expect(leesPositie('Joker')).toBe('Joker')
  })
  it('dubbels: al in scouting of twee keer in het bestand', () => {
    const { rijen } = leesScoutLijst(BESTAND)
    const d = dubbels(rijen, [])
    expect(d.get(7)).toBe('staat twee keer in het bestand')
    expect(d.has(3)).toBe(false)
    const metBestaand = dubbels(rijen, [{ naam: 'lou  verzonnen', geboortejaar: 2015 } as ExterneSpeler])
    expect(metBestaand.get(3)).toBe('staat al in scouting')
    expect(dubbels(rijen, [{ naam: 'Lou Verzonnen', geboortejaar: 2014 } as ExterneSpeler]).has(3)).toBe(false)
  })
  it('enkel een jaartal in de kolom geboortedatum', () => {
    expect(leesScoutLijst([['Naam', 'Geboortedatum'], ['A B', '2014']]).rijen[0]).toMatchObject({ geboortejaar: 2014, geboortedatum: '' })
  })
  it('ruimere kolomnamen en kopregel lager in het blad', () => {
    const data = [...Array.from({ length: 14 }, () => ['']), ['NAAM + VOORNAAM', 'Geboortedatum speler', 'Huidige club speler', 'GSM-nummer'], ['Verzonnen Lou', '2015-03-14', 'FC Fictief', '0470']]
    expect(raadKoppeling(data)).toEqual({ kop: 14, kolommen: { naam: 0, geboortedatum: 1, club: 2 } })
    expect(leesScoutLijst(data).rijen[0]).toMatchObject({ naam: 'Verzonnen Lou', geboortejaar: 2015, club: 'FC Fictief' })
  })
  it('zelf gekoppelde kolommen', () => {
    const data = [['Wie', 'Wanneer', 'Ploeg'], ['Lou Verzonnen', '14/03/2015', 'FC Fictief']]
    expect(leesScoutLijst(data).rijen).toHaveLength(0)
    expect(leesScoutLijst(data, { kop: 0, kolommen: { naam: 0, geboortedatum: 1, club: 2 } }).rijen[0]).toMatchObject({ naam: 'Lou Verzonnen', geboortedatum: '2015-03-14', club: 'FC Fictief' })
  })
  it('geen kopregel', () => {
    expect(leesScoutLijst([['Iets', 'Anders']]).fouten[0]).toMatch(/Geen kolom met de naam/)
  })
})
