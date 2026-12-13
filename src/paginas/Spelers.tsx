import { hoofdletter } from '../data/tekst'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useSessie } from '../sessie'
import { map, volledigeNaam, type Persoon } from '../data/repo'
import { leesDatum } from '../data/importcontrole'
import { naarTeamPlan, rugnummerFouten, type SelRij } from '../data/spelersSelectie'
import { magZien as magEvalZien, verloop } from '../data/evaluaties'
import { EvaluatieVerloop } from './evaluaties/Verloop'
import { StatusBadge } from './evaluaties/Evaluaties'
import { VideoMomentenSpeler } from './video/Video'
import { SpelersFicheVelden } from './SpelersFicheVelden'
import { StafVanTeam } from './StafVanTeam'
import { useMagStafToevoegen } from './stafRecht'
import { LEGE_SPELERSFICHE, ficheFout, ficheNaarVelden, ficheUitFormulier, parcoursSeizoenen } from '../data/spelersfiche'
import { BeschikbaarheidBadge, Kaart, Knop, Laden, Melding, PaginaKop, Vereist, datumNl, useActie, useLaden, vandaag } from '../ui'

type Rij = {
  persoon: Persoon
  stId: string
  teamId: string
  team: string
  rugnummer: number | null
  beschikbaarheid: string | null
}

// Spelers van het actieve seizoen, gefilterd op de teams waarvoor de gebruiker recht heeft.
function useSpelers() {
  const s = useSessie()
  return useLaden(async () => {
    const [st, ps, bs, gr] = await Promise.all([
      s.repo.lijst('spelerTeams', map.spelerTeam),
      s.repo.lijst('personen', map.persoon),
      s.repo.lijst('beschikbaarheid', map.beschikbaarheid),
      s.repo.lijst('gebruikerRollen', map.gebruikerRol).catch(() => []),
    ])
    // Stafleden: een e-mailadres of een roltoekenning (een staflid zonder e-mailadres is geen speler zonder team)
    const metRol = new Set(gr.map((t) => t.persoonId))
    const personen = new Map(ps.map((p) => [p.id, p]))
    const besch = new Map(bs.map((b) => [b.persoonId, b.status]))
    const teams = new Map(s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id).map((t) => [t.id, t]))
    const rijen: Rij[] = []
    for (const x of st) {
      const team = teams.get(x.teamId)
      const persoon = personen.get(x.persoonId)
      if (!team || !persoon || persoon.gearchiveerd || (x.tot && x.tot <= vandaag())) continue
      if (!s.heeft('spelers', 'B', team.id)) continue
      rijen.push({ persoon, stId: x.id, teamId: team.id, team: team.naam, rugnummer: x.rugnummer, beschikbaarheid: besch.get(persoon.id) ?? null })
    }
    // Spelers zonder team in het actieve seizoen (bv. net aangesloten vanuit scouting).
    // Stafleden (e-mailadres of rol) vallen hier buiten. Enkel zichtbaar met clubbreed recht.
    const metTeam = new Set(st.filter((x) => teams.has(x.teamId) && (!x.tot || x.tot > vandaag())).map((x) => x.persoonId))
    const zonderTeam = s.heeft('spelers', 'B')
      ? ps.filter((p) => !p.email && !metRol.has(p.id) && !p.gearchiveerd && !metTeam.has(p.id)).sort((a, b) => a.achternaam.localeCompare(b.achternaam) || a.voornaam.localeCompare(b.voornaam))
      : []
    return {
      zonderTeam,
      rijen: rijen.sort(
        (a, b) => a.team.localeCompare(b.team) || (a.rugnummer ?? 99) - (b.rugnummer ?? 99) || a.persoon.achternaam.localeCompare(b.persoon.achternaam),
      ),
      personen: ps,
      spelerTeams: st,
      beschikbaarheid: bs,
    }
  }, [s])
}

