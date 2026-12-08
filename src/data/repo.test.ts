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
