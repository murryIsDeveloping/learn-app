import { describe, expect, it } from 'vitest'
import { lessonXp, levelForXp, levelInfo, rankForLevel, RANKS, reviewXp, starsFor, xpForLevel } from './scoring.ts'

describe('starsFor', () => {
  it.each([
    [10, 10, 3], [9, 10, 2], [8, 10, 2], [7, 10, 1], [0, 10, 1],
    [4, 5, 2], [3, 5, 1], [5, 6, 2], [4, 6, 1], [7, 9, 1], [0, 0, 3],
  ])('%i of %i gives %i', (correct, graded, stars) => {
    expect(starsFor(correct, graded)).toBe(stars)
  })
})

describe('lessonXp', () => {
  const lesson = { kind: 'lesson', graded: 6, spoken: 0, isReplay: false } as const
  it('adds base, correct answers and the perfect bonus', () => {
    expect(lessonXp({ ...lesson, firstTryCorrect: 6 })).toEqual({ base: 10, correct: 6, spoken: 0, perfect: 6, total: 22, isReplay: false })
    expect(lessonXp({ ...lesson, firstTryCorrect: 5 })).toEqual({ base: 10, correct: 5, spoken: 0, perfect: 0, total: 15, isReplay: false })
    expect(lessonXp({ kind: 'boss', graded: 10, firstTryCorrect: 10, isReplay: false, spoken: 0 }).total).toBe(41)
  })
  it('adds 1 XP per phrase that was understood, apart from the perfect bonus', () => {
    expect(lessonXp({ ...lesson, firstTryCorrect: 5, spoken: 3 })).toMatchObject({ spoken: 3, perfect: 0, total: 18 })
    expect(lessonXp({ ...lesson, firstTryCorrect: 6, spoken: 3, isReplay: true })).toMatchObject({ spoken: 3, total: 12 })
  })
  it('halves replays and rounds down', () => {
    expect(lessonXp({ ...lesson, firstTryCorrect: 6, isReplay: true })).toEqual({ base: 10, correct: 6, spoken: 0, perfect: 6, total: 11, isReplay: true })
    expect(lessonXp({ ...lesson, firstTryCorrect: 4, isReplay: true }).total).toBe(7)
  })
})

it('gives reviews 1 XP per right answer', () => {
  expect(reviewXp(7)).toEqual({ base: 0, correct: 7, spoken: 0, perfect: 0, total: 7, isReplay: false })
})

describe('levels', () => {
  it('start at growing thresholds', () => {
    expect([1, 2, 3, 4, 5, 10].map(xpForLevel)).toEqual([0, 50, 150, 300, 500, 2250])
  })
  it.each([[0, 1], [49, 1], [50, 2], [149, 2], [150, 3], [2249, 9], [2250, 10]])('%i XP is level %i', (xp, level) => {
    expect(levelForXp(xp)).toBe(level)
  })
  it('are right around every threshold, and quick for any XP', () => {
    for (let level = 2; level < 3000; level++) {
      const start = xpForLevel(level)
      expect([levelForXp(start - 1), levelForXp(start)]).toEqual([level - 1, level])
    }
    expect(levelForXp(Number.MAX_SAFE_INTEGER)).toBeGreaterThan(18_000_000)
  })
  it('describe the way to the next level', () => {
    expect(levelInfo(170)).toEqual({ level: 3, rank: 'Explorer', xpIntoLevel: 20, xpNeeded: 150 })
    expect(levelInfo(0)).toEqual({ level: 1, rank: 'Newcomer', xpIntoLevel: 0, xpNeeded: 50 })
  })
  it('keep the last rank for ever', () => {
    expect(rankForLevel(1)).toBe('Newcomer')
    expect(rankForLevel(RANKS.length - 1)).toBe('Luminary')
    expect(rankForLevel(RANKS.length)).toBe('Legend')
    expect(rankForLevel(99)).toBe('Legend')
  })
})
