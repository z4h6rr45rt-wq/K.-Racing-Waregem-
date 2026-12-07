import { useEffect, useRef, useState } from 'react'
import { isAnimatie, momentOp, startVanStap, totaleDuur, type Schets } from '../../../data/schets'
import { Knop, cn } from '../../../ui'
import { SchetsSvg } from './Teken'
import { bestandsnaam, deel, download, extensie, maakAfbeelding, maakVideo, videoFormaat } from './export'

/** Tijd van een lopende animatie */
export function useAnimatie(schets: Schets, opties: { lus: boolean; snelheid: number }) {
  const [speelt, setSpeelt] = useState(false)
  const [ms, setMs] = useState(0)
  const huidig = useRef(0)
  const zet = (v: number) => {
    huidig.current = v
    setMs(v)
  }
  const totaal = totaleDuur(schets)
  useEffect(() => {
    if (!speelt) return
    let vorige = performance.now()
    let id = 0
    const tik = (nu: number) => {
      let n = huidig.current + (nu - vorige) * opties.snelheid
      vorige = nu
      if (n >= totaal) {
        if (!opties.lus) {
          zet(totaal)
          setSpeelt(false)
          return
        }
        n = 0
      }
      zet(n)
      id = requestAnimationFrame(tik)
    }
    id = requestAnimationFrame(tik)
    return () => cancelAnimationFrame(id)
  }, [speelt, opties.lus, opties.snelheid, totaal])
  return {
    speelt,
    ms,
    ...momentOp(schets, ms),
    speel: () => {
      if (huidig.current >= totaal) zet(0)
      setSpeelt(true)
    },
    pauze: () => setSpeelt(false),
    naarStap: (k: number) => {
      setSpeelt(false)
      zet(startVanStap(schets, k))
    },
    opnieuw: () => {
      zet(0)
      setSpeelt(true)
    },
  }
}

const klein = 'px-2 py-1 text-xs'

