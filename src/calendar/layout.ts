import { addDays, dayKey, daysInMonth, startOfDay } from '../data/dates'
import { RECENT_DAYS } from '../data/history'

/** Earliest pickable month: where the hourly archive begins. */
export const EARLIEST_MONTH = '1940-01'

export interface DayCell { key: string; date: Date; state: 'past' | 'today' | 'future' }

/** What the wall draws, in the same shape for both layouts. */
export interface Grid {
  cells: DayCell[]
  cols: number
  rows: number
  leadingBlanks: number // empty slots before the first cell
  weekdays: boolean // month grids get a weekday header row
}

const stateFor = (date: Date, today: Date): DayCell['state'] => {
  const diff = date.getTime() - startOfDay(today).getTime()
  return diff < 0 ? 'past' : diff === 0 ? 'today' : 'future'
}

const cell = (date: Date, today: Date): DayCell => ({ key: dayKey(date), date, state: stateFor(date, today) })

/** A Sunday-first month (m = 0–11). Days after `today` are 'future' (drawn empty). */
export const monthGrid = (y: number, m: number, today: Date): Grid => {
  const leadingBlanks = new Date(y, m, 1).getDay()
  const n = daysInMonth(y, m)
  const cells = Array.from({ length: n }, (_, i) => cell(new Date(y, m, i + 1), today))
  return { cells, cols: 7, rows: Math.ceil((leadingBlanks + n) / 7), leadingBlanks, weekdays: true }
}

/** The last cols×rows days (capped at the recent window), oldest first, ending with `today`. */
export const daysBackGrid = (cols: number, rows: number, today: Date): Grid => {
  const n = Math.min(cols * rows, RECENT_DAYS)
  const end = startOfDay(today)
  const cells = Array.from({ length: n }, (_, i) => cell(addDays(end, i - (n - 1)), today))
  const c = Math.min(cols, n)
  return { cells, cols: c, rows: Math.ceil(n / c), leadingBlanks: 0, weekdays: false }
}

const GAP_RATIO = 0.12

/** Largest square cell (and its gap) that fits cols×rows inside width×height. */
export const fitCells = (
  width: number,
  height: number,
  cols: number,
  rows: number,
  headerRows = 0, // a weekday header row is ~0.35 of a cell tall
): { cell: number; gap: number } => {
  const byW = width / (cols + (cols - 1) * GAP_RATIO)
  const byH = height / (rows + headerRows * 0.35 + (rows - 1) * GAP_RATIO)
  const size = Math.max(4, Math.floor(Math.min(byW, byH)))
  return { cell: size, gap: Math.round(size * GAP_RATIO) }
}
