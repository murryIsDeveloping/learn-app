/** Keeps every valid part of damaged progress. */
import type { z } from 'zod'
import { EMPTY_PROGRESS, type Progress } from '../engine/index.ts'
import { objectSections, progressSchema, recordSections, runId } from './progress-schema.ts'

type Fields = Record<string, unknown>

export function isObject(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The entries whose key and value are both valid. */
export function keepValidEntries<T>(raw: unknown, key: z.ZodType<string>, value: z.ZodType<T>) {
  if (!isObject(raw)) return {}
  const kept: Record<string, T> = {}
  for (const [name, entry] of Object.entries(raw)) {
    const parsed = value.safeParse(entry)
    if (key.safeParse(name).success && parsed.success) kept[name] = parsed.data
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

/** Best effort: the result is always valid, whatever goes in. */
export function salvageProgress(raw: unknown): Progress {
  const source = isObject(raw) ? raw : {}
  const { lessons, days, badges, review, missions, bookmarks } = recordSections
  const countedRuns = source['countedRuns']
  const xp = progressSchema.shape.xp.safeParse(source['xp'])
  return {
    xp: xp.success ? xp.data : EMPTY_PROGRESS.xp,
    lessons: keepValidEntries(source['lessons'], lessons.key, lessons.value),
    days: keepValidEntries(source['days'], days.key, days.value),
    badges: keepValidEntries(source['badges'], badges.key, badges.value),
    review: keepValidEntries(source['review'], review.key, review.value),
    missions: keepValidEntries(source['missions'], missions.key, missions.value),
    bookmarks: keepValidEntries(source['bookmarks'], bookmarks.key, bookmarks.value),
    streak: keepValidFields(source['streak'], objectSections.streak.shape, EMPTY_PROGRESS.streak),
    totals: keepValidFields(source['totals'], objectSections.totals.shape, EMPTY_PROGRESS.totals),
    settings: keepValidFields(
      source['settings'],
      objectSections.settings.shape,
      EMPTY_PROGRESS.settings,
    ),
    countedRuns: Array.isArray(countedRuns) ? countedRuns.filter((id) => runId.safeParse(id).success) : [],
  }
}
