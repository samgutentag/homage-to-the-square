import { clamp, lerp } from '../engine/color'
import { addDays, dayKey, daysInMonth, monthKey } from './dates'

/** One hour of modeled weather, in canonical metric units. */
interface HourRecord {
  tempC: number
  cloud: number // 0..100
  precip: number // mm
  visM: number // meters
  hum: number // 0..100
}

/** A complete local day: exactly 24 hourly records, index = local hour. */
export type DayHours = HourRecord[]

export type DayMap = Map<string, DayHours> // 'YYYY-MM-DD' → hours

/** How far back the forecast API serves hourly data (with fog). Older days come by month. */
export const RECENT_DAYS = 92

/** The 1940 archive has no visibility, so days it fills render with no fog. */
export const CLEAR_VIS_M = 10000

/** Archived forecast runs (which include visibility) start here. */
const FOG_SINCE = '2018-01-01'

const HOURLY = 'temperature_2m,cloud_cover,precipitation,relative_humidity_2m'
const RECENT_URL = 'https://api.open-meteo.com/v1/forecast'
const HISTORICAL_FORECAST_URL = 'https://historical-forecast-api.open-meteo.com/v1/forecast'
const ARCHIVE_URL = 'https://archive-api.open-meteo.com/v1/archive'

interface HourlyPayload {
  time: string[] // UTC, 'YYYY-MM-DDTHH:00'
  temperature_2m: (number | null)[]
  cloud_cover: (number | null)[]
  precipitation: (number | null)[]
  relative_humidity_2m: (number | null)[]
  visibility?: (number | null)[]
}

/**
 * Bucket a UTC hourly series into this browser's local days, index = local hour. Days
 * missing more than one hour (the partial days at a range's edges) are dropped; a single
 * missing hour (spring-forward) copies its neighbor. Missing cloud/precip/humidity read
 * as 0/0/50; missing visibility as clear air.
 */
export const groupByDay = (h: HourlyPayload): DayMap => {
  const byDay = new Map<string, (HourRecord | undefined)[]>()
  h.time.forEach((t, i) => {
    const tempC = h.temperature_2m[i]
    if (tempC == null) return
    const at = new Date(`${t}:00Z`)
    const key = dayKey(at)
    if (!byDay.has(key)) byDay.set(key, Array(24).fill(undefined))
    byDay.get(key)![at.getHours()] = {
      tempC,
      cloud: h.cloud_cover[i] ?? 0,
      precip: h.precipitation[i] ?? 0,
      visM: h.visibility?.[i] ?? CLEAR_VIS_M,
      hum: h.relative_humidity_2m[i] ?? 50,
    }
  })
  const out: DayMap = new Map()
  for (const [key, slots] of byDay) {
    if (slots.filter(Boolean).length < 23) continue
    out.set(key, slots.map((r, hr) => r ?? slots[hr === 0 ? 1 : hr - 1]!))
  }
  return out
}

const fetchDays = async (url: string): Promise<DayMap> => {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`history fetch failed: ${res.status} (${new URL(url).host})`)
  const hourly = (await res.json())?.hourly as HourlyPayload | undefined
  if (!hourly?.time?.length) throw new Error(`history fetch returned no hours (${new URL(url).host})`)
  return groupByDay(hourly)
}

const coords = (lat: number, lon: number) => `latitude=${lat}&longitude=${lon}&timezone=GMT`

/** The last RECENT_DAYS days plus today, with fog. One extra day each side covers UTC spill. */
export const fetchRecentHistory = (lat: number, lon: number): Promise<DayMap> =>
  fetchDays(`${RECENT_URL}?${coords(lat, lon)}&hourly=${HOURLY},visibility&past_days=${RECENT_DAYS + 1}&forecast_days=2`)

/**
 * One calendar month (m = 0–11), padded a day each side so local days at the edges are
 * whole. Archived forecasts (with fog) from 2018 on; the 1940 archive (no fog) fills
 * whatever is still missing, so any month since 1940 resolves.
 */
export const fetchMonthHistory = async (lat: number, lon: number, y: number, m: number): Promise<DayMap> => {
  const start = dayKey(addDays(new Date(y, m, 1), -1))
  const end = dayKey(addDays(new Date(y, m, daysInMonth(y, m)), 1))
  const range = `${coords(lat, lon)}&start_date=${start}&end_date=${end}`
  const mk = monthKey(new Date(y, m, 1))
  const complete = (days: DayMap) => [...days.keys()].filter((k) => k.startsWith(mk)).length === daysInMonth(y, m)

  let out: DayMap = new Map()
  if (end >= FOG_SINCE) {
    try {
      out = await fetchDays(`${HISTORICAL_FORECAST_URL}?${range}&hourly=${HOURLY},visibility`)
    } catch {
      // Fall through to the archive, which covers every month (minus fog).
    }
  }
  if (!complete(out)) {
    const archive = await fetchDays(`${ARCHIVE_URL}?${range}&hourly=${HOURLY}`)
    archive.forEach((v, k) => { if (!out.has(k)) out.set(k, v) })
  }
  return out
}

/** Weather at a fractional local hour, linearly blended between the two nearest records. */
export const sampleDay = (hours: DayHours, hourFloat: number): HourRecord => {
  const h = clamp(hourFloat, 0, 23.999)
  const i = Math.floor(h)
  const a = hours[i]
  const b = hours[Math.min(23, i + 1)]
  const f = h - i
  return {
    tempC: lerp(a.tempC, b.tempC, f),
    cloud: lerp(a.cloud, b.cloud, f),
    precip: lerp(a.precip, b.precip, f),
    visM: lerp(a.visM, b.visM, f),
    hum: lerp(a.hum, b.hum, f),
  }
}
