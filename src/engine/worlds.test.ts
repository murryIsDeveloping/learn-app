import { describe, expect, it } from 'vitest'
import { EMPTY_VIEW, playSession, SEASONED, SEASONED_VIEW, WORLD } from '../../tests/helpers/progress.ts'
import { finishLesson } from './finish.ts'
import { EMPTY_PROGRESS } from './progress.ts'
import { changeWorld, isSharedBadge, putWorld, totalXp, worldView } from './worlds.ts'

const { security, garden } = SEASONED.worlds

describe('worldView', () => {
  it('has one world beside what is shared, and nothing of the others', () => {
    const { worlds: _, ...shared } = SEASONED
    expect(SEASONED_VIEW).toEqual({ ...shared, ...security, badges: { 'streak-3': 1100, 'first-steps': 1000, 'module/juice': 2000 } })
    expect(worldView(SEASONED, 'garden')).toEqual({ ...shared, ...garden, badges: { 'streak-3': 1100, 'first-steps': 1600, flawless: 1650 } })
  })
  it('is empty for a world without play, but keeps what is shared', () => {
    expect(worldView(SEASONED, 'new')).toMatchObject({ xp: 0, days: {}, badges: { 'streak-3': 1100 }, streak: SEASONED.streak, lessons: SEASONED.lessons })
  })
})

describe('putWorld', () => {
  it('is the reverse of worldView', () => {
    expect(putWorld(SEASONED, WORLD, SEASONED_VIEW)).toEqual(SEASONED)
    expect(putWorld(SEASONED, 'garden', worldView(SEASONED, 'garden'))).toEqual(SEASONED)
  })
  it('puts every badge where it belongs', () => {
    const view = { ...SEASONED_VIEW, badges: { ...SEASONED_VIEW.badges, 'streak-7': 5, flawless: 6 } }
    const after = putWorld(SEASONED, WORLD, view)
    expect(after.badges).toEqual({ 'streak-3': 1100, 'streak-7': 5 })
    expect(after.worlds).toEqual({ garden, security: { ...security, badges: { ...security?.badges, flawless: 6 } } })
    expect(['streak-3', 'on-a-streak', 'module/streak-3'].map(isSharedBadge)).toEqual([true, false, false])
  })
})

it('a finished lesson counts in its own world, and for the streak of all', () => {
  const clock = { now: Date.parse('2026-05-10T12:00Z'), timeZone: 'UTC' }
  const session = playSession('lesson', 'qqqq')
  const result = { moduleId: 'moss', lessonId: 'water', kind: 'lesson' as const, session }
  const after = changeWorld(SEASONED, 'garden', (view) => finishLesson(view, result, [], clock))
  expect(after.rewards.xp.total).toBe(20)
  expect(after.progress.worlds['security']).toEqual(security)
  expect(after.progress.worlds['garden']).toMatchObject({ xp: 97, days: { '2026-05-10': { xp: 36, lessons: 2 } } })
  expect(after.progress.streak.current).toBe(5)
  expect(after.progress.lessons).toEqual({ ...SEASONED.lessons, 'moss/water': expect.objectContaining({ completions: 1 }) })
  // The next world does not get the shared badge again.
  const streak = { ...SEASONED.streak, current: 6, best: 6 }
  const seventh = changeWorld({ ...SEASONED, streak }, 'garden', (view) => finishLesson(view, result, [], clock))
  expect(seventh.rewards.badges.map(({ id }) => id)).toContain('streak-7')
  const other = changeWorld(seventh.progress, WORLD, (view) => finishLesson(view, result, [], clock))
  expect(other.rewards.badges.map(({ id }) => id)).not.toContain('streak-7')
})

it('passes on what a change returns', () => {
  expect(changeWorld(EMPTY_PROGRESS, 'new', () => ({ progress: { ...EMPTY_VIEW, xp: 4 }, note: 'hi' }))).toMatchObject({ note: 'hi', progress: { worlds: { new: { xp: 4 } } } })
})

it('adds up the XP of all worlds', () => {
  expect(totalXp(SEASONED)).toBe(197)
  expect(totalXp(EMPTY_PROGRESS)).toBe(0)
})
