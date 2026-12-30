/** The versioned wrapper around saved and exported progress. */
import type { Progress } from '../engine/index.ts'
import { progressSchema } from './progress-schema.ts'
import { isObject } from './is-object.ts'
import { splitWorlds } from './split-worlds.ts'

export const APP_ID = 'learn-app'
export const STORAGE_VERSION = 5

/** migrations[n] turns version n into version n + 1. */
export type Migrations = Readonly<Record<number, (old: unknown) => unknown>>

/**
 * To change the saved format: raise STORAGE_VERSION, add the step from the old version here, and
 * test it with a real old save. Never edit a migration that has been released.
 */
export const MIGRATIONS: Migrations = {
  // Progress now knows which runs it contains. Validation deals with anything that is not an object.
  1: (old) => ({ ...(old as object), countedRuns: [] }),
  // Missions were added. Which ones are unlocked follows from the finished lessons.
  2: (old) => ({ ...(old as object), missions: {} }),
  // Bookmarks for side quests were added.
  3: (old) => ({ ...(old as object), bookmarks: {} }),
  // Something with worlds is not from version 4, whatever its number says. Splitting it again would hide them.
  4: (old) => {
    if (isObject(old) && 'worlds' in old) throw new Error('There are worlds already')
    return splitWorlds(old)
  },
}

export function encode(progress: Progress, now: number): string {
  return JSON.stringify({ app: APP_ID, version: STORAGE_VERSION, savedAt: now, progress })
}

/** When a text was saved. Null when that cannot be read. */
export function readSavedAt(text: string): number | null {
  try {
    const { savedAt } = JSON.parse(text)
    return typeof savedAt === 'number' && !Number.isNaN(new Date(savedAt).getTime()) ? savedAt : null
  } catch {
    return null
  }
}

export type Decoded =
  | { status: 'ok'; progress: Progress; migratedFrom: number | null }
  /** Saved by a newer version of the app. */
  | { status: 'newer'; version: number }
  /** Not our format, or not even JSON. */
  | { status: 'unreadable' }
  /** Our format, but parts are invalid. `data` can be salvaged, and may still have an old shape. */
  | { status: 'damaged'; data: unknown }

export function migrate(
  data: unknown,
  from: number,
  to: number,
  migrations: Migrations,
): unknown {
  let result = data
  for (let version = from; version < to; version++) {
    const step = migrations[version]
    if (!step) throw new Error(`There is no migration from version ${version}`)
    result = step(result)
  }
  return result
}

export function decode(
  text: string,
  version: number = STORAGE_VERSION,
  migrations: Migrations = MIGRATIONS,
): Decoded {
  let envelope: unknown
  try {
    envelope = JSON.parse(text)
  } catch {
    return { status: 'unreadable' }
  }
  if (!isObject(envelope) || envelope['app'] !== APP_ID) return { status: 'unreadable' }
  const saved = envelope['version']
  if (typeof saved !== 'number' || !Number.isInteger(saved) || saved < 1) {
    return { status: 'damaged', data: envelope['progress'] }
  }
  if (saved > version) return { status: 'newer', version: saved }
  let data: unknown
  try {
    data = migrate(envelope['progress'], saved, version, migrations)
  } catch {
    return { status: 'damaged', data: envelope['progress'] }
  }
  const parsed = progressSchema.safeParse(data)
  if (!parsed.success) return { status: 'damaged', data }
  return {
    status: 'ok',
    progress: parsed.data,
    migratedFrom: saved === version ? null : saved,
  }
}
