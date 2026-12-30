/**
 * Which modules this device has seen before, so that later ones can be marked as new. Has its own
 * storage key, because an older version of the app would drop it from the preferences. Losing it is
 * harmless: everything then counts as known.
 */
import { useSyncExternalStore } from 'react'

export const KNOWN_KEY = 'learn-app:known'

/** Null when there is no usable list. */
export function parseKnown(text: string | null): string[] | null {
  try {
    const saved: unknown = JSON.parse(text ?? 'null')
    return Array.isArray(saved) && saved.every((id) => typeof id === 'string') ? saved : null
  } catch {
    return null
  }
}

/** Null until startKnown(). Nothing is new then. */
let known: ReadonlySet<string> | null = null
const listeners = new Set<() => void>()

function read(): string[] | null {
  try {
    return parseKnown(localStorage.getItem(KNOWN_KEY))
  } catch {
    return null
  }
}

function add(ids: readonly string[]): void {
  // Another tab may have added some since.
  known = new Set([...(known ?? []), ...(read() ?? []), ...ids])
  try {
    localStorage.setItem(KNOWN_KEY, JSON.stringify([...known]))
  } catch {
    // Blocked storage: remembered until the app closes.
  }
  listeners.forEach((listener) => listener())
}

/** Call once at startup. On the first visit everything counts as known, or it would all be new. */
export function startKnown(moduleIds: readonly string[]): void {
  const saved = read()
  if (saved) known = new Set(saved)
  else add(moduleIds)
}

export function markOpened(moduleId: string): void {
  if (known && !known.has(moduleId)) add([moduleId])
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Tells whether a module arrived after the first visit and was never opened. */
export function useIsNew(): (module: { id: string }) => boolean {
  const seen = useSyncExternalStore(subscribe, () => known)
  return ({ id }) => seen !== null && !seen.has(id)
}
