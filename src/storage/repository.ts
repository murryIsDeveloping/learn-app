/**
 * Saves progress on the device. Two promises: loading never throws, and data that cannot be read is
 * never overwritten before a copy of it is safely stored.
 */
import { EMPTY_PROGRESS, type Progress } from '../engine/index.ts'
import { APP_ID, decode, encode, readSavedAt } from './envelope.ts'
import { isObject } from './is-object.ts'
import { salvageProgress } from './salvage.ts'

/** The part of localStorage that is needed. Any method may throw. */
export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  /** Reports keys written by other tabs. Returns a function that stops it. */
  onExternalChange?(listener: (key: string) => void): () => void
}

export const PROGRESS_KEY = `${APP_ID}:progress`
/** The last progress that loaded without problems. */
export const BACKUP_KEY = `${APP_ID}:backup`
/**
 * Progress as it was before version 5 moved it into worlds, exactly as it was saved. The backup gets
 * overwritten at the next start, this does not. Nothing may delete it before a later version keeps a
 * copy of its own that has been in use for months.
 */
export const BEFORE_WORLDS_KEY = `${APP_ID}:before-v5`
const FIRST_WITH_WORLDS = 5
/** Only such a text is kept as the old copy. One of a later version would replace it for nothing. */
export const isFromBeforeWorlds = (migratedFrom: number | null): boolean => migratedFrom !== null && migratedFrom < FIRST_WITH_WORLDS
/** What an import or reset replaced. */
export const REPLACED_KEY = `${APP_ID}:replaced`
/** Set by an import or reset. From then on the text from before version 5 is only for a rescue by hand. */
export const OLD_COPY_RETIRED_KEY = `${APP_ID}:before-v5-retired`
/** Unreadable data, kept for rescue. Followed by the time it was found. */
export const CORRUPT_PREFIX = `${APP_ID}:corrupt:`

/** Generous: years of daily use stay far below this. */
export const MAX_IMPORT_LENGTH = 5_000_000

export type LoadStatus =
  /** Nothing was saved yet. */
  | 'new'
  | 'ok'
  | 'migrated'
  /** Damaged, but everything valid was kept or the backup was used. Tell the learner. */
  | 'recovered'
  /** Damaged beyond repair, starting again. Tell the learner a copy was kept. */
  | 'lost'
  /** Saved by a newer app version. Ask the learner to update. Nothing is saved until then. */
  | 'newer'
  /** The browser refuses access to storage. Playing works, but nothing is remembered. */
  | 'unavailable'

export interface LoadResult {
  progress: Progress
  status: LoadStatus
  /** Where damaged data was copied to. Null with 'recovered' or 'lost' means the copy failed. */
  corruptKey: string | null
  /** The copy from before version 5 filled in, which can be months behind. Tell the learner when it was saved. */
  oldCopy?: { savedAt: number | null }
}

export type SaveResult =
  | { ok: true }
  | {
      ok: false
      /**
       * - blocked: load() found data that must not be overwritten, or no storage at all
       * - failed: the browser refused, usually because storage is full
       * - conflict: another tab saved since this one last read. Nothing was written. Call load()
       *   and apply the change to what it returns, then save again.
       */
      reason: 'blocked' | 'failed' | 'conflict'
    }

export type ImportResult =
  | { ok: true; progress: Progress }
  | { ok: false; error: string }

export interface ProgressRepository {
  /** Call once at startup, before any save. */
  load(): LoadResult
  save(progress: Progress): SaveResult
  /**
   * Calls back with the progress another tab just saved. The caller must switch to it at once,
   * because from then on save() assumes that it did. Returns a function that stops it.
   */
  subscribe(listener: (progress: Progress) => void): () => void
  /** Text for a file. Import accepts it on any device. */
  exportText(progress: Progress): string
  /** Checks a file without saving it. Show the result, then call replace(). */
  parseImport(text: string): ImportResult
  /** Saves over everything (after an import or for a reset) and keeps a copy of what was there. */
  replace(progress: Progress): SaveResult
  /** Damaged data that was set aside, for a "download damaged data" button. */
  readCorrupt(key: string): string | null
}

export function parseImport(text: string): ImportResult {
  if (text.length > MAX_IMPORT_LENGTH) {
    return { ok: false, error: 'This file is too big to be a progress export.' }
  }
  const decoded = decode(text)
  switch (decoded.status) {
    case 'ok':
      return { ok: true, progress: decoded.progress }
    case 'newer':
      return { ok: false, error: 'This file comes from a newer version. Update the app first.' }
    case 'unreadable':
      return { ok: false, error: 'This file is not a progress export from this app.' }
    case 'damaged':
      return { ok: false, error: 'This file is damaged. Nothing was changed.' }
  }
}

