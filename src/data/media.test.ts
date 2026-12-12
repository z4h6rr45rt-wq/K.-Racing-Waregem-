import { describe, expect, it } from 'vitest'
import { isLokaleVideo, verkleind, videoFout, VIDEO_MAX_MB } from './media'

describe('foto en filmpje bij een oefening', () => {
  it('verkleint met behoud van verhouding, nooit groter', () => {
    expect(verkleind(4000, 3000)).toEqual({ breedte: 1600, hoogte: 1200 })
    expect(verkleind(3000, 4000)).toEqual({ breedte: 1200, hoogte: 1600 })
    expect(verkleind(800, 600)).toEqual({ breedte: 800, hoogte: 600 })
  })

  it('aanvaardt enkel een filmpje dat niet te groot is', () => {
    expect(videoFout({ type: 'video/mp4', size: 20 * 1024 * 1024 })).toBeNull()
    expect(videoFout({ type: 'image/jpeg', size: 1000 })).toMatch(/filmpje/)
    expect(videoFout({ type: 'video/quicktime', size: (VIDEO_MAX_MB + 1) * 1024 * 1024 })).toMatch(/te groot/)
  })

  it('herkent een filmpje op dit toestel', () => {
    expect(isLokaleVideo('lokaal:abc')).toBe(true)
    expect(isLokaleVideo('')).toBe(false)
    expect(isLokaleVideo(undefined)).toBe(false)
  })
})
