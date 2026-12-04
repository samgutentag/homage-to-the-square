import { useEffect, useState } from 'react'
import { Segmented } from '../components/Segmented'
import { CitySearch } from '../components/CitySearch'
import { MadeWith } from './MadeWith'
import { ViewSwitch } from '../components/ViewSwitch'
import { EARLIEST_MONTH, MAX_DAYS_BACK } from './layout'
import { TIMELAPSE_DAYS } from './time'
import type { CalendarSettings, CalendarTime } from './useCalendarSettings'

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
    blurb: 'Follows the real clock. Every day is shown at this moment\u2019s time of day, so the wall moves through dawn, dusk and night with you.',
  },
  {
    value: 'timelapse',
    label: 'Time-lapse',
    blurb: `Plays the last ${TIMELAPSE_DAYS} days on its own, 30 minutes per day: ${TIMELAPSE_DAYS} days back at midnight, yesterday by 11:30 PM.`,
  },
  {
    value: 'replay',
    label: 'Replay',
    blurb: 'Shows a timeline across the last 92 days. Scrub to any moment, or press play at 1 day per 30 min, 1 min or 10 s.',
  },
]

const btn = 'rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-xs text-white/80 hover:text-white disabled:opacity-30'
const input = 'rounded-md border border-white/15 bg-neutral-800 px-1.5 py-0.5 text-xs text-white [color-scheme:dark]'

const clampInt = (v: string, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number(v)) || min))

export const CalendarSettingsModal = ({ settings, update, shownMonth, currentMonth, onShiftMonth, onClose }: Props) => {
  const [fullscreen, setFullscreen] = useState(() => Boolean(document.fullscreenElement))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('keydown', onKey)
    document.addEventListener('fullscreenchange', onFs)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('fullscreenchange', onFs)
    }
  }, [onClose])

  const toggleFullscreen = () => {
    const req = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
    // Older browsers return undefined rather than a promise.
    Promise.resolve(req).catch(() => { /* the browser refused (e.g. no user gesture); nothing to undo */ })
  }

  const days = Math.min(settings.cols * settings.rows, MAX_DAYS_BACK)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Calendar settings"
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-white/15 bg-neutral-900/95 p-5 text-white shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <ViewSwitch current="calendar" />
          <button type="button" aria-label="Close settings" onClick={onClose} className="rounded-full px-2 text-lg leading-none text-white/50 hover:text-white">×</button>
        </div>

        <div className="mb-4">
          <span className="mb-1.5 block text-sm text-white/60">Location <span className="text-white/35">· {settings.place.name}</span></span>
          <CitySearch onSelect={(place) => update({ place })} />
        </div>

        <div className="mb-4">
          <div role="tablist" aria-label="Time mode" className="grid grid-cols-3 gap-1 rounded-full bg-white/5 p-1">
            {TIME_MODES.map((mode) => {
              const active = settings.time === mode.value
              return (
                <button
                  key={mode.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls="time-mode-blurb"
                  onClick={() => update({ time: mode.value })}
                  className={`rounded-full py-1.5 text-xs leading-none transition-colors ${
                    active ? 'bg-white/90 text-black' : 'text-white/70 hover:text-white'
                  }`}
                >
                  {mode.label}
                </button>
              )
            })}
          </div>
          <p id="time-mode-blurb" role="tabpanel" className="mt-2 min-h-[2.6em] px-1 text-[11px] leading-snug text-white/50">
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
                <input aria-label="Columns" type="number" min={1} max={31} className={`${input} w-12`} value={settings.cols}
                  onChange={(e) => update({ cols: clampInt(e.target.value, 1, 31) })} />
                ×
                <input aria-label="Rows" type="number" min={1} max={12} className={`${input} w-12`} value={settings.rows}
                  onChange={(e) => update({ rows: clampInt(e.target.value, 1, 12) })} />
                <span className="text-white/40">{days} days</span>
              </div>
            </div>
          )}
          <Segmented
            label="Title"
            options={[{ label: 'On', value: true }, { label: 'Off', value: false }]}
            value={settings.showTitle}
            onChange={(showTitle) => update({ showTitle })}
          />
          <Segmented
            label="Dates"
            options={[{ label: 'On', value: true }, { label: 'Off', value: false }]}
            value={settings.showDates}
            onChange={(showDates) => update({ showDates })}
          />
        </div>

        <p className="mt-4 text-[11px] leading-snug text-white/40">
          Each day shows its own weather at the time of day the wall is on. Months before 2018 have
          no fog data. ← → change month{settings.time === 'replay' ? '; Space plays and pauses' : ''}.
        </p>
        <MadeWith className="mt-2" />

        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
          <span />
          <div className="flex gap-2">
            <button type="button" className={btn} onClick={toggleFullscreen}>{fullscreen ? 'Exit full screen' : 'Full screen'}</button>
            <button type="button" className="rounded-md bg-white/90 px-3 py-0.5 text-xs text-black hover:bg-white" onClick={onClose}>Done</button>
          </div>
        </div>
      </div>
    </div>
  )
}
