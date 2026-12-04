import { SPEEDS } from './time'

interface Props {
  min: number // epoch ms
  max: number
  value: number
  atNow: boolean // not yet scrubbed: sitting at the current moment
  playing: boolean
  speed: number // index into SPEEDS
  onScrub: (ms: number) => void
  onTogglePlay: () => void
  onSpeed: (index: number) => void
  onLive: () => void
}

const STEP_MS = 10 * 60 * 1000

const fmt = (ms: number) =>
  new Date(ms).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

/** Replay mode's timeline: scrub or play through the last 92 days at a chosen speed. */
export const PlaybackBar = ({ min, max, value, atNow, playing, speed, onScrub, onTogglePlay, onSpeed, onLive }: Props) => (
  <div
    onClick={(e) => e.stopPropagation()}
    className="fixed bottom-4 left-1/2 z-50 flex w-[min(46rem,calc(100vw-2rem))] -translate-x-1/2 items-center gap-3 rounded-full border border-white/15 bg-black/70 px-4 py-2 text-xs text-white/85 backdrop-blur-md"
  >
    <button type="button" aria-label={playing ? 'Pause' : 'Play'} onClick={onTogglePlay}
      className="w-7 rounded-md border border-white/15 bg-white/5 py-0.5 hover:text-white">
      {playing ? '❚❚' : '▶'}
    </button>
    <input
      type="range"
      aria-label="Timeline"
      className="flex-1 accent-white/80"
      min={min}
      max={max}
      step={STEP_MS}
      value={Math.min(max, Math.max(min, value))}
      onChange={(e) => onScrub(Number(e.target.value))}
    />
    <span className="w-32 text-right tabular-nums">{fmt(value)}{atNow ? ' · now' : ''}</span>
    <select aria-label="Playback speed" value={speed} onChange={(e) => onSpeed(Number(e.target.value))}
      className="rounded-md border border-white/15 bg-neutral-800 px-1 py-0.5 [color-scheme:dark]">
      {SPEEDS.map((s, i) => <option key={s.label} value={i}>{s.label}</option>)}
    </select>
    <button type="button" onClick={onLive} title="Leave Replay and follow the real clock"
      className="rounded-md border border-white/15 bg-white/5 px-2 py-0.5 hover:text-white">
      Live
    </button>
  </div>
)
