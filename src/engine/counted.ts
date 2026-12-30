/** Makes every run count once, however often it is picked up again or in how many tabs it is open. */
import type { WorldView } from './worlds.ts'

/** Enough for far more than a day of play, after which a run cannot be picked up any more. */
export const MAX_COUNTED = 200

/**
 * Adds the outcome of a run unless it was counted before, in which case `counted` is null. The run's
 * id becomes part of the progress itself, so the two can only be saved, exported or lost together.
 */
export function countOnce<T extends { progress: WorldView }>(
  progress: WorldView,
  runId: string,
  count: (progress: WorldView) => T,
): { progress: WorldView; counted: T | null } {
  if (progress.countedRuns.includes(runId)) return { progress, counted: null }
  const counted = count(progress)
  const countedRuns = [...counted.progress.countedRuns, runId].slice(-MAX_COUNTED)
  return { progress: { ...counted.progress, countedRuns }, counted }
}
