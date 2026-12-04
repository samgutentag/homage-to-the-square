import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Painting } from '../components/Painting'
import { useClock } from '../hooks/useClock'
import { useClimateRange } from '../hooks/useClimateRange'
import { useHistory } from '../hooks/useHistory'
import { CalendarSettingsModal } from './CalendarSettingsModal'
import { MadeWith } from './MadeWith'
import { PlaybackBar } from './PlaybackBar'
import { daysBackGrid, EARLIEST_MONTH, fitCells, monthGrid, type DayCell } from './layout'
import { paintDay } from './paint'
import { addDays, monthKey, SPEEDS, startOfDay, timelapseNow } from './time'
import { useCalendarSettings } from './useCalendarSettings'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const PLAYBACK_DAYS = 92
const TICK_MS = 100

const useViewport = () => {
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  useEffect(() => {
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return size
}

/** Hide the cursor after a few still seconds so the wall stays clean. */
const useIdleCursor = (ms = 3000) => {
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    let id = window.setTimeout(() => setIdle(true), ms)
    const wake = () => { setIdle(false); clearTimeout(id); id = window.setTimeout(() => setIdle(true), ms) }
    window.addEventListener('mousemove', wake)
    return () => { clearTimeout(id); window.removeEventListener('mousemove', wake) }
  }, [ms])
  return idle
}

const parseMonth = (mk: string) => { const [y, m] = mk.split('-').map(Number); return { y, m: m - 1 } }

