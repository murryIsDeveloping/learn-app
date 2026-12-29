/// <reference types="vite-plugin-pwa/vanillajs" />
/** The offline copy of the app: ready for the first time, a newer one waiting, or just switched. */
import { useSyncExternalStore } from 'react'
import type { RegisterSWOptions } from 'vite-plugin-pwa/types'

export interface UpdateState {
  /** The first offline copy was just saved. */
  isOfflineReady: boolean
  hasUpdate: boolean
  /** A new version took over, here or from another tab. This page is old until it reloads. */
  needsReload: boolean
}

let state: UpdateState = { isOfflineReady: false, hasUpdate: false, needsReload: false }
let install: (() => Promise<void>) | null = null
const listeners = new Set<() => void>()
const change = (changes: Partial<UpdateState>) => {
  state = { ...state, ...changes }
  listeners.forEach((listener) => listener())
}

/** Call once at startup, with `registerSW` from the PWA plugin. */
export function startUpdates(register: (options: RegisterSWOptions) => () => Promise<void>): void {
  install = register({
    immediate: true,
    onOfflineReady: () => change({ isOfflineReady: true }),
    onNeedRefresh: () => change({ hasUpdate: true }),
    // Without this, every open tab would reload at once, even in the middle of a lesson.
    onNeedReload: () => change({ needsReload: true }),
  })
}

/** Switches every tab to the new version. Each one reloads when it is safe there. */
export const installUpdate = (): void => void install?.()

/** Safe is anywhere outside a session, and on the way from one screen to another. */
export const isSafeToReload = (now: { isPlaying: boolean; hasMoved: boolean }): boolean =>
  !now.isPlaying || now.hasMoved

export const useUpdates = (): UpdateState =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
  )
