/** From what the learner did to what the tree shows. Plain numbers in, no idea what the lessons are about. */
import type { TreeUnit } from './grow.ts'

export interface PlayedLesson {
  /** 1 to 3. */
  stars: number
  /** When it was finished for the first time, in epoch milliseconds. */
  finishedAt: number
}

export interface PlayedUnit {
  /** Finished lessons, the boss included. */
  lessons: readonly PlayedLesson[]
  isDone: boolean
}

export interface SprigSpot {
  unit: number
  index: number
}

export interface TreeProgress {
  units: TreeUnit[]
  /** The sprig of the lesson that was finished last, to light it up. */
  newest: SprigSpot | null
}

const startOf = (unit: PlayedUnit) => Math.min(...unit.lessons.map((lesson) => lesson.finishedAt))

/**
 * Units and lessons are put in the order in which they were first finished, not in the order of the path.
 * So playing two modules in turn, or a lesson that is added in front of old ones, never moves what has
 * grown already.
 */
export function treeProgress(played: readonly PlayedUnit[]): TreeProgress {
  const started = played.filter((unit) => unit.lessons.length > 0).toSorted((a, b) => startOf(a) - startOf(b))
  const orders = started.map((unit) => unit.lessons.toSorted((a, b) => a.finishedAt - b.finishedAt))
  const last = Math.max(...orders.flat().map((lesson) => lesson.finishedAt))
  const unit = orders.findLastIndex((lessons) => lessons.at(-1)?.finishedAt === last)
  return {
    units: started.map(({ isDone }, index) => ({ sprigs: (orders[index] ?? []).map((lesson) => lesson.stars), isDone })),
    newest: unit === -1 ? null : { unit, index: (orders[unit]?.length ?? 0) - 1 },
  }
}

/** Reviews that are due at once dry the soil completely. */
const DUE_WHEN_DRY = 10
export const thirstFor = (due: number): number => Math.min(1, Math.max(0, due) / DUE_WHEN_DRY)
/** From here on the leaves are duller and the soil is pale. */
export const isThirsty = (thirst: number): boolean => thirst > 0.4
