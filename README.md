# Homage to the Square

A weather- and location-aware generative painting, after Josef Albers' *Homage to the Square*. The composition is drawn procedurally and drifts continuously with the sun, the sky, and the season of the day — color and geometry both responding to real conditions.

Inspired by [rothko.joonas.wtf](https://rothko.joonas.wtf/), but procedural rather than photographic: Albers' nested-square format is geometrically exact, so the painting is generated from a palette in code instead of served as an image.

## How the mapping works

- **Temperature → hue** (cold → cool, hot → warm)
- **Sky (cloud + rain) → saturation + brightness** (clear → vivid/light, storm → gray/dark)
- **Sun elevation → the squares' vertical position** + the day/night gate
- **Visibility/fog → contrast between the squares** (fog merges them)
- **Moon phase → a glow on the center square at night**
- **Humidity → 3 ↔ 4 squares**, crossfading between two authentic Albers templates — humid air adds the fourth square, dry air drops to three

All color is computed in OKLCH for even, perceptually-uniform transitions.

The temperature→hue scale stretches across a **local climate range** so mild places still show the full spectrum. A settings dialog (⚙) picks the window — **Daily** (today's forecast high/low), **Monthly**, or **Annual** — alongside °F/°C, Imperial/Metric, and the dark/light backdrop. Monthly and annual ranges come from the Open-Meteo historical archive (one cached call per city); daily reuses the current forecast.

## Calendar wall

`?view=calendar` turns the painting into a wall of paintings, one per day, built to run full screen on a spare monitor. Switch between the two with the **Today | Calendar** toggle, in the top bar on the painting and at the top of the calendar's settings.

Every past day shows its own weather at the time of day the wall is on, with the sun and moon for that date. The whole wall moves through dawn, midday, dusk and night together, and each cell keeps the clouds, fog and temperature that day actually had at that hour.

Click anywhere to open its settings:

- **Layout:** **Month** is a Sunday-first calendar with future days left as empty cells, like an advent calendar. Step through any month back to 1940 with ‹ › (or the ← → keys); "Now" returns to the current month, which then rolls over on the 1st by itself. **Days back** is a cols × rows grid (7 × 5 by default) ending today, up to 92 days.
- **Time mode** (a three-way tab, with a short explainer under the selected one):
  - **Live** (default) follows the real clock.
  - **Time-lapse** plays each past day for 30 minutes, so one real day covers the last 48 days. It's computed from the wall clock alone (48 days back at midnight, yesterday by 11:30 PM), so a reload picks up exactly where it was.
  - **Replay** shows a timeline across the last 92 days. It starts paused at the current moment; scrub anywhere or play at 1 day per 30 min, 1 min, or 10 s. Space plays and pauses, and the bar's "Live" button switches back to Live.
- **Title / Dates:** off by default so the wall is just the paintings.
- **Location** and **Full screen**. The cursor hides after a few idle seconds.

All cells share one temperature scale, the city's 10-year range (the same as "Annual"), so a July month reads warm next to a December one.

**Where the history comes from** (all Open-Meteo, no key). These are model data on a grid, not readings from a single weather station:

| Days | Source | Fog |
| --- | --- | --- |
| Last 92 days | Forecast API `past_days=92`, one call, refreshed hourly | Yes |
| 2018 onward | Historical Forecast API (archived forecast runs) | Yes |
| 1940 onward | Historical archive (ERA5 reanalysis) | No, rendered as clear air |

The recent window is cached so a reload paints immediately. Finished months are cached too, up to 24 of them (about 43 KB each).

## Prototype

`prototype/calendar.html` is the standalone prototype the calendar wall grew out of. It still has the static snapshot modes and the separate slider switch that were dropped from the app.

`prototype/dashboard.html` is a standalone, no-build interactive demo of the full mapping — sliders for every signal, °F/°C and Imperial/Metric toggles, and six scripted "playthroughs" (Clear Day Arc, Afternoon Thunderstorm, Full Moon Night, Rolling Fog, Heat Wave, Humid Drift) with a color-band timeline. Open it directly in a browser.

This same Explore view ships in the app and is embeddable in the portfolio write-up.

## Design

See [`docs/superpowers/specs/`](docs/superpowers/specs/) for the full design spec.

## Stack

React + TypeScript + Vite + Tailwind. Weather, geocoding, hourly history, and historical climate via [Open-Meteo](https://open-meteo.com/) (no API key); sun/moon via [suncalc](https://github.com/mourner/suncalc). Fully client-side; builds to a static bundle.