/** Schets bekijken, animatie afspelen, afbeelding of video maken en delen */
export function SchetsSpeler({ schets, titel, compact = false }: { schets: Schets; titel: string; compact?: boolean }) {
  const [lus, setLus] = useState(true)
  const [snelheid, setSnelheid] = useState(1)
  const [drieD, setDrieD] = useState(false)
  const a = useAnimatie(schets, { lus, snelheid })
  const doos = useRef<HTMLDivElement>(null)
  const [bezig, setBezig] = useState<string | null>(null)
  const [melding, setMelding] = useState<{ ok?: string; fout?: string }>({})
  const animatie = isAnimatie(schets)
  const n = schets.stappen.length
  const stap = Math.min(n, a.k + (a.t > 0.5 ? 2 : 1))
  const opBegin = !a.speelt && a.ms === 0

  async function voer(wat: string, f: () => Promise<string>) {
    setBezig(wat)
    setMelding({})
    try {
      setMelding({ ok: await f() })
    } catch (e) {
      setMelding({ fout: (e as Error).message })
    } finally {
      setBezig(null)
    }
  }
  const naam = (b: Blob) => `${bestandsnaam(titel)}.${extensie(b)}`
  const afbeelding = () =>
    voer('Afbeelding maken...', async () => {
      const b = await maakAfbeelding(schets, titel, opBegin ? undefined : a.k)
      download(b, naam(b))
      return 'Afbeelding gedownload.'
    })
  const video = () =>
    voer('Video opnemen...', async () => {
      const b = await maakVideo(schets, titel, (d) => setBezig(`Video opnemen... ${Math.round(d * 100)}%`))
      download(b, naam(b))
      return `Video gedownload (${extensie(b).toUpperCase()}).`
    })
  const delen = () =>
    voer('Voorbereiden om te delen...', async () => {
      const b = animatie && videoFormaat()
        ? await maakVideo(schets, titel, (d) => setBezig(`Video opnemen... ${Math.round(d * 100)}%`))
        : await maakAfbeelding(schets, titel)
      const r = await deel(b, naam(b), titel)
      return r === 'gedeeld' ? 'Gedeeld.' : r === 'gedownload' ? 'Delen kan niet op dit toestel; het bestand is gedownload.' : ''
    })

  return (
    <div>
      <div
        ref={doos}
        className={cn(
          'relative [&:fullscreen]:flex [&:fullscreen]:items-center [&:fullscreen]:justify-center [&:fullscreen]:bg-black',
          drieD && 'overflow-hidden rounded bg-zinc-800 px-[2%] pt-[1%] pb-[3%] [perspective:900px]',
        )}
      >
        <SchetsSvg
          style={drieD ? { transform: 'rotateX(32deg)', transformOrigin: '50% 100%', boxShadow: '0 14px 0 #2a6f34, 0 30px 40px rgba(0,0,0,.45)' } : undefined}
          schets={schets}
          stap={a.k}
          t={a.t}
          metSporen={animatie && opBegin}
          className="block h-auto max-h-[100vh] w-full rounded"
          label={`Schets: ${titel}${animatie ? `, animatie in ${n} stappen` : ''}`}
        />
        {animatie && compact && (
          <button
            type="button"
            onClick={a.speelt ? a.pauze : a.speel}
            aria-label={a.speelt ? 'Pauzeren' : `Animatie afspelen: ${titel}`}
            className="niet-afdrukken absolute bottom-2 left-2 flex items-center gap-1 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white hover:bg-rood"
          >
            {a.speelt ? '❚❚' : '▶'} <span>stap {stap}/{n}</span>
          </button>
        )}
      </div>
      {!compact && (
        <div className="niet-afdrukken mt-2 flex flex-wrap items-center gap-2">
          {animatie && (
            <>
              <Knop type="button" className={klein} onClick={a.speelt ? a.pauze : a.speel} aria-label={a.speelt ? 'Pauzeren' : 'Afspelen'}>
                {a.speelt ? '❚❚ Pauze' : '▶ Afspelen'}
              </Knop>
              <Knop type="button" variant="secundair" className={klein} onClick={a.opnieuw}>
                ⟲ Opnieuw
              </Knop>
              <span className="flex items-center gap-1" aria-label="Stappen">
                {schets.stappen.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Naar stap ${i + 1}`}
                    aria-current={i + 1 === stap}
                    onClick={() => a.naarStap(i)}
                    className={cn('h-6 min-w-6 rounded-full border text-xs', i + 1 === stap ? 'border-rood bg-rood text-white' : 'border-rand hover:border-rood')}
                  >
                    {i + 1}
                  </button>
                ))}
              </span>
              <select aria-label="Snelheid" value={snelheid} onChange={(e) => setSnelheid(Number(e.target.value))} className="veld w-auto! py-1 text-xs">
                <option value={0.5}>0,5×</option>
                <option value={1}>1×</option>
                <option value={1.5}>1,5×</option>
                <option value={2}>2×</option>
              </select>
              <label className="flex items-center gap-1 text-xs">
                <input type="checkbox" checked={lus} onChange={(e) => setLus(e.target.checked)} /> herhalen
              </label>
            </>
          )}
          <span className="ml-auto flex flex-wrap gap-1">
            <Knop type="button" variant="secundair" className={klein} aria-pressed={drieD} onClick={() => setDrieD(!drieD)}>
              3D
            </Knop>
            <Knop type="button" variant="secundair" className={klein} onClick={() => void doos.current?.requestFullscreen?.()}>
              Volledig scherm
            </Knop>
            <Knop type="button" variant="secundair" className={klein} disabled={!!bezig} onClick={afbeelding}>
              Afbeelding
            </Knop>
            {animatie && videoFormaat() && (
              <Knop type="button" variant="secundair" className={klein} disabled={!!bezig} onClick={video}>
                Video
              </Knop>
            )}
            <Knop type="button" className={klein} disabled={!!bezig} onClick={delen}>
              Delen
            </Knop>
          </span>
        </div>
      )}
      {!compact && (bezig || melding.ok || melding.fout) && (
        <p role="status" className={cn('niet-afdrukken mt-1 text-xs', melding.fout ? 'text-rood' : 'text-gedempt')}>
          {bezig ?? melding.fout ?? melding.ok}
        </p>
      )}
    </div>
  )
}
