import { describe, expect, it } from 'vitest'
import { demoPassword, isDemoMode } from './demo'

describe('isDemoMode', () => {
  it('is off when VITE_DEMO_MODE is not set, like the graded site', () => {
    expect(isDemoMode({})).toBe(false)
  })

  it('is off for any value other than "true"', () => {
    for (const value of ['', 'false', '1', 'TRUE', 'yes']) {
      expect(isDemoMode({ VITE_DEMO_MODE: value })).toBe(false)
    }
  })

  it('is on when VITE_DEMO_MODE is "true"', () => {
    expect(isDemoMode({ VITE_DEMO_MODE: 'true' })).toBe(true)
  })
})

describe('demoPassword', () => {
  it('hides the buttons outside demo mode, even if a password is set', () => {
    expect(demoPassword({ VITE_DEMO_PASSWORD: 'secret' })).toBeNull()
    expect(demoPassword({ VITE_DEMO_MODE: 'false', VITE_DEMO_PASSWORD: 'secret' })).toBeNull()
  })

  it('hides the buttons in demo mode when no password was set', () => {
    expect(demoPassword({ VITE_DEMO_MODE: 'true' })).toBeNull()
    expect(demoPassword({ VITE_DEMO_MODE: 'true', VITE_DEMO_PASSWORD: '' })).toBeNull()
  })

  it('gives the password in a demo build', () => {
    expect(demoPassword({ VITE_DEMO_MODE: 'true', VITE_DEMO_PASSWORD: 'secret' })).toBe('secret')
  })
})
