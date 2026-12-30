/** Holds progress in memory for the screens and saves every change through the repository. */
import { createContext, useContext, useSyncExternalStore } from 'react'
import type { Progress } from '../../engine/index.ts'
import type { LoadResult, LoadStatus, ProgressRepository, SaveResult } from '../../storage/index.ts'

export interface StoreState {
  progress: Progress
  status: LoadStatus
  corruptKey: string | null
  oldCopy?: LoadResult['oldCopy']
  saveFailed: boolean
}

export interface ProgressStore {
  repository: ProgressRepository
  getState(): StoreState
  subscribe(listener: () => void): () => void
  /**
   * Changes progress and saves it. `change` gets the newest progress and must be pure: it runs again
   * when another tab turns out to have saved first. Returns what the run that counted returned.
   */
  update<T extends { progress: Progress }>(change: (progress: Progress) => T): T
  /** For an import or a reset. */
  replace(progress: Progress): SaveResult
  dismissStatus(): void
}

/** More than two tabs saving within the same instant is not a real situation. */
const MAX_TRIES = 5

export function createProgressStore(repository: ProgressRepository): ProgressStore {
  let state: StoreState = { ...repository.load(), saveFailed: false }
  const listeners = new Set<() => void>()
  const publish = (next: StoreState) => {
    state = next
    listeners.forEach((listener) => listener())
  }

  // For as long as the app runs, so there is nothing to stop.
  repository.subscribe((progress) => {
    // Good data arrived, so storage works again even if it did not before.
    const wasBlocked = state.status === 'newer' || state.status === 'unavailable'
    publish({ ...state, progress, status: wasBlocked ? 'ok' : state.status, saveFailed: false })
  })

  return {
    repository,
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    update(change) {
      let base = state
      let changed = change(base.progress)
      let result = repository.save(changed.progress)
      for (let tries = 1; tries < MAX_TRIES && !result.ok && result.reason === 'conflict'; tries++) {
        const loaded = repository.load()
        // A plain load has no news. Keep a message that is still on screen.
        base = loaded.status === 'ok' ? { ...base, progress: loaded.progress } : { ...base, oldCopy: undefined, ...loaded }
        changed = change(base.progress)
        result = repository.save(changed.progress)
      }
      // 'blocked' already has its own message through the load status.
      const saveFailed = !result.ok && result.reason !== 'blocked'
      publish({ ...base, progress: changed.progress, saveFailed })
      return changed
    },
    replace(progress) {
      const result = repository.replace(progress)
      if (result.ok) publish({ progress, status: 'ok', corruptKey: null, saveFailed: false })
      return result
    },
    dismissStatus: () => publish({ ...state, status: 'ok', saveFailed: false }),
  }
}

export const StoreContext = createContext<ProgressStore | null>(null)

export function useStore(): ProgressStore {
  const store = useContext(StoreContext)
  if (!store) throw new Error('StoreContext is missing')
  return store
}

export function useStoreState(): StoreState {
  const store = useStore()
  return useSyncExternalStore(store.subscribe, store.getState)
}

export const useProgress = (): Progress => useStoreState().progress
