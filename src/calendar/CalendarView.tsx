import { useCallback, useEffect, useMemo, useState } from 'react'
import { Painting } from '../components/Painting'
import { dayKey, monthKey, parseMonthKey, startOfDay } from '../data/dates'
import { useClimateRange } from '../hooks/useClimateRange'
import { useHistory } from '../hooks/useHistory'
import { useIdleCursor } from '../hooks/useIdleCursor'
import { useViewport } from '../hooks/useViewport'
import { DARK_BG } from '../theme'
import { CalendarSettingsModal } from './CalendarSettingsModal'
import { MadeWith } from './MadeWith'
import { PlaybackBar } from './PlaybackBar'
import { daysBackGrid, EARLIEST_MONTH, fitCells, monthGrid, type DayCell } from './layout'
import { paintDay } from './paint'
import { formatMoment } from './time'
import { useCalendarSettings } from './useCalendarSettings'
import { useSimClock } from './useSimClock'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const BAR_H = 64

type Art = ReturnType<typeof paintDay>

interface TileProps { day: DayCell; art: Art | undefined; size: number; gap: number; showDate: boolean; animate: boolean }

const DayTile = ({ day, art, size, gap, showDate, animate }: TileProps) => (
  <div className="relative" style={{ width: size, height: size }}>
    {art ? (
      <div className="h-full w-full" style={{ containerType: 'size' }}>
        <Painting composition={art.composition} palette={art.palette} animate={animate} />
      </div>
    ) : day.state === 'future' ? (
      // Not yet happened: a faint tile, a step up from the wall, so the month's shape reads.
      <div className="h-full w-full border border-white/[0.14] bg-white/[0.035]" />
    ) : (
      // Past, but no data (still loading or unavailable).
      <div className="h-full w-full border border-white/[0.07]" />
    )}
    {showDate && (
      <span className="pointer-events-none absolute left-[5%] top-[4%] text-white/60 mix-blend-difference" style={{ fontSize: size * 0.09 }}>
        {day.date.getDate()}
      </span>
    )}
    {day.state === 'today' && <span className="absolute inset-x-0 h-0.5 bg-white/50" style={{ bottom: -gap * 0.55 }} />}
  </div>
)

