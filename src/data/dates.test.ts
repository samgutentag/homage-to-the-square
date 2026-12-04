import { describe, it, expect } from 'vitest'
import { addDays, dayKey, monthKey, monthsBetween, parseMonthKey } from './dates'

describe('date helpers', () => {
  it('formats and parses keys in local time', () => {
    expect(dayKey(new Date(2026, 0, 5))).toBe('2026-01-05')
    expect(monthKey(new Date(2026, 0, 5))).toBe('2026-01')
    expect(parseMonthKey('2026-01')).toEqual({ y: 2026, m: 0 })
  })

  it('adds days across month boundaries', () => {
    expect(dayKey(addDays(new Date(2026, 2, 1), -1))).toBe('2026-02-28')
  })

  it('lists months across a year boundary', () => {
    expect(monthsBetween(new Date(2025, 10, 20), new Date(2026, 1, 2))).toEqual([
      { y: 2025, m: 10 }, { y: 2025, m: 11 }, { y: 2026, m: 0 }, { y: 2026, m: 1 },
    ])
  })
})
