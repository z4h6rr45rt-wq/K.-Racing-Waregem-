import { useEffect } from 'react'
import { AUTO_DOWNLOAD, AUTO_LAATSTE, backupNodig, bewaarAuto } from './data/autoBackup'
import { DemoStore, LAATSTE_BACKUP, backupNaam } from './data/store'

/** Maakt elke dag om 22u00 (of bij het eerste openen daarna) een automatische back-up van de proefomgeving */
export function AutoBackupDienst({ sleutel }: { sleutel: string }) {
  useEffect(() => {
    let bezig = false
    const kijk = async () => {
      const laatsteSleutel = `${AUTO_LAATSTE}|${sleutel}`
      if (bezig || !backupNodig(new Date(), localStorage.getItem(laatsteSleutel))) return
      const tekst = DemoStore.backupUitOpslag(sleutel)
      if (!tekst) return // nog niets ingericht
      bezig = true
      try {
        await bewaarAuto(sleutel, tekst)
        const nu = new Date().toISOString()
        localStorage.setItem(laatsteSleutel, nu)
        // Op een computer kan de back-up ook als bestand in Downloads komen (op de iPhone niet)
        if (localStorage.getItem(AUTO_DOWNLOAD) === '1') {
          const a = document.createElement('a')
          a.href = URL.createObjectURL(new Blob([tekst], { type: 'application/json' }))
          a.download = backupNaam()
          a.click()
          setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
          localStorage.setItem(LAATSTE_BACKUP, nu)
        }
      } catch {
        // geen IndexedDB (bv. privévenster): volgende keer opnieuw
      } finally {
        bezig = false
      }
    }
    void kijk()
    const t = window.setInterval(() => void kijk(), 60_000)
    document.addEventListener('visibilitychange', kijk)
    return () => {
      window.clearInterval(t)
      document.removeEventListener('visibilitychange', kijk)
    }
  }, [sleutel])
  return null
}