/** Full-screen wall of paintings, one per day, each replaying its weather at the wall's time of day. */
export const CalendarView = () => {
  const { settings, update } = useCalendarSettings()
  const { layout, time, place, showTitle, showDates } = settings
  const replay = time === 'replay'
  const clock = useSimClock(time)
  const { sim, real } = clock
  const [modalOpen, setModalOpen] = useState(false)
  const viewport = useViewport()
  const idle = useIdleCursor()

  const currentMonth = monthKey(real)
  const shownMonth = settings.month ?? monthKey(sim)
  const { y: shownY, m: shownM } = parseMonthKey(shownMonth)

  // ---- grid ----
  // Rebuilt only when the simulated day changes, so the paintings below stay memoized.
  const simDay = dayKey(sim)
  const { cols, rows } = settings
  const grid = useMemo(() => {
    const today = new Date(`${simDay}T00:00`)
    return layout === 'month' ? monthGrid(shownY, shownM, today) : daysBackGrid(cols, rows, today)
  }, [layout, shownY, shownM, cols, rows, simDay])
  const { cells } = grid
  const weekdays = grid.weekdays && showDates
  const reserved = (showTitle ? 40 : 0) + (replay ? BAR_H : 0)
  const { cell, gap } = fitCells(viewport.w * 0.92, viewport.h * 0.9 - reserved, grid.cols, grid.rows, weekdays ? 1 : 0)

  // ---- data ----
  // Only the days on screen, and never past the (simulated) present.
  const simToday = startOfDay(sim)
  const lastCell = cells[cells.length - 1].date
  const history = useHistory(place.lat, place.lon, cells[0].date, lastCell < simToday ? lastCell : simToday, real)
  const range = useClimateRange(place.lat, place.lon)?.annual

  const arts = useMemo(() => {
    const out = new Map<string, Art>()
    for (const c of cells) {
      const hours = c.state === 'future' ? undefined : history.days.get(c.key)
      if (hours) out.set(c.key, paintDay(hours, c.date, sim, place.lat, place.lon, range))
    }
    return out
  }, [cells, history.days, sim, place.lat, place.lon, range])

  // ---- month navigation ----
  const shiftMonth = useCallback((delta: number) => {
    const next = monthKey(new Date(shownY, shownM + delta, 1))
    if (next > currentMonth || next < EARLIEST_MONTH) return
    update({ month: next === currentMonth ? null : next })
  }, [shownY, shownM, currentMonth, update])

  // ---- keyboard ----
  const { togglePlay } = clock
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (modalOpen) return
      // Focused controls handle their own keys (Space on a button already clicks it).
      if ((e.target as Element | null)?.closest?.('button,a,input,select,textarea,[contenteditable]')) return
      if (layout === 'month' && e.key === 'ArrowLeft') shiftMonth(-1)
      if (layout === 'month' && e.key === 'ArrowRight') shiftMonth(1)
      if (replay && e.key === ' ') { e.preventDefault(); togglePlay() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modalOpen, layout, replay, shiftMonth, togglePlay])

  // ---- title ----
  const heading = layout === 'month'
    ? `${MONTHS[shownM]} ${shownY}`
    : `${cells.length} days to ${lastCell.toLocaleDateString([], { month: 'short', day: 'numeric' })}`
  const clockNote = time !== 'live' ? ` · ${formatMoment(sim)}` : ''

  return (
    <>
      <div
        className={`fixed inset-0 flex flex-col items-center justify-center text-white/55 ${idle && !modalOpen ? 'cursor-none' : 'cursor-pointer'}`}
        style={{ backgroundColor: DARK_BG, paddingBottom: replay ? BAR_H : 0 }}
        onClick={() => setModalOpen(true)}
      >
        {showTitle && (
          <div className="mb-[1.6vmin] text-[1.6vmin] italic tracking-wide">
            {heading}, {place.name.split(',')[0]}{clockNote}
          </div>
        )}
        <div className="grid" style={{ gridTemplateColumns: `repeat(${grid.cols}, ${cell}px)`, gap }}>
          {weekdays && WEEKDAYS.map((d, i) => (
            <div key={`dow-${i}`} className="self-end text-center opacity-60" style={{ fontSize: cell * 0.1 }}>{d}</div>
          ))}
          {Array.from({ length: grid.leadingBlanks }, (_, i) => <div key={`blank-${i}`} />)}
          {cells.map((c) => (
            <DayTile key={c.key} day={c} art={arts.get(c.key)} size={cell} gap={gap} showDate={showDates} animate={!clock.playing} />
          ))}
        </div>

        <MadeWith
          className={`fixed bottom-3 right-4 transition-opacity duration-700 ${idle || modalOpen ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
        />

        {history.error && history.days.size === 0 && (
          <p className="fixed bottom-4 left-4 text-xs text-red-300/80">Couldn’t load weather history: {history.error}</p>
        )}

        {replay && (
          <PlaybackBar
            min={clock.min}
            max={clock.max}
            value={sim.getTime()}
            atNow={clock.atNow}
            playing={clock.playing}
            speed={clock.speed}
            onScrub={clock.scrub}
            onTogglePlay={togglePlay}
            onSpeed={clock.setSpeed}
            onLive={() => update({ time: 'live' })}
          />
        )}
      </div>

      {modalOpen && (
        <CalendarSettingsModal
          settings={settings}
          update={update}
          shownMonth={shownMonth}
          currentMonth={currentMonth}
          onShiftMonth={shiftMonth}
          onClose={() => setModalOpen(false)}
        />
      )}
    </>
  )
}
