/** Small per-device interface choices. Learning progress lives in src/storage, not here. */
import { useSyncExternalStore } from 'react'

export type Theme = 'system' | 'light' | 'dark'

export interface Prefs {
  theme: Theme
  welcomed: boolean
  installHintDismissed: boolean
  offlineNoticeSeen: boolean
  lastModuleId: string | null
}

const KEY = 'learn-app:ui'
const DEFAULTS: Prefs = {
  theme: 'system',
  welcomed: false,
  installHintDismissed: false,
  offlineNoticeSeen: false,
  lastModuleId: null,
}

export function parsePrefs(text: string | null): Prefs {
  try {
    const saved: unknown = JSON.parse(text ?? 'null')
    if (typeof saved !== 'object' || saved === null) return DEFAULTS
    const { theme, welcomed, installHintDismissed, offlineNoticeSeen, lastModuleId } = saved as Record<string, unknown>
    return {
      theme: theme === 'light' || theme === 'dark' ? theme : 'system',
      welcomed: welcomed === true,
      installHintDismissed: installHintDismissed === true,
      offlineNoticeSeen: offlineNoticeSeen === true,
      lastModuleId: typeof lastModuleId === 'string' ? lastModuleId : null,
    }
  } catch {
    return DEFAULTS
  }
}

const listeners = new Set<() => void>()
let current: Prefs | null = null

export function getPrefs(): Prefs {
  if (!current) {
    try {
      current = parsePrefs(localStorage.getItem(KEY))
    } catch {
      current = DEFAULTS
    }
  }
  return current
}

export function setPrefs(changes: Partial<Prefs>): void {
  current = { ...getPrefs(), ...changes }
  try {
    localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    // Blocked storage: the choice lasts until the app closes.
  }
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const usePrefs = (): Prefs => useSyncExternalStore(subscribe, getPrefs)
