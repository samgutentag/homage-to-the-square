import { describe, it, expect } from 'vitest'
import { daysBackGrid, fitCells, MAX_DAYS_BACK, monthGrid, monthsBetween } from './layout'

describe('monthGrid', () => {
  it('lays out December 2026 Sunday-first with future days marked', () => {
    const g = monthGrid(2026, 11, new Date(2026, 11, 4, 15))
    expect(g.leadingBlanks).toBe(2) // Dec 1 2026 is a Tuesday
    expect(g.rows).toBe(5)
    expect(g.cells).toHaveLength(31)
    expect(g.cells[2].state).toBe('past')
    expect(g.cells[3].state).toBe('today')
    expect(g.cells[4].state).toBe('future')
  })

  it('marks every day of a past month as past', () => {
    const g = monthGrid(2019, 2, new Date(2026, 11, 4))
    expect(g.cells.every((c) => c.state === 'past')).toBe(true)
  })
})

describe('daysBackGrid', () => {
  it('ends with today, oldest first', () => {
    const cells = daysBackGrid(7, 5, new Date(2026, 11, 4, 9))
    expect(cells).toHaveLength(35)
    expect(cells[34]).toMatchObject({ key: '2026-12-04', state: 'today' })
    expect(cells[0].key).toBe('2026-10-31')
  })

  it('caps the grid at the history limit', () => {
    expect(daysBackGrid(31, 12, new Date(2026, 11, 4))).toHaveLength(MAX_DAYS_BACK)
  })
})

describe('fitCells', () => {
  it('is limited by height on a wide screen', () => {
    const { cell, gap } = fitCells(1600, 900, 7, 5)
    expect(cell * 5 + gap * 4).toBeLessThanOrEqual(900)
    expect(cell * 7 + gap * 6).toBeLessThanOrEqual(1600)
  })
})

describe('monthsBetween', () => {
  it('spans a year boundary', () => {
    expect(monthsBetween(new Date(2025, 10, 20), new Date(2026, 1, 2))).toEqual([
      { y: 2025, m: 10 }, { y: 2025, m: 11 }, { y: 2026, m: 0 }, { y: 2026, m: 1 },
    ])
  })
})
