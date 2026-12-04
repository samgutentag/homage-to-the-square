import { describe, it, expect, vi, afterEach } from 'vitest'
import { CLEAR_VIS_M, fetchMonthHistory, groupByDay, sampleDay } from './history'

const hourly = (days: string[], withVis = true) => {
  const time = days.flatMap((d) => Array.from({ length: 24 }, (_, h) => `${d}T${String(h).padStart(2, '0')}:00`))
  const n = time.length
  return {
    time,
    temperature_2m: time.map((_, i) => i % 24),
    cloud_cover: Array(n).fill(20),
    precipitation: Array(n).fill(0),
    relative_humidity_2m: Array(n).fill(60),
    ...(withVis ? { visibility: Array(n).fill(5000) } : {}),
  }
}

afterEach(() => vi.restoreAllMocks())

describe('groupByDay', () => {
  it('splits hours into local days', () => {
    const days = groupByDay(hourly(['2026-12-01', '2026-12-02']))
    expect([...days.keys()]).toEqual(['2026-12-01', '2026-12-02'])
    expect(days.get('2026-12-01')![13].tempC).toBe(13)
    expect(days.get('2026-12-01')![0].visM).toBe(5000)
  })

  it('treats missing visibility as clear air', () => {
    expect(groupByDay(hourly(['2026-12-01'], false)).get('2026-12-01')![0].visM).toBe(CLEAR_VIS_M)
  })

  it('fills up to two missing hours from their neighbors, and drops days missing more', () => {
    const h = hourly(['2026-12-01', '2026-12-02'])
    h.temperature_2m[5] = null as unknown as number
    h.temperature_2m[30] = null as unknown as number
    h.temperature_2m[31] = null as unknown as number
    h.temperature_2m[32] = null as unknown as number
    const days = groupByDay(h)
    expect([...days.keys()]).toEqual(['2026-12-01'])
    expect(days.get('2026-12-01')![5].tempC).toBe(4) // copied from the nearer neighbor, 4:00
  })

  it('re-buckets by the real local hour when the response uses one fixed offset', () => {
    // A summer day labeled with a winter offset (-8h), as Open-Meteo does from December.
    const days = groupByDay(hourly(['2025-07-01', '2025-07-02']), -8 * 3600)
    const at = new Date(Date.parse('2025-07-01T13:00:00Z') + 8 * 3600 * 1000) // label 13:00 → real instant
    const key = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`
    expect(days.get(key)![at.getHours()].tempC).toBe(13)
  })
})

describe('sampleDay', () => {
  it('blends between neighboring hours', () => {
    const day = groupByDay(hourly(['2026-12-01'])).get('2026-12-01')!
    expect(sampleDay(day, 10.5).tempC).toBeCloseTo(10.5)
    expect(sampleDay(day, 23.9).tempC).toBe(23)
  })
})

describe('fetchMonthHistory', () => {
  it('uses archived forecasts for recent years and skips the archive when complete', async () => {
    const days = Array.from({ length: 28 }, (_, i) => `2019-02-${String(i + 1).padStart(2, '0')}`)
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ hourly: hourly(days) })))
    const out = await fetchMonthHistory(34.42, -119.7, 2019, 1)
    expect(out.size).toBe(28)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(String(spy.mock.calls[0][0])).toContain('historical-forecast-api')
  })

  it('goes straight to the archive before 2018', async () => {
    const days = Array.from({ length: 31 }, (_, i) => `2005-07-${String(i + 1).padStart(2, '0')}`)
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ hourly: hourly(days, false) })))
    const out = await fetchMonthHistory(34.42, -119.7, 2005, 6)
    expect(out.size).toBe(31)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(String(spy.mock.calls[0][0])).toContain('archive-api')
  })

  it('falls back to the archive when archived forecasts fail', async () => {
    const days = Array.from({ length: 28 }, (_, i) => `2019-02-${String(i + 1).padStart(2, '0')}`)
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('down', { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ hourly: hourly(days, false) })))
    expect((await fetchMonthHistory(34.42, -119.7, 2019, 1)).size).toBe(28)
  })
})
