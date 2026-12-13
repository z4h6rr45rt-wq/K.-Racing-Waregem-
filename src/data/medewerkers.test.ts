import { describe, expect, it } from 'vitest'
import { clubToekenning, isClubfunctie, isTeamfunctie, stafPerTeam, staflidVoorTeam, teamToekenningen } from './medewerkers'

describe('medewerkers aan teams koppelen', () => {
  const p = { id: 'p1', email: 'trainer@voorbeeld.test' }

  it('één toekenning per gekozen team, in het actieve seizoen', () => {
    expect(teamToekenningen(p, 'r1', ['t1', 't2'], 's1', [])).toEqual([
      { Title: 'trainer@voorbeeld.test', PersoonId: 'p1', RolId: 'r1', TeamId: 't1', LeeftijdId: '', SeizoenId: 's1' },
      { Title: 'trainer@voorbeeld.test', PersoonId: 'p1', RolId: 'r1', TeamId: 't2', LeeftijdId: '', SeizoenId: 's1' },
    ])
  })

  it('slaat teams over waarvoor de medewerker die rol al heeft', () => {
    const bestaande = [{ persoonId: 'p1', rolId: 'r1', teamId: 't1' }, { persoonId: 'p2', rolId: 'r1', teamId: 't2' }, { persoonId: 'p1', rolId: 'r2', teamId: 't2' }]
    expect(teamToekenningen(p, 'r1', ['t1', 't2', 't2', ''], 's1', bestaande).map((x) => x.TeamId)).toEqual(['t2'])
  })

  it('enkel trainers en afgevaardigden zijn teamfuncties', () => {
    expect(isTeamfunctie('hoofdtrainer')).toBe(true)
    expect(isTeamfunctie('teamafgevaardigde')).toBe(true)
    expect(isTeamfunctie('super_admin')).toBe(false)
    expect(isTeamfunctie('medisch')).toBe(false)
  })

  it('clubbrede functies: één toekenning zonder team, niet dubbel', () => {
    expect(clubToekenning(p, 'r9', [])).toEqual([{ Title: 'trainer@voorbeeld.test', PersoonId: 'p1', RolId: 'r9', TeamId: '', LeeftijdId: '', SeizoenId: '' }])
    expect(clubToekenning(p, 'r9', [{ persoonId: 'p1', rolId: 'r9', teamId: '', leeftijdId: '' }])).toEqual([])
    expect(clubToekenning(p, 'r9', [{ persoonId: 'p1', rolId: 'r9', teamId: 't1', leeftijdId: '' }])).toHaveLength(1)
    expect(['tvjo', 'bestuurslid', 'materiaalverantwoordelijke', 'medisch', 'sportief_coordinator', 'jeugdcoordinator'].every(isClubfunctie)).toBe(true)
    expect(isClubfunctie('super_admin')).toBe(false)
  })

  it('stafleden per team: trainers eerst, afgevaardigde daarna, geen gearchiveerde of clubbrede', () => {
    const rollen = [{ id: 'ra', code: 'teamafgevaardigde', naam: 'Teamafgevaardigde' }, { id: 'rh', code: 'hoofdtrainer', naam: 'Hoofdtrainer' }, { id: 'rt', code: 'tvjo', naam: 'TVJO' }]
    const pers = (id: string, voornaam: string, gearchiveerd = false) => ({ id, voornaam, achternaam: 'Test', email: `${id}@voorbeeld.test`, gearchiveerd })
    const personen = [pers('a', 'Piet'), pers('b', 'Kris'), pers('c', 'Oud', true), pers('d', 'Tom')]
    const toek = [
      { persoonId: 'a', rolId: 'ra', teamId: 't1' }, { persoonId: 'b', rolId: 'rh', teamId: 't1' }, { persoonId: 'c', rolId: 'rh', teamId: 't1' },
      { persoonId: 'd', rolId: 'rt', teamId: null }, { persoonId: 'b', rolId: 'rh', teamId: 't2' }, { persoonId: 'b', rolId: 'rh', teamId: 't2' },
    ]
    const m = stafPerTeam(toek, personen, rollen)
    expect(m.get('t1')).toEqual([{ persoonId: 'b', naam: 'Kris Test', functie: 'Hoofdtrainer' }, { persoonId: 'a', naam: 'Piet Test', functie: 'Afgevaardigde' }])
    expect(m.get('t2')?.map((x) => x.naam)).toEqual(['Kris Test'])
    expect([...m.keys()].sort()).toEqual(['t1', 't2'])
  })

  it('spelers en ouders (spelersportaal) zijn geen stafleden', () => {
    const rollen = [{ id: 'rs', code: 'speler', naam: 'Speler' }, { id: 'ro', code: 'ouder', naam: 'Ouder' }]
    const personen = [{ id: 's', voornaam: 'Speler', achternaam: 'Test', email: 's@voorbeeld.test', gearchiveerd: false }]
    expect(stafPerTeam([{ persoonId: 's', rolId: 'rs', teamId: 't1' }, { persoonId: 's', rolId: 'ro', teamId: 't1' }], personen, rollen).size).toBe(0)
  })

  it('staflid zonder e-mailadres staat bij het team', () => {
    const rollen = [{ id: 'rh', code: 'hoofdtrainer', naam: 'Hoofdtrainer' }]
    const personen = [{ id: 'z', voornaam: 'Zonder', achternaam: 'Mail', email: '', gearchiveerd: false }]
    expect(stafPerTeam([{ persoonId: 'z', rolId: 'rh', teamId: 't1' }], personen, rollen).get('t1')?.map((x) => x.naam)).toEqual(['Zonder Mail'])
  })
})

