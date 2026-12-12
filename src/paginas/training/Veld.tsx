import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useSessie } from '../../sessie'
import { map } from '../../data/repo'
import { minutenTussen } from '../../data/training'
import { ONDERDELEN, isOnderdeel } from '../../data/opleiding'
import { heeftInhoud } from '../../data/schets'
import { Laden, cn, useLaden } from '../../ui'
import { Icoon } from '../../iconen'
import { SchetsSpeler } from '../tekentool/schets/Speler'
import { OefeningMedia } from './Media'
import { useTrainingRecht } from './Training'

/** Veldmodus: de training blok per blok, groot en donker, voor op de gsm aan de zijlijn */
export function TrainingVeld() {
  const { id = '' } = useParams()
  const s = useSessie()
  const recht = useTrainingRecht()
  const [i, setI] = useState(0)
  const { data, fout } = useLaden(async () => {
    const [act, plannen, oef] = await Promise.all([
      s.repo.lijst('activiteiten', map.activiteit),
      s.repo.lijst('trainingsplannen', map.trainingsplan),
      s.repo.lijst('oefeningen', map.oefening),
    ])
    return {
      a: act.find((x) => x.id === id) ?? null,
      plan: plannen.find((p) => p.activiteitId === id) ?? null,
      oefeningen: new Map(oef.map((o) => [o.id, o])),
    }
  }, [s, id])

  const terug = `/training/${id}`
  const scherm = (inhoud: React.ReactNode) => (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-inkt text-white">{inhoud}</div>
  )
  if (fout) return scherm(<p className="p-6 text-sm">{fout}</p>)
  if (!data) return scherm(<div className="p-6"><Laden /></div>)
  const { a, plan, oefeningen } = data
  if (!a || a.soort !== 'training' || !recht.zien(a)) return scherm(<p className="p-6 text-sm">Training niet gevonden of geen toegang.</p>)
  const blokken = plan?.blokken ?? []
  const team = a.teamIds.map((t) => s.teams.find((x) => x.id === t)?.naam).join(', ')
  if (blokken.length === 0)
    return scherm(
      <div className="mx-auto max-w-md p-6">
        <p className="mb-4">Deze training heeft nog geen blokken.</p>
        <Link to={terug} className="font-semibold text-[#FFD100]">Training voorbereiden</Link>
      </div>,
    )
  const n = blokken.length
  const k = Math.min(i, n - 1)
  const b = blokken[k]
  const o = b.oefeningId ? oefeningen.get(b.oefeningId) : undefined
  const minuut = blokken.slice(0, k).reduce((t, x) => t + x.duur, 0)
  const onderdeel = b.onderdeel && isOnderdeel(b.onderdeel) ? ONDERDELEN[b.onderdeel] : null
  const coaching = (o?.coaching ?? '').split(/\n|;/).map((c) => c.replace(/^[-•*]\s*/, '').trim()).filter(Boolean)
  const laatste = k === n - 1

  return scherm(
    <main aria-label="Veldmodus" className="mx-auto flex min-h-full max-w-xl flex-col px-4 pt-4 pb-6">
      <div className="flex items-center justify-between">
        <Link to={terug} aria-label="Terug naar de trainingsfiche" className="flex h-11 w-11 items-center justify-center rounded-full bg-inkt-2 hover:text-[#FFD100]">
          <Icoon naam="terug" />
        </Link>
        <div className="text-center">
          <div className="text-xs text-[#A9A9B2]">{team} · {a.start}</div>
          <div className="font-kop text-xl font-bold">Blok {k + 1} van {n}</div>
        </div>
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-inkt-2 font-kop font-bold text-[#FFD100]" title="Minuut waarop dit blok start">
          {minuut}'
        </div>
      </div>

      <div className="mt-3.5 flex gap-1.5" aria-hidden="true">
        {blokken.map((_, x) => (
          <span key={x} className={cn('h-1.5 flex-1 rounded-full', x < k ? 'bg-[#8A8A93]' : x === k ? 'bg-[#FFD100]' : 'bg-[#2E2E35]')} />
        ))}
      </div>

      {o && heeftInhoud(o.schets) && (
        <div className="mt-3.5 rounded-2xl bg-white p-2 text-tekst">
          <SchetsSpeler key={o.id} schets={o.schets} titel={o.titel} compact />
        </div>
      )}
      {o && (o.foto || o.video) && (
        <div className="mt-3.5 rounded-2xl bg-white p-2 text-tekst">
          <OefeningMedia key={o.id} o={o} />
        </div>
      )}

      <div className="mt-4 flex flex-1 flex-col gap-2.5 px-1">
        <div className="flex flex-wrap items-center gap-2">
          {b.deel && <span className="rounded-full bg-[#FFD100] px-2.5 py-1 text-xs font-bold text-inkt">{b.deel}</span>}
          {onderdeel && (
            <span className="rounded-full px-2.5 py-1 text-xs font-bold text-inkt" style={{ background: onderdeel.kleur }}>{onderdeel.naam}</span>
          )}
          <span className="text-sm text-[#A9A9B2]">{b.duur} min{o?.spelers ? ` · ${o.spelers}` : ''}{o?.materiaal ? ` · ${o.materiaal}` : ''}</span>
        </div>
        <h1 className="font-kop text-4xl leading-none font-extrabold">{b.titel}</h1>
        {o?.doel && <p className="text-[15px] text-[#ECECEF]">{o.doel}</p>}
        {coaching.length > 0 && (
          <>
            <h2 className="mt-1 text-xs font-bold tracking-wider text-[#FFD100] uppercase">Coaching</h2>
            <ul className="flex flex-col gap-2">
              {coaching.map((c, x) => (
                <li key={x} className="flex gap-2.5 text-[15px] leading-snug text-[#ECECEF]">
                  <span className="mt-[7px] h-1.5 w-1.5 flex-none rounded-full bg-rood" />{c}
                </li>
              ))}
            </ul>
          </>
        )}
        {b.notitie && (
          <>
            <h2 className="mt-1 text-xs font-bold tracking-wider text-[#FFD100] uppercase">Notitie</h2>
            <p className="text-[15px] whitespace-pre-line text-[#ECECEF]">{b.notitie}</p>
          </>
        )}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={k === 0}
          onClick={() => setI(k - 1)}
          className="h-14 rounded-2xl border border-[#34343C] bg-[#1C1C21] text-base font-semibold disabled:opacity-40"
        >
          Vorige
        </button>
        {laatste ? (
          <Link to={terug} className="flex h-14 items-center justify-center rounded-2xl bg-rood text-base font-bold">Training klaar</Link>
        ) : (
          <button type="button" onClick={() => setI(k + 1)} className="h-14 rounded-2xl bg-rood text-base font-bold">Volgende blok</button>
        )}
      </div>
      <p className="mt-3 text-center text-xs text-[#8A8A93]">Totaal {blokken.reduce((t, x) => t + x.duur, 0)} van {minutenTussen(a.start, a.einde)} min</p>
    </main>,
  )
}
