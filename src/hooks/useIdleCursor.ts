import { useEffect, useState } from 'react'

/** True after `ms` without mouse movement, so a wall display can hide its cursor and chrome. */
export const useIdleCursor = (ms = 3000) => {
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    let id = window.setTimeout(() => setIdle(true), ms)
    const wake = () => { setIdle(false); clearTimeout(id); id = window.setTimeout(() => setIdle(true), ms) }
    window.addEventListener('mousemove', wake)
    return () => { clearTimeout(id); window.removeEventListener('mousemove', wake) }
  }, [ms])
  return idle
}
