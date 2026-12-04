import { useCallback, useEffect, useState } from 'react'
import { fetchMonthHistory, fetchRecentHistory, RECENT_DAYS, type DayHours, type DayMap } from '../data/history'
import { addDays, dayKey, daysInMonth, monthKey, monthsBetween } from '../data/dates'
import { lruCache, removeKey } from '../data/storage'

const REFRESH_MS = 60 * 60 * 1000
const RETRY_MS = 30 * 1000
const EMPTY: DayMap = new Map()

type Stored = [string, DayHours][]
// The recent window (~130 KB) is kept for the current place only; finished months (~43 KB
// each) up to 24, least recently used out first.
const recentCache = lruCache<Stored>('hist:v2:recent-index', 1)
const monthCache = lruCache<Stored>('hist:v2:month-index', 24)

// v1 entries held hours shifted by a fixed UTC offset; clear them once per page load.
try {
  Object.keys(localStorage).filter((k) => k.startsWith('hist:v1:')).forEach(removeKey)
} catch {
  // Storage unavailable: nothing to clear.
}

const placeKey = (lat: number, lon: number) => `${lat.toFixed(2)},${lon.toFixed(2)}`
const parseDay = (key: string) => new Date(`${key}T00:00`)

// One request per place and month, shared by every render and remount; dropped on failure
// so the next attempt refetches.
const monthRequests = new Map<string, Promise<DayMap>>()
const loadMonth = (lat: number, lon: number, y: number, m: number, finished: boolean): Promise<DayMap> => {
  const mk = monthKey(new Date(y, m, 1))
  const key = `hist:v2:month:${placeKey(lat, lon)}:${mk}`
  let request = monthRequests.get(key)
  if (!request) {
    const cached = finished ? monthCache.get(key) : null
    request = cached
      ? Promise.resolve(new Map(cached))
      : fetchMonthHistory(lat, lon, y, m).then((days) => {
          const whole = [...days.keys()].filter((k) => k.startsWith(mk)).length === daysInMonth(y, m)
          if (finished && whole) monthCache.put(key, [...days])
          return days
        })
    request.catch(() => monthRequests.delete(key))
    monthRequests.set(key, request)
  }
  return request
}

interface HistoryState { days: DayMap; error: string | null }

/**
 * Hourly history for the local days `from`…`to`. Days inside the last RECENT_DAYS come from
 * one forecast call (cached so a reload paints at once, refreshed hourly and when `today`
 * rolls over); older days load by month. Each source owns its days by date, so both start
 * at once.
 */
export const useHistory = (lat: number, lon: number, from: Date, to: Date, today: Date): HistoryState => {
  const place = placeKey(lat, lon)
  const [store, setStore] = useState({ place, days: EMPTY })
  const [error, setError] = useState<string | null>(null)
  const [retryTick, setRetryTick] = useState(0)
  const todayKey = dayKey(today)
  const fromKey = dayKey(from)
  const toKey = dayKey(to)

  // Recent data overwrites (it gets fresher); month data only fills gaps.
  const merge = useCallback((forPlace: string, incoming: DayMap, overwrite: boolean) =>
    setStore((prev) => {
      const days = new Map(prev.place === forPlace ? prev.days : EMPTY)
      incoming.forEach((v, k) => { if (overwrite || !days.has(k)) days.set(k, v) })
      return { place: forPlace, days }
    }), [])

  useEffect(() => {
    let cancelled = false
    const key = `hist:v2:recent:${place}`
    const cached = recentCache.get(key)
    if (cached) Promise.resolve().then(() => { if (!cancelled) merge(place, new Map(cached), true) })
    const load = () =>
      fetchRecentHistory(lat, lon)
        .then((days) => {
          if (cancelled) return
          recentCache.put(key, [...days])
          merge(place, days, true)
          setError(null)
        })
        .catch((err: Error) => { if (!cancelled) setError(err.message) })
    load()
    const id = setInterval(load, REFRESH_MS)
    return () => { cancelled = true; clearInterval(id) }
  }, [lat, lon, place, todayKey, merge])

  useEffect(() => {
    let cancelled = false
    let retry: number | undefined
    const recentStart = dayKey(addDays(parseDay(todayKey), -RECENT_DAYS))
    const thisMonth = todayKey.slice(0, 7)
    for (const { y, m } of monthsBetween(parseDay(fromKey), parseDay(toKey))) {
      const firstShown = Math.max(new Date(y, m, 1).getTime(), parseDay(fromKey).getTime())
      if (dayKey(new Date(firstShown)) >= recentStart) continue // the recent window has these
      loadMonth(lat, lon, y, m, monthKey(new Date(y, m, 1)) < thisMonth)
        .then((days) => { if (!cancelled) merge(place, days, false) })
        .catch((err: Error) => {
          if (cancelled) return
          setError(err.message)
          clearTimeout(retry)
          retry = window.setTimeout(() => setRetryTick((t) => t + 1), RETRY_MS) // an idle wall still recovers
        })
    }
    return () => { cancelled = true; clearTimeout(retry) }
  }, [lat, lon, place, fromKey, toKey, todayKey, retryTick, merge])

  return { days: store.place === place ? store.days : EMPTY, error }
}
