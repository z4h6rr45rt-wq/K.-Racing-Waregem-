// Stafaanwezigheid bij een training of wedstrijd: wie van de staf er was en wie de activiteit leidde.
// Wat hier staat, telt in de module Financieel mee als prestatie van die persoon (ook zonder e-mailadres).
import { useState } from 'react'
import { useSessie } from '../../sessie'
import { map, volledigeNaam } from '../../data/repo'
import { stafPerTeam } from '../../data/medewerkers'
import { STANDAARD, STAF_STATUS, deadline, maandNaam, maandVan, stafOpen, type StafStatus } from '../../data/financieel'
import { Kaart, Knop, Laden, Melding, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'

type Props = { activiteit: { id: string; datum: string; teamIds: string[]; status: string }; mag: boolean; className?: string; opgeslagen?: () => void }

export function StafAanwezigheid({ activiteit: a, mag, className, opgeslagen }: Props) {
  const s = useSessie()
  const actie = useActie()
  const { data, fout, herlaad } = useLaden(async () => {
    const [aanw, personen, toekenningen, inst, afs] = await Promise.all([
      s.repo.lijst('aanwezigheden', map.aanwezigheden),
      s.repo.lijst('personen', map.persoon),
      s.repo.lijst('gebruikerRollen', map.gebruikerRol),
      s.repo.lijst('finInstellingen', map.finInstellingen).catch(() => []),
      s.repo.lijst('maandafsluitingen', map.afsluiting).catch(() => []),
    ])
    const perTeam = stafPerTeam(toekenningen, personen, s.rollen)
    const team = new Map<string, { naam: string; functie: string }>()
    for (const t of a.teamIds) for (const x of perTeam.get(t) ?? []) if (!team.has(x.persoonId)) team.set(x.persoonId, { naam: x.naam, functie: x.functie })
    const alleStaf = new Map<string, string>()
    for (const lijst of perTeam.values()) for (const x of lijst) alleStaf.set(x.persoonId, x.naam)
    return {
      record: aanw.find((x) => x.activiteitId === a.id) ?? null,
      team,
      alleStaf,
      naam: new Map(personen.map((p) => [p.id, volledigeNaam(p)])),
      afsluitdag: inst[0]?.afsluitdag ?? STANDAARD.afsluitdag,
      afgesloten: afs.some((x) => x.maand === maandVan(a.datum)),
    }
  }, [s, a.id])
  const [concept, setConcept] = useState<Record<string, StafStatus> | null>(null)
  const [invaller, setInvaller] = useState('')

  if (fout) return <Kaart className={className}><p className="text-sm text-rood">{fout}</p></Kaart>
  if (!data) return <Kaart className={className}><Laden /></Kaart>
  const vergoedingen = s.modules.some((m) => m.code === 'financieel' && m.actief)
  const open = stafOpen(a.datum, vandaag(), data.afsluitdag, data.afgesloten, vergoedingen)
  const kan = mag && open
  const huidig = concept ?? data.record?.staf ?? {}
  // Eerst de staf van het team, dan wie als invaller toegevoegd werd
  const rijen = [
    ...[...data.team].map(([id, x]) => ({ id, naam: x.naam, functie: x.functie })),
    ...Object.keys(huidig).filter((id) => !data.team.has(id)).map((id) => ({ id, naam: data.naam.get(id) ?? 'Onbekend', functie: 'invaller' })),
  ]
  const kandidaten = [...data.alleStaf].filter(([id]) => !rijen.some((r) => r.id === id)).sort((x, y) => x[1].localeCompare(y[1]))
  const zet = (id: string, st: StafStatus | '') => {
    const nieuw = { ...huidig }
    if (st) nieuw[id] = st
    else delete nieuw[id]
    setConcept(nieuw)
  }

  function opslaan() {
    void actie.voer(async () => {
      // Opnieuw ophalen: de aanwezigheden van de spelers kunnen intussen bewaard zijn
      const bestaand = (await s.repo.lijst('aanwezigheden', map.aanwezigheden)).find((x) => x.activiteitId === a.id)
      const tekst = JSON.stringify(huidig)
      if (bestaand) await s.repo.wijzig('aanwezigheden', bestaand.id, { Staf: tekst })
      else await s.repo.maak('aanwezigheden', { Title: 'Aanwezigheden', ActiviteitId: a.id, Statussen: '{}', Staf: tekst })
      setConcept(null)
      herlaad()
      opgeslagen?.()
      return 'Staf opgeslagen.'
    })
  }

  const aantal = Object.keys(huidig).length
  return (
    <Kaart className={cn('h-fit', className)} aria-label="Staf">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Staf</h2>
        <span className="text-sm text-gedempt">{aantal} aanwezig</span>
      </div>
      <Melding ok={actie.ok} fout={actie.fout} />
      {rijen.length === 0 ? (
        <p className="text-sm text-gedempt">Er is nog geen staf aan dit team gekoppeld (Administration Center → Medewerkers).</p>
      ) : (
        <ul className="divide-y divide-rand" aria-label="Staf per persoon">
          {rijen.map((r) => {
            const st = huidig[r.id] ?? ''
            return (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="text-sm">
                  <span className="font-semibold">{r.naam}</span>
                  <span className="block text-xs text-gedempt">{r.functie}</span>
                </span>
                {kan ? (
                  <select aria-label={`Staf: ${r.naam}`} className="veld w-auto! py-1 text-sm" value={st} onChange={(e) => zet(r.id, e.target.value as StafStatus | '')}>
                    <option value="">niet aanwezig</option>
                    <option value="aanwezig">{STAF_STATUS.aanwezig}</option>
                    <option value="leider">{STAF_STATUS.leider}</option>
                  </select>
                ) : (
                  <span className={cn('text-sm', st ? 'font-semibold' : 'text-gedempt')}>{st ? STAF_STATUS[st] : '–'}</span>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {kan && kandidaten.length > 0 && (
        <div className="niet-afdrukken mt-2 flex flex-wrap gap-2">
          <select aria-label="Invaller" className="veld w-auto! flex-1 py-1 text-sm" value={invaller} onChange={(e) => setInvaller(e.target.value)}>
            <option value="">Invaller van een ander team…</option>
            {kandidaten.map(([id, naam]) => <option key={id} value={id}>{naam}</option>)}
          </select>
          <Knop type="button" variant="secundair" className="px-3 py-1 text-xs" disabled={!invaller} onClick={() => { zet(invaller, 'aanwezig'); setInvaller('') }}>
            Invaller erbij
          </Knop>
        </div>
      )}
      {kan && (
        <Knop type="button" className="niet-afdrukken mt-3" onClick={opslaan} disabled={actie.bezig || !concept}>
          Staf opslaan
        </Knop>
      )}
      {mag && !open && (
        <p className="mt-2 text-xs text-gedempt">
          {data.afgesloten ? `De vergoedingen van ${maandNaam(maandVan(a.datum))} zijn afgesloten` : `De afsluitdag (${datumNl(deadline(maandVan(a.datum), data.afsluitdag))}) is voorbij`}: de staf ligt vast.
        </p>
      )}
      {vergoedingen && (
        <p className="mt-2 text-xs text-gedempt">Wie hier aanwezig staat, krijgt deze {a.status === 'afgelast' ? 'activiteit (afgelast: telt niet)' : 'activiteit'} als prestatie in de vergoedingen. De trainer kan zelf nog aanvullen tot de afsluitdag.</p>
      )}
    </Kaart>
  )
}
