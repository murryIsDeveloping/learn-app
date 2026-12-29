/**
 * Daily streaks, based on local calendar days.
 *
 * - DST needs no special care, because days are compared by date and not by hours.
 * - Flying west can repeat a date or go back one day. That never costs or earns anything.
 * - Flying east can skip a date. It does not count as missed if the learner's previous time zone
 *   never got that far.
 * - A clock that was wrong and is corrected backwards keeps the streak and resumes from today.
 */
import { addCount } from './count.ts'
import { daysBetween, isFromWrongClock, isTimeZone, localDay, type Clock, type Day } from './dates.ts'

export interface Streak {
  current: number
  best: number
  /** Freezes in hand. */
  freezes: number
  lastDay: Day | null
  /** Where the learner was on lastDay. */
  lastTimeZone: string | null
}

export const MAX_FREEZES = 2
export const FREEZE_EVERY_DAYS = 7

export const EMPTY_STREAK: Streak = {
  current: 0,
  best: 0,
  freezes: 0,
  lastDay: null,
  lastTimeZone: null,
}

/** Whole days without activity between lastDay and today. */
export function missedDays(streak: Pick<Streak, 'lastDay' | 'lastTimeZone'>, clock: Clock): number {
  if (streak.lastDay === null) return 0
  const gap = daysBetween(streak.lastDay, localDay(clock))
  const zone = streak.lastTimeZone
  const gapInLastZone =
    zone !== null && isTimeZone(zone)
      ? daysBetween(streak.lastDay, localDay({ now: clock.now, timeZone: zone }))
      : gap
  return Math.max(0, Math.min(gap, gapInLastZone) - 1)
}

export interface StreakChange {
  streak: Streak
  /** False when today already counted. */
  extended: boolean
  /** A longer streak was lost and this activity starts a new one. */
  lost: boolean
  freezesUsed: number
  freezeEarned: boolean
}

/** Counts a finished lesson or review. */
export function recordActivity(streak: Streak, clock: Clock): StreakChange {
  const today = localDay(clock)
  const unchanged = { streak, extended: false, lost: false, freezesUsed: 0, freezeEarned: false }
  if (streak.lastDay !== null) {
    if (isFromWrongClock(streak.lastDay, today)) {
      return {
        ...unchanged,
        streak: { ...streak, lastDay: today, lastTimeZone: clock.timeZone },
      }
    }
    if (today <= streak.lastDay) return unchanged
  }
  const missed = missedDays(streak, clock)
  const freezesUsed = Math.min(missed, streak.freezes)
  const survived = missed <= streak.freezes
  const current = survived ? addCount(streak.current, 1) : 1
  const freezesLeft = streak.freezes - freezesUsed
  const freezeEarned = current % FREEZE_EVERY_DAYS === 0 && freezesLeft < MAX_FREEZES
  return {
    streak: {
      current,
      best: Math.max(streak.best, current),
      freezes: freezesLeft + (freezeEarned ? 1 : 0),
      lastDay: today,
      lastTimeZone: clock.timeZone,
    },
    extended: true,
    lost: !survived && streak.current > 0,
    freezesUsed,
    freezeEarned,
  }
}

export interface StreakView {
  /** What to show now: 0 once too many days were missed, even before the next activity. */
  current: number
  best: number
  freezes: number
  activeToday: boolean
}

/** The streak as of now. Does not change anything. */
export function viewStreak(streak: Streak, clock: Clock): StreakView {
  const today = localDay(clock)
  const missed = missedDays(streak, clock)
  return {
    current: missed <= streak.freezes ? streak.current : 0,
    best: streak.best,
    freezes: Math.max(0, streak.freezes - missed),
    activeToday:
      streak.lastDay !== null &&
      today <= streak.lastDay &&
      !isFromWrongClock(streak.lastDay, today),
  }
}
