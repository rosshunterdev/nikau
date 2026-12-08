import { describe, expect, it } from 'vitest'
import { clientFilters, filtersOnly, hasFilters } from './catalogueFilters'
import type { ClientDetail } from './types'

// A client with every optional need left empty
const emptyClient: ClientDetail = {
  client_id: 'c1',
  preferred_name: 'Test',
  suburb_id: null,
  birth_year: null,
  support_needed: 'own',
  max_physical_demand: 'high',
  needs_step_free: false,
  max_sensory_load: 'high',
  sensory_hard_limit: false,
  transport: [],
  max_cost: null,
  goals: [],
  participation_notes: null,
  physical_notes: null,
  sensory_notes: null,
  travel_range_minutes: null,
  interests: [],
  availability: [],
  updated_at: '2026-01-01T00:00:00Z',
  assigned_to: [],
}

const fullClient: ClientDetail = {
  ...emptyClient,
  suburb_id: 's1',
  birth_year: 1960,
  support_needed: 'worker_present',
  max_physical_demand: 'low',
  needs_step_free: true,
  max_sensory_load: 'medium',
  sensory_hard_limit: true,
  transport: ['bus', 'walk'],
  max_cost: 20,
  interests: ['art', 'music'],
  availability: [
    { day: 'mon', slot: 'morning' },
    { day: 'sat', slot: 'afternoon' },
  ],
}

describe('filtersOnly', () => {
  it('keeps known filter keys, including repeated ones', () => {
    const out = filtersOnly(new URLSearchParams('max_cost=10&available=mon-morning&available=sat-afternoon'))
    expect(out.get('max_cost')).toBe('10')
    expect(out.getAll('available')).toEqual(['mon-morning', 'sat-afternoon'])
  })

  it('drops unknown keys such as client', () => {
    const out = filtersOnly(new URLSearchParams('client=abc&q=yoga'))
    expect(out.has('client')).toBe(false)
    expect(out.toString()).toBe('q=yoga')
  })

  it('drops empty values', () => {
    const out = filtersOnly(new URLSearchParams('q=&max_cost=&tags=art'))
    expect(out.toString()).toBe('tags=art')
  })
})

describe('hasFilters', () => {
  it('is false for an empty address', () => {
    expect(hasFilters(new URLSearchParams(''))).toBe(false)
  })

  it('is false when only unknown keys or empty values are present', () => {
    expect(hasFilters(new URLSearchParams('client=abc&q='))).toBe(false)
  })

  it('is true when a real filter is present', () => {
    expect(hasFilters(new URLSearchParams('max_physical_demand=low'))).toBe(true)
  })
})

describe('clientFilters', () => {
  it('turns a full client into the pre-filter rules', () => {
    const params = clientFilters(fullClient)
    expect(params.get('max_physical_demand')).toBe('low')
    expect(params.get('max_sensory_load')).toBe('medium')
    expect(params.get('sensory_hard_limit')).toBe('true')
    expect(params.get('needs_step_free')).toBe('true')
    expect(params.get('support_needed')).toBe('worker_present')
    expect(params.get('birth_year')).toBe('1960')
    expect(params.get('max_cost')).toBe('20')
    expect(params.getAll('transport')).toEqual(['bus', 'walk'])
  })

  it('adds one available value per availability slot', () => {
    expect(clientFilters(fullClient).getAll('available')).toEqual([
      'mon-morning',
      'sat-afternoon',
    ])
  })

  it('leaves out interests and suburb, which are signals, not filters', () => {
    const params = clientFilters(fullClient)
    expect(params.has('tags')).toBe(false)
    expect(params.has('suburb_id')).toBe(false)
  })

  it('leaves out the yes/no needs when they are false', () => {
    const params = clientFilters(emptyClient)
    expect(params.has('sensory_hard_limit')).toBe(false)
    expect(params.has('needs_step_free')).toBe(false)
  })

  it('leaves out empty values for an empty client', () => {
    const params = clientFilters(emptyClient)
    expect(params.has('birth_year')).toBe(false)
    expect(params.has('max_cost')).toBe(false)
    expect(params.has('transport')).toBe(false)
    expect(params.has('available')).toBe(false)
    expect(params.toString()).toBe('max_physical_demand=high&max_sensory_load=high&support_needed=own')
  })
})
