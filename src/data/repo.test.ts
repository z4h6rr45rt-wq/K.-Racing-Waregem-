import { describe, expect, it } from 'vitest'
import { DemoStore } from './store'
import { Repo, map } from './repo'
import { controleer } from './importcontrole'
import { LIJSTEN, type LijstSleutel } from './schema'

const leeg = () => new DemoStore(() => ({}), null)

describe('Repo', () => {
  it('inrichten maakt lijsten, startgegevens en een Super Administrator', async () => {
    const store = leeg()
    const repo = new Repo(store, 'eerste@club.be')
    await repo.inrichten({ voornaam: 'Eerste', achternaam: 'Beheerder', email: 'eerste@club.be' }, () => {})
    expect(await store.ontbrekend()).toEqual([])
    expect((await store.alle('rollen')).length).toBe(19)
    expect((await store.alle('seizoenen'))[0].Status).toBe('actief')
    const [p] = (await store.alle('personen')).map(map.persoon)
    const [t] = (await store.alle('gebruikerRollen')).map(map.gebruikerRol)
    const superRol = (await store.alle('rollen')).map(map.rol).find((r) => r.isSuper)!
    expect(t.persoonId).toBe(p.id)
    expect(t.rolId).toBe(superRol.id)
    // tweede keer verandert niets
    await repo.inrichten({ voornaam: 'Eerste', achternaam: 'Beheerder', email: 'eerste@club.be' }, () => {})
    expect((await store.alle('gebruikerRollen')).length).toBe(1)
  })

  it('overzetten: gegevens uit de proefomgeving komen met hun id in een lege opslag; de beheerder krijgt het e-mailadres', async () => {
    const proef = leeg()
    await new Repo(proef, 'beheerder@racone.test').inrichten({ voornaam: 'Eerste', achternaam: 'Beheerder', email: 'beheerder@racone.test' }, () => {}, { alleModulesAan: true })
    await proef.maak('teams', { Title: 'U12 A' })
    await proef.maak('personen', { Title: 'Fictief Trainer', Voornaam: 'Fictief', Achternaam: 'Trainer' })
    const data = Object.fromEntries((Object.keys(LIJSTEN) as LijstSleutel[]).map((l) => [l, proef.nu(l)]))
    const doel = leeg()
    await new Repo(doel, 'eerste@club.be').overzetten(data, { voornaam: 'eerste', achternaam: 'beheerder', email: 'eerste@club.be' }, () => {})
    expect(await doel.ontbrekend()).toEqual([])
    expect(await doel.alle('teams')).toEqual(proef.nu('teams'))
    expect(await doel.alle('rollen')).toEqual(proef.nu('rollen'))
    expect((await doel.alle('modules')).every((m) => m.Actief)).toBe(true)
    const personen = (await doel.alle('personen')).map(map.persoon)
    expect(personen).toHaveLength(2)
    const ik = personen.find((p) => p.email === 'eerste@club.be')!
    expect(ik.voornaam).toBe('Eerste')
    const superRol = (await doel.alle('rollen')).map(map.rol).find((r) => r.isSuper)!
    expect((await doel.alle('gebruikerRollen')).map(map.gebruikerRol).filter((t) => t.persoonId === ik.id && t.rolId === superRol.id)).toHaveLength(1)
    // nog eens overzetten verandert niets aan wat er al staat
    await doel.wijzig('teams', proef.nu('teams')[0].id, { Title: 'U12 A (gewijzigd)' })
    await new Repo(doel, 'eerste@club.be').overzetten(data, { voornaam: 'Eerste', achternaam: 'Beheerder', email: 'eerste@club.be' }, () => {})
    expect((await doel.alle('teams'))[0].Title).toBe('U12 A (gewijzigd)')
    expect((await doel.alle('personen')).length).toBe(2)
  })

  it('lege proefomgeving: alle modules aan, verder geen gegevens', async () => {
    const store = leeg()
    await new Repo(store, 'b@club.be').inrichten({ voornaam: 'B', achternaam: 'Beheer', email: 'b@club.be' }, () => {}, { alleModulesAan: true })
    expect((await store.alle('modules')).every((m) => m.Actief)).toBe(true)
    expect((await store.alle('personen')).length).toBe(1)
    for (const l of ['teams', 'activiteiten', 'scoutspelers', 'oefeningen', 'blessures'] as LijstSleutel[]) expect(await store.alle(l)).toEqual([])
    // zonder de optie blijven de latere modules uit
    const gewoon = leeg()
    await new Repo(gewoon, 'c@club.be').inrichten({ voornaam: 'C', achternaam: 'Beheer', email: 'c@club.be' }, () => {})
    expect((await gewoon.alle('modules')).some((m) => !m.Actief)).toBe(true)
  })

  it('medische en sportieve details komen nooit in de gewone auditlog', async () => {
    const store = leeg()
    for (const k of Object.keys(LIJSTEN) as LijstSleutel[]) await store.inrichten(k)
    const repo = new Repo(store, 'a@club.be')
    await repo.maak('blessures', { Title: 'Kneuzing (fictief)', PersoonId: 'p1' })
    await repo.maak('scoutspelers', { Title: 'Externe speler (fictief)' })
    await repo.maak('teams', { Title: 'U12 A' })
    const gewoon = JSON.stringify(await store.alle('audit'))
    expect(gewoon).not.toContain('Kneuzing')
    expect(gewoon).not.toContain('Externe speler')
    expect(gewoon).toContain('U12 A')
    expect(JSON.stringify(await store.alle('auditMedisch'))).toContain('Kneuzing')
    expect(JSON.stringify(await store.alle('auditSportief'))).toContain('Externe speler')
  })

  it('schrijft elke wijziging in de auditlog', async () => {
    const store = leeg()
    for (const k of Object.keys(LIJSTEN) as LijstSleutel[]) await store.inrichten(k)
    const repo = new Repo(store, 'a@club.be')
    const item = await repo.maak('teams', { Title: 'U12 A' })
    await repo.wijzig('teams', item.id, { Actief: false })
    await repo.verwijder('teams', item.id, 'U12 A')
    const audit = (await store.alle('audit')).map(map.audit)
    expect(audit.map((a) => a.actie)).toEqual(['AANGEMAAKT', 'GEWIJZIGD', 'VERWIJDERD'])
    expect(audit.every((a) => a.door === 'a@club.be')).toBe(true)
  })

  it('import: voorbeeld, toepassen en terugdraaien', async () => {
    const store = leeg()
    for (const k of Object.keys(LIJSTEN) as LijstSleutel[]) await store.inrichten(k)
    const team = await store.maak('teams', { Title: 'U12 A' })
    await store.maak('personen', { Title: 'Bestaand', Voornaam: 'Be', Achternaam: 'Staand' })
    const repo = new Repo(store, 'a@club.be')
    const rijen = controleer(
      [
        { voornaam: 'Fictief', achternaam: 'Een', geboortedatum: '2014-01-01', team: 'U12 A' },
        { voornaam: 'Fictief', achternaam: 'Twee', geboortedatum: '2014-02-02', team: '' },
      ],
      [],
      [{ id: team.id, naam: 'U12 A' }],
    )
    const id = await repo.importOpslaan('test.csv', rijen)
    const batch = (await store.alle('imports')).map(map.importBatch).find((b) => b.id === id)!
    expect(batch.status).toBe('voorbeeld')
    expect(await repo.importToepassen(batch)).toBe(2)
    expect((await store.alle('personen')).length).toBe(3)
    expect((await store.alle('spelerTeams')).length).toBe(1)
    // tweede keer toepassen kan niet
    await expect(repo.importToepassen({ ...batch, status: 'toegepast' })).rejects.toThrow()
    expect(await repo.importTerugdraaien(id)).toBe(2)
    expect((await store.alle('personen')).length).toBe(1)
    expect((await store.alle('spelerTeams')).length).toBe(0)
  })

  it('import met fouten wordt geweigerd', async () => {
    const store = leeg()
    for (const k of Object.keys(LIJSTEN) as LijstSleutel[]) await store.inrichten(k)
    const repo = new Repo(store, 'a@club.be')
    const rijen = controleer([{ voornaam: '', achternaam: 'X', geboortedatum: '2014-01-01' }], [], [])
    const id = await repo.importOpslaan('fout.csv', rijen)
    const batch = (await store.alle('imports')).map(map.importBatch).find((b) => b.id === id)!
    await expect(repo.importToepassen(batch)).rejects.toThrow(/fouten/)
    expect((await store.alle('personen')).length).toBe(0)
  })
})

describe('externe contacten (scouting)', () => {
  it('bewaren en teruglezen; ontbrekende velden worden leeg', async () => {
    const store = leeg()
    const id = (await store.maak('scoutcontacten', { Title: 'FC Fictief', Naam: 'Contact Fictief', Functie: 'TVJO' })).id
    const c = (await store.alle('scoutcontacten')).map(map.scoutcontact).find((x) => x.id === id)!
    expect(c).toMatchObject({ club: 'FC Fictief', naam: 'Contact Fictief', functie: 'TVJO', telefoon: '', email: '', notitie: '', laatsteContact: '' })
  })
})
