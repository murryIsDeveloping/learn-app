/**
 * Whether the app may check what the learner says. The voice then goes to the phone's speech service, so
 * nothing starts before a yes. Has its own storage key, like known.ts, and losing it only means asking again.
 */
import { useSyncExternalStore } from 'react'

export const CONSENT_KEY = 'learn-app:speech-check'
/** From when the check was a separate button. That yes was for something else, so it does not count here. */
const OLD_KEY = 'learn-app:understood'

/** Null when it was never asked. */
export type Consent = 'yes' | 'no' | null

let consent: Consent | undefined
const listeners = new Set<() => void>()

export function getConsent(): Consent {
  if (consent === undefined) {
    consent = null
    try {
      localStorage.removeItem(OLD_KEY)
      const saved = localStorage.getItem(CONSENT_KEY)
      if (saved === 'yes' || saved === 'no') consent = saved
    } catch {
      // Blocked storage: asked again each time the app opens.
    }
  }
  return consent
}

export function setConsent(next: Consent): void {
  consent = next
  try {
    if (next) localStorage.setItem(CONSENT_KEY, next)
    else localStorage.removeItem(CONSENT_KEY)
  } catch {
    // Blocked storage: the answer lasts until the app closes.
  }
  listeners.forEach((listener) => listener())
}

export const useConsent = (): Consent =>
  useSyncExternalStore((listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, getConsent)
