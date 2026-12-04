export type AppView = 'today' | 'calendar'

const VIEWS: { value: AppView; label: string; href: string }[] = [
  { value: 'today', label: 'Today', href: './' },
  { value: 'calendar', label: 'Calendar', href: './?view=calendar' },
]

/** Two-way switch between the single-day painting and the calendar wall. */
export const ViewSwitch = ({ current }: { current: AppView }) => (
  <nav aria-label="View" className="flex gap-1 rounded-full bg-white/5 p-1" onClick={(e) => e.stopPropagation()}>
    {VIEWS.map((v) => {
      const active = v.value === current
      return (
        <a
          key={v.value}
          href={v.href}
          aria-current={active ? 'page' : undefined}
          className={`rounded-full px-3 py-1 text-xs leading-none transition-colors ${
            active ? 'pointer-events-none bg-white/90 text-black' : 'text-white/70 hover:text-white'
          }`}
        >
          {v.label}
        </a>
      )
    })}
  </nav>
)
