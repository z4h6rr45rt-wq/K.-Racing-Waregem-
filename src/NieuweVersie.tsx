import { useEffect, useState } from 'react'
import { nieuweVersie } from './data/versie'

/**
 * Meldt dat er een nieuwe versie van de app online staat. Nodig op de iPhone: een webapp op het
 * beginscherm heeft geen vernieuwknop en blijft vaak in het geheugen, zodat een update pas laat aankomt.
 */
export function NieuweVersie() {
  const [nieuw, setNieuw] = useState(false)
  useEffect(() => {
    const huidig = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/"]')?.src
    if (!huidig) return // ontwikkelmodus: geen gebouwde bestanden
    let weg = false
    const kijk = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const r = await fetch(`${import.meta.env.BASE_URL}index.html?v=${Date.now()}`, { cache: 'no-store' })
        if (r.ok && !weg && nieuweVersie(await r.text(), huidig)) setNieuw(true)
      } catch {
        // offline: later opnieuw
      }
    }
    void kijk()
    const t = window.setInterval(() => void kijk(), 10 * 60 * 1000)
    document.addEventListener('visibilitychange', kijk)
    window.addEventListener('focus', kijk)
    return () => {
      weg = true
      window.clearInterval(t)
      document.removeEventListener('visibilitychange', kijk)
      window.removeEventListener('focus', kijk)
    }
  }, [])
  if (!nieuw) return null
  return (
    <div role="status" className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-inkt px-4 py-3 text-sm text-white shadow-lg" style={{ marginBottom: 'env(safe-area-inset-bottom)' }}>
      <span className="flex-1">Er is een nieuwe versie van de app.</span>
      <button type="button" className="rounded-xl bg-[#FFD100] px-3 py-1.5 font-semibold text-inkt" onClick={() => window.location.reload()}>Vernieuwen</button>
    </div>
  )
}
