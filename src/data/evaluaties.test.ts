import { describe, expect, it } from 'vitest'
import {
  formulierenVoor, gemiddelden, ingevuld, leesCriteria, leesSchaal, leesScores, mag, magZien, standaardFormulieren, trend, vorigeEvaluatie,
  type EvalRecht, type Evaluatie, type Formulier,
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
