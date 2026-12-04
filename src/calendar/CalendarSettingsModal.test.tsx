import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { useState } from 'react'
import { CalendarSettingsModal } from './CalendarSettingsModal'
import { CALENDAR_DEFAULTS, parseSettings, useCalendarSettings, type CalendarSettings } from './useCalendarSettings'

const Harness = () => {
  const [settings, setSettings] = useState<CalendarSettings>(CALENDAR_DEFAULTS)
  return (
    <CalendarSettingsModal
      settings={settings}
      update={(patch) => setSettings((s) => ({ ...s, ...patch }))}
      shownMonth="2026-12"
      currentMonth="2026-12"
      onShiftMonth={vi.fn()}
      onClose={vi.fn()}
    />
  )
}

beforeEach(() => localStorage.clear())

describe('CalendarSettingsModal time modes', () => {
  it('shows one blurb per mode and swaps it with the selected tab', () => {
    render(<Harness />)
    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((t) => t.textContent)).toEqual(['Live', 'Time-lapse', 'Replay'])
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Follows the real clock')

    fireEvent.click(tabs[1])
    expect(screen.getByRole('tabpanel')).toHaveTextContent('30 minutes per day')

    fireEvent.click(tabs[2])
    expect(screen.getByRole('tabpanel')).toHaveTextContent('timeline across the last 92 days')
    expect(screen.getAllByRole('tab')[2]).toHaveAttribute('aria-selected', 'true')
  })
})

describe('useCalendarSettings', () => {
  it('turns the old slider switch into Replay mode', () => {
    localStorage.setItem('calendar:v1', JSON.stringify({ playback: true }))
    const { result } = renderHook(() => useCalendarSettings())
    expect(result.current.settings.time).toBe('replay')
    expect('playback' in result.current.settings).toBe(false)
  })

  it('keeps an explicitly saved mode over the old switch', () => {
    localStorage.setItem('calendar:v1', JSON.stringify({ playback: true, time: 'timelapse' }))
    const { result } = renderHook(() => useCalendarSettings())
    expect(result.current.settings.time).toBe('timelapse')
  })

  it('falls back per field on bad saved values', () => {
    const s = parseSettings({ layout: 'back', cols: 'abc', rows: 0, time: 'nope', place: { name: 'x' }, month: '2019-3', showDates: true })
    expect(s).toEqual({ ...CALENDAR_DEFAULTS, layout: 'back', showDates: true })
  })

  it('persists changes', () => {
    const { result } = renderHook(() => useCalendarSettings())
    act(() => result.current.update({ time: 'replay' }))
    expect(JSON.parse(localStorage.getItem('calendar:v1')!).time).toBe('replay')
  })
})
