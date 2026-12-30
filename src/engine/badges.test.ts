import { describe, expect, it } from 'vitest'
import { EMPTY_VIEW } from '../../tests/helpers/progress.ts'
import { fixtureModule } from '../../tests/helpers/content.ts'
import { allBadges, BADGES, countCompleted, countModulesTried, newlyEarned } from './badges.ts'
import { EMPTY_TOTALS, type LessonRecord } from './progress.ts'
import { EMPTY_STREAK } from './streak.ts'
import type { WorldView } from './worlds.ts'

const modules = [fixtureModule('coffee'), fixtureModule('tea'), fixtureModule('espresso')]
const done: LessonRecord = { stars: 1, completions: 1, losses: 0, firstCompletedAt: 1 }
const lost: LessonRecord = { stars: 0, completions: 0, losses: 1, firstCompletedAt: null }
const records = (...keys: string[]) => Object.fromEntries(keys.map((key) => [key, done]))
const earned = (changes: Partial<WorldView>) => newlyEarned({ ...EMPTY_VIEW, ...changes }, modules).map((badge) => badge.id)
const totals = (changes: Partial<WorldView['totals']>) => ({ totals: { ...EMPTY_TOTALS, ...changes } })
const best = (days: number) => ({ streak: { ...EMPTY_STREAK, best: days } })

describe('badges', () => {
  it('are unique and none is free', () => {
    expect(new Set(BADGES.map((badge) => badge.id)).size).toBe(BADGES.length)
    expect(earned({})).toEqual([])
  })
  it.each<[string, Partial<WorldView>, Partial<WorldView>]>([
    ['comeback-kid', totals({ comebacks: 0 }), totals({ comebacks: 1 })],
    ['flawless', totals({ perfects: 0 }), totals({ perfects: 1 })],
    ['perfectionist', totals({ perfects: 14 }), totals({ perfects: 15 })],
    ['combo-8', totals({ bestCombo: 7 }), totals({ bestCombo: 8 })],
    ['memory-keeper', totals({ reviews: 9 }), totals({ reviews: 10 })],
    ['quest-master', totals({ questDays: 4 }), totals({ questDays: 5 })],
    ['streak-3', best(2), best(3)],
    ['streak-7', best(6), best(7)],
    ['streak-30', best(29), best(30)],
    ['level-10', { xp: 2249 }, { xp: 2250 }],
    ['first-steps', { lessons: { 'coffee/taste': lost } }, { lessons: records('coffee/taste') }],
    ['boss-slayer', { lessons: { 'coffee/basics-boss': lost, ...records('coffee/taste') } }, { lessons: records('coffee/basics-boss') }],
    ['curious-mind', { lessons: { ...records('coffee/x', 'tea/x', 'tea/y'), 'espresso/x': lost } }, { lessons: records('coffee/x', 'tea/x', 'espresso/x') }],
  ])('%s is earned at its target', (id, before, after) => {
    expect(earned(before)).not.toContain(id)
    expect(earned(after)).toContain(id)
  })
  it('for many lessons and bosses count content that exists', () => {
    const many = (count: number, kind: 'lessons' | 'boss') => {
      const units = Array.from({ length: count }, (_, i) => ({ id: `u${i}`, title: 'U', description: 'U', icon: '🌱', lessons: [`l${i}`], boss: `b${i}` }))
      const module = { ...modules[0]!, id: 'big', units }
      const lessons = Object.fromEntries(units.map((_, i) => [`big/${kind === 'boss' ? 'b' : 'l'}${i}`, done]))
      return newlyEarned({ ...EMPTY_VIEW, lessons }, [module]).map((badge) => badge.id)
    }
    expect(many(9, 'lessons')).not.toContain('on-a-roll')
    expect(many(10, 'lessons')).toContain('on-a-roll')
    expect(many(49, 'lessons')).not.toContain('half-century')
    expect(many(50, 'lessons')).toContain('half-century')
    expect(many(4, 'boss')).not.toContain('boss-hunter')
    expect(many(5, 'boss')).toContain('boss-hunter')
  })
  it('exist for every module and need all of it', () => {
    const badge = allBadges(modules).find(({ id }) => id === 'module/tea')
    expect(badge).toMatchObject({ title: 'Tea', icon: '🍵', target: 2 })
    expect(earned({ lessons: records('tea/steeping') })).not.toContain('module/tea')
    expect(earned({ lessons: records('tea/steeping', 'tea/leaves-boss') })).toContain('module/tea')
    expect(allBadges(modules)).toHaveLength(BADGES.length + modules.length)
  })
  it('are not given twice', () => {
    expect(earned({ ...totals({ perfects: 1 }), badges: { flawless: 5 } })).not.toContain('flawless')
  })
})

it('counts', () => {
  const lessons = { ...records('coffee/taste', 'coffee/basics-boss', 'tea/steeping', 'gone/away'), 'tea/leaves-boss': lost }
  expect(countCompleted({ lessons }, modules, 'any')).toBe(3)
  expect(countCompleted({ lessons }, modules, 'boss')).toBe(1)
  expect(countModulesTried(lessons, modules)).toBe(2)
  expect(countModulesTried({ 'coffee-beans/taste': done }, modules)).toBe(0)
})
