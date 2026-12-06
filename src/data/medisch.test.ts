import { describe, expect, it } from 'vitest'
import { afgeleid, cijfers, dagenAfwezig, geldigeLink, herstelVoorbij, leesDocumenten, leesFase, statusVanFase, type MedischDossier } from './medisch'

const md = (v: Partial<MedischDossier>): MedischDossier => ({
  id: '1', omschrijving: 'x', persoonId: 'p', start: '2026-11-01', verwachtHerstel: '', status: 'geblesseerd', soort: 'blessure', context: 'training', lichaamsdeel: 'enkel',
  fase: 0, fasen: [], beperking: '', hersteld: '', notities: [], documenten: [], ...v,
})

describe('medisch', () => {
  it('fase bepaalt de status', () => {
    expect(statusVanFase(0)).toBe('geblesseerd')
    expect(statusVanFase(2)).toBe('geblesseerd')
    expect(statusVanFase(3)).toBe('beperkt')
    expect(statusVanFase(5)).toBe('hersteld')
    expect(statusVanFase(99)).toBe('hersteld')
  })

  it('oude registraties zonder fase krijgen een fase uit de status', () => {
    expect(leesFase('', 'geblesseerd')).toBe(0)
    expect(leesFase(undefined, 'beperkt')).toBe(3)
    expect(leesFase(null, 'hersteld')).toBe(5)
    expect(leesFase(2, 'hersteld')).toBe(2)
  })

  it('trainer ziet de zwaarste status en de beperking, nooit de diagnose', () => {
    const a = afgeleid([
      md({ status: 'beperkt', verwachtHerstel: '2026-12-10', beperking: 'Geen duels', omschrijving: 'Kneuzing dij' }),
      md({ status: 'geblesseerd', verwachtHerstel: '2026-12-20', beperking: '' }),
      md({ status: 'hersteld', verwachtHerstel: '2027-01-01', beperking: 'oud' }),
    ])
    expect(a).toEqual({ status: 'niet beschikbaar', tot: '2026-12-20', beperking: 'Geen duels' })
    expect(JSON.stringify(a)).not.toContain('Kneuzing')
    expect(afgeleid([md({ status: 'hersteld', beperking: 'x' })])).toEqual({ status: 'beschikbaar', tot: '', beperking: '' })
  })

  it('dagen afwezig en herstel voorbij', () => {
    expect(dagenAfwezig(md({ start: '2026-11-01' }), '2026-11-15')).toBe(14)
    expect(dagenAfwezig(md({ start: '2026-11-01', status: 'hersteld', hersteld: '2026-11-08' }), '2026-12-01')).toBe(7)
    expect(herstelVoorbij(md({ verwachtHerstel: '2026-11-30' }), '2026-12-06')).toBe(true)
    expect(herstelVoorbij(md({ verwachtHerstel: '2026-11-30', status: 'hersteld' }), '2026-12-06')).toBe(false)
  })

  it('enkel https-links als document', () => {
    expect(geldigeLink('https://club.sharepoint.com/x')).toBe(true)
    expect(geldigeLink('javascript:alert(1)')).toBe(false)
    expect(leesDocumenten('[{"titel":"Attest","url":"https://a.test/b"},{"titel":"X","url":"http://a"}]')).toHaveLength(1)
  })

  it('cijfers voor preventie', () => {
    const c = cijfers([md({ lichaamsdeel: 'enkel' }), md({ lichaamsdeel: 'enkel', context: 'wedstrijd' }), md({ lichaamsdeel: 'knie', status: 'hersteld', hersteld: '2026-11-11' })], '2026-11-21')
    expect(c.aantal).toBe(3)
    expect(c.lopend).toBe(2)
    expect(c.perLichaamsdeel[0]).toEqual(['enkel', 2])
    expect(c.gemiddeldeDagen).toBe(17) // (20 + 20 + 10) / 3
  })
})
