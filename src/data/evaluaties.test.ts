import { describe, expect, it } from 'vitest'
import {
  formulierenVoor, gemiddelden, ingevuld, laatsteZelf, leesCriteria, leesSchaal, leesScores, leesVoor, mag, magStafDelen, magStafWijzigen, magStafZien, magZien, rubriekenVoor, standaardFormulieren, trainerFormulieren, trend, vorigeEvaluatie,
  type EvalRecht, type Evaluatie, type Formulier, type StafEvaluatie,
  leesNamen,
  groepen,
  groepGemiddelde,
  ontbrekendVerplicht,
  verschuif,
  kopie,
} from './evaluaties'

const form = (v: Partial<Formulier>): Formulier => ({ id: 'f', naam: 'F', leeftijden: [], doelgroep: 'alle', schaal: leesSchaal(''), criteria: [], actief: true, door: '', ...v })
const ev = (v: Partial<Evaluatie>): Evaluatie => ({
  id: 'e', persoonId: 'p', teamId: 't', formulierId: 'f', periode: '', datum: '2026-12-01', scores: {}, opmerkingen: {}, sterktes: '', werkpunten: '',
  status: 'concept', door: 'trainer@club.be', goedgekeurdDoor: '', feedback: '', ...v,
})
const recht = (h: string, email = 'trainer@club.be'): EvalRecht => ({ heeft: (x) => h.includes(x), email })

describe('formulieren', () => {
  it('leest schaal en criteria veilig', () => {
    expect(leesSchaal('')).toEqual({ max: 4, labels: ['werkpunt', 'in ontwikkeling', 'goed', 'sterk'] })
    expect(leesSchaal(JSON.stringify({ max: 3, labels: ['laag'] })).labels).toEqual(['laag', '2', '3'])
    const c = leesCriteria(JSON.stringify([{ id: 'a', rubriek: 'fysiek', titel: 'Snelheid' }, { id: 'a', titel: 'Dubbel' }, { titel: '' }, { rubriek: 'raar', titel: 'X' }]))
    expect(c.map((x) => x.id)).toEqual(['a', 'ax', 'c4'])
    expect(c[2].rubriek).toBe('techniek')
    expect(leesScores(JSON.stringify({ a: 3, b: 9, c: 0, d: 'x' }), 4)).toEqual({ a: 3 })
  })
  it('kiest formulieren op leeftijd en doelgroep', () => {
    const lijst = standaardFormulieren().map((f, i) => form({ ...f, id: String(i) }))
    expect(formulierenVoor(lijst, 'U12').map((f) => f.naam)).toEqual(['Spelersevaluatie U8-U13', 'Keeperevaluatie'])
    expect(formulierenVoor(lijst, 'U16', true).map((f) => f.naam)).toEqual(['Keeperevaluatie'])
    expect(formulierenVoor(lijst, 'U16', false).map((f) => f.naam)).toEqual(['Spelersevaluatie U14-U21'])
  })
  it('berekent gemiddelden, aantal ingevuld en trend', () => {
    const f = form({ criteria: leesCriteria(JSON.stringify([{ id: 'a', rubriek: 'techniek', titel: 'A' }, { id: 'b', rubriek: 'techniek', titel: 'B' }, { id: 'c', rubriek: 'mentaal', titel: 'C' }])) })
    expect(gemiddelden(f, { a: 3, b: 4, c: 2 })).toEqual({ per: { techniek: 3.5, mentaal: 2 }, totaal: 3 })
    expect(ingevuld(f, { a: 3 })).toBe(1)
    expect(trend({ a: 3, b: 2 }, { a: 2, b: 2, c: 4 })).toEqual({ a: 1, b: 0 })
  })
  it('vindt de vorige goedgekeurde evaluatie', () => {
    const alle = [
      ev({ id: '1', datum: '2026-10-01', status: 'gepubliceerd' }),
      ev({ id: '2', datum: '2026-11-01', status: 'concept' }),
      ev({ id: '3', datum: '2026-11-15', status: 'goedgekeurd' }),
      ev({ id: '4', persoonId: 'q', datum: '2026-11-20', status: 'goedgekeurd' }),
    ]
    expect(vorigeEvaluatie(alle, ev({ id: 'nieuw', datum: '2026-12-01' }))?.id).toBe('3')
  })
})

