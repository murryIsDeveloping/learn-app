import { expect, it, vi } from 'vitest'
import { fixtureLesson, fixtureModule } from '../../tests/helpers/content.ts'
import { createCatalog, summariseLesson, type LessonLoaders } from './catalog.ts'

const taste = fixtureLesson('coffee', 'taste')
const tools = fixtureLesson('coffee', 'tools')
const entries = [
  { module: fixtureModule('tea'), lessons: {} },
  { module: fixtureModule('coffee'), lessons: { taste: summariseLesson(taste), tools: summariseLesson(tools) } },
]
const world = { schemaVersion: 1, title: 'W', scene: 'lights' } as const
const WORLDS = [{ ...world, id: 'garden', order: 1 }, { ...world, id: 'main', order: 2, default: true as const }]
const create = (loaders: LessonLoaders) => createCatalog(entries, loaders, WORLDS)
const loadersFor = (value: unknown = taste) => ({
  'coffee/taste': vi.fn(async () => ({ default: value })),
  'coffee/tools': vi.fn(async () => ({ default: tools as unknown })),
})

it('summarises graded steps only', () => {
  expect(summariseLesson(taste)).toEqual({
    id: 'taste', kind: 'lesson', title: 'Why coffee tastes off', goal: taste.goal, minutes: 3, gradedStepIds: ['s2', 's4', 's5', 's6'], mission: taste.mission,
  })
  expect(summariseLesson(tools)).not.toHaveProperty('mission')
})

it('knows the world of every module', () => {
  const inGarden = entries.map((entry) => (entry.module.id === 'tea' ? { ...entry, module: { ...entry.module, world: 'garden' } } : entry))
  const catalog = createCatalog(inGarden, {}, WORLDS)
  expect(catalog.worlds.map((content) => [content.world.id, content.modules.map(({ id }) => id)])).toEqual([['garden', ['tea']], ['main', ['coffee']]])
  expect(['tea', 'coffee', 'gone'].map((id) => catalog.worldOf(id).world.id)).toEqual(['garden', 'main', 'main'])
  expect(() => createCatalog(entries, {}, [])).toThrow('npm run validate')
})

it('sorts modules and finds things', () => {
  const catalog = create(loadersFor())
  expect(catalog.modules.map((module) => module.id)).toEqual(['coffee', 'tea'])
  const sameOrder = entries.map((entry) => ({ ...entry, module: { ...entry.module, order: 5 } }))
  expect(createCatalog(sameOrder, {}, WORLDS).modules.map((module) => module.id)).toEqual(['coffee', 'tea'])
  expect(catalog.getModule('tea')?.title).toBe('Tea')
  expect(catalog.getModule('cocoa')).toBeUndefined()
  expect(catalog.getSummary('coffee', 'taste')?.title).toBe('Why coffee tastes off')
  expect(catalog.getSummary('coffee', 'nope')).toBeUndefined()
  expect(catalog.hasStep('coffee/taste/s2')).toBe(true)
  expect(catalog.hasStep('coffee/taste/s1')).toBe(false)
})

it('loads a lesson once, on demand', async () => {
  const loaders = loadersFor()
  const catalog = create(loaders)
  expect(loaders['coffee/taste']).not.toHaveBeenCalled()
  expect(await catalog.loadLesson('coffee', 'taste')).toEqual(taste)
  await catalog.loadLesson('coffee', 'taste')
  expect(loaders['coffee/taste']).toHaveBeenCalledTimes(1)
})

it('tries again after a failure and rejects bad lessons', async () => {
  const loaders = loadersFor()
  loaders['coffee/taste'].mockRejectedValueOnce(new Error('offline'))
  const catalog = create(loaders)
  await expect(catalog.loadLesson('coffee', 'taste')).rejects.toThrow('offline')
  await expect(catalog.loadLesson('coffee', 'taste')).resolves.toEqual(taste)
  await expect(catalog.loadLesson('coffee', 'nope')).rejects.toThrow('There is no lesson "coffee/nope"')
  await expect(create(loadersFor({ broken: true })).loadLesson('coffee', 'taste')).rejects.toThrow()
})

it('loads review steps in order and skips those that are gone', async () => {
  const steps = await create(loadersFor()).loadReviewSteps(['coffee/tools/s2', 'coffee/taste/gone', 'junk', 'cocoa/a/b', 'coffee/taste/s2'])
  expect(steps.map(({ key, step, module, lesson }) => [key, step.type, module.id, lesson.id])).toEqual([
    ['coffee/tools/s2', 'order', 'coffee', 'tools'], ['coffee/taste/s2', 'choice', 'coffee', 'taste'],
  ])
})
