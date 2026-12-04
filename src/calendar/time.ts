/** In time-lapse, each past day plays for 30 real minutes, so one real day covers 48. */
export const TIMELAPSE_DAYS = 48

/** Timeline playback speeds; rate = simulated ms per real ms. */
export const SPEEDS = [
  { label: '1 day / 30 min', rate: 48 },
  { label: '1 day / 1 min', rate: 1440 },
  { label: '1 day / 10 s', rate: 8640 },
]

const pad = (n: number) => String(n).padStart(2, '0')

/** Local calendar key, 'YYYY-MM-DD'. */
export const dayKey = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Local month key, 'YYYY-MM'. */
export const monthKey = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`

export const startOfDay = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate())

export const addDays = (d: Date, n: number): Date =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds())

/** Fractional local hour of day, 0 ≤ h < 24. */
export const hourOfDay = (d: Date): number => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600

/**
 * The moment the time-lapse is showing for a real moment. Derived from the wall clock
 * alone, so it survives reloads with no saved state: at real midnight it starts `days`
 * days back, then runs `days`× fast, arriving at today's midnight as the real day ends.
 */
export const timelapseNow = (real: Date, days = TIMELAPSE_DAYS): Date => {
  const midnight = startOfDay(real)
  const dayFraction = hourOfDay(real) / 24
  const simDayIndex = Math.floor(dayFraction * days) // 0 … days-1
  const simHour = (dayFraction * days - simDayIndex) * 24
  const simDay = addDays(midnight, simDayIndex - days)
  return new Date(simDay.getFullYear(), simDay.getMonth(), simDay.getDate(), 0, 0, Math.round(simHour * 3600))
}
