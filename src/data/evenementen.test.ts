import { describe, expect, it } from 'vitest'
import {
  SJABLONEN,
  controleer,
  isVoorbij,
  leesStatus,
  magBeheren,
  magOpnemen,
  magTaakBijwerken,
  magVerwijderen,
  magZien,
  mijnTaken,
  opTeNemen,
  perFase,
  takenVanSjabloon,
  teLaat,
  voortgang,
  type EvRecht,
  type Evenement,
  type Taak,
} from './evenementen'

const recht = (rechten: string, email = 'ik@x.test'): EvRecht => ({ email, heeft: (h) => rechten.includes(h) })
const ev = (v: Partial<Evenement>): Evenement => ({
  id: 'e1', titel: 'Tornooi', soort: 'tornooi', datum: '2026-12-20', einddatum: '', start: '', einde: '', locatie: '', omschrijving: '',
  status: 'gepland', organisator: 'org@x.test', activiteitId: '', door: 'org@x.test', ...v,
})
const taak = (v: Partial<Taak>): Taak => ({ id: 't', evenementId: 'e1', titel: 'Taak', fase: 'Voorbereiding', deadline: '', verantwoordelijke: '', status: 'open', notitie: '', ...v })

describe('evenementen', () => {
  it('status veilig lezen', () => {
    expect(leesStatus('afgelopen')).toBe('afgelopen')
    expect(leesStatus('raar')).toBe('concept')
  })

  it('rechten: organisator met A beheert, W beheert alles, concept enkel voor beheerders', () => {
    const e = ev({})
    expect(magBeheren(e, recht('BA', 'ORG@x.test'))).toBe(true)
    expect(magBeheren(e, recht('BA'))).toBe(false)
    expect(magBeheren(e, recht('BW'))).toBe(true)
    expect(magZien(ev({ status: 'concept' }), recht('B'))).toBe(false)
    expect(magZien(ev({ status: 'concept' }), recht('BA', 'org@x.test'))).toBe(true)
    expect(magVerwijderen(e, recht('BA', 'org@x.test'))).toBe(true)
    expect(magVerwijderen(ev({ door: 'ander@x.test' }), recht('BA', 'org@x.test'))).toBe(false)
    expect(magVerwijderen(e, recht('BV'))).toBe(true)
  })

  it('taken opnemen en bijwerken', () => {
    const e = ev({})
    expect(magOpnemen(taak({}), e, recht('B'))).toBe(true)
    expect(magOpnemen(taak({ verantwoordelijke: 'a@x.test' }), e, recht('B'))).toBe(false)
    expect(magOpnemen(taak({ status: 'klaar' }), e, recht('B'))).toBe(false)
    expect(magOpnemen(taak({}), ev({ status: 'geannuleerd' }), recht('B'))).toBe(false)
    expect(magTaakBijwerken(taak({ verantwoordelijke: 'ik@x.test' }), e, recht('B'))).toBe(true)
    expect(magTaakBijwerken(taak({ verantwoordelijke: 'a@x.test' }), e, recht('B'))).toBe(false)
  })

  it('te laat, voorbij en voortgang', () => {
    expect(teLaat(taak({ deadline: '2026-12-01' }), '2026-12-07')).toBe(true)
    expect(teLaat(taak({ deadline: '2026-12-01', status: 'klaar' }), '2026-12-07')).toBe(false)
    expect(isVoorbij(ev({ datum: '2026-12-05', einddatum: '2026-12-08' }), '2026-12-07')).toBe(false)
    expect(isVoorbij(ev({ datum: '2026-12-05' }), '2026-12-07')).toBe(true)
    expect(voortgang([taak({ status: 'klaar' }), taak({}), taak({ status: 'bezig' })])).toEqual({ klaar: 1, totaal: 3, procent: 33 })
  })

  it('mijn taken en op te nemen taken', () => {
    const lijst = [ev({}), ev({ id: 'e2', status: 'geannuleerd' }), ev({ id: 'e3', status: 'concept' })]
    const taken = [
      taak({ id: '1', verantwoordelijke: 'IK@x.test', deadline: '2026-12-15' }),
      taak({ id: '2', verantwoordelijke: 'ik@x.test', deadline: '2026-12-10' }),
      taak({ id: '3', verantwoordelijke: 'ik@x.test', status: 'klaar' }),
      taak({ id: '4', verantwoordelijke: 'ik@x.test', evenementId: 'e2' }),
      taak({ id: '5' }),
      taak({ id: '6', evenementId: 'e3' }),
    ]
    expect(mijnTaken(lijst, taken, 'ik@x.test').map((t) => t.id)).toEqual(['2', '1'])
    expect(opTeNemen(lijst, taken).map((t) => t.id)).toEqual(['5'])
  })

  it('draaiboek per fase en uit een sjabloon', () => {
    const t = takenVanSjabloon('tornooi', '2026-12-20', '2026-12-07')
    expect(t).toHaveLength(SJABLONEN.tornooi.length)
    expect(t.every((x) => x.deadline >= '2026-12-07')).toBe(true)
    expect(t.find((x) => x.titel === 'Uitslagen bijhouden')?.deadline).toBe('2026-12-20')
    const fasen = perFase(t.map((x, i) => ({ ...x, id: String(i) })))
    expect(fasen.map(([f]) => f)).toEqual(['Voorbereiding', 'Op de dag', 'Na afloop'])
  })

  it('controle van een evenement', () => {
    expect(controleer({ titel: ' ', datum: '', einddatum: '', start: '', einde: '' })).toEqual(['Geef het evenement een titel.', 'Kies een datum.'])
    expect(controleer({ titel: 'x', datum: '2026-12-20', einddatum: '2026-12-19', start: '', einde: '' })).toEqual(['De einddatum ligt voor de begindatum.'])
    expect(controleer({ titel: 'x', datum: '2026-12-20', einddatum: '', start: '14:00', einde: '12:00' })).toEqual(['Het einduur ligt voor het beginuur.'])
  })
})
