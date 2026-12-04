import { addDays, hourOfDay, startOfDay } from '../data/dates'

/** In time-lapse, each past day plays for 30 real minutes, so one real day covers 48. */
export const TIMELAPSE_DAYS = 48

/** Replay playback speeds; rate = simulated ms per real ms. */
export const SPEEDS = [
  { label: '1 day / 30 min', rate: 48 },
  { label: '1 day / 1 min', rate: 1440 },
  { label: '1 day / 10 s', rate: 8640 },
]

/** e.g. "Nov 13, 10:52 PM": how the wall labels a simulated moment. */
export const formatMoment = (d: Date | number): string =>
  new Date(d).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

/**
 * The moment the time-lapse is showing for a real moment. Derived from the wall clock
 * alone, so it survives reloads with no saved state: at real midnight it starts `days`
 * days back, then runs `days`× fast, arriving at today's midnight as the real day ends.
 */
export const timelapseNow = (real: Date, days = TIMELAPSE_DAYS): Date => {
  const simDays = (hourOfDay(real) / 24) * days // 0 … days
  const index = Math.floor(simDays)
  const day = addDays(startOfDay(real), index - days)
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, 0, Math.round((simDays - index) * 86400))
}
