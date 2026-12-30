/**
 * Applies a finished session to the learner's progress. These are the only functions that change
 * progress after play, and each returns the new progress plus everything worth celebrating.
 */
import type { LessonKind, Module } from '../content/schema.ts'
import { newlyEarned, type Badge } from './badges.ts'
import { addCount } from './count.ts'
import { EMPTY_DAY, isGoalReached, isQuestDone, questsForDay, type DayStats, type Quest } from './daily.ts'
import { localDay, type Clock } from './dates.ts'
import { lessonKey } from './keys.ts'
import {
  EMPTY_LESSON_RECORD,
  isCompleted,
  type LessonRecord,
  type Totals,
} from './progress.ts'
import { updateSchedule } from './review.ts'
import { lessonXp, levelForXp, reviewXp, starsFor, type Stars, type XpAward } from './scoring.ts'
import { countFirstTryCorrect, type Session } from './session.ts'
import { recordActivity, type StreakChange } from './streak.ts'
import type { WorldView } from './worlds.ts'

export interface GainRewards {
  levelBefore: number
  levelAfter: number
  /** True when this reached the daily goal, not when it was already reached. */
  goalReached: boolean
  /** Quests and badges completed by this. */
  quests: Quest[]
  badges: Badge[]
}

export interface Rewards extends GainRewards {
  xp: XpAward
  streak: StreakChange
}

export interface LessonRewards extends Rewards {
  stars: Stars
  isNewBest: boolean
  isFirstCompletion: boolean
}

export interface LessonResult {
  moduleId: string
  lessonId: string
  kind: LessonKind
  /** Must be won. Its step keys must come from stepKey(). */
  session: Session
}

export function addToDay(day: DayStats, gained: DayStats): DayStats {
  return {
    xp: addCount(day.xp, gained.xp),
    lessons: addCount(day.lessons, gained.lessons),
    reviews: addCount(day.reviews, gained.reviews),
    correct: addCount(day.correct, gained.correct),
    perfects: addCount(day.perfects, gained.perfects),
    goodRuns: addCount(day.goodRuns, gained.goodRuns),
    bestCombo: Math.max(day.bestCombo, gained.bestCombo),
  }
}

export function completeRecord(record: LessonRecord, stars: Stars, now: number): LessonRecord {
  return {
    ...record,
    stars: Math.max(record.stars, stars) as Stars,
    completions: addCount(record.completions, 1),
    firstCompletedAt: record.firstCompletedAt ?? now,
  }
}

function addToTotals(
  totals: Totals,
  gained: DayStats,
  flags: { allQuestsDone: boolean; isComeback: boolean },
): Totals {
  return {
    correct: addCount(totals.correct, gained.correct),
    perfects: addCount(totals.perfects, gained.perfects),
    bestCombo: Math.max(totals.bestCombo, gained.bestCombo),
    reviews: addCount(totals.reviews, gained.reviews),
    questDays: addCount(totals.questDays, flags.allQuestsDone ? 1 : 0),
    comebacks: addCount(totals.comebacks, flags.isComeback ? 1 : 0),
  }
}

export interface Gain {
  gained: DayStats
  isComeback: boolean
  modules: readonly Module[]
  clock: Clock
}

/** Adds what was gained to the day and the totals, and hands out what that completes. */
export function awardGain(progress: WorldView, input: Gain): { progress: WorldView; rewards: GainRewards } {
  const { gained, clock } = input
  const today = localDay(clock)
  const before = progress.days[today] ?? EMPTY_DAY
  const after = addToDay(before, gained)
  const goal = progress.settings.dailyGoal
  const goalReached = !isGoalReached(before, goal) && isGoalReached(after, goal)
  const dayQuests = questsForDay(today)
  const quests = dayQuests.filter((q) => !isQuestDone(q, before) && isQuestDone(q, after))
  const allQuestsDone = quests.length > 0 && dayQuests.every((quest) => isQuestDone(quest, after))
  const updated: WorldView = {
    ...progress,
    xp: addCount(progress.xp, gained.xp),
    days: { ...progress.days, [today]: after },
    totals: addToTotals(progress.totals, gained, {
      allQuestsDone,
      isComeback: input.isComeback,
    }),
  }
  const badges = newlyEarned(updated, input.modules)
  return {
    progress: {
      ...updated,
      badges: {
        ...updated.badges,
        ...Object.fromEntries(badges.map((badge) => [badge.id, clock.now])),
      },
    },
    rewards: {
      levelBefore: levelForXp(progress.xp),
      levelAfter: levelForXp(updated.xp),
      goalReached,
      quests,
      badges,
    },
  }
}

