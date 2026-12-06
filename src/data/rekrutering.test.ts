import { describe, expect, it } from 'vitest'
import { achterstallig, leesActies, naarStap, overBewaartermijn, splitsNaam, standaardStappen, stappenVoor, trechter, volgendSeizoen, type Stap } from './rekrutering'

const stappen: Stap[] = standaardStappen().map((s, i) => ({ ...s, id: `s${i + 1}` }))
const stap = (naam: string, richting = 'inkomend') => stappen.find((s) => s.naam === naam && s.richting === richting)!

describe('rekrutering', () => {
  it('standaardpijplijn per richting in volgorde', () => {
    expect(stappenVoor('inkomend', stappen).map((s) => s.naam)).toEqual(['Kandidaat', 'Contact gelegd', 'Testtraining', 'Gesprek', 'Aanbod', 'Akkoord', 'Afgehaakt'])
    expect(stappenVoor('uitgaand', stappen)).toHaveLength(5)
  })

  it('stap met akkoord vraagt eerst goedkeuring', () => {
    expect(naarStap({ akkoord: '', richting: 'inkomend' }, stap('Gesprek'))).toBeNull()
    expect(naarStap({ akkoord: 'gevraagd', richting: 'inkomend' }, stap('Aanbod'))).toMatch(/akkoord/)
    expect(naarStap({ akkoord: 'goedgekeurd', richting: 'inkomend' }, stap('Aanbod'))).toBeNull()
    expect(naarStap({ akkoord: 'goedgekeurd', richting: 'uitgaand' }, stap('Aanbod'))).toMatch(/richting/)
  })

  it('achterstallige volgende actie enkel bij open dossiers', () => {
    expect(achterstallig({ volgendeDatum: '2026-12-01' }, stap('Gesprek'), '2026-12-06')).toBe(true)
    expect(achterstallig({ volgendeDatum: '2026-12-10' }, stap('Gesprek'), '2026-12-06')).toBe(false)
    expect(achterstallig({ volgendeDatum: '2026-12-01' }, stap('Afgehaakt'), '2026-12-06')).toBe(false)
    expect(achterstallig({ volgendeDatum: '' }, stap('Gesprek'), '2026-12-06')).toBe(false)
  })

  it('trechter met slaagkans', () => {
    const d = (naam: string) => ({ stapId: stap(naam).id, richting: 'inkomend' as const })
    const t = trechter([d('Kandidaat'), d('Kandidaat'), d('Akkoord'), d('Afgehaakt'), d('Afgehaakt'), d('Afgehaakt')], stappen, 'inkomend')
    expect(t.per[0].aantal).toBe(2)
    expect(t).toMatchObject({ open: 2, gewonnen: 1, verloren: 3, slaagkans: 25 })
    expect(trechter([], stappen, 'uitgaand').slaagkans).toBeNull()
  })

  it('bewaartermijn voor afgesloten dossiers', () => {
    expect(overBewaartermijn({ gewijzigd: '2025-10-01' }, stap('Afgehaakt'), '2026-12-06')).toBe(true)
    expect(overBewaartermijn({ gewijzigd: '2026-02-01' }, stap('Afgehaakt'), '2026-12-06')).toBe(false)
    expect(overBewaartermijn({ gewijzigd: '2020-01-01' }, stap('Gesprek'), '2026-12-06')).toBe(false)
  })

  it('hulpfuncties', () => {
    expect(splitsNaam('Lowie  Bracke (fictief)')).toEqual({ voornaam: 'Lowie', achternaam: 'Bracke (fictief)' })
    expect(volgendSeizoen(2026)).toBe('2027-2028')
    expect(leesActies('[{"tekst":"Gebeld","datum":"2026-11-02","soort":"telefoon"},{"tekst":""},{"tekst":"Mail","datum":"2026-11-05","soort":"fax"}]')).toEqual([
      { id: 'a2', datum: '2026-11-05', soort: 'notitie', tekst: 'Mail', door: '' },
      { id: 'a1', datum: '2026-11-02', soort: 'telefoon', tekst: 'Gebeld', door: '' },
    ])
  })
})
