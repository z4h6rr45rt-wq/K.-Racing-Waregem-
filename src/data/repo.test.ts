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
    expect((await store.alle('rollen')).length).toBe(17)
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

  it('zet standaardrechten bij het inschakelen van een module, zonder aangepaste rechten te overschrijven', async () => {
    const store = leeg()
    for (const k of Object.keys(LIJSTEN) as LijstSleutel[]) await store.inrichten(k)
    const repo = new Repo(store, 'a@club.be')
    const trainer = await repo.maak('rollen', { Title: 'Hoofdtrainer', Code: 'hoofdtrainer', Rechten: 'training:B', Systeem: true })
    const tvjo = await repo.maak('rollen', { Title: 'TVJO', Code: 'tvjo', Rechten: 'wedstrijden:B', Systeem: true })
    await repo.maak('rollen', { Title: 'Eigen rol', Code: 'eigen', Rechten: '', Systeem: false })
    expect(await repo.standaardRechten('wedstrijden')).toBe(1)
    const rollen = new Map((await store.alle('rollen')).map((r) => [r.id, String(r.Rechten)]))
    expect(rollen.get(trainer.id)).toBe('training:B;wedstrijden:B;wedstrijden:A;wedstrijden:W')
    expect(rollen.get(tvjo.id)).toBe('wedstrijden:B')
    expect(await repo.standaardRechten('wedstrijden')).toBe(0)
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
