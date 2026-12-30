/** Whether the speech service can be used right now. Kept in memory: tomorrow it may work again. */
import { useSyncExternalStore } from 'react'
import { canRecognise } from './recognise.ts'

/** After this many failures in a row the app stops trying, so that not every phrase starts with an error. */
export const FAILURES_ALLOWED = 2

export type ServiceState = 'ready' | 'missing' | 'offline' | 'failing'

let failures = 0
const listeners = new Set<() => void>()

export function noteService(works: boolean): void {
  failures = works ? 0 : failures + 1
  listeners.forEach((listener) => listener())
}

export function serviceState(): ServiceState {
  if (!canRecognise()) return 'missing'
  if (!navigator.onLine) return 'offline'
  return failures >= FAILURES_ALLOWED ? 'failing' : 'ready'
}

export const useService = (): ServiceState =>
  useSyncExternalStore((listener) => {
    listeners.add(listener)
    window.addEventListener('online', listener)
    window.addEventListener('offline', listener)
    return () => {
      listeners.delete(listener)
      window.removeEventListener('online', listener)
      window.removeEventListener('offline', listener)
    }
  }, serviceState)
