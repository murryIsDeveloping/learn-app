/** Keeps every valid part of damaged progress. */
import type { z } from 'zod'
import { EMPTY_PROGRESS, EMPTY_WORLD, type Progress, type WorldProgress } from '../engine/index.ts'
import { isObject } from './is-object.ts'
import { badgeSection, objectSections, recordSections, runId, worldId, worldSections } from './progress-schema.ts'
import { splitWorlds } from './split-worlds.ts'

/**
 * The entries whose key and value are both valid. A damaged entry comes from the fallback, if it is
 * there. One that is missing stays away, because it may have been deleted on purpose.
 */
export function keepValidEntries<T>(
  raw: unknown,
  { key, value }: { key: z.ZodType<string>; value: z.ZodType<T> },
  fallback: Readonly<Record<string, T>>,
): Record<string, T> {
  if (!isObject(raw)) return { ...fallback }
  const kept: Record<string, T> = {}
  for (const [name, entry] of Object.entries(raw)) {
    if (!key.safeParse(name).success) continue
    const parsed = value.safeParse(entry)
    const good = parsed.success ? parsed.data : Object.hasOwn(fallback, name) ? fallback[name] : undefined
    if (good !== undefined) kept[name] = good
  }
  return kept
}

/** Replaces invalid or missing fields with the fallback. */
export function keepValidFields<T extends object>(raw: unknown, shape: Record<keyof T, z.ZodType>, fallback: T): T {
  if (!isObject(raw)) return fallback
  const result = { ...fallback }
  for (const name of Object.keys(shape) as (keyof T & string)[]) {
    const parsed = shape[name].safeParse(raw[name])
    if (parsed.success) result[name] = parsed.data as T[typeof name]
  }
  return result
}

function salvageWorld(raw: unknown, fallback: WorldProgress): WorldProgress {
  const source = isObject(raw) ? raw : {}
  const xp = worldSections.xp.safeParse(source['xp'])
  return {
    xp: xp.success ? xp.data : fallback.xp,
    days: keepValidEntries(source['days'], worldSections.days, fallback.days),
    totals: keepValidFields(source['totals'], worldSections.totals.shape, fallback.totals),
    badges: keepValidEntries(source['badges'], badgeSection, fallback.badges),
    look: keepValidEntries(source['look'], worldSections.look, fallback.look),
  }
}

const own = <T>(entries: Readonly<Record<string, T>>, name: string): T | undefined => (Object.hasOwn(entries, name) ? entries[name] : undefined)

/** A world is never removed on purpose, so one that is missing comes from the fallback. */
function salvageWorlds(raw: unknown, fallback: Progress['worlds']): Progress['worlds'] {
  const source = isObject(raw) ? raw : {}
  const ids = [...new Set([...Object.keys(source), ...Object.keys(fallback)])].filter((id) => worldId.safeParse(id).success)
  return Object.fromEntries(ids.map((id) => [id, salvageWorld(own(source, id), own(fallback, id) ?? EMPTY_WORLD)]))
}

/** Best effort: the result is always valid, whatever goes in. `fallback` replaces what is damaged. */
export function salvageProgress(raw: unknown, fallback: Progress = EMPTY_PROGRESS): Progress {
  const given = isObject(raw) ? raw : {}
  // The version number itself can be what is damaged, so an old save is known by its shape.
  const isOld = !('worlds' in given) && ['xp', 'days', 'totals'].some((name) => name in given)
  const source = (isOld ? splitWorlds(given) : given) as Record<string, unknown>
  const { lessons, review, missions, bookmarks } = recordSections
  const { streak, settings } = objectSections
  const countedRuns = source['countedRuns']
  return {
    lessons: keepValidEntries(source['lessons'], lessons, fallback.lessons),
    badges: keepValidEntries(source['badges'], badgeSection, fallback.badges),
    review: keepValidEntries(source['review'], review, fallback.review),
    missions: keepValidEntries(source['missions'], missions, fallback.missions),
    bookmarks: keepValidEntries(source['bookmarks'], bookmarks, fallback.bookmarks),
    streak: keepValidFields(source['streak'], streak.shape, fallback.streak),
    settings: keepValidFields(source['settings'], settings.shape, fallback.settings),
    countedRuns: Array.isArray(countedRuns) ? countedRuns.filter((id) => runId.safeParse(id).success) : fallback.countedRuns,
    worlds: salvageWorlds(source['worlds'], fallback.worlds),
  }
}
