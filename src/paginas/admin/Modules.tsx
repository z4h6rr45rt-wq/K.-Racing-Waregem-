import { useSessie } from '../../sessie'
import { VASTE_MODULES } from '../../data/startgegevens'
import { Badge, Kaart, Knop, Melding, Vereist, useActie } from '../../ui'

export function Modules() {
  const s = useSessie()
  const actie = useActie()

  function wissel(id: string, code: string, naam: string, actief: boolean) {
    if (!window.confirm(`${naam} ${actief ? 'uitschakelen' : 'inschakelen'}?`)) return
    void actie.voer(async () => {
      await s.repo.wijzig('modules', id, { Actief: !actief })
      // Rollen die voor deze module nog geen rechten hebben, krijgen de standaardrechten
      const rollen = actief ? 0 : await s.repo.standaardRechten(code)
      s.herlaad()
      return `${naam} ${actief ? 'uitgeschakeld' : 'ingeschakeld'}.${rollen ? ` Standaardrechten gezet bij ${rollen} rollen (aanpasbaar bij Rollen en rechten).` : ''}`
    })
  }

  return (
    <Vereist ok={s.heeft('admin', 'W')}>
      <Melding ok={actie.ok} fout={actie.fout} />
      <p className="mb-4 text-sm text-gedempt">
        Modules van een latere fase pas inschakelen na goedkeuring van die fase. Een uitgeschakelde module is voor niemand zichtbaar.
      </p>
      <Kaart className="overflow-x-auto p-0">
        <table className="tabel">
          <thead>
            <tr><th>Nr.</th><th>Module</th><th>Fase</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {s.modules.map((m) => {
              const vast = VASTE_MODULES.includes(m.code)
              return (
                <tr key={m.code}>
                  <td>{m.nummer ?? ''}</td>
                  <td>{m.naam}</td>
                  <td>{m.fase}</td>
                  <td>{vast ? <Badge>altijd aan</Badge> : m.actief ? <Badge kleur="groen">actief</Badge> : <Badge>uit</Badge>}</td>
                  <td className="text-right">
                    {!vast && (
                      <Knop variant="secundair" onClick={() => wissel(m.id, m.code, m.naam, m.actief)} disabled={actie.bezig}>
                        {m.actief ? 'Uitschakelen' : 'Inschakelen'}
                      </Knop>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </Kaart>
    </Vereist>
  )
}
