import { useSessie } from '../../sessie'
import { MODULES, ROLLEN, VASTE_MODULES, rechtenNaarTekst } from '../../data/startgegevens'
import { Badge, Kaart, Knop, Melding, Vereist, useActie } from '../../ui'

export function Modules() {
  const s = useSessie()
  const actie = useActie()

  function wissel(id: string, naam: string, actief: boolean) {
    if (!window.confirm(`${naam} ${actief ? 'uitschakelen' : 'inschakelen'}?`)) return
    void actie.voer(async () => {
      await s.repo.wijzig('modules', id, { Actief: !actief })
      // Bij het inschakelen: standaardrechten zetten voor de standaardrollen die voor deze module nog niets hebben
      // (een module van een latere fase zat niet in de rechten bij de eerste inrichting)
      let aangevuld = 0
      const code = s.modules.find((m) => m.id === id)?.code
      if (!actief && code)
        for (const rol of s.rollen) {
          const standaard = ROLLEN.find((r) => r.code === rol.code)?.rechten[code]
          if (!standaard || rol.isSuper || [...rol.rechten].some((x) => x.startsWith(`${code}:`))) continue
          const rechten = [...rol.rechten, ...standaard.split('').map((h) => `${code}:${h}`)].join(';')
          await s.repo.wijzig('rollen', rol.id, { Rechten: rechten })
          aangevuld++
        }
      // Standaardrollen die bij deze module horen en nog niet bestaan (bv. Materiaalverantwoordelijke) aanmaken
      const nieuweRollen: string[] = []
      if (!actief && code)
        for (const r of ROLLEN) {
          if (!r.rechten[code] || s.rollen.some((x) => x.code === r.code)) continue
          await s.repo.maak('rollen', { Title: r.naam, Code: r.code, Rechten: rechtenNaarTekst(r.rechten), IsSuper: false, Systeem: true })
          nieuweRollen.push(r.naam)
        }
      s.herlaad()
      return (
        `${naam} ${actief ? 'uitgeschakeld' : 'ingeschakeld'}.` +
        (aangevuld ? ` Standaardrechten gezet voor ${aangevuld} rol(len); aanpasbaar in Rollen en rechten.` : '') +
        (nieuweRollen.length ? ` Nieuwe rol: ${nieuweRollen.join(', ')}.` : '')
      )
    })
  }

  // Modules die met een update van de app bijkwamen en hier nog niet staan (bestaande inrichting)
  const nieuw = MODULES.filter((m) => !s.modules.some((x) => x.code === m.code))
  function toevoegen(m: (typeof MODULES)[number]) {
    void actie.voer(async () => {
      await s.repo.maak('modules', { Title: m.naam, Code: m.code, Nummer: m.nummer, Fase: m.fase, Actief: false })
      s.herlaad()
      return `${m.naam} toegevoegd (staat uit). Schakel de module in om ze te gebruiken.`
    })
  }

  return (
    <Vereist ok={s.heeft('admin', 'W')}>
      <Melding ok={actie.ok} fout={actie.fout} />
      {nieuw.length > 0 && (
        <Kaart className="mb-4" role="region" aria-label="Nieuwe modules">
          <h2 className="font-bold">Nieuw in de app</h2>
          <p className="mb-2 text-sm text-gedempt">Deze modules kwamen er bij een update bij. Toevoegen verandert niets aan de bestaande gegevens; de module staat daarna uit tot u ze inschakelt.</p>
          <ul className="space-y-2">
            {nieuw.map((m) => (
              <li key={m.code} className="flex items-center justify-between gap-2 text-sm">
                <span>{m.nummer}. {m.naam} <span className="text-gedempt">(fase {m.fase})</span></span>
                <Knop variant="secundair" disabled={actie.bezig} onClick={() => toevoegen(m)}>{m.naam} toevoegen</Knop>
              </li>
            ))}
          </ul>
        </Kaart>
      )}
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
                      <Knop variant="secundair" onClick={() => wissel(m.id, m.naam, m.actief)} disabled={actie.bezig}>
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
