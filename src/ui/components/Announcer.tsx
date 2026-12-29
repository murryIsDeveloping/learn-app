import { useSyncExternalStore } from 'react'

let message = ''
let version = 0
const listeners = new Set<() => void>()

/** Reads a message to screen reader users. Repeating the same text is announced again. */
export function announce(text: string): void {
  version++
  message = version % 2 === 0 ? text : `${text}\u00a0`
  listeners.forEach((listener) => listener())
}

export function Announcer() {
  const text = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => message,
  )
  return (
    <div className="sr-only is-announcer" role="status" aria-live="polite">
      {text}
    </div>
  )
}
