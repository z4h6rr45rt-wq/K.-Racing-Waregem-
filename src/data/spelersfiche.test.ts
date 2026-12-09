import { describe, expect, it } from 'vitest'
import { LIJSTEN } from './schema'
import { FICHE_TEKSTKOLOMMEN, LEGE_SPELERSFICHE, ficheFout, ficheNaarVelden, ficheUitFormulier, leesFiche, parcoursSeizoenen } from './spelersfiche'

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

  it('lege fiche is geldig, foute waarden niet', () => {
    expect(ficheFout(LEGE_SPELERSFICHE)).toBeNull()
    expect(ficheFout({ ...LEGE_SPELERSFICHE, contactEmail: 'geen-adres' })).toMatch(/e-mailadres/)
    expect(ficheFout({ ...LEGE_SPELERSFICHE, lengte: 1.5 })).toMatch(/centimeter/)
  })

  it('parcours toont de drie vorige seizoenen en wat al ingevuld is', () => {
    expect(parcoursSeizoenen({ parcours: [{ seizoen: '2019-2020', club: 'x', competitie: '', categorie: '', trainer: '', coordinator: '' }] }, 2026)).toEqual(['2025-2026', '2024-2025', '2023-2024', '2019-2020'])
  })
})
