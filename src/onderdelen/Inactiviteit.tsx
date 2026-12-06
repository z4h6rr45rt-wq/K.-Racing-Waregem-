import { useEffect, useRef, useState } from 'react'
import { toestand } from '../data/inactiviteit'
import { Knop } from '../ui'

const GEBEURTENISSEN = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const

/**
 * Meldt automatisch af na `minuten` zonder gebruik, met een waarschuwing een minuut vooraf.
 * Ook als het toestel sliep of het tabblad op de achtergrond stond, telt de echte tijd.
 */
export function Inactiviteit({ minuten, afmelden }: { minuten: number; afmelden: () => void }) {
  const laatste = useRef(0)
  const [waarschuwing, setWaarschuwing] = useState(false)

  useEffect(() => {
    if (!minuten) return
    laatste.current = Date.now()
    let klaar = false
    const actief = () => {
      laatste.current = Date.now()
    }
    const controleer = () => {
      if (klaar) return
      const t = toestand(Date.now() - laatste.current, minuten)
      setWaarschuwing(t === 'waarschuwing')
      if (t === 'afmelden') {
        klaar = true
        afmelden()
      }
    }
    for (const g of GEBEURTENISSEN) window.addEventListener(g, actief, { passive: true, capture: true })
    document.addEventListener('visibilitychange', controleer)
    const timer = window.setInterval(controleer, 10_000)
    return () => {
      for (const g of GEBEURTENISSEN) window.removeEventListener(g, actief, { capture: true })
      document.removeEventListener('visibilitychange', controleer)
      window.clearInterval(timer)
    }
  }, [minuten, afmelden])

  if (!waarschuwing) return null
  return (
    <div role="alertdialog" aria-label="Automatisch afmelden" className="fixed inset-x-4 top-4 z-50 mx-auto max-w-md rounded-2xl border border-rand bg-kaart p-4 shadow-lg">
      <p className="text-sm font-semibold">U wordt over een minuut afgemeld omdat de app niet gebruikt werd.</p>
      <p className="mt-1 text-xs text-gedempt">Zo komt niemand anders aan de gegevens op een toestel dat open blijft liggen.</p>
      <Knop className="mt-3" onClick={() => { laatste.current = Date.now(); setWaarschuwing(false) }}>Aangemeld blijven</Knop>
    </div>
  )
}
