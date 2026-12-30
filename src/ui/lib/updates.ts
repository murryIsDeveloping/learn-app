/// <reference types="vite-plugin-pwa/vanillajs" />
/** The offline copy of the app: ready for the first time, a newer one waiting, or just switched. */
import { useSyncExternalStore } from 'react'
import type { RegisterSWOptions } from 'vite-plugin-pwa/types'
import { catalog } from '../../content/index.ts'
import { contentsOf, findGains, parseContents, type Gains } from '../../engine/index.ts'

export interface UpdateState {
  /** The first offline copy was just saved. */
  isOfflineReady: boolean
  /** Whether everything is on this device: 'none' when this browser cannot do it or it went wrong. */
  offlineCopy: 'saving' | 'ready' | 'none'
  hasUpdate: boolean
  /** What the update adds, null when that is not known. */
  gains: Gains | null
  /** The day on which the learner put the update off. */
  putOffOn: string | null
  /** A new version took over, here or from another tab. This page is old until it reloads. */
  needsReload: boolean
}

let state: UpdateState = {
  isOfflineReady: false,
  offlineCopy: 'saving',
  hasUpdate: false,
  gains: null,
  putOffOn: null,
  needsReload: false,
}
let install: (() => Promise<void>) | null = null
const listeners = new Set<() => void>()
const change = (changes: Partial<UpdateState>) => {
  state = { ...state, ...changes }
  listeners.forEach((listener) => listener())
}

/** The offer waits this long for its details. */
const ANSWER_MS = 1500

/** Asks the version that is ready what it contains. It has all its files, so this works without a connection. */
async function askGains(): Promise<Gains | null> {
  const waiting = (await navigator.serviceWorker.getRegistration())?.waiting
  if (!waiting) return null
  const { port1, port2 } = new MessageChannel()
  const answer = new Promise<unknown>((resolve) => {
    port1.onmessage = (event) => resolve(event.data)
    setTimeout(resolve, ANSWER_MS)
  })
  waiting.postMessage({ type: 'CONTENTS' }, [port2])
  const contents = parseContents(await answer)
  port1.close()
  return contents && findGains(contentsOf(catalog.modules), contents)
}

const offerUpdate = async () => {
  const gains = await askGains().catch(() => null)
  change({ hasUpdate: true, gains })
}

/** Call once at startup, with `registerSW` from the PWA plugin. */
export function startUpdates(register: (options: RegisterSWOptions) => () => Promise<void>): void {
  install = register({
    immediate: true,
    onOfflineReady: () => change({ isOfflineReady: true }),
    onNeedRefresh: () => void offerUpdate(),
    // Without this, every open tab would reload at once, even in the middle of a lesson.
    onNeedReload: () => change({ needsReload: true }),
    onRegisterError: () => change({ offlineCopy: 'none' }),
  })
  if (!('serviceWorker' in navigator)) return change({ offlineCopy: 'none' })
  // Waits until a copy is complete, and is there at once when an earlier visit saved one.
  void navigator.serviceWorker.ready.then(() => change({ offlineCopy: 'ready' }))
}

/** Switches every tab to the new version. Each one reloads when it is safe there. */
export const installUpdate = (): void => void install?.()

/** Until the page loads again, or until the next day in an app that stays open. */
export const putOffUpdate = (today: string): void => change({ putOffOn: today })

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
