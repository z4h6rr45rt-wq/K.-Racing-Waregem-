// Spelersportaal: spelers (en hun ouders) zien hun huiswerk, laden een filmpje op en bouwen hun avatar.
// Enkel actief in de demo/proefomgeving tot de DPIA rond is (config.spelersportaal).
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { config } from '../../config'
import { map, type Persoon } from '../../data/repo'
import { bewaarVideo, videoFout } from '../../data/media'
import {
  AVATAR, AVATAR_DELEN, inzendingVan, isVoor, leesAvatar, magFilmpjeZien, sterrenVan, stand, teamSpelers, volgende, voorWie, vrij, zichtbaarVoorSpelers,
  type AvatarKeuze, type Inzending, type Opdracht,
} from '../../data/huiswerk'
import { Badge, Kaart, Knop, Laden, Logo, Melding, Vereist, cn, datumNl, useActie, useLaden, vandaag } from '../../ui'
import { Avatar, Filmpje, Sterren } from './Onderdelen'

const zonderFictief = (t: string) => t.replace(/\s*\(fictief\)/, '')
const kort = (p?: Persoon) => (p ? `${zonderFictief(p.voornaam)} ${zonderFictief(p.achternaam).charAt(0)}.`.trim() : '?')
const teamSpelersVan = (st: { teamId: string; persoonId: string; van: string; tot: string }[], persoonId: string) => {
  const nu = vandaag()
  return st.filter((x) => x.persoonId === persoonId && x.van <= nu && (!x.tot || x.tot >= nu)).map((x) => x.teamId)
}
const GEZIEN = (id: string) => `racone-huiswerk-gezien-${id}`

/** Staf bekijkt het portaal zoals een speler het ziet (voorbeeld); in de demo/proef ook testen */
export type Voorbeeld = { kinderen: string[]; terug: string }

