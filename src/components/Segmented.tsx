export interface Option<T> { label: string; value: T }

export function Segmented<T>({ label, options, value, onChange }: {
  label: string
  options: Option<T>[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-sm text-white/60">{label}</span>
      <div className="flex gap-1 rounded-full bg-white/5 p-1">
        {options.map((opt) => {
          const active = opt.value === value
          return (
            <button
              key={opt.label}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt.value)}
              className={`rounded-full px-3 py-1 text-xs leading-none transition-colors ${
                active ? 'bg-white/90 text-black' : 'text-white/70 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
