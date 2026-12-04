import { useEffect, useState } from 'react'
import { clamp } from '../engine/color'
import { RECENT_DAYS } from '../data/history'
import { CitySearch } from '../components/CitySearch'
import { Modal } from '../components/Modal'
import { Segmented, SegmentedControl } from '../components/Segmented'
import { ViewSwitch } from '../components/ViewSwitch'
import { MadeWith } from './MadeWith'
import { EARLIEST_MONTH } from './layout'
import { TIMELAPSE_DAYS } from './time'
import { MAX_COLS, MAX_ROWS, type CalendarSettings, type CalendarTime } from './useCalendarSettings'

interface Props {
  settings: CalendarSettings
  update: (patch: Partial<CalendarSettings>) => void
  shownMonth: string // 'YYYY-MM' currently on screen
  currentMonth: string // the real current month, the latest pickable
  onShiftMonth: (delta: number) => void
  onClose: () => void
}

const TIME_MODES: { value: CalendarTime; label: string; blurb: string }[] = [
  {
    value: 'live',
    label: 'Live',
    blurb: 'Follows the real clock. Every day is shown at this moment’s time of day, so the wall moves through dawn, dusk and night with you.',
  },
  {
    value: 'timelapse',
    label: 'Time-lapse',
    blurb: `Plays the last ${TIMELAPSE_DAYS} days on its own, 30 minutes per day: ${TIMELAPSE_DAYS} days back at midnight, yesterday by 11:30 PM.`,
  },
  {
    value: 'replay',
    label: 'Replay',
    blurb: `Shows a timeline across the last ${RECENT_DAYS} days. Scrub to any moment, or press play at 1 day per 30 min, 1 min or 10 s.`,
  },
]

const ON_OFF = [{ label: 'On', value: true }, { label: 'Off', value: false }]

const btn = 'rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-xs text-white/80 hover:text-white disabled:opacity-30'
const input = 'rounded-md border border-white/15 bg-neutral-800 px-1.5 py-0.5 text-xs text-white [color-scheme:dark]'

const clampInt = (v: string, max: number) => clamp(Math.round(Number(v)) || 1, 1, max)

export const CalendarSettingsModal = ({ settings, update, shownMonth, currentMonth, onShiftMonth, onClose }: Props) => {
  const [fullscreen, setFullscreen] = useState(() => Boolean(document.fullscreenElement))

  useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  const toggleFullscreen = () => {
    const req = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
    // Older browsers return undefined rather than a promise.
    Promise.resolve(req).catch(() => { /* the browser refused (e.g. no user gesture); nothing to undo */ })
  }

  return (
    <Modal label="Calendar settings" header={<ViewSwitch current="calendar" />} onClose={onClose} width="w-[min(24rem,calc(100vw-2rem))]">
      <div className="mb-4">
        <span className="mb-1.5 block text-sm text-white/60">Location <span className="text-white/35">· {settings.place.name}</span></span>
        <CitySearch onSelect={(place) => update({ place })} />
      </div>

      <div className="mb-4">
        <SegmentedControl
          tabs
          className="grid grid-cols-3"
          options={TIME_MODES}
          value={settings.time}
          onChange={(time) => update({ time })}
        />
        <p role="tabpanel" className="mt-2 min-h-[2.6em] px-1 text-[11px] leading-snug text-white/50">
          {TIME_MODES.find((m) => m.value === settings.time)?.blurb}
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <Segmented
          label="Layout"
          options={[{ label: 'Month', value: 'month' as const }, { label: 'Days back', value: 'back' as const }]}
          value={settings.layout}
          onChange={(layout) => update({ layout })}
        />
        {settings.layout === 'month' ? (
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm text-white/60">Month</span>
            <div className="flex items-center gap-1.5">
              <button type="button" aria-label="Previous month" className={btn} disabled={shownMonth <= EARLIEST_MONTH} onClick={() => onShiftMonth(-1)}>‹</button>
              <input
                type="month"
                aria-label="Month"
                className={input}
                value={shownMonth}
                min={EARLIEST_MONTH}
                max={currentMonth}
                onChange={(e) => {
                  const v = e.target.value
                  if (v) update({ month: v >= currentMonth ? null : v < EARLIEST_MONTH ? EARLIEST_MONTH : v })
                }}
              />
              <button type="button" aria-label="Next month" className={btn} disabled={shownMonth >= currentMonth} onClick={() => onShiftMonth(1)}>›</button>
              <button type="button" className={btn} disabled={settings.month === null} onClick={() => update({ month: null })}>Now</button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm text-white/60">Grid</span>
            <div className="flex items-center gap-1.5 text-xs text-white/60">
              <input aria-label="Columns" type="number" min={1} max={MAX_COLS} className={`${input} w-12`} value={settings.cols}
                onChange={(e) => update({ cols: clampInt(e.target.value, MAX_COLS) })} />
              ×
              <input aria-label="Rows" type="number" min={1} max={MAX_ROWS} className={`${input} w-12`} value={settings.rows}
                onChange={(e) => update({ rows: clampInt(e.target.value, MAX_ROWS) })} />
              <span className="text-white/40">{Math.min(settings.cols * settings.rows, RECENT_DAYS)} days</span>
            </div>
          </div>
        )}
        <Segmented label="Title" options={ON_OFF} value={settings.showTitle} onChange={(showTitle) => update({ showTitle })} />
        <Segmented label="Dates" options={ON_OFF} value={settings.showDates} onChange={(showDates) => update({ showDates })} />
      </div>

      <p className="mt-4 text-[11px] leading-snug text-white/40">
        Each day shows its own weather at the time of day the wall is on. Months before 2018 have
        no fog data. ← → change month{settings.time === 'replay' ? '; Space plays and pauses' : ''}.
      </p>
      <MadeWith className="mt-2" />

      <div className="mt-4 flex justify-end gap-2 border-t border-white/10 pt-3">
        <button type="button" className={btn} onClick={toggleFullscreen}>{fullscreen ? 'Exit full screen' : 'Full screen'}</button>
        <button type="button" className="rounded-md bg-white/90 px-3 py-0.5 text-xs text-black hover:bg-white" onClick={onClose}>Done</button>
      </div>
    </Modal>
  )
}
