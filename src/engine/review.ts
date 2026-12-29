/**
 * Spaced repetition with Leitner boxes. A right answer moves a step up a box, which makes it come
 * back later. A wrong answer sends it back to box 1.
 */
import { addCount } from './count.ts'
import { addDays, isFromWrongClock, type Day } from './dates.ts'
import type { StepKey } from './keys.ts'

export interface ReviewItem {
  /** 1 to 5. */
  box: number
  dueDay: Day
  lastDay: Day
  /** Times answered wrong. */
  misses: number
}

export type ReviewSchedule = Readonly<Record<StepKey, ReviewItem>>

/** Days until the next review, for box 1 to 5. */
export const BOX_INTERVALS = [1, 3, 7, 14, 30] as const
export const MAX_BOX = BOX_INTERVALS.length
export const QUICK_REVIEW_SIZE = 10

export function intervalForBox(box: number): number {
  const index = Math.min(Math.max(box, 1), MAX_BOX) - 1
  return BOX_INTERVALS[index] ?? BOX_INTERVALS[0]
}

export function isDue(item: ReviewItem, today: Day): boolean {
  return item.dueDay <= today || isFromWrongClock(item.lastDay, today)
}

/** The item after one answer. Only the first try in a session should be passed in. */
export function scheduleReview(
  previous: ReviewItem | undefined,
  correct: boolean,
  today: Day,
): ReviewItem {
  const at = (box: number, misses: number): ReviewItem => ({
    box,
    dueDay: addDays(today, intervalForBox(box)),
    lastDay: today,
    misses,
  })
  if (!correct) return at(1, addCount(previous?.misses ?? 0, 1))
  if (!previous) return at(2, 0)
  // Seeing it again too early proves little, so the schedule stays as it was.
  if (!isDue(previous, today)) return previous
  return at(Math.min(previous.box + 1, MAX_BOX), previous.misses)
}

/** Applies the first try of every step in a session. */
export function updateSchedule(
  schedule: ReviewSchedule,
  firstTry: Readonly<Record<StepKey, boolean>>,
  today: Day,
): ReviewSchedule {
  const next = { ...schedule }
  for (const [key, correct] of Object.entries(firstTry)) {
    next[key] = scheduleReview(schedule[key], correct, today)
  }
  return next
}

/** Lowest box first, then most missed, then longest overdue. */
export function compareUrgency(
  [keyA, a]: readonly [StepKey, ReviewItem],
  [keyB, b]: readonly [StepKey, ReviewItem],
): number {
  return (
    a.box - b.box ||
    b.misses - a.misses ||
    a.dueDay.localeCompare(b.dueDay) ||
    keyA.localeCompare(keyB)
  )
}

/** All due steps, most urgent first. `exists` filters out steps that were removed from content. */
export function dueSteps(
  schedule: ReviewSchedule,
  today: Day,
  exists: (key: StepKey) => boolean,
): StepKey[] {
  return Object.entries(schedule)
    .filter(([key, item]) => isDue(item, today) && exists(key))
    .toSorted(compareUrgency)
    .map(([key]) => key)
}

export function pickQuickReview(due: readonly StepKey[]): StepKey[] {
  return due.slice(0, QUICK_REVIEW_SIZE)
}
