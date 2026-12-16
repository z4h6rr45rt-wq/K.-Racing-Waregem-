// POP/PAP-overzicht voor de TVJO en de coördinatoren: per team de stand van de POP/PAP's,
// wie aandacht vraagt en een herinnering naar de trainers van het team.
import { Fragment, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map, volledigeNaam } from '../../data/repo'
import { teamStand } from '../../data/iop'
import { mailtoHerinnering } from '../../data/communicatie'
import { Badge, Kaart, Laden, PaginaKop, Vereist, datumNl, useLaden, vandaag } from '../../ui'

const WEKEN = [4, 6, 8, 12]
const zonderFictief = (t: string) => t.replace(/\s*\(fictief\)/, '')

export function IopOverzicht() {
  const s = useSessie()
  const [weken, setWeken] = useState(6)
  const [leeftijd, setLeeftijd] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const seizoenId = s.actiefSeizoen?.id ?? ''
  const teams = s.teams.filter((t) => t.seizoenId === seizoenId && s.heeft('iop', 'B', t.id))
  const { data, fout } = useLaden(async () => {
    const [iops, st, ps, tk] = await Promise.all([
      s.repo.lijst('iops', map.iop),
      s.repo.lijst('spelerTeams', map.spelerTeam),
      s.repo.lijst('personen', map.persoon),
      s.repo.lijst('gebruikerRollen', map.gebruikerRol),
    ])
    return { iops, st, personen: new Map(ps.map((p) => [p.id, p])), tk }
  }, [s])

  const nu = vandaag()
  const lft = (id: string | null | undefined) => s.leeftijden.find((l) => l.id === id)
  const leeftijden = [...new Map(teams.map((t) => [t.leeftijdId ?? '', lft(t.leeftijdId)])).entries()].filter(([id]) => id)
  const zichtbaar = teams
    .filter((t) => !leeftijd || t.leeftijdId === leeftijd)
    .sort((a, b) => (lft(a.leeftijdId)?.code ?? '').localeCompare(lft(b.leeftijdId)?.code ?? '', 'nl', { numeric: true }) || a.naam.localeCompare(b.naam))

  // Wie het POP/PAP van een team opmaakt: staf van het team met een rol die POP/PAP mag aanmaken of wijzigen
  const opmakers = new Set(s.rollen.filter((r) => !r.isSuper && (r.rechten.has('iop:A') || r.rechten.has('iop:W'))).map((r) => r.id))
  const trainersVan = (teamId: string) =>
    data
      ? [...new Set(data.tk.filter((t) => t.teamId === teamId && opmakers.has(t.rolId)).map((t) => data.personen.get(t.persoonId)).filter((p) => p && !p.gearchiveerd && p.email).map((p) => p!.email))]
      : []

  const rijen = data
    ? zichtbaar.map((t) => {
        const spelers = [...new Set(data.st.filter((x) => x.teamId === t.id && x.van <= nu && (!x.tot || x.tot >= nu)).map((x) => x.persoonId))].filter((id) => {
          const p = data.personen.get(id)
          return p && !p.gearchiveerd
        })
        return { team: t, stand: teamStand(t.id, spelers, data.iops, seizoenId, nu, weken) }
      })
    : []
  const som = rijen.reduce((m, r) => ({ spelers: m.spelers + r.stand.spelers, metPlan: m.metPlan + r.stand.metPlan, aandacht: m.aandacht + r.stand.aandacht.length }), { spelers: 0, metPlan: 0, aandacht: 0 })
  const link = `${window.location.origin}${window.location.pathname}#/iop`

  return (
    <Vereist ok={s.heeftErgens('iop')}>
      <Link to="/iop" className="text-sm text-gedempt hover:text-rood">← POP/PAP</Link>
      <PaginaKop titel="POP/PAP-overzicht" uitleg={`Stand van de POP/PAP's per team${s.actiefSeizoen ? ` in seizoen ${s.actiefSeizoen.naam}` : ''}: wie er al een heeft, wat besproken is, doelen over de deadline en plannen die een tijd niet opgevolgd zijn. U ziet de teams waarvoor u POP/PAP mag bekijken.`} />
      <Kaart className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor="io-leeftijd">Leeftijd</label>
          <select id="io-leeftijd" className="veld min-w-32" value={leeftijd} onChange={(e) => setLeeftijd(e.target.value)}>
            <option value="">Alle</option>
            {leeftijden.map(([id, l]) => <option key={id} value={id}>{l?.code}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="io-weken">Niet opgevolgd sinds</label>
          <select id="io-weken" className="veld" value={weken} onChange={(e) => setWeken(Number(e.target.value))}>
            {WEKEN.map((w) => <option key={w} value={w}>{w} weken</option>)}
          </select>
        </div>
        {data && (
          <p className="ml-auto pb-2 text-sm" aria-label="Totaal">
            <b>{som.metPlan}</b>/{som.spelers} spelers met een POP/PAP · <b>{som.aandacht}</b> vragen aandacht
          </p>
        )}
      </Kaart>
      {fout ? (
        <p className="text-sm text-rood">{fout}</p>
      ) : !data ? (
        <Laden />
      ) : rijen.length === 0 ? (
        <Kaart className="text-sm text-gedempt">Geen teams van het actieve seizoen om te tonen.</Kaart>
      ) : (
        <Kaart className="overflow-x-auto p-0">
          <table className="tabel" aria-label="POP/PAP per team">
            <thead>
              <tr><th>Team</th><th>Met POP/PAP</th><th>Besproken</th><th>Doelen bereikt</th><th>Over deadline</th><th>Niet opgevolgd</th><th>Afgerond</th><th /></tr>
            </thead>
            <tbody>
              {rijen.map(({ team, stand: x }) => {
                const mail = x.aandacht.length ? mailtoHerinnering(`POP/PAP ${team.naam}`, trainersVan(team.id), link, `het POP/PAP van ${x.aandacht.length} speler(s) van ${team.naam} dat aandacht vraagt (nog niet gestart, niet besproken, doelen over de deadline of al ${weken} weken niet opgevolgd)`) : null
                const isOpen = open === team.id
                return (
                  <Fragment key={team.id}>
                    <tr>
                      <td className="font-semibold whitespace-nowrap">{team.naam}</td>
                      <td>{x.metPlan}/{x.spelers}{x.metPlan < x.spelers && <span className="block text-xs text-rood">{x.spelers - x.metPlan} zonder</span>}</td>
                      <td>{x.besproken}/{x.metPlan}</td>
                      <td>{x.bereikt}/{x.doelen}</td>
                      <td>{x.overDeadline ? <Badge kleur="rood">{x.overDeadline}</Badge> : '0'}</td>
                      <td>{x.stil ? <Badge kleur="geel">{x.stil}</Badge> : '0'}</td>
                      <td>{x.afgerond}</td>
                      <td className="text-right whitespace-nowrap">
                        {x.aandacht.length > 0 && (
                          <button type="button" className="text-sm font-semibold text-rood hover:underline" aria-expanded={isOpen} aria-label={`Aandacht ${team.naam}`} onClick={() => setOpen(isOpen ? null : team.id)}>
                            {x.aandacht.length} aandacht {isOpen ? '▴' : '▾'}
                          </button>
                        )}
                        {mail && <a href={mail} className="ml-3 text-sm text-gedempt hover:text-rood" aria-label={`Herinnering ${team.naam}`}>Herinnering</a>}
                      </td>
                    </tr>
                    {isOpen && (
                      <tr>
                        <td colSpan={8} className="bg-papier">
                          <ul className="space-y-1 text-sm" aria-label={`Spelers die aandacht vragen in ${team.naam}`}>
                            {x.aandacht.map((a) => {
                              const p = data.personen.get(a.persoonId)
                              const naam = p ? zonderFictief(volledigeNaam(p)) : 'Onbekend'
                              return (
                                <li key={a.persoonId}>
                                  {a.iopId ? <Link to={`/iop/${a.iopId}`} className="font-semibold hover:text-rood">{naam}</Link> : <span className="font-semibold">{naam}</span>}
                                  <span className="text-gedempt"> · {a.redenen.map((r) => (r === 'niet meer opgevolgd' && a.sinds ? `niet opgevolgd sinds ${datumNl(a.sinds)}` : r)).join(' · ')}</span>
                                </li>
                              )
                            })}
                          </ul>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
          <p className="px-5 pt-2 pb-4 text-xs text-gedempt md:px-6">
            Niet opgevolgd = een lopend POP/PAP zonder opvolging of gesprek in de gekozen periode. De herinnering opent een mail in Outlook naar de staf van het team die POP/PAP mag opmaken; je kan ze nog aanpassen voor je verstuurt.
          </p>
        </Kaart>
      )}
    </Vereist>
  )
}
