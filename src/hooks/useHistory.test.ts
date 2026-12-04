import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import type { DayMap } from '../data/history'

// Hoisted so the same mocks survive vi.resetModules() (which drops useHistory's shared
// in-flight month requests, as a page reload would).
const { recent, month } = vi.hoisted(() => ({ recent: vi.fn(), month: vi.fn() }))
vi.mock('../data/history', () => ({ RECENT_DAYS: 92, fetchRecentHistory: recent, fetchMonthHistory: month }))

const loadHook = async () => (await import('./useHistory')).useHistory

const TODAY = new Date(2026, 11, 4)
const hour = { tempC: 10, cloud: 0, precip: 0, visM: 10000, hum: 50 }
const daysOf = (y: number, m: number): DayMap => {
  const n = new Date(y, m + 1, 0).getDate()
  return new Map(Array.from({ length: n }, (_, i) => [
    `${y}-${String(m + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`, Array(24).fill(hour),
  ]))
}

beforeEach(() => {
  vi.resetModules()
  localStorage.clear()
  recent.mockReset().mockResolvedValue(new Map())
  month.mockReset().mockImplementation(async (_lat: number, _lon: number, y: number, m: number) => daysOf(y, m))
})

describe('useHistory', () => {
  it('loads only the months on screen, not everything up to today', async () => {
    const useHistory = await loadHook()
    const { result } = renderHook(() => useHistory(34.42, -119.7, new Date(2019, 2, 1), new Date(2019, 2, 31), TODAY))
    await waitFor(() => expect(result.current.days.size).toBe(31))
    expect(month).toHaveBeenCalledTimes(1)
    expect(month.mock.calls[0].slice(2)).toEqual([2019, 2])
  })

  it('leaves days inside the recent window to the recent request', async () => {
    const useHistory = await loadHook()
    renderHook(() => useHistory(34.42, -119.7, new Date(2026, 10, 1), new Date(2026, 11, 4), TODAY))
    await waitFor(() => expect(recent).toHaveBeenCalled())
    expect(month).not.toHaveBeenCalled()
  })

  it('serves a finished month from cache after a reload', async () => {
    const useHistory = await loadHook()
    const first = renderHook(() => useHistory(34.42, -119.7, new Date(2019, 2, 1), new Date(2019, 2, 31), TODAY))
    await waitFor(() => expect(first.result.current.days.size).toBe(31))
    first.unmount()

    vi.resetModules()
    month.mockClear()
    const reloaded = await loadHook()
    const second = renderHook(() => reloaded(34.42, -119.7, new Date(2019, 2, 1), new Date(2019, 2, 31), TODAY))
    await waitFor(() => expect(second.result.current.days.size).toBe(31))
    expect(month).not.toHaveBeenCalled()
  })

  it('caps the month cache', async () => {
    const useHistory = await loadHook()
    const { rerender } = renderHook(({ y }) => useHistory(34.42, -119.7, new Date(y, 0, 1), new Date(y, 11, 31), TODAY), { initialProps: { y: 2019 } })
    await waitFor(() => expect(month).toHaveBeenCalledTimes(12))
    rerender({ y: 2020 })
    await waitFor(() => expect(month).toHaveBeenCalledTimes(24))
    rerender({ y: 2021 })
    await waitFor(() => expect(month).toHaveBeenCalledTimes(36))
    await waitFor(() => expect(Object.keys(localStorage).filter((k) => k.startsWith('hist:v2:month:')).length).toBe(24))
  })

  it('reports an error but keeps going when the recent window fails', async () => {
    recent.mockRejectedValue(new Error('offline'))
    const useHistory = await loadHook()
    const { result } = renderHook(() => useHistory(34.42, -119.7, new Date(2019, 2, 1), new Date(2019, 2, 31), TODAY))
    await waitFor(() => expect(result.current.error).toBe('offline'))
    await waitFor(() => expect(result.current.days.size).toBe(31))
  })
})
