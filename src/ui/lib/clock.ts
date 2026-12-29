import { useEffect, useState } from 'react'
import { localDay, type Clock } from '../../engine/index.ts'

export const readClock = (): Clock => ({
  now: Date.now(),
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
})

/** The current time, refreshed when the app comes back to the front or the day changes. */
export function useClock(): Clock {
  const [clock, setClock] = useState(readClock)
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') setClock(readClock())
    }
    const timer = setInterval(() => {
      const next = readClock()
      setClock((current) => (localDay(current) === localDay(next) ? current : next))
    }, 30_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return clock
}