export function Spelers() {
  const s = useSessie()
  const actie = useActie()
  const { data, fout, herlaad } = useSpelers()
  const [params] = useSearchParams()
  const [team, setTeam] = useState(params.get('team') ?? '')
  const [zoek, setZoek] = useState('')
  const [nieuw, setNieuw] = useState(false)
  const [stafOpen, setStafOpen] = useState(false)
  const magStaf = useMagStafToevoegen()
  const [weg, setWeg] = useState<Rij | null>(null)
  const [kies, setKies] = useState<Set<string>>(new Set())
  const [doel, setDoel] = useState('')
  const [rugnummers, setRugnummers] = useState<Record<string, string> | null>(null)
  const alle = data?.rijen ?? []
  const teams = Array.from(new Map(alle.map((r) => [r.teamId, r.team])).entries())
  const lijst = alle.filter(
    (r) => (!team || r.teamId === team) && (!zoek || volledigeNaam(r.persoon).toLowerCase().includes(zoek.toLowerCase())),
  )
  // Toevoegen kan in de teams van het actieve seizoen waarvoor de gebruiker "Aanmaken" heeft
  const aanmaakTeams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && t.actief && s.heeft('spelers', 'A', t.id))
  // Zonder team aanmaken kan enkel met clubbreed recht Aanmaken (anders zou de speler onzichtbaar worden)
  const zonderTeamMag = s.heeft('spelers', 'A')
  const startjaar = Number((s.actiefSeizoen?.start || vandaag()).slice(0, 4))
  const seizoenen = parcoursSeizoenen(LEGE_SPELERSFICHE, startjaar)
  const [inTeam, setInTeam] = useState<Record<string, string>>({})
  const magUitTeam = (r: Rij) => s.heeft('spelers', 'W', r.teamId)
  const magVerwijderen = (r: Rij) => s.heeft('spelers', 'V', r.teamId)
  const acties = alle.some((r) => magUitTeam(r) || magVerwijderen(r))
  // Meerdere spelers samen bewerken: enkel wie je mag wijzigen of verwijderen, of als je in een team spelers mag toevoegen
  const selecteren = alle.some((r) => magUitTeam(r) || magVerwijderen(r)) || aanmaakTeams.length > 0
  const gekozen = lijst.filter((r) => kies.has(r.stId))
  const selRij = (r: Rij): SelRij => ({ stId: r.stId, persoonId: r.persoon.id, teamId: r.teamId, rugnummer: r.rugnummer, naam: volledigeNaam(r.persoon) })
  const wissel = (ids: string[], aan: boolean) => setKies((k) => {
    const n = new Set(k)
    for (const id of ids) if (aan) n.add(id); else n.delete(id)
    return n
  })
  const klaar = (tekst: string) => {
    setKies(new Set())
    setRugnummers(null)
    herlaad()
    return tekst
  }
  const nietVoor = (n: number, wat: string) => (n ? ` ${n} speler(s) overgeslagen: ${wat}.` : '')

  function naarTeam(verplaatsen: boolean) {
    void actie.voer(async () => {
      if (!aanmaakTeams.some((t) => t.id === doel)) throw new Error('Kies het team waar de spelers naartoe gaan.')
      const mag = verplaatsen ? gekozen.filter(magUitTeam) : gekozen
      const plan = naarTeamPlan(mag.map(selRij), doel, alle.map(selRij))
      if (!plan.mee.length) throw new Error('Geen van de geselecteerde spelers kan naar dat team (al in het team of geen recht).')
      for (const m of plan.mee) {
        if (verplaatsen) await s.repo.wijzig('spelerTeams', m.rij.stId, { Tot: vandaag() })
        await s.repo.maak('spelerTeams', { Title: m.rij.persoonId, PersoonId: m.rij.persoonId, TeamId: doel, Van: vandaag(), Rugnummer: m.rugnummer })
      }
      const naam = s.teams.find((t) => t.id === doel)?.naam
      return klaar(
        `${plan.mee.length} speler(s) ${verplaatsen ? 'verplaatst naar' : 'ook toegevoegd aan'} ${naam}.` +
          nietVoor(plan.overgeslagen.length, 'zitten al in dat team') +
          nietVoor(gekozen.length - mag.length, 'geen recht Wijzigen in hun team'),
      )
    })
  }
  function uitTeamSamen() {
    const mag = gekozen.filter(magUitTeam)
    if (!mag.length) return actie.setFout('U mag geen van de geselecteerde spelers uit hun team halen.')
    if (!window.confirm(`${mag.length} speler(s) uit hun team halen? De historiek blijft bewaard.`)) return
    void actie.voer(async () => {
      for (const r of mag) await s.repo.wijzig('spelerTeams', r.stId, { Tot: vandaag() })
      return klaar(`${mag.length} speler(s) uit hun team gehaald (historiek bewaard).` + nietVoor(gekozen.length - mag.length, 'geen recht Wijzigen'))
    })
  }
  function verwijderSamen() {
    const mag = [...new Map(gekozen.filter((r) => data!.spelerTeams.filter((x) => x.persoonId === r.persoon.id).every((x) => s.heeft('spelers', 'V', x.teamId))).map((r) => [r.persoon.id, r])).values()]
    if (!mag.length) return actie.setFout('U mag geen van de geselecteerde spelers definitief verwijderen.')
    if (!window.confirm(`${mag.length} speler(s) definitief verwijderen, met hun teamhistoriek en beschikbaarheid? Dit kan niet ongedaan gemaakt worden.`)) return
    void actie.voer(async () => {
      for (const r of mag) {
        const n = volledigeNaam(r.persoon)
        for (const x of data!.spelerTeams.filter((x) => x.persoonId === r.persoon.id)) await s.repo.verwijder('spelerTeams', x.id, `teamkoppeling van ${n}`)
        for (const b of data!.beschikbaarheid.filter((x) => x.persoonId === r.persoon.id)) await s.repo.verwijder('beschikbaarheid', b.id, `beschikbaarheid van ${n}`)
        await s.repo.verwijder('personen', r.persoon.id, n)
      }
      const anders = new Set(gekozen.map((r) => r.persoon.id)).size - mag.length
      return klaar(`${mag.length} speler(s) definitief verwijderd.` + nietVoor(anders, 'geen recht Verwijderen in al hun teams'))
    })
  }
  function rugnummersOpslaan() {
    void actie.voer(async () => {
      const nieuw = rugnummers!
      const f = rugnummerFouten(alle.map(selRij), nieuw)
      if (f.length) throw new Error(f.join(' '))
      let n = 0
      for (const r of alle) {
        if (!(r.stId in nieuw)) continue
        const v = nieuw[r.stId].trim() ? Number(nieuw[r.stId]) : null
        if (v === r.rugnummer) continue
        await s.repo.wijzig('spelerTeams', r.stId, { Rugnummer: v })
        n++
      }
      return klaar(n ? `${n} rugnummer(s) aangepast.` : 'Geen rugnummers gewijzigd.')
    })
  }

  function toevoegen(form: FormData) {
    void actie.voer(async () => {
      const v = (k: string) => String(form.get(k) ?? '').trim()
      const geboorte = leesDatum(v('geboortedatum'))
      if (!v('voornaam') || !v('achternaam')) throw new Error('Voornaam en achternaam zijn verplicht.')
      // Geboortedatum is optioneel (zo weinig mogelijk persoonsgegevens); ingevuld moet ze wel kloppen
      if (geboorte === 'ongeldig' || (geboorte && geboorte > vandaag())) throw new Error('Geef een geldige geboortedatum, of laat ze leeg.')
      const datum = geboorte || ''
      const teamId = v('team')
      if (teamId ? !aanmaakTeams.some((t) => t.id === teamId) : !zonderTeamMag) throw new Error('Kies een team waarvoor u spelers mag toevoegen.')
      const fiche = ficheUitFormulier(v, seizoenen)
      const ficheProbleem = ficheFout(fiche)
      if (ficheProbleem) throw new Error(ficheProbleem)
      const bestaat = data!.personen.find(
        (p) =>
          !p.gearchiveerd &&
          p.voornaam.toLowerCase() === v('voornaam').toLowerCase() &&
          p.achternaam.toLowerCase() === v('achternaam').toLowerCase() &&
          (p.geboortedatum === datum || !p.geboortedatum || !datum),
      )
      if (bestaat && (bestaat.geboortedatum === datum || !window.confirm(`Er staat al een speler ${volledigeNaam(bestaat)} in Spelersbeheer. Toch een nieuwe speler met dezelfde naam aanmaken?`)))
        throw new Error(`${volledigeNaam(bestaat)}${datum ? ` (${datumNl(datum)})` : ''} bestaat al.`)
      const rug = v('rugnummer')
      if (rug && !teamId) throw new Error('Een rugnummer kan enkel samen met een team.')
      if (rug && alle.some((r) => r.teamId === teamId && r.rugnummer === Number(rug)))
        throw new Error(`Rugnummer ${rug} is al in gebruik in dit team.`)
      const p = await s.repo.maak('personen', {
        Title: `${v('voornaam')} ${v('achternaam')}`,
        Voornaam: v('voornaam'),
        Achternaam: v('achternaam'),
        Geboortedatum: datum,
        Telefoon: v('telefoon'),
        Gearchiveerd: false,
        ...ficheNaarVelden(fiche),
      })
      if (teamId)
        await s.repo.maak('spelerTeams', {
          Title: p.id,
          PersoonId: p.id,
          TeamId: teamId,
          Van: vandaag(),
          Rugnummer: rug ? Number(rug) : null,
        })
      setNieuw(false)
      herlaad()
      return teamId
        ? `${v('voornaam')} ${v('achternaam')} toegevoegd aan ${s.teams.find((t) => t.id === teamId)?.naam}.`
        : `${v('voornaam')} ${v('achternaam')} toegevoegd, nog zonder team.`
    })
  }

  // Speler zonder team in een team zetten
  function zetInTeam(p: Persoon) {
    void actie.voer(async () => {
      const teamId = inTeam[p.id] ?? ''
      if (!aanmaakTeams.some((t) => t.id === teamId)) throw new Error('Kies een team waarvoor u spelers mag toevoegen.')
      await s.repo.maak('spelerTeams', { Title: p.id, PersoonId: p.id, TeamId: teamId, Van: vandaag(), Rugnummer: null })
      herlaad()
      return `${volledigeNaam(p)} zit nu in ${s.teams.find((t) => t.id === teamId)?.naam}.`
    })
  }

  // Uit het team halen: de koppeling krijgt een einddatum; de historiek blijft
  function uitTeam(r: Rij) {
    void actie.voer(async () => {
      await s.repo.wijzig('spelerTeams', r.stId, { Tot: vandaag() })
      setWeg(null)
      herlaad()
      return `${volledigeNaam(r.persoon)} is uit ${r.team} gehaald (historiek bewaard).`
    })
  }

  // Definitief: persoon, teamhistoriek en beschikbaarheid verwijderen
  function definitief(r: Rij) {
    void actie.voer(async () => {
      const id = r.persoon.id
      const koppelingen = data!.spelerTeams.filter((x) => x.persoonId === id)
      if (koppelingen.some((x) => !s.heeft('spelers', 'V', x.teamId)))
        throw new Error('Deze speler zit ook in een team waarvoor u geen recht Verwijderen heeft.')
      for (const x of koppelingen) await s.repo.verwijder('spelerTeams', x.id, `teamkoppeling van ${volledigeNaam(r.persoon)}`)
      for (const b of data!.beschikbaarheid.filter((x) => x.persoonId === id))
        await s.repo.verwijder('beschikbaarheid', b.id, `beschikbaarheid van ${volledigeNaam(r.persoon)}`)
      await s.repo.verwijder('personen', id, volledigeNaam(r.persoon))
      setWeg(null)
      herlaad()
      return `${volledigeNaam(r.persoon)} is definitief verwijderd.`
    })
  }

  return (
    <Vereist ok={s.heeftErgens('spelers')}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm text-gedempt">Seizoen {s.actiefSeizoen?.naam ?? '-'}. U ziet de spelers van de teams waarvoor u bevoegd bent.</p>
        <div className="flex flex-wrap gap-2">
        {magStaf && !stafOpen && <Knop variant="secundair" onClick={() => setStafOpen(true)}>Nieuw staflid</Knop>}
        {(aanmaakTeams.length > 0 || zonderTeamMag) && !nieuw && <Knop onClick={() => setNieuw(true)}>Nieuwe speler</Knop>}
        </div>
      </div>
      <Melding ok={actie.ok} fout={actie.fout} />

      {nieuw && (
        <Kaart className="mb-4 border-geel">
          <h2 className="mb-3 font-semibold">Nieuwe speler</h2>
          <form
            onSubmit={(e) => {
              // Geen form action: die maakt het formulier leeg, ook bij een foutmelding
              e.preventDefault()
              toevoegen(new FormData(e.currentTarget))
            }}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
          >
            <div>
              <label className="label" htmlFor="n-voornaam">Voornaam <span className="text-rood">*</span></label>
              <input id="n-voornaam" name="voornaam" required className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="n-achternaam">Achternaam <span className="text-rood">*</span></label>
              <input id="n-achternaam" name="achternaam" required className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="n-geboortedatum">Geboortedatum <span className="font-normal text-gedempt">(optioneel)</span></label>
              <input id="n-geboortedatum" name="geboortedatum" type="date" max={vandaag()} className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="n-team">Team {zonderTeamMag && <span className="font-normal text-gedempt">(optioneel)</span>}</label>
              <select id="n-team" name="team" required={!zonderTeamMag} defaultValue={aanmaakTeams.some((t) => t.id === team) ? team : ''} className="veld">
                <option value="" disabled={!zonderTeamMag}>{hoofdletter(String(zonderTeamMag ? 'Nog geen team' : 'Kies...'))}</option>
                {aanmaakTeams.map((t) => <option key={t.id} value={t.id}>{hoofdletter(String(t.naam))}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="n-rugnummer">Rugnummer <span className="font-normal text-gedempt">(optioneel)</span></label>
              <input id="n-rugnummer" name="rugnummer" type="number" min={1} max={99} className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="n-telefoon">Telefoon <span className="font-normal text-gedempt">(optioneel)</span></label>
              <input id="n-telefoon" name="telefoon" type="tel" className="veld" />
            </div>
            <details className="sm:col-span-2 lg:col-span-3">
              <summary className="cursor-pointer text-sm font-medium">Volledige spelersfiche (optioneel)</summary>
              <div className="mt-3"><SpelersFicheVelden f={LEGE_SPELERSFICHE} pre="n" uit={false} seizoenen={seizoenen} /></div>
            </details>
            <p className="text-xs text-gedempt sm:col-span-2 lg:col-span-3"><span className="text-rood">*</span> verplicht. Al de rest is optioneel. Enkel fictieve gegevens tot de DPIA en de toestemmingen in orde zijn.</p>
            <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
              <Knop type="submit" disabled={actie.bezig}>Toevoegen</Knop>
              <Knop type="button" variant="secundair" onClick={() => setNieuw(false)}>Annuleren</Knop>
            </div>
          </form>
        </Kaart>
      )}

      {weg && (
        <Kaart role="dialog" aria-label="Speler verwijderen" className="mb-4 border-rood">
          <h2 className="mb-1 font-semibold">{volledigeNaam(weg.persoon)} verwijderen</h2>
          <p className="mb-3 text-sm text-gedempt">Kies wat er moet gebeuren.</p>
          <div className="flex flex-wrap gap-2">
            {magUitTeam(weg) && (
              <Knop variant="secundair" disabled={actie.bezig} onClick={() => uitTeam(weg)}>
                Uit {weg.team} halen (historiek blijft)
              </Knop>
            )}
            {magVerwijderen(weg) && (
              <Knop variant="gevaar" disabled={actie.bezig} onClick={() => definitief(weg)}>
                Definitief verwijderen (alle gegevens)
              </Knop>
            )}
            <Knop variant="stil" onClick={() => setWeg(null)}>Annuleren</Knop>
          </div>
          {magVerwijderen(weg) && (
            <p className="mt-3 text-xs text-gedempt">
              Definitief verwijdert de persoon, de teamhistoriek en de beschikbaarheid. Eventuele medische gegevens verwijdert het medisch team.
            </p>
          )}
        </Kaart>
      )}

      <Kaart className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor="team">Team</label>
          <select id="team" value={team} onChange={(e) => setTeam(e.target.value)} className="veld min-w-40">
            <option value="">Alle teams</option>
            {teams.map(([id, naam]) => <option key={id} value={id}>{hoofdletter(String(naam))}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="zoek">Naam</label>
          <input id="zoek" value={zoek} onChange={(e) => setZoek(e.target.value)} className="veld" placeholder="Zoeken..." />
        </div>
      </Kaart>
      <StafVanTeam teamId={team} open={stafOpen} sluit={() => setStafOpen(false)} />
      {gekozen.length > 0 && (
        <Kaart aria-label="Selectie" className="sticky top-2 z-10 mb-4 border-inkt">
          {rugnummers ? (
            <div className="flex flex-wrap items-center gap-2">
              <p className="mr-2 text-sm"><strong>Rugnummers aanpassen</strong> voor {gekozen.length} speler(s): vul ze in de tabel in. Leeg = geen rugnummer.</p>
              <Knop onClick={rugnummersOpslaan} disabled={actie.bezig}>Rugnummers opslaan</Knop>
              <Knop variant="stil" onClick={() => setRugnummers(null)}>Annuleren</Knop>
            </div>
          ) : (
            <div className="flex flex-wrap items-end gap-2">
              <p className="mr-2 self-center text-sm font-semibold">{gekozen.length} geselecteerd</p>
              {gekozen.some(magUitTeam) && (
                <Knop variant="secundair" onClick={() => setRugnummers(Object.fromEntries(gekozen.filter(magUitTeam).map((r) => [r.stId, r.rugnummer?.toString() ?? ''])))}>Rugnummers aanpassen</Knop>
              )}
              {aanmaakTeams.length > 0 && (
                <span className="flex flex-wrap items-end gap-2 border-l border-rand pl-2">
                  <span>
                    <label className="label" htmlFor="sel-team">Naar team</label>
                    <select id="sel-team" className="veld py-2" value={doel} onChange={(e) => setDoel(e.target.value)}>
                      <option value="">Kies...</option>
                      {aanmaakTeams.map((t) => <option key={t.id} value={t.id}>{hoofdletter(String(t.naam))}</option>)}
                    </select>
                  </span>
                  {gekozen.some(magUitTeam) && <Knop variant="secundair" disabled={actie.bezig} onClick={() => naarTeam(true)}>Verplaatsen</Knop>}
                  <Knop variant="secundair" disabled={actie.bezig} onClick={() => naarTeam(false)}>Ook toevoegen</Knop>
                </span>
              )}
              <span className="flex flex-wrap gap-2 border-l border-rand pl-2">
                {gekozen.some(magUitTeam) && <Knop variant="secundair" disabled={actie.bezig} onClick={uitTeamSamen}>Uit team halen</Knop>}
                {gekozen.some(magVerwijderen) && <Knop variant="gevaar" disabled={actie.bezig} onClick={verwijderSamen}>Definitief verwijderen</Knop>}
                <Knop variant="stil" onClick={() => setKies(new Set())}>Selectie wissen</Knop>
              </span>
            </div>
          )}
        </Kaart>
      )}
      <Kaart className="overflow-x-auto p-0">
        {fout ? (
          <p className="p-5 text-sm text-rood">Spelers konden niet geladen worden: {fout}</p>
        ) : !data ? (
          <div className="p-5"><Laden /></div>
        ) : lijst.length === 0 ? (
          <p className="p-5 text-sm text-gedempt">Geen spelers gevonden.</p>
        ) : (
          <table className="tabel">
            <thead>
              <tr>
                {selecteren && (
                  <th className="w-10">
                    <AllesKiezen aantal={lijst.filter((r) => kies.has(r.stId)).length} totaal={lijst.length} kies={(aan) => wissel(lijst.map((r) => r.stId), aan)} />
                  </th>
                )}
                <th>Team</th>
                <th>Nr.</th>
                <th>Naam</th>
                <th className="hidden sm:table-cell">Geboortedatum</th>
                <th>Beschikbaarheid</th>
                {acties && <th />}
              </tr>
            </thead>
            <tbody>
              {lijst.map((r) => (
                <tr key={r.stId} aria-selected={selecteren ? kies.has(r.stId) : undefined} className={kies.has(r.stId) ? 'bg-geel/10' : undefined}>
                  {selecteren && (
                    <td>
                      <input type="checkbox" aria-label={`${volledigeNaam(r.persoon)} (${r.team}) selecteren`} checked={kies.has(r.stId)} onChange={(e) => wissel([r.stId], e.target.checked)} disabled={!!rugnummers} />
                    </td>
                  )}
                  <td className="whitespace-nowrap">{r.team}</td>
                  <td>
                    {rugnummers && r.stId in rugnummers ? (
                      <input aria-label={`Rugnummer ${volledigeNaam(r.persoon)}`} inputMode="numeric" className="veld w-16! py-1" value={rugnummers[r.stId]} onChange={(e) => setRugnummers({ ...rugnummers, [r.stId]: e.target.value })} />
                    ) : (
                      r.rugnummer ?? ''
                    )}
                  </td>
                  <td>
                    <Link to={`/spelers/${r.persoon.id}`} className="font-medium hover:text-rood">
                      {r.persoon.achternaam}, {r.persoon.voornaam}
                    </Link>
                  </td>
                  <td className="hidden sm:table-cell">{datumNl(r.persoon.geboortedatum)}</td>
                  <td><BeschikbaarheidBadge waarde={r.beschikbaarheid} /></td>
                  {acties && (
                    <td className="text-right">
                      {(magUitTeam(r) || magVerwijderen(r)) && (
                        <Knop variant="stil" className="-my-2" aria-label={`${volledigeNaam(r.persoon)} verwijderen`} onClick={() => setWeg(r)}>
                          Verwijderen
                        </Knop>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Kaart>
      {data && <p className="mt-3 text-xs text-gedempt">{lijst.length} speler(s){selecteren && ' · vink spelers aan om ze samen te bewerken'}</p>}
      {data && data.zonderTeam.length > 0 && (
        <Kaart aria-label="Spelers zonder team" className="mt-6">
          <h2 className="mb-1 font-semibold">Zonder team ({data.zonderTeam.length})</h2>
          <p className="mb-3 text-sm text-gedempt">Spelers in Spelersbeheer die dit seizoen nog in geen enkel team zitten.</p>
          <ul className="divide-y divide-rand">
            {data.zonderTeam.filter((p) => !zoek || volledigeNaam(p).toLowerCase().includes(zoek.toLowerCase())).map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <Link to={`/spelers/${p.id}`} className="font-medium hover:text-rood">{volledigeNaam(p)}</Link>
                {aanmaakTeams.length > 0 && (
                  <span className="flex items-center gap-2">
                    <select aria-label={`Team voor ${volledigeNaam(p)}`} className="veld py-1.5" value={inTeam[p.id] ?? ''} onChange={(e) => setInTeam({ ...inTeam, [p.id]: e.target.value })}>
                      <option value="">Kies team...</option>
                      {aanmaakTeams.map((t) => <option key={t.id} value={t.id}>{hoofdletter(String(t.naam))}</option>)}
                    </select>
                    <Knop variant="secundair" disabled={actie.bezig || !inTeam[p.id]} onClick={() => zetInTeam(p)}>In team zetten</Knop>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </Kaart>
      )}
    </Vereist>
  )
}

/** Vinkje in de kop: alles of niets van wat getoond wordt, half aangevinkt bij een deel */
function AllesKiezen({ aantal, totaal, kies }: { aantal: number; totaal: number; kies: (aan: boolean) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = aantal > 0 && aantal < totaal
  }, [aantal, totaal])
  return <input ref={ref} type="checkbox" aria-label="Alle getoonde spelers selecteren" checked={totaal > 0 && aantal === totaal} onChange={(e) => kies(e.target.checked)} />
}

export function SpelerDetail() {
  const { id = '' } = useParams()
  const s = useSessie()
  const actie = useActie()
  const { data, fout, herlaad } = useLaden(async () => {
    const evalAan = s.heeftErgens('evaluaties', 'B') || s.heeftErgens('evaluaties', 'A')
    const iopAan = s.heeftErgens('iop')
    const [ps, st, bs, ev, iops, forms, sz] = await Promise.all([
      s.repo.lijst('personen', map.persoon),
      s.repo.lijst('spelerTeams', map.spelerTeam),
      s.repo.lijst('beschikbaarheid', map.beschikbaarheid),
      evalAan ? s.repo.lijst('evaluaties', map.evaluatie).catch(() => []) : Promise.resolve([]),
      iopAan ? s.repo.lijst('iops', map.iop).catch(() => []) : Promise.resolve([]),
      evalAan ? s.repo.lijst('evaluatieformulieren', map.evaluatieformulier).catch(() => []) : Promise.resolve([]),
      s.repo.lijst('seizoenen', map.seizoen).catch(() => []),
    ])
    const persoon = ps.find((p) => p.id === id) ?? null
    const historiek = st.filter((x) => x.persoonId === id).sort((a, b) => b.van.localeCompare(a.van))
    // Evaluaties die de gebruiker mag zien (assistenten: enkel de eigen)
    const evaluaties = ev
      .filter((e) => e.persoonId === id && magEvalZien(e, { heeft: (h) => s.heeft('evaluaties', h, e.teamId), email: s.email }))
      .sort((a, b) => b.datum.localeCompare(a.datum))
    const seizoenNaam = new Map(sz.map((x) => [x.id, x.naam]))
    const startVan = new Map(sz.map((x) => [x.id, x.start ?? '']))
    // Alle POP/PAP's van de speler, laatste seizoen eerst
    const alleIops = iops
      .filter((x) => x.persoonId === id && s.heeft('iop', 'B', x.teamId))
      .sort((a, b) => (startVan.get(b.seizoenId) ?? '').localeCompare(startVan.get(a.seizoenId) ?? '') || b.seizoenId.localeCompare(a.seizoenId))
    const iop = alleIops[0] ?? null
    return { persoon, historiek, beschikbaarheid: bs.find((b) => b.persoonId === id) ?? null, evaluaties, iop, alleIops, seizoenNaam, punten: verloop(evaluaties, forms) }
  }, [s, id])

  if (fout) return <p className="text-sm text-rood">{fout}</p>
  if (!data) return <Laden />
  const { persoon, historiek, beschikbaarheid, evaluaties, iop, alleIops, seizoenNaam, punten } = data
  // Zichtbaar als de gebruiker een team van deze speler mag zien (of clubbreed)
  const teamIds = historiek.map((h) => h.teamId)
  const magZien = s.heeft('spelers', 'B') || s.heeft('clubadministratie') || teamIds.some((t) => s.heeft('spelers', 'B', t))
  const magWijzigen = s.heeft('spelers', 'W') || s.heeft('clubadministratie', 'W') || teamIds.some((t) => s.heeft('spelers', 'W', t))
  if (!persoon || !magZien) return <p className="text-sm text-rood">Speler niet gevonden of geen toegang.</p>
  const teamNaam = new Map(s.teams.map((t) => [t.id, t.naam]))

  function opslaan(form: FormData) {
    void actie.voer(async () => {
      const v = (k: string) => String(form.get(k) ?? '').trim()
      await s.repo.wijzig('personen', persoon!.id, {
        Title: `${v('voornaam')} ${v('achternaam')}`,
        Voornaam: v('voornaam'),
        Achternaam: v('achternaam'),
        Geboortedatum: v('geboortedatum'),
        Telefoon: v('telefoon'),
      })
      herlaad()
      return 'Gegevens opgeslagen.'
    })
  }
  const seizoenen = parcoursSeizoenen(persoon.fiche, Number((s.actiefSeizoen?.start || vandaag()).slice(0, 4)))
  function ficheOpslaan(form: FormData) {
    void actie.voer(async () => {
      const fiche = ficheUitFormulier((k) => String(form.get(k) ?? ''), seizoenen)
      const probleem = ficheFout(fiche)
      if (probleem) throw new Error(probleem)
      await s.repo.wijzig('personen', persoon!.id, ficheNaarVelden(fiche))
      herlaad()
      return 'Spelersfiche opgeslagen.'
    })
  }

  return (
    <>
      <PaginaKop titel={volledigeNaam(persoon)} uitleg="Spelersdossier">
        <Link to="/spelers" className="text-sm text-gedempt hover:text-rood">← Alle spelers</Link>
      </PaginaKop>
      <Melding ok={actie.ok} fout={actie.fout} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Kaart>
          <h2 className="mb-3 font-semibold">Gegevens</h2>
          <form action={opslaan} className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="voornaam">Voornaam</label>
              <input id="voornaam" name="voornaam" defaultValue={persoon.voornaam} required disabled={!magWijzigen} className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="achternaam">Achternaam</label>
              <input id="achternaam" name="achternaam" defaultValue={persoon.achternaam} required disabled={!magWijzigen} className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="geboortedatum">Geboortedatum (optioneel)</label>
              <input id="geboortedatum" name="geboortedatum" type="date" max={vandaag()} defaultValue={persoon.geboortedatum} disabled={!magWijzigen} className="veld" />
            </div>
            <div>
              <label className="label" htmlFor="telefoon">Telefoon <span className="font-normal text-gedempt">(optioneel)</span></label>
              <input id="telefoon" name="telefoon" defaultValue={persoon.telefoon} disabled={!magWijzigen} className="veld" />
            </div>
            {magWijzigen && (
              <div className="sm:col-span-2">
                <Knop type="submit" disabled={actie.bezig}>Opslaan</Knop>
              </div>
            )}
          </form>
        </Kaart>
        <Kaart>
          <h2 className="mb-3 font-semibold">Beschikbaarheid</h2>
          <BeschikbaarheidBadge waarde={beschikbaarheid?.status} />
          {beschikbaarheid?.tot && <span className="ml-2 text-xs text-gedempt">tot {datumNl(beschikbaarheid.tot)}</span>}
          {beschikbaarheid?.beperking && beschikbaarheid.status !== 'beschikbaar' && <p className="mt-1 text-sm"><span className="text-gedempt">Beperking: </span>{beschikbaarheid.beperking}</p>}
          <p className="mt-2 text-xs text-gedempt">Het medisch team beheert deze status. Diagnoses staan in een aparte, afgeschermde map.</p>
          <h2 className="mb-2 mt-6 font-semibold">Teamhistoriek</h2>
          <ul className="space-y-1 text-sm">
            {historiek.map((h) => (
              <li key={h.id} className="flex justify-between gap-2">
                <span>
                  {teamNaam.get(h.teamId) ?? '?'}
                  {h.rugnummer ? ` · nr. ${h.rugnummer}` : ''}
                </span>
                <span className="text-gedempt">{datumNl(h.van)} – {h.tot ? datumNl(h.tot) : 'nu'}</span>
              </li>
            ))}
          </ul>
          {evaluaties.length > 0 && (
            <>
              <h2 className="mb-2 mt-6 font-semibold">Evaluaties</h2>
              <ul className="space-y-1 text-sm" aria-label="Evaluaties van de speler">
                {evaluaties.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-2">
                    <Link to={`/evaluaties/${e.id}`} className="hover:text-rood">{e.periode}</Link>
                    <span className="flex items-center gap-2 text-gedempt">{datumNl(e.datum)} <StatusBadge status={e.status} /></span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <EvaluatieVerloop punten={punten} />
          {alleIops.length > 1 && (
            <section aria-label="POP/PAP per seizoen" className="mt-6">
              <h2 className="mb-2 font-semibold">POP/PAP per seizoen</h2>
              <ul className="space-y-2 text-sm">
                {alleIops.map((x) => (
                  <li key={x.id}>
                    <Link to={`/iop/${x.id}`} className="font-semibold hover:text-rood">{seizoenNaam.get(x.seizoenId) ?? 'seizoen'}</Link>
                    <span className="text-gedempt"> · {x.doelen.filter((d) => d.status === 'bereikt').length}/{x.doelen.length} doelen bereikt{x.status === 'afgerond' ? ' · afgerond' : ''}</span>
                    {x.doelen.length > 0 && <span className="block text-xs text-gedempt">{x.doelen.map((d) => `${d.titel} (${d.status})`).join(' · ')}</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {s.heeftErgens('performance') && historiek.some((h) => s.heeft('performance', 'B', h.teamId)) && (
            <Link to={`/performance/speler/${historiek.find((h) => s.heeft('performance', 'B', h.teamId))!.teamId}/${persoon.id}`} className="mt-5 mr-4 inline-block text-sm font-medium text-rood hover:underline">
              Testresultaten en belasting
            </Link>
          )}
          {iop && (
            <Link to={`/iop/${iop.id}`} className="mt-5 mr-4 inline-block text-sm font-medium text-rood hover:underline">
              POP/PAP openen ({iop.doelen.filter((d) => d.status === 'bereikt').length}/{iop.doelen.length} doelen bereikt)
            </Link>
          )}
          {s.heeftErgens('medisch') && (
            <Link to={`/medisch?speler=${persoon.id}`} className="mt-5 inline-block text-sm font-medium text-rood hover:underline">
              Medisch dossier openen
            </Link>
          )}
        </Kaart>
      </div>
      <Kaart aria-label="Spelersfiche" className="mt-4">
        <h2 className="mb-1 font-semibold">Spelersfiche</h2>
        <p className="mb-4 text-sm text-gedempt">Alle velden zijn optioneel.</p>
        <form
          onSubmit={(e) => {
            // Geen form action: die maakt het formulier leeg, ook bij een foutmelding
            e.preventDefault()
            ficheOpslaan(new FormData(e.currentTarget))
          }}
        >
          <SpelersFicheVelden key={JSON.stringify(persoon.fiche)} f={persoon.fiche} pre="d" uit={!magWijzigen} seizoenen={seizoenen} />
          {magWijzigen && <Knop type="submit" className="mt-4" disabled={actie.bezig}>Spelersfiche opslaan</Knop>}
        </form>
      </Kaart>
      {s.heeftErgens('video') && <VideoMomentenSpeler persoonId={persoon.id} />}
    </>
  )
}
