import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { RECENT_DAYS } from '../data/history'
import { addDays, startOfDay } from '../data/dates'
import { useClock } from '../hooks/useClock'
import { SPEEDS, timelapseNow } from './time'
import type { CalendarTime } from './useCalendarSettings'

/**
 * The moment the wall shows, for each time mode. Live is the real clock; Time-lapse is
 * derived from it; Replay holds a scrubbed position (null = now) and can play forward
 * from it. Leaving Replay resets it, so coming back starts paused at the present.
 */
export const useSimClock = (mode: CalendarTime) => {
  const real = useClock(mode === 'timelapse' ? 5000 : 30000)
  const [override, setOverride] = useState<number | null>(null) // epoch ms
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1) // index into SPEEDS

  const [prevMode, setPrevMode] = useState(mode)
  if (mode !== prevMode) {
    setPrevMode(mode)
    setOverride(null)
    setPlaying(false)
  }

  const max = real.getTime()
  const min = addDays(startOfDay(real), -RECENT_DAYS).getTime()

  const overrideRef = useRef(override)
  useEffect(() => { overrideRef.current = override })

  // Position = anchor + elapsed × rate, so slow ticks never drift. Fast speeds tick often
  // enough to look smooth; slow ones only as often as the picture can visibly change.
  useEffect(() => {
    if (!playing) return
    const rate = SPEEDS[speed].rate
    const startReal = Date.now()
    const startSim = overrideRef.current ?? startReal
    const id = setInterval(() => {
      const now = Date.now()
      const next = startSim + (now - startReal) * rate
      if (next >= now) { setPlaying(false); setOverride(now) } else setOverride(next)
    }, Math.max(100, 60000 / rate))
    return () => clearInterval(id)
  }, [playing, speed])

  // Play from the present has nowhere to go, so it starts from the timeline's beginning.
  const togglePlay = useCallback(() => {
    if (!playing && (override == null || override >= Date.now() - 60 * 1000)) setOverride(min)
    setPlaying((p) => !p)
  }, [playing, override, min])

  const scrub = useCallback((ms: number) => { setPlaying(false); setOverride(ms) }, [])

  const sim = useMemo(
    () => (mode === 'replay' && override != null ? new Date(override) : mode === 'timelapse' ? timelapseNow(real) : real),
    [mode, override, real],
  )

  return { sim, real, min, max, atNow: override == null, playing, speed, setSpeed, togglePlay, scrub }
}
