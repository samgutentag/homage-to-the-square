import { useCallback, useEffect, useState } from 'react'
import type { ResolvedPlace } from '../engine/types'
import { DEFAULT_PLACE } from '../hooks/usePlace'

export type CalendarLayout = 'month' | 'back'
export type CalendarTime = 'live' | 'timelapse'

export interface CalendarSettings {
  layout: CalendarLayout
  month: string | null // 'YYYY-MM'; null follows the current month (rolls over on the 1st)
  cols: number
  rows: number
  time: CalendarTime
  place: ResolvedPlace
  showTitle: boolean
  showDates: boolean
  playback: boolean // the timeline slider, for testing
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
  playback: false,
}

const STORAGE_KEY = 'calendar:v1'

const load = (): CalendarSettings => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? { ...CALENDAR_DEFAULTS, ...(JSON.parse(raw) as Partial<CalendarSettings>) } : CALENDAR_DEFAULTS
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
