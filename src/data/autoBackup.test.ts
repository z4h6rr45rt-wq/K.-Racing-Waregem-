import { describe, expect, it } from 'vitest'
import { backupNodig, laatsteMoment } from './autoBackup'

const d = (s: string) => new Date(s) // lokale tijd
describe('automatische back-up om 22u00', () => {
  it('meest recente 22u00', () => {
    expect(laatsteMoment(d('2026-12-10T23:30:00')).getDate()).toBe(10)
    expect(laatsteMoment(d('2026-12-10T08:00:00')).getDate()).toBe(9)
  })
  it('nog nooit: pas vanaf 22u00', () => {
    expect(backupNodig(d('2026-12-10T21:59:00'), null)).toBe(false)
    expect(backupNodig(d('2026-12-10T22:00:00'), null)).toBe(true)
  })
  it('een keer per dag, ingehaald bij het eerste openen', () => {
    const gisteren2205 = d('2026-12-09T22:05:00').toISOString()
    expect(backupNodig(d('2026-12-10T21:00:00'), gisteren2205)).toBe(false)
    expect(backupNodig(d('2026-12-10T22:00:00'), gisteren2205)).toBe(true)
    expect(backupNodig(d('2026-12-12T09:00:00'), gisteren2205)).toBe(true) // twee dagen niet open
    expect(backupNodig(d('2026-12-10T23:00:00'), d('2026-12-10T22:01:00').toISOString())).toBe(false)
  })
})
