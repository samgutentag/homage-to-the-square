import { PILL_TRACK, pillClass } from './pill'

const VIEWS = [
  { value: 'today', label: 'Today', href: './' },
  { value: 'calendar', label: 'Calendar', href: './?view=calendar' },
] as const

/** Two-way switch between the single-day painting and the calendar wall. */
export const ViewSwitch = ({ current }: { current: (typeof VIEWS)[number]['value'] }) => (
  <nav aria-label="View" className={`flex ${PILL_TRACK}`} onClick={(e) => e.stopPropagation()}>
    {VIEWS.map((v) => (
      <a
        key={v.value}
        href={v.href}
        aria-current={v.value === current ? 'page' : undefined}
        className={`${pillClass(v.value === current)} ${v.value === current ? 'pointer-events-none' : ''}`}
      >
        {v.label}
      </a>
    ))}
  </nav>
)
