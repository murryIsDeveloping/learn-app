/**
 * "I can't speak now" and "I can't listen now", for a train or a meeting. Kept until the app closes,
 * so that it is asked once and not in every step, and not kept for tomorrow.
 */
import { useSyncExternalStore } from 'react'

export interface Quiet {
  canSpeak: boolean
  canListen: boolean
}

let quiet: Quiet = { canSpeak: true, canListen: true }
const listeners = new Set<() => void>()

export const getQuiet = (): Quiet => quiet

export function setQuiet(changes: Partial<Quiet>): void {
  quiet = { ...quiet, ...changes }
  listeners.forEach((listener) => listener())
}

export const useQuiet = (): Quiet =>
  useSyncExternalStore((listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, getQuiet)
