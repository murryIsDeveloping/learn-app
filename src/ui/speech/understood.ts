/**
 * Whether the learner allows the speech service to check them. Off until they say yes after reading
 * where their voice goes. Has its own storage key, like known.ts, and losing it only means off.
 */
import { useSyncExternalStore } from 'react'

export const UNDERSTOOD_KEY = 'learn-app:understood'
const YES = 'yes'

let isOn: boolean | null = null
const listeners = new Set<() => void>()

function read(): boolean {
  if (isOn === null) {
    try {
      isOn = localStorage.getItem(UNDERSTOOD_KEY) === YES
    } catch {
      isOn = false
    }
  }
  return isOn
}

export function setUnderstood(next: boolean): void {
  isOn = next
  try {
    if (next) localStorage.setItem(UNDERSTOOD_KEY, YES)
    else localStorage.removeItem(UNDERSTOOD_KEY)
  } catch {
    // Blocked storage: the choice lasts until the app closes.
  }
  listeners.forEach((listener) => listener())
}

export const useUnderstood = (): boolean =>
  useSyncExternalStore((listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, read)
