import { describe, it, expect } from 'vitest'
import { addDays, dayKey, hourOfDay, monthKey, timelapseNow, TIMELAPSE_DAYS } from './time'

describe('timelapseNow', () => {
  it('starts 48 days back at midnight', () => {
    const sim = timelapseNow(new Date(2026, 11, 4, 0, 0))
    expect(dayKey(sim)).toBe(dayKey(addDays(new Date(2026, 11, 4), -TIMELAPSE_DAYS)))
    expect(hourOfDay(sim)).toBe(0)
  })

  it('plays each day for 30 real minutes', () => {
    const a = timelapseNow(new Date(2026, 11, 4, 0, 15)) // halfway through the first sim day
    expect(dayKey(a)).toBe('2026-10-17')
    expect(hourOfDay(a)).toBeCloseTo(12, 5)
    const b = timelapseNow(new Date(2026, 11, 4, 0, 30)) // the next sim day begins
    expect(dayKey(b)).toBe('2026-10-18')
    expect(hourOfDay(b)).toBeCloseTo(0, 5)
  })

  it('reaches yesterday in the last half hour of the real day', () => {
    const sim = timelapseNow(new Date(2026, 11, 4, 23, 45))
    expect(dayKey(sim)).toBe('2026-12-03')
    expect(hourOfDay(sim)).toBeCloseTo(12, 5)
  })

  it('is deterministic for a given wall-clock moment', () => {
    const real = new Date(2026, 6, 1, 14, 7, 30)
    expect(timelapseNow(real).getTime()).toBe(timelapseNow(new Date(real)).getTime())
  })
})

describe('date helpers', () => {
  it('formats keys in local time', () => {
    expect(dayKey(new Date(2026, 0, 5))).toBe('2026-01-05')
    expect(monthKey(new Date(2026, 0, 5))).toBe('2026-01')
  })

  it('adds days across month boundaries', () => {
    expect(dayKey(addDays(new Date(2026, 2, 1), -1))).toBe('2026-02-28')
  })
})