export function createProgressRepository(
  store: KeyValueStore,
  now: () => number,
): ProgressRepository {
  /** False while saving could destroy data that has no copy. */
  let canSave = true
  /** The saved text this tab last read or wrote. Anything else came from another tab. */
  let known: string | null = null

  const read = (key: string): string | null => {
    try {
      return store.getItem(key)
    } catch {
      return null
    }
  }
  const write = (key: string, value: string): boolean => {
    try {
      store.setItem(key, value)
      return true
    } catch {
      return false
    }
  }

  const writeProgress = (progress: Progress): boolean => {
    const text = encode(progress, now())
    if (!write(PROGRESS_KEY, text)) return false
    known = text
    return true
  }

  const loadGood = (key: string) => {
    const text = read(key)
    const decoded = text === null ? null : decode(text)
    return text !== null && decoded?.status === 'ok' ? { text, ...decoded } : null
  }
  /** The best there is besides the progress itself. */
  const loadBackup = (): Pick<LoadResult, 'progress' | 'oldCopy'> | null => {
    const good = loadGood(BACKUP_KEY)
    if (good) return { progress: good.progress }
    const old = read(OLD_COPY_RETIRED_KEY) ? null : loadGood(BEFORE_WORLDS_KEY)
    const oldCopy = old && { oldCopy: { savedAt: readSavedAt(old.text) } }
    const damaged = decode(read(BACKUP_KEY) ?? '')
    // It is newer than the old copy, which only fills its gaps.
    if (damaged.status === 'damaged' && isObject(damaged.data)) return { progress: salvageProgress(damaged.data, old?.progress), ...oldCopy }
    return old && { progress: old.progress, ...oldCopy }
  }

  /** Call before anything overwrites `text`. When there is no room, the backup still has it until the next start. */
  const keepOldFormat = (text: string, migratedFrom: number | null) => {
    if (isFromBeforeWorlds(migratedFrom)) write(BEFORE_WORLDS_KEY, text)
  }
  /** Good progress was loaded, so the backup may be replaced, unless it is the only copy in the old format. */
  const updateBackup = (text: string): boolean => {
    const old = read(BEFORE_WORLDS_KEY) === null ? loadGood(BACKUP_KEY) : null
    if (old) keepOldFormat(old.text, old.migratedFrom)
    return write(BACKUP_KEY, text)
  }

  const recover = (text: string, data: unknown): LoadResult => {
    const corruptKey = `${CORRUPT_PREFIX}${now()}`
    canSave = write(corruptKey, text)
    const backup = loadBackup()
    const fallback = backup?.progress ?? EMPTY_PROGRESS
    const progress = data === undefined ? fallback : salvageProgress(data, fallback)
    // Store the repaired version now, so that the next start does not have to recover again.
    if (canSave) writeProgress(progress)
    return {
      ...backup,
      progress,
      status: data === undefined && !backup ? 'lost' : 'recovered',
      corruptKey: canSave ? corruptKey : null,
    }
  }

  return {
    load() {
      let text: string | null
      try {
        text = store.getItem(PROGRESS_KEY)
      } catch {
        canSave = false
        return { progress: EMPTY_PROGRESS, status: 'unavailable', corruptKey: null }
      }
      canSave = true
      known = text
      if (text === null) {
        const backup = loadBackup()
        if (backup) return { ...backup, status: 'recovered', corruptKey: null }
        return { progress: EMPTY_PROGRESS, status: 'new', corruptKey: null }
      }
      const decoded = decode(text)
      switch (decoded.status) {
        case 'ok':
          keepOldFormat(text, decoded.migratedFrom)
          // Progress in the old format is in use again, so its copy is as well.
          if (isFromBeforeWorlds(decoded.migratedFrom) && read(OLD_COPY_RETIRED_KEY)) write(OLD_COPY_RETIRED_KEY, '')
          updateBackup(text)
          return {
            progress: decoded.progress,
            status: decoded.migratedFrom === null ? 'ok' : 'migrated',
            corruptKey: null,
          }
        case 'newer':
          canSave = false
          return { progress: loadBackup()?.progress ?? EMPTY_PROGRESS, status: 'newer', corruptKey: null }
        case 'damaged':
          return recover(text, decoded.data)
        case 'unreadable':
          return recover(text, undefined)
      }
    },

    save(progress) {
      if (!canSave) return { ok: false, reason: 'blocked' }
      const current = read(PROGRESS_KEY)
      // Saved data that vanished is not newer progress, so it is simply written again.
      if (current !== null && current !== known) return { ok: false, reason: 'conflict' }
      return writeProgress(progress) ? { ok: true } : { ok: false, reason: 'failed' }
    },

    subscribe(listener) {
      const stop = store.onExternalChange?.((key) => {
        if (key !== PROGRESS_KEY) return
        const text = read(PROGRESS_KEY)
        if (text === null || text === known) return
        const decoded = decode(text)
        // Anything unusual is left for the next save, which reports a conflict and leads to load().
        if (decoded.status !== 'ok') return
        known = text
        canSave = true
        listener(decoded.progress)
      })
      return stop ?? (() => {})
    },

    exportText: (progress) => encode(progress, now()),

    parseImport,

    replace(progress) {
      const current = read(PROGRESS_KEY)
      if (current !== null && !write(REPLACED_KEY, current)) return { ok: false, reason: 'failed' }
      // The copies would bring back later what the learner replaced on purpose.
      if (!write(OLD_COPY_RETIRED_KEY, 'true')) return { ok: false, reason: 'failed' }
      if (!writeProgress(progress)) {
        write(OLD_COPY_RETIRED_KEY, '')
        return { ok: false, reason: 'failed' }
      }
      // Without room for the new text, no backup is better than the old one. An empty text always fits.
      if (!updateBackup(known ?? '')) write(BACKUP_KEY, '')
      canSave = true
      return { ok: true }
    },

    readCorrupt: read,
  }
}
