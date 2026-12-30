/** Stars, XP and levels. */
import type { LessonKind } from '../content/schema.ts'

export type Stars = 1 | 2 | 3

/** 3 for all right first time, 2 for 80% or more, otherwise 1. */
export function starsFor(firstTryCorrect: number, graded: number): Stars {
  if (firstTryCorrect >= graded) return 3
  // Whole numbers, because 0.8 cannot be represented exactly.
  return firstTryCorrect * 10 >= graded * 8 ? 2 : 1
}

/**
 * A mission takes longer than a lesson, but nobody can check that it was done. So it pays more than
 * finishing a lesson does, and less than the lowest daily goal: ticking one off never makes a day.
 */
export const XP = { lesson: 10, boss: 25, mission: 15, perCorrect: 1, perSpoken: 1, perfect: 6 } as const

export interface XpAward {
  /** For finishing. */
  base: number
  /** For answers that were right first time. */
  correct: number
  /** For phrases that were said and understood. Never needed for the perfect bonus. */
  spoken: number
  /** Bonus for no mistakes at all. */
  perfect: number
  /** What is really awarded: half of the parts, rounded down, for a replay. */
  total: number
  isReplay: boolean
}

export function lessonXp(result: {
  kind: LessonKind
  firstTryCorrect: number
  graded: number
  /** Different phrases that were understood. */
  spoken: number
  isReplay: boolean
}): XpAward {
  const base = XP[result.kind]
  const correct = result.firstTryCorrect * XP.perCorrect
  const spoken = result.spoken * XP.perSpoken
  const perfect = result.firstTryCorrect >= result.graded ? XP.perfect : 0
  const full = base + correct + spoken + perfect
  return {
    base,
    correct,
    spoken,
    perfect,
    total: result.isReplay ? Math.floor(full / 2) : full,
    isReplay: result.isReplay,
  }
}

/** A review has no base or perfect bonus, only XP per answer that was right first time. */
export function reviewXp(firstTryCorrect: number): XpAward {
  const correct = firstTryCorrect * XP.perCorrect
  return { base: 0, correct, spoken: 0, perfect: 0, total: correct, isReplay: false }
}

export const RANKS = [
  'Newcomer',
  'Tinkerer',
  'Explorer',
  'Pathfinder',
  'Adventurer',
  'Trailblazer',
  'Navigator',
  'Strategist',
  'Virtuoso',
  'Mastermind',
  'Luminary',
  'Legend',
] as const

/** Total XP at which a level starts: 0, 50, 150, 300, 500, 750... Each takes 50 more than the last. */
export function xpForLevel(level: number): number {
  return 25 * level * (level - 1)
}

export function levelForXp(xp: number): number {
  // Solves xpForLevel(level) = xp. Counting up from 1 would take seconds for a huge imported XP.
  const level = Math.floor((1 + Math.sqrt(1 + (4 * xp) / 25)) / 2)
  return level
}

/** Levels go on forever, the last rank is kept. */
export function rankForLevel(level: number, ranks: readonly string[] = RANKS): string {
  return ranks[Math.min(level, ranks.length) - 1] ?? RANKS[0]
}

export interface LevelInfo {
  level: number
  rank: string
  /** XP earned since this level started. */
  xpIntoLevel: number
  /** XP this level takes in total. */
  xpNeeded: number
}

export function levelInfo(xp: number, ranks: readonly string[] = RANKS): LevelInfo {
  const level = levelForXp(xp)
  const start = xpForLevel(level)
  return {
    level,
    rank: rankForLevel(level, ranks),
    xpIntoLevel: xp - start,
    xpNeeded: xpForLevel(level + 1) - start,
  }
}
