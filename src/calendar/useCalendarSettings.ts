import { useCallback, useEffect, useState } from 'react'
import type { ResolvedPlace } from '../engine/types'
import { DEFAULT_PLACE } from '../hooks/usePlace'
import { readJSON, writeJSON } from '../data/storage'

/** live: the real clock. timelapse: the last 48 days, 30 min each. replay: scrub/play with the slider. */
export type CalendarTime = 'live' | 'timelapse' | 'replay'

export interface CalendarSettings {
  layout: 'month' | 'back'
  month: string | null // 'YYYY-MM'; null follows the current month (rolls over on the 1st)
  cols: number
  rows: number
  time: CalendarTime
  place: ResolvedPlace
  showTitle: boolean
  showDates: boolean
}

export const CALENDAR_DEFAULTS: CalendarSettings = {
  layout: 'month',
  month: null,
  cols: 7,
  rows: 5,
  time: 'live',
  place: DEFAULT_PLACE,
  showTitle: false,
  showDates: false,
}

const STORAGE_KEY = 'calendar:v1'
export const MAX_COLS = 31
export const MAX_ROWS = 12

const oneOf = <T extends string>(v: unknown, options: readonly T[], fallback: T): T =>
  options.includes(v as T) ? (v as T) : fallback
const intIn = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : fallback
const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback)
const isPlace = (v: unknown): v is ResolvedPlace => {
  const p = v as ResolvedPlace | null
  return !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && typeof p.name === 'string'
}

/** Read saved settings field by field, so a stale or hand-edited value can't break the wall. */
export const parseSettings = (raw: unknown): CalendarSettings => {
  const s = (raw ?? {}) as Record<string, unknown>
  const d = CALENDAR_DEFAULTS
  // `playback` was the old separate slider switch; the slider is now the Replay mode.
  const time = s.time === undefined && s.playback === true ? 'replay' : oneOf(s.time, ['live', 'timelapse', 'replay'], d.time)
  return {
    layout: oneOf(s.layout, ['month', 'back'], d.layout),
    month: typeof s.month === 'string' && /^\d{4}-\d{2}$/.test(s.month) ? s.month : null,
    cols: intIn(s.cols, 1, MAX_COLS, d.cols),
    rows: intIn(s.rows, 1, MAX_ROWS, d.rows),
    time,
    place: isPlace(s.place) ? s.place : d.place,
    showTitle: bool(s.showTitle, d.showTitle),
    showDates: bool(s.showDates, d.showDates),
  }
}

/** Calendar-wall preferences, persisted so the wall comes back the same after a reload. */
export const useCalendarSettings = () => {
  const [settings, setSettings] = useState(() => parseSettings(readJSON(STORAGE_KEY)))
  useEffect(() => writeJSON(STORAGE_KEY, settings), [settings])

  const update = useCallback((patch: Partial<CalendarSettings>) => setSettings((s) => ({ ...s, ...patch })), [])
  return { settings, update }
}
