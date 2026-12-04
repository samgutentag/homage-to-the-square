import { addDays, dayKey, startOfDay } from './time'

/** Most cells a days-back grid shows: the forecast API's past_days ceiling. */
export const MAX_DAYS_BACK = 92

/** Earliest pickable month: where the hourly archive begins. */
export const EARLIEST_MONTH = '1940-01'

export type CellState = 'past' | 'today' | 'future'

export interface DayCell { key: string; date: Date; state: CellState }

export interface MonthGrid {
  leadingBlanks: number // empty slots before the 1st (Sunday-first week)
  rows: number
  cells: DayCell[]
}

const stateFor = (date: Date, today: Date): CellState => {
  const diff = startOfDay(date).getTime() - startOfDay(today).getTime()
  return diff < 0 ? 'past' : diff === 0 ? 'today' : 'future'
}

/** A Sunday-first month grid (m = 0–11). Days after `today` are 'future' (drawn empty). */
export const monthGrid = (y: number, m: number, today: Date): MonthGrid => {
  const leadingBlanks = new Date(y, m, 1).getDay()
  const nDays = new Date(y, m + 1, 0).getDate()
  const cells = Array.from({ length: nDays }, (_, i) => {
    const date = new Date(y, m, i + 1)
    return { key: dayKey(date), date, state: stateFor(date, today) }
  })
  return { leadingBlanks, rows: Math.ceil((leadingBlanks + nDays) / 7), cells }
}

/** The last cols×rows days (capped), oldest first, ending with `today`. */
export const daysBackGrid = (cols: number, rows: number, today: Date): DayCell[] => {
  const n = Math.min(Math.max(1, cols) * Math.max(1, rows), MAX_DAYS_BACK)
  const end = startOfDay(today)
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(end, i - (n - 1))
    return { key: dayKey(date), date, state: i === n - 1 ? 'today' : 'past' }
  })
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
  const cell = Math.max(4, Math.floor(Math.min(byW, byH)))
  return { cell, gap: Math.round(cell * GAP_RATIO) }
}

/** Every (year, month) a date span touches, oldest first. */
export const monthsBetween = (from: Date, to: Date): { y: number; m: number }[] => {
  const out: { y: number; m: number }[] = []
  let y = from.getFullYear()
  let m = from.getMonth()
  while (y < to.getFullYear() || (y === to.getFullYear() && m <= to.getMonth())) {
    out.push({ y, m })
    m += 1
    if (m === 12) { m = 0; y += 1 }
  }
  return out
}