describe('verloop en rechten', () => {
  it('assistent maakt concepten en ziet enkel de eigen evaluaties', () => {
    const assistent = recht('A', 'assistent@club.be')
    expect(magZien(ev({ door: 'trainer@club.be' }), assistent)).toBe(false)
    const eigen = ev({ door: 'assistent@club.be' })
    expect(mag(eigen, 'bewerken', assistent)).toBe(true)
    expect(mag(eigen, 'indienen', assistent)).toBe(true)
    expect(mag({ ...eigen, status: 'ingediend' }, 'bewerken', assistent)).toBe(false)
  })
  it('hoofdtrainer dient in, TVJO keurt goed en publiceert', () => {
    const trainer = recht('BAW')
    const tvjo = recht('BAWVGPE', 'tvjo@club.be')
    const e = ev({})
    expect(mag(e, 'indienen', trainer)).toBe(true)
    expect(mag(e, 'goedkeuren', trainer)).toBe(false)
    const ingediend = { ...e, status: 'ingediend' as const }
    expect(mag(ingediend, 'bewerken', trainer)).toBe(false)
    expect(mag(ingediend, 'goedkeuren', tvjo)).toBe(true)
    expect(mag(ingediend, 'terugsturen', tvjo)).toBe(true)
    expect(mag({ ...e, status: 'goedgekeurd' }, 'publiceren', tvjo)).toBe(true)
    expect(mag({ ...e, status: 'goedgekeurd' }, 'publiceren', trainer)).toBe(false)
    expect(mag({ ...e, status: 'gepubliceerd' }, 'verwijderen', tvjo)).toBe(false)
  })
  it('bekijken zonder meer: niets wijzigen', () => {
    const lezer = recht('B', 'bestuur@club.be')
    expect(magZien(ev({}), lezer)).toBe(true)
    for (const a of ['bewerken', 'indienen', 'goedkeuren', 'publiceren', 'verwijderen'] as const) expect(mag(ev({}), a, lezer)).toBe(false)
  })
})

describe('evaluatiemomenten', () => {
  it('lopende momenten per leeftijd, tot 14 dagen na de deadline', async () => {
    const { lopendeMomenten } = await import('./evaluaties')
    const m = (id: string, van: string, tot: string, leeftijden: string[] = []) => ({ id, naam: id, seizoenId: 's', van, tot, leeftijden, door: '' })
    const alle = [m('winter', '2026-11-15', '2026-12-20'), m('u17', '2026-12-01', '2026-12-31', ['U17']), m('lente', '2027-03-01', '2027-04-15'), m('oud', '2026-09-01', '2026-11-20')]
    expect(lopendeMomenten(alle, 'U12', '2026-12-12').map((x) => x.id)).toEqual(['winter'])
    expect(lopendeMomenten(alle, 'U17', '2026-12-12').map((x) => x.id)).toEqual(['winter', 'u17'])
    expect(lopendeMomenten(alle, 'U12', '2027-01-03').map((x) => x.id)).toEqual(['winter'])
    expect(lopendeMomenten(alle, 'U12', '2027-01-04').map((x) => x.id)).toEqual([])
  })
  it('voortgang: gekoppeld of gedateerd binnen het moment', async () => {
    const { voortgang } = await import('./evaluaties')
    const m = { id: 'w', naam: 'Winter', seizoenId: 's', van: '2026-11-15', tot: '2026-12-20', leeftijden: [], door: '' }
    const ev = [
      { persoonId: 'a', momentId: 'w', datum: '2027-01-02', status: 'ingediend' as const },
      { persoonId: 'b', momentId: '', datum: '2026-12-01', status: 'concept' as const },
      { persoonId: 'c', momentId: 'ander', datum: '2026-12-01', status: 'gepubliceerd' as const },
      { persoonId: 'd', momentId: '', datum: '2026-10-01', status: 'gepubliceerd' as const },
      { persoonId: 'x', momentId: 'w', datum: '2026-12-01', status: 'gepubliceerd' as const },
    ]
    expect(voortgang(m, ['a', 'b', 'c', 'd'], ev)).toEqual({ totaal: 4, gestart: 2, ingediend: 1, ontbreekt: ['c', 'd'] })
  })
})