export function Portaal({ voorbeeld }: { voorbeeld?: Voorbeeld } = {}) {
  const s = useSessie()
  const kinderen = voorbeeld?.kinderen ?? s.kinderen
  // In een voorbeeld enkel opladen en bewaren in de demo/proefomgeving (fictieve gegevens)
  const schrijven = !voorbeeld || config.spelersportaal
  const actie = useActie()
  const [kindKeuze, setKind] = useState('')
  const [tab, setTab] = useState<'opdrachten' | 'avatar'>('opdrachten')
  const { data, fout, herlaad } = useLaden(async () => {
    const [opdrachten, inz, st, ps, av] = await Promise.all([
      s.repo.lijst('huiswerk', map.huiswerk).catch(() => []),
      s.repo.lijst('huiswerkInzendingen', map.huiswerkInzending).catch(() => []),
      s.repo.lijst('spelerTeams', map.spelerTeam),
      s.repo.lijst('personen', map.persoon),
      s.repo.lijst('avatars', map.avatar).catch(() => []),
    ])
    return { opdrachten, inz, st, personen: new Map(ps.map((p) => [p.id, p])), avatars: av }
  }, [s])
  const kindId = kinderen.includes(kindKeuze) ? kindKeuze : (kinderen[0] ?? '')
  const ouder = !voorbeeld && !kinderen.includes(s.persoon.id)
  const naamKind = data?.personen.get(kindId)?.voornaam ?? 'de speler'

  const kop = voorbeeld ? (
    <div role="status" className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-[#f0d36b] bg-[#fff4c2] p-3 text-sm text-[#5c4300]">
      <span>
        <b>Voorbeeld:</b> zo ziet {zonderFictief(naamKind)} het spelersportaal.
        {schrijven ? ' Wat je hier oplaadt of bewaart, telt als test in de proefomgeving.' : ' Opladen en bewaren kan hier niet.'}
      </span>
      <Link to={voorbeeld.terug} className="ml-auto font-semibold text-rood hover:underline">← Terug naar Huiswerk</Link>
    </div>
  ) : (
    <header className="mb-5 flex flex-wrap items-center gap-3">
      <Logo grootte={26} />
      <div>
        <div className="font-kop text-xl leading-none font-extrabold">Huiswerk</div>
        <div className="text-xs text-gedempt">K. Racing Waregem · {s.persoon.voornaam}{ouder ? ' (ouder)' : ''}</div>
      </div>
      {config.demo && <span className="rounded-full bg-geel px-2 py-0.5 text-xs font-semibold text-inkt">{config.voorbeelden ? 'Demomodus' : 'Proefomgeving'}</span>}
      <button onClick={s.afmelden} className="ml-auto rounded-lg border border-rand px-2.5 py-1.5 text-xs font-medium hover:border-inkt">Afmelden</button>
    </header>
  )

  if (fout) return <div className="mx-auto max-w-3xl p-4">{kop}<p className="text-sm text-rood">{fout}</p></div>
  if (!data) return <div className="mx-auto max-w-3xl p-4">{kop}<Laden /></div>
  const kind = data.personen.get(kindId)
  if (!kind)
    return (
      <div className="mx-auto max-w-3xl p-4">
        {kop}
        <Kaart className="text-sm">
          {ouder
            ? 'Er is nog geen speler aan uw e-mailadres gekoppeld. De club koppelt u via het contact-e-mailadres op de spelersfiche van uw kind.'
            : 'Uw spelersfiche is nog niet in orde. Vraag het aan uw trainer.'}
        </Kaart>
      </div>
    )

  // Voorbeeld: enkel voor spelers van een team waarvoor de staf huiswerk mag bekijken
  if (voorbeeld && !teamSpelersVan(data.st, kind.id).some((t) => s.heeft('huiswerk', 'B', t)))
    return <div className="mx-auto max-w-3xl p-4">{kop}<Kaart className="text-sm">U mag het huiswerk van deze speler niet bekijken.</Kaart></div>

  const sterren = sterrenVan(data.inz, kind.id)
  const keuze = leesAvatar(data.avatars.find((a) => a.persoonId === kind.id)?.avatar, sterren)

  return (
    <div className="mx-auto max-w-3xl px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-10">
      {kop}
      {kinderen.length > 1 && (
        <div className="mb-4">
          <label className="label" htmlFor="p-kind">Voor wie</label>
          <select id="p-kind" value={kindId} onChange={(e) => setKind(e.target.value)} className="veld">
            {kinderen.map((id) => <option key={id} value={id}>{zonderFictief(data.personen.get(id)?.voornaam ?? '?')}</option>)}
          </select>
        </div>
      )}
      <Kaart className="mb-4 flex items-center gap-4">
        <Avatar keuze={keuze} grootte={70} titel={`Avatar van ${kind.voornaam}`} />
        <div>
          <div className="text-lg font-bold">{zonderFictief(kind.voornaam)}</div>
          <div className="text-sm" aria-label="Sterren">★ {sterren} {sterren === 1 ? 'ster' : 'sterren'}</div>
          {(() => {
            const v = volgende(sterren)
            return v ? <div className="text-xs text-gedempt">Nog {v.sterren - sterren} voor: {v.deel.toLowerCase()} "{v.naam}"</div> : <div className="text-xs text-gedempt">Alles vrijgespeeld!</div>
          })()}
        </div>
      </Kaart>
      <div className="mb-4 flex gap-2" role="tablist">
        <button role="tab" aria-selected={tab === 'opdrachten'} onClick={() => setTab('opdrachten')} className={cn('rounded-full px-4 py-1.5 text-sm font-semibold', tab === 'opdrachten' ? 'bg-inkt text-white' : 'border border-rand')}>Opdrachten</button>
        <button role="tab" aria-selected={tab === 'avatar'} onClick={() => setTab('avatar')} className={cn('rounded-full px-4 py-1.5 text-sm font-semibold', tab === 'avatar' ? 'bg-inkt text-white' : 'border border-rand')}>Mijn avatar</button>
      </div>
      <Melding ok={actie.ok} fout={actie.fout} />
      {tab === 'opdrachten' ? (
        <Opdrachten kind={kind} data={data} actie={actie} herlaad={herlaad} eigen={kinderen} schrijven={schrijven} voorbeeld={!!voorbeeld} />
      ) : (
        <AvatarMaken
          key={kind.id}
          start={keuze}
          sterren={sterren}
          naam={kind.voornaam}
          schrijven={schrijven}
          bewaar={(k) =>
            void actie.voer(async () => {
              const al = data.avatars.find((a) => a.persoonId === kind.id)
              if (al) await s.repo.wijzig('avatars', al.id, { Avatar: JSON.stringify(k) })
              else await s.repo.maak('avatars', { Title: kind.voornaam, PersoonId: kind.id, Avatar: JSON.stringify(k) })
              herlaad()
              return 'Avatar bewaard.'
            })
          }
        />
      )}
    </div>
  )
}

type Data = { opdrachten: Opdracht[]; inz: Inzending[]; st: { teamId: string; persoonId: string; van: string; tot: string }[]; personen: Map<string, Persoon> }

type Extra = { eigen: string[]; schrijven: boolean }

function Opdrachten({ kind, data, actie, herlaad, eigen, schrijven, voorbeeld }: { kind: Persoon; data: Data; actie: ReturnType<typeof useActie>; herlaad: () => void; voorbeeld: boolean } & Extra) {
  const nu = vandaag()
  const lid = data.st.map((x) => ({ ...x, tot: x.tot || null }))
  const team = (teamId: string) => teamSpelers(lid, teamId, nu)
  const mijn = data.opdrachten
    .filter((o) => zichtbaarVoorSpelers(o, nu) && isVoor(o, kind.id, team))
    .sort((a, b) => (a.deadline < nu ? 1 : 0) - (b.deadline < nu ? 1 : 0) || a.deadline.localeCompare(b.deadline))

  // Melding: nieuwe opdrachten sinds het vorige bezoek (op dit toestel)
  const [gezien] = useState(() => localStorage.getItem(GEZIEN(kind.id)) ?? '')
  const nieuw = mijn.filter((o) => (o.van || '') > gezien && !inzendingVan(data.inz, o.id, kind.id))
  const gemeld = useRef(false)
  useEffect(() => {
    if (voorbeeld) return
    localStorage.setItem(GEZIEN(kind.id), nu)
    if (!gemeld.current && nieuw.length && 'Notification' in window && Notification.permission === 'granted') {
      gemeld.current = true
      new Notification('Nieuw huiswerk', { body: nieuw.map((o) => o.titel).join(', ') })
    }
  }, [kind.id, nu, nieuw, voorbeeld])
  const [toestemming, setToestemming] = useState(() => ('Notification' in window ? Notification.permission : 'denied'))

  return (
    <div className="space-y-4">
      {nieuw.length > 0 && (
        <div role="status" className="rounded-xl border border-[#f0d36b] bg-[#fff4c2] p-3 text-sm text-[#5c4300]">
          🔔 <b>Nieuw huiswerk:</b> {nieuw.map((o) => o.titel).join(', ')}
        </div>
      )}
      {toestemming === 'default' && !voorbeeld && (
        <button
          className="text-xs font-semibold text-rood hover:underline"
          onClick={() => void Notification.requestPermission().then(setToestemming)}
        >
          Meldingen op dit toestel aanzetten (enkel terwijl de app open is)
        </button>
      )}
      {mijn.length === 0 && <Kaart className="text-sm text-gedempt">Er is op dit moment geen huiswerk. 🎉</Kaart>}
      {mijn.map((o) => (
        <OpdrachtKaart key={o.id} o={o} kind={kind} data={data} wie={voorWie(o, team(o.teamId))} actie={actie} herlaad={herlaad} eigen={eigen} schrijven={schrijven} />
      ))}
    </div>
  )
}

function OpdrachtKaart({ o, kind, data, wie, actie, herlaad, eigen, schrijven }: { o: Opdracht; kind: Persoon; data: Data; wie: string[]; actie: ReturnType<typeof useActie>; herlaad: () => void } & Extra) {
  const s = useSessie()
  const nu = vandaag()
  const mijn = inzendingVan(data.inz, o.id, kind.id)
  const st = stand(o, mijn, nu)
  const [bestand, setBestand] = useState<File | null>(null)
  const [opmerking, setOpmerking] = useState('')
  const [kijk, setKijk] = useState<string | null>(null)
  const ploegmaats = wie.filter((id) => id !== kind.id)

  function opladen() {
    void actie.voer(async () => {
      if (!bestand) throw new Error('Kies eerst een filmpje.')
      const fout = videoFout(bestand)
      if (fout) throw new Error(fout)
      const video = await bewaarVideo(bestand)
      const velden = { Video: video, Op: new Date().toISOString(), Door: s.email, Opmerking: opmerking.trim() }
      if (mijn && !mijn.sterren) await s.repo.wijzig('huiswerkInzendingen', mijn.id, velden)
      else await s.repo.maak('huiswerkInzendingen', { Title: o.titel, OpdrachtId: o.id, PersoonId: kind.id, ...velden, Sterren: null, Feedback: '', BeoordeeldDoor: '', BeoordeeldOp: '', Gedeeld: false })
      setBestand(null)
      setOpmerking('')
      herlaad()
      return 'Filmpje opgeladen. Je trainer krijgt een melding.'
    })
  }

  return (
    <Kaart role="region" aria-label={o.titel}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">{o.titel}</h2>
          <div className="text-xs text-gedempt">Tegen {datumNl(o.deadline)}</div>
        </div>
        <Badge kleur={st === 'beoordeeld' ? 'groen' : st === 'ingediend' ? 'geel' : st === 'te laat' ? 'rood' : 'grijs'}>{st === 'open' ? 'nog te doen' : st}</Badge>
      </div>
      {o.uitleg && <p className="mt-2 text-sm whitespace-pre-line">{o.uitleg}</p>}
      {o.voorbeeld && /^https:\/\//.test(o.voorbeeld) && <a href={o.voorbeeld} target="_blank" rel="noreferrer noopener" className="mt-1 inline-block text-sm font-semibold text-rood">Voorbeeld bekijken</a>}

      {mijn && (
        <div className="mt-3 rounded-xl bg-papier p-3 text-sm">
          <div className="mb-2 font-semibold">Jouw filmpje</div>
          <Filmpje sleutel={mijn.video} titel={`${o.titel}, ${kind.voornaam}`} />
          {mijn.sterren ? (
            <div className="mt-2">
              <Sterren aantal={mijn.sterren} /> {mijn.feedback && <p className="mt-1"><i>Je trainer:</i> {mijn.feedback}</p>}
            </div>
          ) : (
            <p className="mt-2 text-gedempt">Je trainer bekijkt het nog.</p>
          )}
        </div>
      )}
      {!mijn?.sterren && schrijven && (
        <div className="mt-3 space-y-2 text-sm">
          <label className="label" htmlFor={`v-${o.id}`}>{mijn ? 'Ander filmpje opladen' : 'Filmpje opladen'}</label>
          <input id={`v-${o.id}`} type="file" accept="video/*" onChange={(e) => setBestand(e.target.files?.[0] ?? null)} className="block w-full text-sm" />
          <input value={opmerking} onChange={(e) => setOpmerking(e.target.value)} className="veld w-full" placeholder="Opmerking voor de trainer (optioneel)" aria-label="Opmerking voor de trainer" />
          <p className="text-xs text-gedempt">Film enkel jezelf, geen andere kinderen of voorbijgangers. Je filmpje zien enkel je trainers en coördinatoren, tenzij de trainer het met het team deelt.</p>
          <Knop disabled={actie.bezig || !bestand} onClick={opladen}>Opladen</Knop>
        </div>
      )}

      {ploegmaats.length > 0 && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-semibold">Wie heeft al ingediend? ({ploegmaats.filter((id) => inzendingVan(data.inz, o.id, id)).length}/{ploegmaats.length})</summary>
          <ul className="mt-2 grid gap-1 sm:grid-cols-2" aria-label="Ploegmaats">
            {ploegmaats.map((id) => {
              const i = inzendingVan(data.inz, o.id, id)
              const zien = i && magFilmpjeZien(i, { staf: false, eigen, ploegmaat: true })
              return (
                <li key={id}>
                  <span className={i ? 'text-[#14532d]' : 'text-gedempt'}>{i ? '✓' : '–'} {kort(data.personen.get(id))}</span>
                  {zien && i && (
                    <button className="ml-2 text-xs font-semibold text-rood hover:underline" onClick={() => setKijk(kijk === i.id ? null : i.id)}>
                      {kijk === i.id ? 'sluiten' : 'gedeeld filmpje bekijken'}
                    </button>
                  )}
                  {zien && i && kijk === i.id && <div className="mt-1"><Filmpje sleutel={i.video} titel={`${o.titel}, ${kort(data.personen.get(id))}`} /></div>}
                </li>
              )
            })}
          </ul>
        </details>
      )}
    </Kaart>
  )
}

function AvatarMaken({ start, sterren, naam, bewaar, schrijven }: { start: AvatarKeuze; sterren: number; naam: string; bewaar: (k: AvatarKeuze) => void; schrijven: boolean }) {
  const [k, setK] = useState(start)
  return (
    <Kaart>
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <div className="shrink-0 rounded-2xl bg-papier p-3"><Avatar keuze={k} grootte={150} titel={`Avatar van ${naam}`} /></div>
        <div className="w-full space-y-3">
          {AVATAR_DELEN.map((d) => (
            <fieldset key={d}>
              <legend className="label">{AVATAR[d].naam}</legend>
              <div className="flex flex-wrap gap-1.5">
                {AVATAR[d].keuzes.map((x) => {
                  const ok = vrij(d, x.id, sterren)
                  return (
                    <button
                      key={x.id}
                      type="button"
                      disabled={!ok}
                      aria-pressed={k[d] === x.id}
                      onClick={() => setK({ ...k, [d]: x.id })}
                      title={ok ? x.naam : `Vrij te spelen met ${x.sterren} sterren`}
                      className={cn(
                        'rounded-full border px-3 py-1 text-xs font-semibold',
                        k[d] === x.id ? 'border-inkt bg-inkt text-white' : 'border-rand',
                        !ok && 'cursor-not-allowed opacity-50',
                      )}
                    >
                      {ok ? x.naam : `🔒 ${x.naam} · ${x.sterren}★`}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          ))}
          {schrijven && <Knop onClick={() => bewaar(k)}>Avatar bewaren</Knop>}
        </div>
      </div>
    </Kaart>
  )
}

/** Staf: het spelersportaal bekijken zoals deze speler het ziet */
export function PortaalVoorbeeld() {
  const { persoonId = '' } = useParams()
  const s = useSessie()
  return (
    <Vereist ok={s.heeftErgens('huiswerk')}>
      <Portaal key={persoonId} voorbeeld={{ kinderen: [persoonId], terug: '/huiswerk' }} />
    </Vereist>
  )
}
