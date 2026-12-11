import { describe, expect, it } from 'vitest'
import { LIJSTEN } from './schema'
import { LEGE_FICHE, type ExterneSpeler } from './scouting'
import { FICHE_TEKSTKOLOMMEN, LEGE_SPELERSFICHE, ficheFout, ficheNaarVelden, ficheUitFormulier, ficheUitScouting, leesFiche, parcoursSeizoenen, verborgenVelden } from './spelersfiche'

describe('spelersfiche', () => {
  it('leest een oud item zonder fichekolommen als lege fiche', () => {
    expect(leesFiche({ id: '1', Voornaam: 'Test', Achternaam: 'Speler' })).toEqual(LEGE_SPELERSFICHE)
  })

  it('alle fichekolommen staan in RO_Personen', () => {
    const kol = LIJSTEN.personen.kolommen as Record<string, string>
    for (const k of [...Object.values(FICHE_TEKSTKOLOMMEN), 'Geslacht', 'Voet', 'Lengte', 'Gewicht', 'Parcours']) expect(kol[k], k).toBeTruthy()
    // bestaande kolommen blijven
    for (const k of ['Voornaam', 'Achternaam', 'Geboortedatum', 'Email', 'Telefoon', 'Gearchiveerd', 'ImportId']) expect(kol[k], k).toBeTruthy()
  })

  it('heen en terug via de velden van een item', () => {
    const f = { ...LEGE_SPELERSFICHE, geslacht: 'meisje' as const, positie: 'spits', voet: 'links' as const, lengte: 150, woonplaats: 'Fictiefdorp', parcours: [{ seizoen: '2025-2026', club: 'FC Fictief', competitie: '', categorie: 'U12', trainer: '', coordinator: '' }] }
    expect(leesFiche(ficheNaarVelden(f))).toEqual(f)
  })

  it('leest een formulier, met parcours per seizoen', () => {
    const waarden: Record<string, string> = { woonplaats: ' Fictiefdorp ', geslacht: 'x', voet: 'rechts', lengte: '152,5', 'parcours|2025-2026|club': 'FC Test', 'parcours|2024-2025|club': '' }
    const f = ficheUitFormulier((k) => waarden[k] ?? '', ['2025-2026', '2024-2025'])
    expect(f.woonplaats).toBe('Fictiefdorp')
    expect(f.geslacht).toBe('')
    expect(f.voet).toBe('rechts')
    expect(f.lengte).toBe(152.5)
    expect(f.parcours).toEqual([{ seizoen: '2025-2026', club: 'FC Test', competitie: '', categorie: '', trainer: '', coordinator: '' }])
  })

  it('verborgen velden bewaren adres, school, tweede contact, lengte, gewicht en parcours bij opslaan', () => {
    const seizoenen = ['2025-2026', '2024-2025']
    const f = {
      ...LEGE_SPELERSFICHE, adres: 'Teststraat 1', postcode: '9999', toestemming: '2026-01-01', contactNaam: 'Testmama', contactRelatie: 'moeder', contact2Naam: 'Testpapa', contact2Telefoon: '0470 00 00 00',
      schoolNaam: 'Testschool', onderwijsvorm: 'ASO', leerjaar: '1e', lengte: 152, gewicht: 41,
      parcours: [{ seizoen: '2025-2026', club: 'FC Fictief', competitie: 'Gewestelijk', categorie: 'U12', trainer: 'T', coordinator: 'C' }],
    }
    // zichtbaar formulier: enkel de nog getoonde velden; de rest komt uit de verborgen velden
    const zichtbaar: Record<string, string> = { contactNaam: 'Testmama' }
    const waarden = { ...Object.fromEntries(verborgenVelden(f, seizoenen)), ...zichtbaar }
    expect(ficheUitFormulier((k) => waarden[k] ?? '', seizoenen)).toEqual(f)
  })

  it('bij aansluiting gaan de contactgegevens mee, ook zonder toestemmingsdatum', () => {
    const sp = { ...LEGE_FICHE, naam: 'Test Speler', contactNaam: 'Testmama', contactTelefoon: '0470 00 00 00', contactEmail: 'mama@voorbeeld.test', adres: 'Teststraat 1' } as unknown as ExterneSpeler
    const f = ficheUitScouting(sp)
    expect([f.contactNaam, f.contactTelefoon, f.contactEmail]).toEqual(['Testmama', '0470 00 00 00', 'mama@voorbeeld.test'])
    expect(f.adres).toBe('') // adres enkel met een vroegere toestemmingsdatum
  })

  it('lege fiche is geldig, foute waarden niet', () => {
    expect(ficheFout(LEGE_SPELERSFICHE)).toBeNull()
    expect(ficheFout({ ...LEGE_SPELERSFICHE, contactEmail: 'geen-adres' })).toMatch(/e-mailadres/)
    expect(ficheFout({ ...LEGE_SPELERSFICHE, lengte: 1.5 })).toMatch(/centimeter/)
  })

  it('parcours toont de drie vorige seizoenen en wat al ingevuld is', () => {
    expect(parcoursSeizoenen({ parcours: [{ seizoen: '2019-2020', club: 'x', competitie: '', categorie: '', trainer: '', coordinator: '' }] }, 2026)).toEqual(['2025-2026', '2024-2025', '2023-2024', '2019-2020'])
  })
})
