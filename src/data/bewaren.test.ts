// Bewaakt dat een update van de app de ingevoerde gegevens niet aanpast of verwijdert.
// Faalt deze test, dan breekt de wijziging bestaande gegevens: niet doorvoeren.
import { describe, expect, it } from 'vitest'
import { DemoStore, LEEG_SLEUTEL, leesBackup } from './store'
import { Repo, map } from './repo'
import { LIJSTEN } from './schema'

const geheugen = () => {
  const m = new Map<string, string>()
  return { m, opslag: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as Storage }
}

describe('gegevens blijven bewaard bij updates', () => {
  it('de proefomgeving houdt haar vaste sleutel', () => {
    // Een andere sleutel = een lege app voor iedereen die al gegevens invoerde
    expect(LEEG_SLEUTEL).toBe('racone-leeg-v1')
  })

  it('bestaande lijsten blijven bestaan (nooit hernoemen of schrappen)', () => {
    const verplicht = ['personen', 'teams', 'spelerTeams', 'gebruikerRollen', 'rollen', 'modules', 'leeftijden', 'seizoenen', 'leerdoelen', 'jaarplannen', 'iops'] as const
    for (const l of verplicht) expect(Object.keys(LIJSTEN)).toContain(l)
  })

  it('opnieuw inrichten na een update past de gegevens van het Administration Center niet aan', async () => {
    const { m, opslag } = geheugen()
    const store = new DemoStore(() => ({}), opslag, LEEG_SLEUTEL)
    const repo = new Repo(store, 'b@club.be')
    await repo.inrichten({ voornaam: 'B', achternaam: 'Beheer', email: 'b@club.be' }, () => {}, { alleModulesAan: true })
    // de beheerder past rollen, modules, leeftijden en het seizoen aan
    const [rol] = await store.alle('rollen')
    await store.wijzig('rollen', rol.id, { Title: 'Eigen naam', Rechten: '{"iop":"B"}' })
    const [mod] = await store.alle('modules')
    await store.wijzig('modules', mod.id, { Actief: false })
    const [lt] = await store.alle('leeftijden')
    await store.verwijder('leeftijden', lt.id)
    await store.maak('teams', { Title: 'Eigen team' })
    // ook een volledig leeggemaakte lijst wordt niet opnieuw gevuld
    for (const l of await store.alle('seizoenen')) await store.verwijder('seizoenen', l.id)
    // een nieuwe versie voegt een bestand toe: dat wordt aangemaakt, de rest blijft
    const d = JSON.parse(m.get(LEEG_SLEUTEL)!)
    delete d.jaarplannen
    m.set(LEEG_SLEUTEL, JSON.stringify(d))
    const voor = m.get(LEEG_SLEUTEL)

    // nieuwe versie van de app: zelfde opslag, opnieuw inrichten
    const na = new DemoStore(() => ({}), opslag, LEEG_SLEUTEL)
    await new Repo(na, 'b@club.be').inrichten({ voornaam: 'B', achternaam: 'Beheer', email: 'b@club.be' }, () => {}, { alleModulesAan: true })
    const data = JSON.parse(m.get(LEEG_SLEUTEL)!)
    const oud = JSON.parse(voor!)
    // alles blijft gelijk; enkel de auditlog krijgt een regel bij en het nieuwe bestand bestaat
    for (const lijst of Object.keys(oud)) if (!lijst.startsWith('audit')) expect(data[lijst]).toEqual(oud[lijst])
    expect(data.jaarplannen).toEqual([])
    expect(data.seizoenen).toEqual([])
    expect((await na.alle('rollen')).map(map.rol).find((r) => r.id === rol.id)?.naam).toBe('Eigen naam')
  })

  it('back-up downloaden en terugzetten geeft exact dezelfde gegevens', async () => {
    const { m, opslag } = geheugen()
    const store = new DemoStore(() => ({}), opslag, LEEG_SLEUTEL)
    await new Repo(store, 'b@club.be').inrichten({ voornaam: 'B', achternaam: 'Beheer', email: 'b@club.be' }, () => {}, { alleModulesAan: true })
    await store.maak('teams', { Title: 'Eigen team' })
    const bestand = store.backup()
    const voor = m.get(LEEG_SLEUTEL)
    m.delete(LEEG_SLEUTEL) // browsergegevens gewist
    expect(DemoStore.terugzetten(bestand, LEEG_SLEUTEL, opslag)).toBeNull()
    expect(m.get(LEEG_SLEUTEL)).toBe(voor)
    expect((await new DemoStore(() => ({}), opslag, LEEG_SLEUTEL).alle('teams')).map((t) => t.Title)).toEqual(['Eigen team'])
  })

  it('weigert een ongeldige back-up zonder iets te wijzigen', () => {
    const { m, opslag } = geheugen()
    m.set(LEEG_SLEUTEL, '{"personen":[{"id":"1"}]}')
    const goed = (data: unknown, sleutel = LEEG_SLEUTEL) => JSON.stringify({ app: 'racone', versie: 1, sleutel, gemaakt: '', data })
    expect(DemoStore.terugzetten('kapot', LEEG_SLEUTEL, opslag)).toMatch(/geen back-upbestand/)
    expect(DemoStore.terugzetten(goed({ personen: [{ id: '1' }] }, 'racone-demo-v25'), LEEG_SLEUTEL, opslag)).toMatch(/andere omgeving/)
    expect(DemoStore.terugzetten(goed({ personen: [] }), LEEG_SLEUTEL, opslag)).toMatch(/geen personen/)
    expect(DemoStore.terugzetten(goed({ personen: [{ id: 1 }] }), LEEG_SLEUTEL, opslag)).toMatch(/beschadigd/)
    expect(m.get(LEEG_SLEUTEL)).toBe('{"personen":[{"id":"1"}]}')
    expect('data' in leesBackup(goed({ personen: [{ id: '1' }], toekomstigeLijst: 5 }), LEEG_SLEUTEL)).toBe(true)
  })
})