/** Full-screen wall of paintings, one per day, each replaying its weather at the current time of day. */
export const CalendarView = () => {
  const { settings, update } = useCalendarSettings()
  const { layout, time, place, showTitle, showDates } = settings
  const playback = time === 'replay'
  const [modalOpen, setModalOpen] = useState(false)
  const [override, setOverride] = useState<number | null>(null) // Replay position (epoch ms); null = now
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const real = useClock(time === 'timelapse' ? 5000 : 30000)
  const viewport = useViewport()
  const idle = useIdleCursor()

  const sim = useMemo(
    () => (time === 'replay' && override != null ? new Date(override) : time === 'timelapse' ? timelapseNow(real) : real),
    [override, time, real],
  )
  const simToday = startOfDay(sim)
  const currentMonth = monthKey(real)
  const shownMonth = settings.month ?? monthKey(sim)

  // ---- grid ----
  const month = layout === 'month' ? monthGrid(parseMonth(shownMonth).y, parseMonth(shownMonth).m, sim) : null
  const cells: DayCell[] = month ? month.cells : daysBackGrid(settings.cols, settings.rows, sim)
  const cols = layout === 'month' ? 7 : Math.min(settings.cols, cells.length)
  const rows = month ? month.rows : Math.ceil(cells.length / cols)
  const reserved = (showTitle ? 40 : 0) + (playback ? 64 : 0)
  const { cell, gap } = fitCells(viewport.w * 0.92, viewport.h * 0.9 - reserved, cols, rows, month && showDates ? 1 : 0)

  // ---- data ----
  // Only the days on screen, and never past the (simulated) present.
  const lastCell = cells[cells.length - 1].date
  const history = useHistory(place.lat, place.lon, cells[0].date, lastCell < simToday ? lastCell : simToday)
  const range = useClimateRange(place.lat, place.lon)?.annual

  // ---- month navigation ----
  const shiftMonth = useCallback((delta: number) => {
    const { y, m } = parseMonth(shownMonth)
    const next = monthKey(new Date(y, m + delta, 1))
    if (next > currentMonth || next < EARLIEST_MONTH) return
    update({ month: next === currentMonth ? null : next })
  }, [shownMonth, currentMonth, update])

  // ---- playback ----
  const playbackMax = real.getTime()
  const playbackMin = addDays(startOfDay(real), -PLAYBACK_DAYS).getTime()
  // Play from the present has nowhere to go, so it starts from the timeline's beginning.
  const togglePlay = useCallback(() => {
    if (!playing && (override == null || override >= Date.now() - 60 * 1000)) setOverride(playbackMin)
    setPlaying((p) => !p)
  }, [playing, override, playbackMin])
  // Leaving Replay resets it, so coming back starts paused at the current moment.
  const resetReplay = () => { setPlaying(false); setOverride(null) }

  const overrideRef = useRef(override)
  useEffect(() => { overrideRef.current = override })
  useEffect(() => {
    if (!playing) return
    const rate = SPEEDS[speed].rate
    const id = setInterval(() => {
      const now = Date.now()
      const next = (overrideRef.current ?? now) + TICK_MS * rate
      if (next >= now) { setPlaying(false); setOverride(now) } else setOverride(next)
    }, TICK_MS)
    return () => clearInterval(id)
  }, [playing, speed])

  // ---- keyboard ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (modalOpen) return
      const tag = (e.target as HTMLElement | null)?.tagName
      // Focused controls handle their own keys (Space on a button already clicks it).
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A') return
      if (layout === 'month' && e.key === 'ArrowLeft') shiftMonth(-1)
      if (layout === 'month' && e.key === 'ArrowRight') shiftMonth(1)
      if (playback && e.key === ' ') { e.preventDefault(); togglePlay() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modalOpen, layout, playback, shiftMonth, togglePlay])

  // ---- title ----
  const { y: shownY, m: shownM } = parseMonth(shownMonth)
  const placeShort = place.name.split(',')[0]
  const heading = month
    ? `${MONTHS[shownM]} ${shownY}`
    : `${cells.length} days to ${cells[cells.length - 1].date.toLocaleDateString([], { month: 'short', day: 'numeric' })}`
  const clockNote = time !== 'live'
    ? ` · ${sim.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`
    : ''

  const renderCell = (c: DayCell) => {
    const hours = c.state === 'future' ? undefined : history.days.get(c.key)
    const art = hours ? paintDay(hours, c.date, sim, place.lat, place.lon, range) : null
    return (
      <div key={c.key} className="relative" style={{ width: cell, height: cell }}>
        {art ? (
          <div className="h-full w-full" style={{ containerType: 'size' }}>
            <Painting composition={art.composition} palette={art.palette} />
          </div>
        ) : c.state === 'future' ? (
          // Not yet happened: a faint tile, a step up from the wall, so the month's shape reads.
          <div className="h-full w-full border border-white/[0.14] bg-white/[0.035]" />
        ) : (
          // Past, but no data (still loading or unavailable).
          <div className="h-full w-full border border-white/[0.07]" />
        )}
        {showDates && (
          <span className="pointer-events-none absolute left-[5%] top-[4%] text-white/60 mix-blend-difference" style={{ fontSize: cell * 0.09 }}>
            {c.date.getDate()}
          </span>
        )}
        {c.state === 'today' && (
          <span className="absolute inset-x-0 h-0.5 bg-white/50" style={{ bottom: -gap * 0.55 }} />
        )}
      </div>
    )
  }

  return (
    <>
    <div
      className={`fixed inset-0 flex flex-col items-center justify-center bg-[#0d0d0d] text-white/55 ${idle && !modalOpen ? 'cursor-none' : 'cursor-pointer'}`}
      style={{ paddingBottom: playback ? 64 : 0 }}
      onClick={() => setModalOpen(true)}
    >
      {showTitle && (
        <div className="mb-[1.6vmin] text-[1.6vmin] italic tracking-wide">
          {heading}, {placeShort}{clockNote}
        </div>
      )}
      <div className="grid" style={{ gridTemplateColumns: `repeat(${cols}, ${cell}px)`, gap }}>
        {month && showDates && WEEKDAYS.map((d, i) => (
          <div key={`dow-${i}`} className="self-end text-center opacity-60" style={{ fontSize: cell * 0.1 }}>{d}</div>
        ))}
        {month && Array.from({ length: month.leadingBlanks }, (_, i) => <div key={`blank-${i}`} />)}
        {cells.map(renderCell)}
      </div>

      <MadeWith
        className={`fixed bottom-3 right-4 transition-opacity duration-700 ${idle || modalOpen ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
      />

      {history.error && history.days.size === 0 && (
        <p className="fixed bottom-4 left-4 text-xs text-red-300/80">Couldn’t load weather history: {history.error}</p>
      )}

      {playback && (
        <PlaybackBar
          min={playbackMin}
          max={playbackMax}
          value={sim.getTime()}
          atNow={override == null}
          playing={playing}
          speed={speed}
          onScrub={(ms) => { setPlaying(false); setOverride(ms) }}
          onTogglePlay={togglePlay}
          onSpeed={setSpeed}
          onLive={() => { resetReplay(); update({ time: 'live' }) }}
        />
      )}
    </div>

      {modalOpen && (
        <CalendarSettingsModal
          settings={settings}
          update={(patch) => { if (patch.time && patch.time !== 'replay') resetReplay(); update(patch) }}
          shownMonth={shownMonth}
          currentMonth={currentMonth}
          onShiftMonth={shiftMonth}
          onClose={() => setModalOpen(false)}
        />
      )}
    </>
  )
}
