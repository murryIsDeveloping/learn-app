import { expect, it } from 'vitest'
import type { Module } from '../content/schema.ts'
import { contentsOf, findGains, parseContents } from './contents.ts'
import type { LessonRecords } from './progress.ts'
import { arrangeShelves, lastFinishedAt } from './shelves.ts'

const module = (id: string, category: string, lessons = 2) => ({
  id, category, units: [{ id: 'u', lessons: Array.from({ length: lessons - 1 }, (_, n) => `l${n}`), boss: 'boss' }],
}) as unknown as Module
const done = (at: number | null) => ({ stars: 1, completions: 1, losses: 0, firstCompletedAt: at }) as const
const names = (modules: readonly Module[]) => modules.map(({ id }) => id).join(' ')
const arrange = (modules: Module[], records: LessonRecords, ...fresh: string[]) => {
  const { started, shelves, finished } = arrangeShelves(modules, records, ({ id }) => fresh.includes(id))
  return { started: names(started), shelves: shelves.map((shelf) => `${shelf.name}: ${names(shelf.modules)}`), finished: names(finished) }
}

const all = [module('a', 'Bread'), module('b', 'Bread'), module('c', 'Music'), module('d', 'Bread'), module('e', 'Music')]

it('puts what was not played on a shelf per category, in the given order', () => {
  expect(arrange(all, {})).toEqual({ started: '', shelves: ['Bread: a b d', 'Music: c e'], finished: '' })
})

it('takes started and finished ones off the shelves, the latest started first', () => {
  const records = { 'a/l0': done(5), 'b/l0': done(1), 'b/boss': done(2), 'c/l0': done(9), 'e/l0': done(7) }
  expect(arrange(all, records)).toEqual({ started: 'c e a', shelves: ['Bread: d'], finished: 'b' })
  // A shelf keeps its place.
  const mixed = [module('a', 'Bread'), module('c', 'Music'), module('b', 'Bread')]
  expect(arrange(mixed, { 'a/l0': done(1) }).shelves).toEqual(['Bread: b', 'Music: c'])
})

it('puts new ones first on their shelf, and that shelf first', () => {
  expect(arrange(all, {}, 'e').shelves).toEqual(['Music: e c', 'Bread: a b d'])
  expect(arrange(all, {}, 'd', 'b').shelves).toEqual(['Bread: b d a', 'Music: c e'])
  expect(arrange(all, {}, 'd', 'e').shelves).toEqual(['Bread: d a b', 'Music: e c'])
  // Not when it was played, for example on another phone.
  expect(arrange(all, { 'e/l0': done(1) }, 'e').shelves).toEqual(['Bread: a b d', 'Music: c'])
})

it('knows when something was last finished, bosses included', () => {
  expect(lastFinishedAt(all[0]!, {})).toBe(0)
  expect(lastFinishedAt(all[0]!, { 'a/l0': done(3), 'a/boss': done(4), 'b/l0': done(9) })).toBe(4)
  expect(lastFinishedAt(all[0]!, { 'a/l0': done(null) })).toBe(0)
})

it('tells what the next version adds', () => {
  const sideQuest = { ...module('s', 'Bread', 4), sideQuest: {} } as unknown as Module
  const now = contentsOf([module('a', 'Bread', 3), module('b', 'Bread', 5), module('gone', 'Bread')])
  const next = contentsOf([module('a', 'Bread', 5), module('b', 'Bread', 4), module('c', 'Bread', 9), module('d', 'Bread'), sideQuest])
  expect(now[0]).toEqual({ id: 'a', lessons: 3, isSideQuest: false })
  // Lessons of a new path are not counted again, and a removed one does not hide an added one.
  expect(findGains(now, next)).toEqual({ paths: 2, sideQuests: 1, lessons: 2 })
  expect(findGains(now, now)).toEqual({ paths: 0, sideQuests: 0, lessons: 0 })
  expect(parseContents(JSON.parse(JSON.stringify(next)))).toEqual(next)
})

it.each([
  [undefined], [null], ['x'], [[{ id: 'a', lessons: 1, isSideQuest: false }, {}]], [{}], [[null]], [['a']], [[{}]], [[{ id: 1, lessons: 1, isSideQuest: false }]],
  [[{ id: 'a', lessons: '1', isSideQuest: false }]], [[{ id: 'a', lessons: 1 }]], [[{ id: 'a', lessons: 1, isSideQuest: 0 }]],
])('does not trust contents it does not understand: %j', (data) => expect(parseContents(data)).toBeNull())
