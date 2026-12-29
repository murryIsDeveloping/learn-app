/** Per-day counters, the daily goal and quests. */
import type { Day } from './dates.ts'
import { createRng, hashString, pickOne } from './random.ts'

export interface DayStats {
  xp: number
  /** Lessons and bosses finished, replays included. */
  lessons: number
  reviews: number
  /** Answers that were right first time. */
  correct: number
  /** Lessons and bosses finished without a mistake. */
  perfects: number
  /** Lessons and bosses finished with at least 2 stars. */
  goodRuns: number
  bestCombo: number
}

export const EMPTY_DAY: DayStats = {
  xp: 0,
  lessons: 0,
  reviews: 0,
  correct: 0,
  perfects: 0,
  goodRuns: 0,
  bestCombo: 0,
}

export const DAILY_GOALS = [20, 40, 60] as const
export type DailyGoal = (typeof DAILY_GOALS)[number]

export function isGoalReached(day: Pick<DayStats, 'xp'>, goal: DailyGoal): boolean {
  return day.xp >= goal
}

export interface Quest {
  id: string
  title: string
  icon: string
  metric: keyof DayStats
  target: number
}

/**
 * One quest comes from each group, so a day never has two of the same sort. Every quest can be done
 * by replaying lessons, whatever the learner has unlocked or finished. Keep it that way: no "beat a
 * boss", "start something new" or "review" quests, which are not possible every day.
 */
export const QUEST_GROUPS: readonly (readonly Quest[])[] = [
  [
    { id: 'lessons-1', title: 'Finish a lesson', icon: '📘', metric: 'lessons', target: 1 },
    { id: 'lessons-2', title: 'Finish 2 lessons', icon: '📚', metric: 'lessons', target: 2 },
    { id: 'xp-20', title: 'Earn 20 XP', icon: '⚡', metric: 'xp', target: 20 },
    { id: 'xp-30', title: 'Earn 30 XP', icon: '⚡', metric: 'xp', target: 30 },
  ],
  [
    { id: 'correct-6', title: 'Get 6 answers right first time', icon: '🎯', metric: 'correct', target: 6 },
    { id: 'correct-10', title: 'Get 10 answers right first time', icon: '🎯', metric: 'correct', target: 10 },
    { id: 'correct-15', title: 'Get 15 answers right first time', icon: '🏹', metric: 'correct', target: 15 },
  ],
  [
    { id: 'combo-3', title: 'Get 3 in a row', icon: '🔥', metric: 'bestCombo', target: 3 },
    { id: 'perfect-1', title: 'Finish a lesson with no mistakes', icon: '💎', metric: 'perfects', target: 1 },
    { id: 'good-runs-2', title: 'Earn 2 stars or more, twice', icon: '🌟', metric: 'goodRuns', target: 2 },
  ],
]

/** The same three quests all day, on every device. */
export function questsForDay(day: Day): Quest[] {
  const rng = createRng(hashString(`quests:${day}`))
  return QUEST_GROUPS.map((group) => pickOne(group, rng))
}

export function isQuestDone(quest: Pick<Quest, 'metric' | 'target'>, day: DayStats): boolean {
  return day[quest.metric] >= quest.target
}

/** For a progress bar: never more than the target. */
export function questProgress(quest: Pick<Quest, 'metric' | 'target'>, day: DayStats): number {
  return Math.min(day[quest.metric], quest.target)
}
