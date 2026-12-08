import { describe, expect, it } from 'vitest'
import { activityMeta, formatCost, formatSession, formatTime } from './activityFormat'

describe('formatTime', () => {
  it('drops the minutes on the hour', () => {
    expect(formatTime('10:00')).toBe('10am')
  })

  it('keeps the minutes when there are some', () => {
    expect(formatTime('10:30')).toBe('10:30am')
  })

  it('shows noon as 12pm', () => {
    expect(formatTime('12:00')).toBe('12pm')
  })

  it('shows just after midnight as 12:15am', () => {
    expect(formatTime('00:15')).toBe('12:15am')
  })

  it('pads single-digit minutes', () => {
    expect(formatTime('13:05')).toBe('1:05pm')
  })
})

describe('formatCost', () => {
  it('returns null when the cost is not known', () => {
    expect(formatCost(null)).toBeNull()
  })

  it('shows 0 as Free', () => {
    expect(formatCost(0)).toBe('Free')
  })

  it('shows whole dollars without cents', () => {
    expect(formatCost(15)).toBe('$15')
  })

  it('shows cents with two digits', () => {
    expect(formatCost(7.5)).toBe('$7.50')
  })
})

describe('formatSession', () => {
  it('shows the day as a plural with the time range', () => {
    expect(formatSession({ day: 'tue', start_time: '10:00', end_time: '12:00' })).toBe(
      'Tuesdays 10am–12pm',
    )
  })

  it('handles minutes and afternoon times', () => {
    expect(formatSession({ day: 'sat', start_time: '13:30', end_time: '15:00' })).toBe(
      'Saturdays 1:30pm–3pm',
    )
  })
})

describe('activityMeta', () => {
  const session = { day: 'tue', start_time: '10:00', end_time: '12:00' } as const

  it('joins suburb, sessions and cost', () => {
    expect(
      activityMeta({ suburb: 'Evans Bay', sessions: [session], cost_per_session: 0 }),
    ).toBe('Evans Bay · Tuesdays 10am–12pm · Free')
  })

  it('leaves out an unknown suburb and cost', () => {
    expect(activityMeta({ suburb: null, sessions: [session], cost_per_session: null })).toBe(
      'Tuesdays 10am–12pm',
    )
  })

  it('leaves out sessions when there are none', () => {
    expect(activityMeta({ suburb: 'Evans Bay', sessions: [], cost_per_session: 15 })).toBe(
      'Evans Bay · $15',
    )
  })

  it('returns an empty string when nothing is known', () => {
    expect(activityMeta({ suburb: null, sessions: [], cost_per_session: null })).toBe('')
  })
})