describe('nieuw staflid vanuit Spelersbeheer', () => {
  const personen = [
    { id: 'p1', email: 'Kris@Voorbeeld.test', gearchiveerd: false, voornaam: 'Kris', achternaam: 'Test' },
    { id: 'p2', email: 'oud@voorbeeld.test', gearchiveerd: true, voornaam: 'Oud', achternaam: 'Test' },
  ]
  const basis = { email: '', voornaam: 'Nieuw', achternaam: 'Test', rolId: 'r1', teamId: 't1' }
  it('bestaand e-mailadres: enkel de functie erbij', () => {
    expect(staflidVoorTeam({ ...basis, email: ' kris@voorbeeld.test ' }, personen)).toEqual({ bestaand: { id: 'p1', email: 'kris@voorbeeld.test', voornaam: 'Kris' }, nieuw: null })
  })
  it('nieuw e-mailadres: nieuwe persoon', () => {
    expect(staflidVoorTeam({ ...basis, email: 'Nieuw@Voorbeeld.test' }, personen).nieuw).toEqual({ Title: 'Nieuw Test', Voornaam: 'Nieuw', Achternaam: 'Test', Email: 'nieuw@voorbeeld.test', Gearchiveerd: false })
  })
  it('zonder e-mailadres: nieuwe persoon, of het staflid met dezelfde naam', () => {
    expect(staflidVoorTeam({ ...basis, email: '  ' }, personen).nieuw).toEqual({ Title: 'Nieuw Test', Voornaam: 'Nieuw', Achternaam: 'Test', Email: '', Gearchiveerd: false })
    const metStaf = [...personen, { id: 'p3', email: '', gearchiveerd: false, voornaam: 'Nieuw', achternaam: 'Test' }]
    expect(staflidVoorTeam({ ...basis, voornaam: ' nieuw ' }, metStaf, new Set(['p3'])).bestaand?.id).toBe('p3')
    // een speler met dezelfde naam (geen roltoekenning) wordt geen staflid
    expect(staflidVoorTeam(basis, metStaf, new Set()).nieuw).not.toBeNull()
    expect(() => staflidVoorTeam({ ...basis, achternaam: '' }, personen)).toThrow(/achternaam/)
  })
  it('fouten', () => {
    expect(() => staflidVoorTeam({ ...basis, email: 'geen-adres' }, personen)).toThrow(/e-mailadres/)
    expect(() => staflidVoorTeam({ ...basis, email: 'oud@voorbeeld.test' }, personen)).toThrow(/gearchiveerde/)
    expect(() => staflidVoorTeam({ ...basis, email: 'x@voorbeeld.test', voornaam: '' }, personen)).toThrow(/voornaam/)
    expect(() => staflidVoorTeam({ ...basis, email: 'x@voorbeeld.test', rolId: '' }, personen)).toThrow(/functie/)
    expect(() => staflidVoorTeam({ ...basis, email: 'x@voorbeeld.test', teamId: '' }, personen)).toThrow(/team/)
  })
})