/** The part that lessons, bosses and reviews share. */
function applySession(
  progress: WorldView,
  { session, xp, ...gain }: Gain & { session: Session; xp: XpAward },
): { progress: WorldView; rewards: Rewards } {
  const streak = recordActivity(progress.streak, gain.clock)
  const review = updateSchedule(progress.review, session.firstTry, localDay(gain.clock))
  const awarded = awardGain({ ...progress, streak: streak.streak, review }, gain)
  return { progress: awarded.progress, rewards: { ...awarded.rewards, xp, streak } }
}

function requirePhase(session: Session, phase: 'won' | 'lost'): void {
  if (session.phase === phase) return
  throw new Error(`Expected a session that is ${phase}, but it is ${session.phase}`)
}

/** Call when a lesson or boss session is won. */
export function finishLesson(
  progress: WorldView,
  result: LessonResult,
  modules: readonly Module[],
  clock: Clock,
): { progress: WorldView; rewards: LessonRewards } {
  const { session, kind } = result
  requirePhase(session, 'won')
  const key = lessonKey(result.moduleId, result.lessonId)
  const record = progress.lessons[key] ?? EMPTY_LESSON_RECORD
  const isReplay = isCompleted(record)
  const firstTryCorrect = countFirstTryCorrect(session)
  const stars = starsFor(firstTryCorrect, session.gradedTotal)
  const xp = lessonXp({ kind, firstTryCorrect, graded: session.gradedTotal, spoken: session.spoken.length, isReplay })

  const applied = applySession(
    { ...progress, lessons: { ...progress.lessons, [key]: completeRecord(record, stars, clock.now) } },
    {
      session,
      xp,
      gained: {
        xp: xp.total,
        lessons: 1,
        reviews: 0,
        correct: firstTryCorrect,
        perfects: stars === 3 ? 1 : 0,
        goodRuns: stars >= 2 ? 1 : 0,
        bestCombo: session.bestCombo,
      },
      isComeback: kind === 'boss' && !isReplay && record.losses > 0,
      modules,
      clock,
    },
  )
  return {
    progress: applied.progress,
    rewards: {
      ...applied.rewards,
      stars,
      isNewBest: stars > record.stars,
      isFirstCompletion: !isReplay,
    },
  }
}

/** Call when a review session is won. */
export function finishReview(
  progress: WorldView,
  session: Session,
  modules: readonly Module[],
  clock: Clock,
): { progress: WorldView; rewards: Rewards } {
  requirePhase(session, 'won')
  const correct = countFirstTryCorrect(session)
  const xp = reviewXp(correct)
  return applySession(progress, {
    session,
    xp,
    gained: { ...EMPTY_DAY, xp: xp.total, reviews: 1, correct, bestCombo: session.bestCombo },
    isComeback: false,
    modules,
    clock,
  })
}

/**
 * Call when a boss session is lost. Nothing was finished, so there is no XP and the streak does not
 * count, but the answers still shape what comes up in review.
 */
export function recordBossLoss(
  progress: WorldView,
  result: Pick<LessonResult, 'moduleId' | 'lessonId' | 'session'>,
  clock: Clock,
): WorldView {
  requirePhase(result.session, 'lost')
  const key = lessonKey(result.moduleId, result.lessonId)
  const record = progress.lessons[key] ?? EMPTY_LESSON_RECORD
  return {
    ...progress,
    lessons: { ...progress.lessons, [key]: { ...record, losses: addCount(record.losses, 1) } },
    review: updateSchedule(progress.review, result.session.firstTry, localDay(clock)),
  }
}