describe('verloop', () => {
  it('enkel goedgekeurde en gepubliceerde evaluaties, gemiddelde per rubriek van coach en speler', async () => {
    const { verloop, procentVanSchaal } = await import('./evaluaties')
    const f = form({ id: 'f', naam: 'Profiel', schaal: leesSchaal(JSON.stringify({ max: 5 })), criteria: leesCriteria(JSON.stringify([{ id: 'a', rubriek: 'inzicht', titel: 'A' }, { id: 'b', rubriek: 'inzicht', titel: 'B' }, { id: 'c', rubriek: 'mentaal', titel: 'C' }])) })
    const ev = (id: string, datum: string, status: string, scores: Record<string, number>, zelfscores?: Record<string, number>) =>
      ({ id, persoonId: 'p', teamId: 't', formulierId: 'f', periode: id, datum, scores, zelfscores, opmerkingen: {}, sterktes: '', werkpunten: '', status, door: '', goedgekeurdDoor: '', feedback: '' }) as Evaluatie
    const v = verloop([ev('lente', '2027-04-01', 'gepubliceerd', { a: 4, b: 5 }), ev('winter', '2026-12-01', 'goedgekeurd', { a: 2, c: 3 }, { a: 4 }), ev('concept', '2026-12-05', 'concept', { a: 1 })], [f])
    expect(v.map((x) => x.periode)).toEqual(['winter', 'lente'])
    expect(v[0].per).toEqual({ inzicht: { coach: 2, zelf: 4 }, mentaal: { coach: 3, zelf: null } })
    expect(v[1].per).toEqual({ inzicht: { coach: 4.5, zelf: null } })
    expect([procentVanSchaal(1, 5), procentVanSchaal(3, 5), procentVanSchaal(5, 5), procentVanSchaal(2.5, 4)]).toEqual([0, 50, 100, 50])
  })
})

describe('trainers en zelfevaluatie', () => {
  const coord = { coordinator: true, ikId: 'tvjo', email: 'tvjo@club.test' }
  const trainer = { coordinator: false, ikId: 't1', email: 't1@club.test' }
  const ander = { coordinator: false, ikId: 't2', email: 't2@club.test' }
  const ev = (p: Partial<StafEvaluatie>): StafEvaluatie => ({
    id: 'e', soort: 'trainer', persoonId: 't1', teamId: '', formulierId: 'f', periode: '', datum: '2027-01-10', scores: {}, opmerkingen: {}, sterktes: '', werkpunten: '', status: 'concept', door: '', gedeeld: '', ...p,
  })

  it('evaluatie door de club: coördinator altijd, trainer pas als ze gedeeld is', () => {
    expect(magStafZien(ev({}), coord)).toBe(true)
    expect(magStafZien(ev({}), trainer)).toBe(false)
    expect(magStafZien(ev({ status: 'gedeeld' }), trainer)).toBe(true)
    expect(magStafZien(ev({ status: 'gedeeld' }), ander)).toBe(false)
    expect(magStafWijzigen(ev({}), coord)).toBe(true)
    expect(magStafWijzigen(ev({ status: 'gedeeld' }), coord)).toBe(false)
    expect(magStafWijzigen(ev({ persoonId: 'tvjo' }), coord)).toBe(false) // niet over zichzelf
  })

  it('zelfevaluatie: enkel zelf, coördinator pas als ze gedeeld is', () => {
    const z = ev({ soort: 'zelf' })
    expect(magStafZien(z, trainer)).toBe(true)
    expect(magStafZien(z, coord)).toBe(false)
    expect(magStafZien({ ...z, status: 'gedeeld' }, coord)).toBe(true)
    expect(magStafZien({ ...z, status: 'gedeeld' }, ander)).toBe(false)
    expect(magStafWijzigen(z, trainer)).toBe(true)
    expect(magStafWijzigen(z, coord)).toBe(false)
    expect(magStafDelen(z, trainer)).toBe(true)
  })

  it('laatste gedeelde zelfevaluatie en formulieren voor trainers', () => {
    const lijst = [ev({ id: 'a', soort: 'zelf', status: 'gedeeld', datum: '2027-01-01' }), ev({ id: 'b', soort: 'zelf', status: 'gedeeld', datum: '2027-02-01' }), ev({ id: 'c', soort: 'zelf', datum: '2027-03-01' })]
    expect(laatsteZelf(lijst, 't1', 'f')?.id).toBe('b')
    const t: Formulier = { id: 'x', door: '', naam: 'T', leeftijden: [], doelgroep: 'alle', schaal: { max: 4, labels: ['1', '2', '3', '4'] }, actief: true, voor: 'trainers',
      criteria: [{ id: 'c1', rubriek: 'voorbereiding', titel: 'a', uitleg: '' }, { id: 'c2', rubriek: 'coaching', titel: 'b', uitleg: '' }, { id: 'c3', rubriek: 'coaching', titel: 'c', uitleg: '' }] }
    expect(t.criteria.every((c) => rubriekenVoor('trainers').includes(c.rubriek))).toBe(true)
    expect(trainerFormulieren([t])).toHaveLength(1)
    expect(formulierenVoor([t], 'U10')).toHaveLength(0) // geen trainersformulier bij spelers
    expect(leesVoor(undefined)).toBe('spelers')
    expect(gemiddelden(t, { c1: 4, c3: 2 }).per).toEqual({ voorbereiding: 4, coaching: 2 })
  })
})

