import { describe, it, expect, vi, afterEach } from 'vitest'
import { CLEAR_VIS_M, fetchMonthHistory, groupByDay, sampleDay } from './history'
import { dayKey } from './dates'

// UTC labels (as the API sends with timezone=GMT) for every hour of the given local days,
// with temperature = local hour, so tests hold in any test-runner timezone.
const hourly = (days: string[], withVis = true) => {
  const time = days.flatMap((d) => {
    const [y, m, day] = d.split('-').map(Number)
    return Array.from({ length: 24 }, (_, h) => new Date(y, m - 1, day, h).toISOString().slice(0, 16))
  })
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

const monthDays = (y: number, m: number, n: number) =>
  Array.from({ length: n }, (_, i) => `${y}-${String(m).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`)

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

  it('fills one missing hour from its neighbor, and drops days missing more', () => {
    const h = hourly(['2026-12-01', '2026-12-02'])
    h.temperature_2m[5] = null as unknown as number
    h.temperature_2m[30] = null as unknown as number
    h.temperature_2m[31] = null as unknown as number
    const days = groupByDay(h)
    expect([...days.keys()]).toEqual(['2026-12-01'])
    expect(days.get('2026-12-01')![5].tempC).toBe(4) // copied from 4:00
  })

  it('reads labels as UTC, so summer and winter days both land on the right local hour', () => {
    const start = Date.parse('2025-06-30T00:00:00Z')
    const time = Array.from({ length: 72 }, (_, i) => new Date(start + i * 3600_000).toISOString().slice(0, 16))
    const days = groupByDay({
      time,
      temperature_2m: time.map((_, i) => i),
      cloud_cover: [], precipitation: [], relative_humidity_2m: [],
    })
    const at = new Date('2025-07-01T13:00:00Z')
    expect(days.get(dayKey(at))![at.getHours()].tempC).toBe(37)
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
  it('uses archived forecasts for recent years, padded a day each side, and skips the archive when complete', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ hourly: hourly(monthDays(2019, 2, 28)) })))
    const out = await fetchMonthHistory(34.42, -119.7, 2019, 1)
    expect(out.size).toBe(28)
    expect(spy).toHaveBeenCalledTimes(1)
    const url = String(spy.mock.calls[0][0])
    expect(url).toContain('historical-forecast-api')
    expect(url).toContain('timezone=GMT')
    expect(url).toContain('start_date=2019-01-31&end_date=2019-03-01')
  })

  it('goes straight to the archive before 2018', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ hourly: hourly(monthDays(2005, 7, 31), false) })))
    const out = await fetchMonthHistory(34.42, -119.7, 2005, 6)
    expect(out.size).toBe(31)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(String(spy.mock.calls[0][0])).toContain('archive-api')
  })

  it('falls back to the archive when archived forecasts fail', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('down', { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ hourly: hourly(monthDays(2019, 2, 28), false) })))
    expect((await fetchMonthHistory(34.42, -119.7, 2019, 1)).size).toBe(28)
  })
})
