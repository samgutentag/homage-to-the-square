import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { fetchMonthHistory, fetchRecentHistory, type DayMap } from '../data/history'
import { useHistory } from './useHistory'

vi.mock('../data/history', () => ({ fetchRecentHistory: vi.fn(), fetchMonthHistory: vi.fn() }))
const recent = vi.mocked(fetchRecentHistory)
const month = vi.mocked(fetchMonthHistory)

const hour = { tempC: 10, cloud: 0, precip: 0, visM: 10000, hum: 50 }
const daysOf = (y: number, m: number): DayMap => {
  const n = new Date(y, m + 1, 0).getDate()
  return new Map(Array.from({ length: n }, (_, i) => [
    `${y}-${String(m + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`, Array(24).fill(hour),
  ]))
}

beforeEach(() => {
  localStorage.clear()
  recent.mockReset().mockResolvedValue(new Map())
  month.mockReset().mockImplementation(async (_lat, _lon, y, m) => daysOf(y, m))
})

describe('useHistory', () => {
  it('loads only the months on screen, not everything up to today', async () => {
    const { result } = renderHook(() => useHistory(34.42, -119.7, new Date(2019, 2, 1), new Date(2019, 2, 31)))
    await waitFor(() => expect(result.current.days.size).toBe(31))
    expect(month).toHaveBeenCalledTimes(1)
    expect(month.mock.calls[0].slice(2)).toEqual([2019, 2])
  })

  it('serves a finished month from cache on the next mount', async () => {
    const first = renderHook(() => useHistory(34.42, -119.7, new Date(2019, 2, 1), new Date(2019, 2, 31)))
    await waitFor(() => expect(first.result.current.days.size).toBe(31))
    first.unmount()
    month.mockClear()
    const second = renderHook(() => useHistory(34.42, -119.7, new Date(2019, 2, 1), new Date(2019, 2, 31)))
    await waitFor(() => expect(second.result.current.days.size).toBe(31))
    expect(month).not.toHaveBeenCalled()
  })

  it('caps the month cache', async () => {
    const { rerender } = renderHook(({ y }) => useHistory(34.42, -119.7, new Date(y, 0, 1), new Date(y, 11, 31)), { initialProps: { y: 2019 } })
    await waitFor(() => expect(month).toHaveBeenCalledTimes(12))
    rerender({ y: 2020 })
    await waitFor(() => expect(month).toHaveBeenCalledTimes(24))
    rerender({ y: 2021 })
    await waitFor(() => expect(month).toHaveBeenCalledTimes(36))
    await waitFor(() => expect(Object.keys(localStorage).filter((k) => k.startsWith('hist:v1:month:')).length).toBe(24))
  })

  it('reports an error but keeps going when the recent window fails', async () => {
    recent.mockRejectedValue(new Error('offline'))
    const { result } = renderHook(() => useHistory(34.42, -119.7, new Date(2019, 2, 1), new Date(2019, 2, 31)))
    await waitFor(() => expect(result.current.error).toBe('offline'))
    await waitFor(() => expect(result.current.days.size).toBe(31))
  })
})