describe('formulierbouwer: categorieën, invulvelden, verplicht, kopie', () => {
  const f: Formulier = {
    id: 'f', naam: 'Profiel', leeftijden: [], doelgroep: 'alle', schaal: { max: 3, labels: ['3', '6', '9'] }, actief: true, door: '', nvt: true,
    categorieen: ['Opbouwen', 'Verdedigen', 'Leeg'],
    criteria: [
      { id: 'a', rubriek: 'inzicht', titel: 'A', uitleg: '', categorie: 'Verdedigen', verplicht: true },
      { id: 'b', rubriek: 'inzicht', titel: 'B', uitleg: '', categorie: 'Opbouwen', invulveld: 'tekst', verplicht: true },
      { id: 'c', rubriek: 'techniek', titel: 'C', uitleg: '', categorie: 'Opbouwen', invulveld: 'score' },
      { id: 'd', rubriek: 'techniek', titel: 'D', uitleg: '' },
    ],
  }
  it('leest de nieuwe velden en laat oude criteria ongemoeid', () => {
    const c = leesCriteria(JSON.stringify([...f.criteria, { id: 'x', rubriek: 'fysiek', titel: 'Oud', uitleg: '' }, { id: 'y', titel: 'Raar', invulveld: 'iets', verplicht: 'ja' }]))
    expect(c[1]).toEqual(f.criteria[1])
    expect(c[4]).toEqual({ id: 'x', rubriek: 'fysiek', titel: 'Oud', uitleg: '' })
    expect(c[5]).toEqual({ id: 'y', rubriek: 'techniek', titel: 'Raar', uitleg: '' })
    expect(leesNamen('["Opbouwen"," ","Opbouwen","Druk"]')).toEqual(['Opbouwen', 'Druk'])
    expect(leesNamen(undefined)).toEqual([])
  })
  it('groepeert per categorie in volgorde (lege weg, rest onder Overige), anders per rubriek', () => {
    expect(groepen(f).map((g) => [g.titel, g.criteria.map((c) => c.id)])).toEqual([['Opbouwen', ['b', 'c']], ['Verdedigen', ['a']], ['Overige', ['d']]])
    expect(groepen({ ...f, categorieen: [] }).map((g) => g.titel)).toEqual(['Techniek', 'Spelinzicht'])
    expect(groepGemiddelde(groepen(f)[0], { b: 3, c: 2 })).toBe(2) // tekstvraag telt niet mee
  })
  it('verplicht: score, tekst of n.v.t.', () => {
    expect(ontbrekendVerplicht(f, { scores: {}, opmerkingen: {} })).toEqual(['A', 'B'])
    expect(ontbrekendVerplicht(f, { scores: { a: 2 }, opmerkingen: { b: ' ' } })).toEqual(['B'])
    expect(ontbrekendVerplicht(f, { scores: {}, opmerkingen: { b: 'ok' }, nvt: ['a'] })).toEqual([])
  })
  it('verschuiven en kopiëren', () => {
    expect(verschuif([1, 2, 3], 0, 1)).toEqual([2, 1, 3])
    expect(verschuif([1, 2, 3], 0, -1)).toEqual([1, 2, 3])
    const k = kopie(f, ['Profiel (kopie)'])
    expect(k.naam).toBe('Profiel (kopie 2)')
    expect(k.actief).toBe(false)
    expect(k.criteria.map((c) => c.id)).toEqual(['a', 'b', 'c', 'd'])
    k.criteria[0].titel = 'gewijzigd'
    expect(f.criteria[0].titel).toBe('A')
  })
})
