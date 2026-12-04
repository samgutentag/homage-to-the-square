import { useEffect, useRef, useState } from 'react'
import { fetchMonthHistory, fetchRecentHistory, type DayHours, type DayMap } from '../data/history'
import { dayKey, monthKey, startOfDay } from '../calendar/time'
import { monthsBetween } from '../calendar/layout'

const REFRESH_MS = 60 * 60 * 1000
const DAY_CHECK_MS = 60 * 1000
const RETRY_MS = 30 * 1000
const EMPTY: DayMap = new Map()

const placeKey = (lat: number, lon: number) => `${lat.toFixed(2)},${lon.toFixed(2)}`
const recentCacheKey = (place: string) => `hist:v1:recent:${place}`
const monthCacheKey = (place: string, mk: string) => `hist:v1:month:${place}:${mk}`
const MONTH_INDEX_KEY = 'hist:v1:month-index'
const MAX_CACHED_MONTHS = 24 // ~43 KB each; keeps the cache around 1 MB of the ~5 MB quota

const readCache = (key: string): DayMap | null => {
  try {
    const raw = localStorage.getItem(key)
    return raw ? new Map(JSON.parse(raw) as [string, DayHours][]) : null
  } catch {
    return null
  }
}

const writeCache = (key: string, days: DayMap): void => {
  try {
    localStorage.setItem(key, JSON.stringify([...days]))
  } catch {
    // Quota or private mode: caching only speeds up the next load.
  }
}

/** Cache the recent window for this place, dropping other places' (~130 KB each). */
const writeRecentCache = (key: string, days: DayMap): void => {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith('hist:v1:recent:') && k !== key)
      .forEach((k) => localStorage.removeItem(k))
  } catch {
    // Can't enumerate storage; just write ours.
  }
  writeCache(key, days)
}

/** Cache a finished month, evicting the oldest-cached months beyond the cap. */
const writeMonthCache = (key: string, days: DayMap): void => {
  try {
    const index = (JSON.parse(localStorage.getItem(MONTH_INDEX_KEY) ?? '[]') as string[]).filter((k) => k !== key)
    index.push(key)
    while (index.length > MAX_CACHED_MONTHS) localStorage.removeItem(index.shift()!)
    localStorage.setItem(MONTH_INDEX_KEY, JSON.stringify(index))
  } catch {
    // A corrupt index only costs us eviction; still try to cache the month.
  }
  writeCache(key, days)
}

interface Store { place: string; days: DayMap; recentReady: boolean }

interface HistoryState { days: DayMap; error: string | null }

/**
 * Hourly history for every day from `from` to `to` (local dates). The last 92 days come
 * from one forecast call (refreshed hourly, cached so a reload paints at once); older
 * months load on demand and, once complete, are cached for good.
 */
export const useHistory = (lat: number, lon: number, from: Date, to: Date): HistoryState => {
  const place = placeKey(lat, lon)
  const [store, setStore] = useState<Store>({ place, days: EMPTY, recentReady: false })
  const [error, setError] = useState<string | null>(null)
  const [retryTick, setRetryTick] = useState(0)
  const requested = useRef(new Set<string>())

  // Merge into the store for this place; a store left over from another place is dropped.
  const merge = (incoming: DayMap, overwrite: boolean, recentReady?: boolean) =>
    setStore((prev) => {
      const base = prev.place === place ? prev.days : EMPTY
      const days = new Map(base)
      incoming.forEach((v, k) => { if (overwrite || !days.has(k)) days.set(k, v) })
      return { place, days, recentReady: recentReady ?? (prev.place === place && prev.recentReady) }
    })
  const mergeRef = useRef(merge)
  const placeRef = useRef(place)
  useEffect(() => { mergeRef.current = merge; placeRef.current = place })

  // Recent window: cache first, then network, then hourly.
  useEffect(() => {
    let cancelled = false
    const cached = readCache(recentCacheKey(place))
    if (cached) Promise.resolve().then(() => { if (!cancelled) mergeRef.current(cached, true) })
    const load = () =>
      fetchRecentHistory(lat, lon)
        .then((days) => {
          if (cancelled) return
          writeRecentCache(recentCacheKey(place), days)
          mergeRef.current(days, true, true)
          setError(null)
        })
        .catch((err: Error) => {
          if (cancelled) return
          // Still let older months load; recent cells stay on cached data (or empty).
          mergeRef.current(EMPTY, false, true)
          setError(err.message)
        })
    load()
    const hourly = setInterval(load, REFRESH_MS)
    // Also reload as soon as the local date rolls over, so the new day isn't blank for up to an hour.
    let day = dayKey(new Date())
    const dayCheck = setInterval(() => {
      if (dayKey(new Date()) !== day) { day = dayKey(new Date()); load() }
    }, DAY_CHECK_MS)
    return () => { cancelled = true; clearInterval(hourly); clearInterval(dayCheck) }
  }, [lat, lon, place])

  const days = store.place === place ? store.days : EMPTY
  const recentReady = store.place === place && store.recentReady
  const fromKey = dayKey(from)
  const toKey = dayKey(to)

  // Older months: only once the recent window has landed, so we never fetch what it covers.
  // Results are kept even if this effect re-runs (it does on every merge); they're only
  // dropped if the place changed while the request was in flight.
  useEffect(() => {
    if (!recentReady) return
    const today = startOfDay(new Date())
    const thisMonth = monthKey(today)
    for (const { y, m } of monthsBetween(new Date(fromKey + 'T00:00'), new Date(toKey + 'T00:00'))) {
      const mk = `${y}-${String(m + 1).padStart(2, '0')}`
      const tag = `${place}|${mk}`
      if (requested.current.has(tag)) continue
      const nDays = new Date(y, m + 1, 0).getDate()
      const gaps = Array.from({ length: nDays }, (_, i) => new Date(y, m, i + 1))
        .some((d) => d < today && !days.has(dayKey(d)))
      if (!gaps) continue
      requested.current.add(tag)
      const cached = mk < thisMonth ? readCache(monthCacheKey(place, mk)) : null
      const load = cached ? Promise.resolve(cached) : fetchMonthHistory(lat, lon, y, m)
      load
        .then((month) => {
          if (!cached && mk < thisMonth && month.size === nDays) writeMonthCache(monthCacheKey(place, mk), month)
          if (placeRef.current === place) mergeRef.current(month, false)
        })
        .catch((err: Error) => {
          requested.current.delete(tag)
          if (placeRef.current !== place) return
          setError(err.message)
          setTimeout(() => setRetryTick((t) => t + 1), RETRY_MS) // an idle wall still recovers
        })
    }
  }, [recentReady, fromKey, toKey, place, lat, lon, days, retryTick])

  return { days, error }
}
