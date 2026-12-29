import { describe, expect, it } from 'vitest'
import { fixtureModule } from '../../tests/helpers/content.ts'
import { buildPath, isPlayable, moduleProgress, nextNode } from './path.ts'
import type { LessonRecord } from './progress.ts'

const coffee = fixtureModule('coffee')
const done = (stars: 1 | 2 | 3 = 3): LessonRecord => ({ stars, completions: 1, losses: 0, firstCompletedAt: 1 })
const lost: LessonRecord = { stars: 0, completions: 0, losses: 2, firstCompletedAt: null }
const statuses = (records: Record<string, LessonRecord>, module = coffee) =>
  buildPath(module, records).map((unit) => unit.nodes.map((node) => node.status))

describe('buildPath', () => {
  it('opens only the first lesson at the start', () => {
    expect(statuses({})).toEqual([['available', 'locked', 'locked'], ['locked', 'locked']])
  })
  it('opens lessons in order, then the boss', () => {
    expect(statuses({ 'coffee/taste': done() })[0]).toEqual(['completed', 'available', 'locked'])
    expect(statuses({ 'coffee/taste': done(), 'coffee/tools': done() })[0]).toEqual(['completed', 'completed', 'available'])
  })
  it('opens the next unit only when the boss is beaten', () => {
    const lessons = { 'coffee/taste': done(), 'coffee/tools': done() }
    expect(statuses({ ...lessons, 'coffee/basics-boss': lost })).toEqual([['completed', 'completed', 'available'], ['locked', 'locked']])
    expect(statuses({ ...lessons, 'coffee/basics-boss': done() })[1]).toEqual(['available', 'locked'])
  })
  it('ignores progress of other modules', () => {
    expect(statuses({ 'tea/taste': done() })[0]?.[0]).toBe('available')
  })
  it('keeps finished work open when a lesson is added later', () => {
    const grown = structuredClone(coffee)
    grown.units[0]!.lessons = ['taste', 'new-one', 'tools']
    const records = { 'coffee/taste': done(), 'coffee/tools': done(), 'coffee/basics-boss': done() }
    expect(statuses(records, grown)).toEqual([['completed', 'available', 'completed', 'completed'], ['available', 'locked']])
    const unbeaten = { 'coffee/taste': done(), 'coffee/tools': done() }
    expect(statuses(unbeaten, grown)[0]).toEqual(['completed', 'available', 'completed', 'locked'])
  })
  it('opens a unit when the boss right before it is beaten, whatever came earlier', () => {
    // Unit 1 got a new boss after the learner had already beaten unit 2.
    const grown = structuredClone(coffee)
    grown.units[0]!.boss = 'replacement-boss'
    grown.units.push({ ...grown.units[1]!, id: 'serving', lessons: ['pouring', 'art'], boss: 'serving-boss' })
    const records = { 'coffee/taste': done(), 'coffee/tools': done(), 'coffee/recipes': done(), 'coffee/brewing-boss': done() }
    const path = buildPath(grown, records)
    expect(path.map((unit) => [unit.isUnlocked, unit.isBeaten])).toEqual([[true, false], [false, true], [true, false]])
    expect(path.map((unit) => unit.nodes.map((node) => node.status))).toEqual([
      ['completed', 'completed', 'available'], ['completed', 'completed'], ['available', 'locked', 'locked'],
    ])
  })
  it('describes units and stars', () => {
    const [first, second] = buildPath(coffee, { 'coffee/taste': done(2), 'coffee/basics-boss': done() })
    expect(first).toMatchObject({ unitId: 'basics', isUnlocked: true, isBeaten: true })
    expect(first?.nodes.map(({ kind, stars }) => [kind, stars])).toEqual([['lesson', 2], ['lesson', 0], ['boss', 3]])
    expect(second).toMatchObject({ unitId: 'brewing', isUnlocked: true, isBeaten: false })
  })
})

it('finds where to continue and what can be played', () => {
  const path = buildPath(coffee, { 'coffee/taste': done() })
  expect(nextNode(path)?.lessonId).toBe('tools')
  expect(isPlayable(path, 'taste')).toBe(true)
  expect(isPlayable(path, 'tools')).toBe(true)
  expect(isPlayable(path, 'basics-boss')).toBe(false)
  expect(isPlayable(path, 'unknown')).toBe(false)
})

it('adds up a module', () => {
  const all = Object.fromEntries(['taste', 'tools', 'basics-boss', 'recipes', 'brewing-boss'].map((id) => [`coffee/${id}`, done(2)]))
  expect(moduleProgress(buildPath(coffee, all))).toEqual({ completed: 5, total: 5, stars: 10, maxStars: 15 })
  expect(nextNode(buildPath(coffee, all))).toBeNull()
  expect(moduleProgress(buildPath(coffee, { 'coffee/basics-boss': lost }))).toEqual({ completed: 0, total: 5, stars: 0, maxStars: 15 })
})
