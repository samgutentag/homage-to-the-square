import { PILL_TRACK, pillClass } from './pill'

export interface Option<T> { label: string; value: T }

interface ControlProps<T> {
  options: Option<T>[]
  value: T
  onChange: (v: T) => void
  tabs?: boolean // render as an ARIA tablist (for a choice that swaps a panel below)
  className?: string
}

/** A row of pill buttons, one selected. */
export function SegmentedControl<T>({ options, value, onChange, tabs, className = 'flex' }: ControlProps<T>) {
  return (
    <div role={tabs ? 'tablist' : undefined} className={`${className} ${PILL_TRACK}`}>
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.label}
            type="button"
            role={tabs ? 'tab' : undefined}
            aria-selected={tabs ? active : undefined}
            aria-pressed={tabs ? undefined : active}
            onClick={() => onChange(opt.value)}
            className={pillClass(active)}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}

/** A labeled settings row holding a SegmentedControl. */
export function Segmented<T>({ label, ...control }: { label: string } & ControlProps<T>) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-sm text-white/60">{label}</span>
      <SegmentedControl {...control} />
    </div>
  )
}
