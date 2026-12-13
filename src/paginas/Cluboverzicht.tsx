// Cluboverzicht: alle teams in één oogopslag, en per team de spelers en de staf met profielfoto.
import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useSessie } from '../sessie'
import { map, type Persoon } from '../data/repo'
import { initialen, spelersVanTeam, stafVanTeams, type Sortering } from '../data/cluboverzicht'
import { PROFIELFOTO, fotoVerkleinen } from '../data/media'
import { hoofdletter } from '../data/tekst'
import { Kaart, Laden, Melding, PaginaKop, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../ui'

const zonderFictief = (t: string) => t.replace(/\s*\(fictief\)/i, '')

export function Cluboverzicht() {
  const s = useSessie()
  const actie = useActie()
  const [params, setParams] = useSearchParams()
  const [sort, setSort] = useState<Sortering>('naam')
  const teams = s.teams.filter((t) => t.seizoenId === s.actiefSeizoen?.id && t.actief && s.heeft('cluboverzicht', 'B', t.id))
  const teamId = teams.some((t) => t.id === params.get('team')) ? String(params.get('team')) : ''
  const { data, fout, herlaad } = useLaden(async () => {
    const [st, ps, gr, fo] = await Promise.all([
      s.repo.lijst('spelerTeams', map.spelerTeam),
      s.repo.lijst('personen', map.persoon),
      s.repo.lijst('gebruikerRollen', map.gebruikerRol),
      s.repo.lijst('profielfotos', map.profielfoto).catch(() => []),
    ])
    return { st, personen: new Map(ps.map((p) => [p.id, p])), staf: stafVanTeams(gr, ps, s.rollen), fotos: fo }
  }, [s])
  const nu = vandaag()
  const foto = (id: string) => data?.fotos.find((f) => f.persoonId === id)
  const naarTeam = (id: string) => setParams(id ? { team: id } : {})

  // Foto's toevoegen of wijzigen: enkel wie Wijzigen heeft op Cluboverzicht (standaard enkel de TVJO), voor spelers en staf
  const magFoto = (tid: string) => s.heeft('cluboverzicht', 'W', tid)
  const fotoStaf = s.heeft('clubadministratie', 'W') || s.heeft('admin', 'W')

  function bewaarFoto(p: Persoon, bestand: File | null) {
    if (!bestand) return
    void actie.voer(async () => {
      const url = await fotoVerkleinen(bestand, PROFIELFOTO)
      const al = foto(p.id)
      if (al) await s.repo.wijzig('profielfotos', al.id, { Foto: url, Door: s.email })
      else await s.repo.maak('profielfotos', { Title: `${p.voornaam} ${p.achternaam}`.trim(), PersoonId: p.id, Foto: url, Door: s.email })
      herlaad()
      return `Foto van ${zonderFictief(p.voornaam)} bewaard.`
    })
  }
  function fotoWeg(p: Persoon) {
    const al = foto(p.id)
    if (!al || !window.confirm(`Foto van ${zonderFictief(p.voornaam)} verwijderen?`)) return
    void actie.voer(async () => {
      await s.repo.verwijder('profielfotos', al.id, `${p.voornaam} ${p.achternaam}`)
      herlaad()
      return `Foto van ${zonderFictief(p.voornaam)} verwijderd.`
    })
  }

  const team = teams.find((t) => t.id === teamId)
  const leeftijd = (id: string | null) => s.leeftijden.find((l) => l.id === id)?.code ?? ''

  return (
    <Vereist ok={s.heeftErgens('cluboverzicht')}>
      <PaginaKop titel="Cluboverzicht" uitleg={`Seizoen ${s.actiefSeizoen?.naam ?? '-'}. Per team de spelers en de staf in één oogopslag.`}>
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="label" htmlFor="co-team">Team</label>
            <select id="co-team" value={teamId} onChange={(e) => naarTeam(e.target.value)} className="veld min-w-44">
              <option value="">Alle teams</option>
              {teams.map((t) => <option key={t.id} value={t.id}>{hoofdletter(t.naam)}</option>)}
            </select>
          </div>
          {team && (
            <div>
              <label className="label" htmlFor="co-sort">Spelers op</label>
              <select id="co-sort" value={sort} onChange={(e) => setSort(e.target.value as Sortering)} className="veld">
                <option value="naam">naam</option>
                <option value="rugnummer">rugnummer</option>
              </select>
            </div>
          )}
        </div>
      </PaginaKop>
      <Melding ok={actie.ok} fout={actie.fout} />
      {fout ? (
        <p className="text-sm text-rood">{fout}</p>
      ) : !data ? (
        <Laden />
      ) : !teams.length ? (
        <Kaart className="text-sm">Er zijn nog geen teams in het actieve seizoen die u mag bekijken.</Kaart>
      ) : !team ? (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Alle teams">
          {teams.map((t) => {
            const spelers = spelersVanTeam(t.id, data.st, data.personen, nu)
            const staf = data.staf.get(t.id) ?? []
            return (
              <li key={t.id}>
                <button type="button" onClick={() => naarTeam(t.id)} className="block h-full w-full rounded-2xl border border-rand bg-kaart p-4 text-left hover:border-inkt" aria-label={`${t.naam}: ${spelers.length} spelers, ${staf.length} staf`}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-kop text-xl font-extrabold">{hoofdletter(t.naam)}</span>
                    <span className="text-xs text-gedempt">{[leeftijd(t.leeftijdId), t.niveau].filter(Boolean).join(' · ')}</span>
                  </div>
                  <div className="mt-1 text-sm"><b>{spelers.length}</b> spelers · <b>{staf.length}</b> staf</div>
                  <div className="mt-3 flex -space-x-2" aria-hidden="true">
                    {spelers.slice(0, 12).map((x) => <Foto key={x.persoon.id} p={x.persoon} url={foto(x.persoon.id)?.foto} klein />)}
                    {spelers.length > 12 && <span className="z-10 grid size-8 place-items-center rounded-full border-2 border-kaart bg-papier text-[10px] font-semibold">+{spelers.length - 12}</span>}
                  </div>
                  <div className="mt-3 text-xs text-gedempt">{staf.length ? staf.map((x) => `${zonderFictief(x.naam)} (${x.functie})`).join(', ') : 'Nog geen staf gekoppeld.'}</div>
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <>
          <Groep titel={`Spelers (${spelersVanTeam(team.id, data.st, data.personen, nu).length})`}>
            {spelersVanTeam(team.id, data.st, data.personen, nu, sort).map(({ persoon: p, rugnummer }) => (
              <Kaartje
                key={p.id}
                p={p}
                url={foto(p.id)?.foto}
                regel={[rugnummer ? `#${rugnummer}` : '', datumNl(p.geboortedatum)].filter(Boolean).join(' · ')}
                naar={s.heeft('spelers', 'B', team.id) ? `/spelers/${p.id}` : ''}
                magFoto={magFoto(team.id)}
                kies={(f) => bewaarFoto(p, f)}
                weg={() => fotoWeg(p)}
              />
            ))}
          </Groep>
          <Groep titel={`Staf (${(data.staf.get(team.id) ?? []).length})`}>
            {(data.staf.get(team.id) ?? []).map((x) => {
              const p = data.personen.get(x.persoonId)!
              return (
                <Kaartje
                  key={`${x.persoonId}-${x.functie}`}
                  p={p}
                  url={foto(p.id)?.foto}
                  regel={x.functie}
                  naar={fotoStaf ? `/admin/gebruikers/${p.id}` : s.heeft('trainersevaluatie', 'G') || p.id === s.persoon.id ? `/staf/${p.id}` : ''}
                  magFoto={magFoto(team.id)}
                  kies={(f) => bewaarFoto(p, f)}
                  weg={() => fotoWeg(p)}
                />
              )
            })}
          </Groep>
          <p className="mt-2 text-xs text-gedempt">
            Profielfoto's zijn persoonsgegevens: enkel met toestemming (beeldrecht) en, in de proefomgeving, enkel fictieve foto's tot de DPIA en de toestemmingen rond zijn.
          </p>
        </>
      )}
    </Vereist>
  )
}

function Groep({ titel, children }: { titel: string; children: React.ReactNode }) {
  return (
    <section className="mb-6" aria-label={titel}>
      <h2 className="mb-3 text-lg font-bold">{titel}</h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-8">{children}</ul>
    </section>
  )
}

function Foto({ p, url, klein = false }: { p: Persoon; url?: string; klein?: boolean }) {
  if (klein)
    return url ? (
      <img src={url} alt="" className="size-8 rounded-full border-2 border-kaart object-cover" />
    ) : (
      <span className="grid size-8 place-items-center rounded-full border-2 border-kaart bg-[#f3e3e6] text-[10px] font-bold text-rood">{initialen(p)}</span>
    )
  return url ? (
    <img src={url} alt={`Foto van ${zonderFictief(p.voornaam)}`} className="aspect-square w-full rounded-xl object-cover" />
  ) : (
    <div className="grid aspect-square w-full place-items-center rounded-xl bg-[#f3e3e6] font-kop text-3xl font-extrabold text-rood" aria-label="Nog geen foto">{initialen(p)}</div>
  )
}

function Kaartje({ p, url, regel, naar, magFoto, kies, weg }: { p: Persoon; url?: string; regel: string; naar: string; magFoto: boolean; kies: (f: File | null) => void; weg: () => void }) {
  const invoer = useRef<HTMLInputElement>(null)
  const naam = `${zonderFictief(p.voornaam)} ${zonderFictief(p.achternaam)}`.trim()
  return (
    <li className="rounded-2xl border border-rand bg-kaart p-2" aria-label={naam}>
      <Foto p={p} url={url} />
      <div className="mt-2 px-1">
        {naar ? <Link to={naar} className="block truncate text-sm font-semibold hover:text-rood">{naam}</Link> : <div className="truncate text-sm font-semibold">{naam}</div>}
        <div className="truncate text-xs text-gedempt">{regel || ' '}</div>
        {magFoto && (
          <div className="mt-1 flex gap-2 text-xs">
            <button type="button" className={cn('font-semibold text-rood hover:underline')} onClick={() => invoer.current?.click()}>
              {url ? 'Andere foto' : 'Foto toevoegen'}
            </button>
            {url && <button type="button" className="text-gedempt hover:text-rood" onClick={weg}>Verwijderen</button>}
            <input
              ref={invoer}
              type="file"
              accept="image/*"
              className="hidden"
              aria-label={`Foto voor ${naam}`}
              onChange={(e) => {
                kies(e.target.files?.[0] ?? null)
                e.target.value = ''
              }}
            />
          </div>
        )}
      </div>
    </li>
  )
}
