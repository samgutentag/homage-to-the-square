import type { Composition, OklchColor, TempRange, Weather } from '../engine/types'
import type { DayHours } from '../data/history'
import { sampleDay } from '../data/history'
import { deriveEnvironment } from '../engine/environment'
import { buildPalette } from '../engine/palette'
import { buildComposition } from '../engine/composition'
import { elevationFor, moonIlluminationFor } from '../engine/sun'
import { hourOfDay } from './time'

export interface DayArt { composition: Composition; palette: OklchColor[] }

/**
 * Paint a past day as it looked at the time of day in `at` (replay). The sun and moon
 * are computed for that day at that time, so every cell darkens together at dusk.
 */
export const paintDay = (
  hours: DayHours,
  day: Date,
  at: Date,
  lat: number,
  lon: number,
  range: TempRange | undefined,
): DayArt => {
  const w = sampleDay(hours, hourOfDay(at))
  const moment = new Date(day.getFullYear(), day.getMonth(), day.getDate(), at.getHours(), at.getMinutes(), at.getSeconds())
  const sunElevationDeg = elevationFor(moment, lat, lon)
  const weather: Weather = {
    temperatureC: w.tempC,
    weatherCode: 0,
    cloudCover: w.cloud,
    precipitation: w.precip,
    visibilityM: w.visM,
    relativeHumidity: w.hum,
    isDay: sunElevationDeg > 0,
    highC: w.tempC,
    lowC: w.tempC,
    dailyCode: 0,
  }
  const env = deriveEnvironment(weather, { sunElevationDeg, moonIllumination: moonIlluminationFor(moment) }, range)
  return { composition: buildComposition(w.hum, sunElevationDeg), palette: buildPalette(env) }
}
