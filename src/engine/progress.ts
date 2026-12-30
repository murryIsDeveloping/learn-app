/** Everything that is remembered about the learner. `src/storage` validates and saves it. */
import type { DailyGoal, DayStats } from './daily.ts'
import type { Day } from './dates.ts'
import type { LessonKey } from './keys.ts'
import type { ReviewSchedule } from './review.ts'
import type { Bookmark } from './side-quests.ts'
import { EMPTY_STREAK, type Streak } from './streak.ts'

export interface LessonRecord {
  /** Best result, 0 when never finished (a boss that was only lost). */
  stars: 0 | 1 | 2 | 3
  completions: number
  /** Lost boss attempts. */
  losses: number
  /** Epoch milliseconds, null when never finished. */
  firstCompletedAt: number | null
}

export type LessonRecords = Readonly<Record<LessonKey, LessonRecord>>

export interface MissionRecord {
  /** Epoch milliseconds, null when it was unticked. */
  doneAt: number | null
}

export interface Totals {
  correct: number
  perfects: number
  bestCombo: number
  reviews: number
  /** Days on which all quests were done. */
  questDays: number
  /** Bosses beaten after losing to them at least once. */
  comebacks: number
}

export interface Settings {
  dailyGoal: DailyGoal
  sound: boolean
  haptics: boolean
}

/** Badge id to when it was earned, in epoch milliseconds. */
export type EarnedBadges = Readonly<Record<string, number>>

export type WorldId = string

/** What each world counts for itself. */
export interface WorldProgress {
  xp: number
  days: Readonly<Record<Day, DayStats>>
  totals: Totals
  badges: EarnedBadges
  /**
   * What the learner picked for the look of this world, such as a pot. Names and values belong to its
   * scene, which has to cope with ones it does not know.
   */
  look: Readonly<Record<string, string>>
}

/** All that is saved. To work with it, take a worldView(). Lessons and the like name their module, and that its world. */
export interface Progress {
  lessons: LessonRecords
  streak: Streak
  /** Only those that belong to no single world, see isSharedBadge(). */
  badges: EarnedBadges
  review: ReviewSchedule
  settings: Settings
  /** Missions that were ever ticked off, by the lesson they belong to. A record means its XP was given. */
  missions: Readonly<Record<LessonKey, MissionRecord>>
  /** Questions to build a side quest for, by their code. */
  bookmarks: Readonly<Record<string, Bookmark>>
  /** Ids of the runs that are already part of this progress, oldest first. See countOnce(). */
  countedRuns: readonly string[]
  /** Also worlds that are not in the content any more. */
  worlds: Readonly<Record<WorldId, WorldProgress>>
}

export const EMPTY_TOTALS: Totals = {
  correct: 0,
  perfects: 0,
  bestCombo: 0,
  reviews: 0,
  questDays: 0,
  comebacks: 0,
}

export const DEFAULT_SETTINGS: Settings = { dailyGoal: 20, sound: false, haptics: true }

export const EMPTY_WORLD: WorldProgress = { xp: 0, days: {}, totals: EMPTY_TOTALS, badges: {}, look: {} }

export const EMPTY_PROGRESS: Progress = {
  lessons: {},
  streak: EMPTY_STREAK,
  badges: {},
  review: {},
  settings: DEFAULT_SETTINGS,
  missions: {},
  bookmarks: {},
  countedRuns: [],
  worlds: {},
}

export const EMPTY_LESSON_RECORD: LessonRecord = {
  stars: 0,
  completions: 0,
  losses: 0,
  firstCompletedAt: null,
}

export function isCompleted(record: LessonRecord | undefined): boolean {
  return record !== undefined && record.completions > 0
}

export function updateSettings<T extends Pick<Progress, 'settings'>>(progress: T, changes: Partial<Settings>): T {
  return { ...progress, settings: { ...progress.settings, ...changes } }
}
