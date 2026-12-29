import { createProgressRepository, type KeyValueStore, type ProgressRepository } from './repository.ts'

/** Looks up localStorage on every call, because merely touching it can throw in some browsers. */
const browserStore: KeyValueStore = {
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
  onExternalChange(listener) {
    // The browser only sends this event to the other tabs, never to the one that wrote.
    const handle = (event: StorageEvent) => {
      if (event.key !== null) listener(event.key)
    }
    window.addEventListener('storage', handle)
    return () => window.removeEventListener('storage', handle)
  },
}

export function openProgressRepository(): ProgressRepository {
  return createProgressRepository(browserStore, () => Date.now())
}

/** Asks the browser not to clear our data when space runs low. True when it agreed. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    return await navigator.storage.persist()
  } catch {
    return false
  }
}
