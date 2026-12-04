/** The rounded "pill" toggle look shared by Segmented, the time-mode tabs and ViewSwitch. */
export const PILL_TRACK = 'gap-1 rounded-full bg-white/5 p-1'

export const pillClass = (active: boolean): string =>
  `rounded-full px-3 py-1 text-xs leading-none transition-colors ${
    active ? 'bg-white/90 text-black' : 'text-white/70 hover:text-white'
  }`
