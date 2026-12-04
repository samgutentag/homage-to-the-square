/** Local-calendar date helpers shared by the history loader and the calendar wall. */

const pad = (n: number) => String(n).padStart(2, '0')

/** 'YYYY-MM-DD' in local time. */
export const dayKey = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** 'YYYY-MM' in local time. */
export const monthKey = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`

/** Parse a 'YYYY-MM' key; m is 0–11. */
export const parseMonthKey = (mk: string): { y: number; m: number } => {
  const [y, m] = mk.split('-').map(Number)
  return { y, m: m - 1 }
}

export const daysInMonth = (y: number, m: number): number => new Date(y, m + 1, 0).getDate()

export const startOfDay = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate())

/** Calendar-day arithmetic that keeps the time of day across DST changes. */
export const addDays = (d: Date, n: number): Date => {
  const out = new Date(d)
  out.setDate(out.getDate() + n)
  return out
}

/** Fractional local hour of day, 0 ≤ h < 24. */
export const hourOfDay = (d: Date): number => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600

/** Every (year, month) a date span touches, oldest first. */
export const monthsBetween = (from: Date, to: Date): { y: number; m: number }[] => {
  const out: { y: number; m: number }[] = []
  for (let d = new Date(from.getFullYear(), from.getMonth(), 1); d <= to; d.setMonth(d.getMonth() + 1)) {
    out.push({ y: d.getFullYear(), m: d.getMonth() })
  }
  return out
}
