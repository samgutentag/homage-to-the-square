import { useCallback, useEffect, useState } from 'react'
import type { ResolvedPlace } from '../engine/types'
import { DEFAULT_PLACE } from '../hooks/usePlace'

export type CalendarLayout = 'month' | 'back'
/** live: the real clock. timelapse: the last 48 days, 30 min each. replay: scrub/play with the slider. */
export type CalendarTime = 'live' | 'timelapse' | 'replay'

export interface CalendarSettings {
  layout: CalendarLayout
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

const load = (): CalendarSettings => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return CALENDAR_DEFAULTS
    // `playback` was the old separate slider switch; the slider is now the Replay mode.
    const { playback, ...saved } = JSON.parse(raw) as Partial<CalendarSettings> & { playback?: boolean }
    return { ...CALENDAR_DEFAULTS, ...saved, ...(playback && !saved.time ? { time: 'replay' as const } : {}) }
  } catch {
    return CALENDAR_DEFAULTS
  }
}

/** Calendar-wall preferences, persisted so the wall comes back the same after a reload. */
export const useCalendarSettings = () => {
  const [settings, setSettings] = useState<CalendarSettings>(load)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    } catch {
      // Private mode / quota: persistence is best-effort.
    }
  }, [settings])

  const update = useCallback((patch: Partial<CalendarSettings>) => setSettings((s) => ({ ...s, ...patch })), [])
  return { settings, update }
}
