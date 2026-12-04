/** One hour of observed (modeled) weather, in canonical metric units. */
export interface HourRecord {
  tempC: number
  cloud: number // 0..100
  precip: number // mm
  visM: number // meters
  hum: number // 0..100
}

/** A complete local day: exactly 24 hourly records, index = local hour. */
export type DayHours = HourRecord[]

export type DayMap = Map<string, DayHours> // 'YYYY-MM-DD' → hours

interface HourlyPayload {
  time: string[]
  temperature_2m: (number | null)[]
  cloud_cover: (number | null)[]
  precipitation: (number | null)[]
  relative_humidity_2m: (number | null)[]
  visibility?: (number | null)[]
}

/** The 1940 archive has no visibility, so days it fills render with no fog. */
export const CLEAR_VIS_M = 10000
/** Archived forecast runs (which include visibility) start here. */
export const FOG_SINCE = '2018-01-01'

const HOURLY = 'temperature_2m,cloud_cover,precipitation,relative_humidity_2m'
const RECENT_URL = 'https://api.open-meteo.com/v1/forecast'
const HISTORICAL_FORECAST_URL = 'https://historical-forecast-api.open-meteo.com/v1/forecast'
const ARCHIVE_URL = 'https://archive-api.open-meteo.com/v1/archive'

const pad = (n: number) => String(n).padStart(2, '0')
const localDayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Most missing hours a day can have and still be kept (filled from its neighbors). */
const MAX_GAP_HOURS = 2

/**
 * Split an hourly series into this browser's local days, index = local hour.
 *
 * Open-Meteo labels a whole response with one UTC offset (today's), even for dates on the
 * other side of a DST change, so a July hour fetched in December reads an hour early. Given
 * `utcOffsetSeconds`, each label is turned back into a real instant and re-bucketed by
 * the browser's own clock. A day may miss up to two hours (a range edge, spring-forward);
 * those are copied from the nearest present hour. Missing cloud/precip/humidity read as
 * 0/0/50; missing visibility as clear.
 */
export const groupByDay = (h: HourlyPayload, utcOffsetSeconds?: number): DayMap => {
  const byDay = new Map<string, (HourRecord | undefined)[]>()
  h.time.forEach((t, i) => {
    const tempC = h.temperature_2m[i]
    if (tempC == null) return
    let key = t.slice(0, 10)
    let hour = Number(t.slice(11, 13))
    if (utcOffsetSeconds != null) {
      const at = new Date(Date.parse(`${t}:00Z`) - utcOffsetSeconds * 1000)
      key = localDayKey(at)
      hour = at.getHours()
    }
    if (!byDay.has(key)) byDay.set(key, Array(24).fill(undefined))
    byDay.get(key)![hour] = {
      tempC,
      cloud: h.cloud_cover[i] ?? 0,
      precip: h.precipitation[i] ?? 0,
      visM: h.visibility?.[i] ?? CLEAR_VIS_M,
      hum: h.relative_humidity_2m[i] ?? 50,
    }
  })
  const out: DayMap = new Map()
  for (const [key, slots] of byDay) {
    const present = slots.flatMap((r, hr) => (r ? [hr] : []))
    if (present.length < 24 - MAX_GAP_HOURS) continue
    const nearest = (hr: number) => present.reduce((a, b) => (Math.abs(b - hr) < Math.abs(a - hr) ? b : a))
    out.set(key, slots.map((r, hr) => r ?? slots[nearest(hr)]!))
  }
  return out
}

const fetchDays = async (url: string): Promise<DayMap> => {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`history fetch failed: ${res.status} (${new URL(url).host})`)
  const json = await res.json()
  const hourly = json?.hourly as HourlyPayload | undefined
  if (!hourly?.time?.length) throw new Error(`history fetch returned no hours (${new URL(url).host})`)
  return groupByDay(hourly, typeof json.utc_offset_seconds === 'number' ? json.utc_offset_seconds : undefined)
}

const coords = (lat: number, lon: number) => `latitude=${lat}&longitude=${lon}&timezone=auto`

/** The last 92 days plus today, with fog. One call. */
export const fetchRecentHistory = async (lat: number, lon: number): Promise<DayMap> =>
  fetchDays(
    `${RECENT_URL}?${coords(lat, lon)}&hourly=${HOURLY},visibility&past_days=92&forecast_days=1`,
  )

/**
 * One calendar month (m = 0–11). Archived forecasts (with fog) from 2018 on; the 1940
 * archive (no fog) fills whatever is still missing, so any month since 1940 resolves.
 */
export const fetchMonthHistory = async (lat: number, lon: number, y: number, m: number): Promise<DayMap> => {
  const start = `${y}-${pad(m + 1)}-01`
  const end = `${y}-${pad(m + 1)}-${pad(new Date(y, m + 1, 0).getDate())}`
  const range = `${coords(lat, lon)}&start_date=${start}&end_date=${end}`
  const out: DayMap = new Map()
  const daysInMonth = new Date(y, m + 1, 0).getDate()

  if (end >= FOG_SINCE) {
    try {
      const withFog = await fetchDays(`${HISTORICAL_FORECAST_URL}?${range}&hourly=${HOURLY},visibility`)
      withFog.forEach((v, k) => out.set(k, v))
    } catch {
      // Fall through to the archive, which covers every month (minus fog).
    }
  }
  if (out.size < daysInMonth) {
    const archive = await fetchDays(`${ARCHIVE_URL}?${range}&hourly=${HOURLY}`)
    archive.forEach((v, k) => { if (!out.has(k)) out.set(k, v) })
  }
  return out
}

/** Weather at a fractional local hour, linearly blended between the two nearest records. */
export const sampleDay = (hours: DayHours, hourFloat: number): HourRecord => {
  const h = Math.min(Math.max(hourFloat, 0), 23.999)
  const i = Math.floor(h)
  const f = h - i
  const a = hours[i]
  const b = hours[Math.min(23, i + 1)]
  const mix = (x: number, y: number) => x + (y - x) * f
  return {
    tempC: mix(a.tempC, b.tempC),
    cloud: mix(a.cloud, b.cloud),
    precip: mix(a.precip, b.precip),
    visM: mix(a.visM, b.visM),
    hum: mix(a.hum, b.hum),
  }
}
