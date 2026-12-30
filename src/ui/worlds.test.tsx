// @vitest-environment happy-dom
/** The whole app with two worlds, and with one. */
import { act } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { EMPTY_WORLD } from '../engine/progress.ts'
import { EMPTY_PROGRESS, stepKey, type Progress } from '../engine/index.ts'
import type * as CatalogModule from '../content/catalog.ts'
import type { Lesson, Module, World } from '../content/schema.ts'
import type { ProgressRepository } from '../storage/index.ts'
import { all, click, render, tap } from './test-tools.tsx'

const files = import.meta.glob('../../tests/fixtures/content/**/*.json', { eager: true, import: 'default' })
const fixtureModule = (id: string) => files[`../../tests/fixtures/content/${id}/module.json`] as Module
const fixtureLesson = (moduleId: string, id: string) => files[`../../tests/fixtures/content/${moduleId}/lessons/${id}.json`] as Lesson

const hidden = vi.hoisted(() => ({ worlds: 2 }))
vi.mock('../content/index.ts', async (original) => {
  const { createCatalog, summariseLesson } = await vi.importActual<typeof CatalogModule>('../content/catalog.ts')
  const world = (id: string, order: number, more: Partial<World> = {}): World => ({ schemaVersion: 1, id, title: `World ${id}`, order, scene: 'lights', ...more })
  const build = (count: number) => {
    const entries = ['coffee', 'tea', 'espresso'].map((id) => {
      const module = { ...fixtureModule(id), prerequisites: [], glossary: id === 'espresso' ? [] : [{ term: `Term ${id}`, definition: 'D' }], ...(id === 'tea' && count > 1 && { world: 'garden' }) }
      const ids = module.units.flatMap((unit) => [...unit.lessons, unit.boss])
      return { module, lessons: Object.fromEntries(ids.map((lesson) => [lesson, summariseLesson(fixtureLesson(id, lesson))])) }
    })
    const loaders = Object.fromEntries(entries.flatMap(({ module, lessons }) => Object.keys(lessons).map((id) => [`${module.id}/${id}`, async () => ({ default: fixtureLesson(module.id, id) })])))
    // A world without modules is never offered.
    return createCatalog(entries, loaders, [world('main', 1, { default: true }), world('garden', 2, { ranks: ['Seed'], scene: 'tree' }), world('empty', 3)])
  }
  const catalogs = new Map<number, ReturnType<typeof build>>()
  return { ...(await original<object>()), get catalog() { return catalogs.get(hidden.worlds) ?? catalogs.set(hidden.worlds, build(hidden.worlds)).get(hidden.worlds) } }
})

const NOW = new Date(2026, 4, 10, 12)
const teaStep = stepKey('tea', 'steeping', fixtureLesson('tea', 'steeping').steps.find((step) => step.type !== 'concept' && step.type !== 'explore')!.id)
const bookmark = { module: 'tea', lesson: 'steeping', step: null, question: 'Why tea?', createdAt: 1 }
const START: Progress = {
  ...EMPTY_PROGRESS,
  streak: { ...EMPTY_PROGRESS.streak, current: 4, best: 4, lastDay: '2026-05-09', lastTimeZone: null },
  lessons: { 'tea/steeping': { stars: 2, completions: 1, losses: 0, firstCompletedAt: 1 } },
  review: { [teaStep]: { box: 1, dueDay: '2026-05-10', lastDay: '2026-05-09', misses: 0 } },
  bookmarks: { abcde: bookmark, fghij: { ...bookmark, module: 'gone', question: 'Why gone?' } },
  worlds: { main: { ...EMPTY_WORLD, xp: 90 }, garden: { ...EMPTY_WORLD, xp: 12, days: { '2026-05-09': { xp: 12, lessons: 1, reviews: 0, correct: 1, perfects: 0, goodRuns: 0, bestCombo: 1 } } } },
}

let data: Map<string, string>
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  data = new Map([['learn-app:ui', JSON.stringify({ welcomed: true, lastModuleId: 'tea' })]])
  vi.stubGlobal('localStorage', { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => data.set(key, value) })
  Element.prototype.scrollIntoView = () => {}
  window.scrollTo = () => {}
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

let current: Progress
async function open(hash: string, { worlds = 2, progress = START } = {}) {
  hidden.worlds = worlds
  vi.resetModules()
  document.body.innerHTML = ''
  document.documentElement.className = ''
  history.replaceState(null, '', hash)
  const { App } = await import('../App.tsx')
  const { createProgressStore, StoreContext } = await import('./lib/store.ts')
  current = progress
  const repository = { load: () => ({ progress, status: 'ok', corruptKey: null }), save: (next: Progress) => { current = next; return { ok: true } }, subscribe: () => () => {} }
  const screen = render(<StoreContext value={createProgressStore(repository as unknown as ProgressRepository)}><App /></StoreContext>)
  await act(async () => {})
  return screen
}
const go = async (hash: string) => {
  await act(async () => {
    location.hash = hash
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    await vi.advanceTimersByTimeAsync(10)
  })
}
const text = () => document.body.textContent
const hrefs = (selector: string) => all(selector).map((link) => link.getAttribute('href'))

it('starts with a choice, and tells where earlier progress is', async () => {
  await open('#/')
  expect(hrefs('.world-card')).toEqual(['#/world/main', '#/world/garden'])
  expect(all('.world-card').map((card) => [...card.querySelectorAll('h2, p, .world-tag')].map((part) => part.textContent))).toEqual([
    ['World main', 'Not started yet'],
    ['World garden', 'Level 1, 1 sprig', '1 to water'],
  ])
  expect(all('.chip')[0]?.getAttribute('aria-label')).toBe('4 day streak, not lit yet today')
  expect(text()).toContain('safe in World main')
  expect(all('.tabs')).toEqual([])
  click(all('.world-card')[1]!)
  await open('#/')
  expect(text()).not.toContain('safe in')
})

it('has no way into a world without modules', async () => {
  await open('#/world/empty')
  expect(text()).not.toContain('World empty')
  expect(hrefs('a').filter((href) => href?.includes('empty'))).toEqual([])
})

it('shows and links only what is in the world', async () => {
  await open('#/world/garden')
  expect(all('h1')[0]?.textContent).toBe('World garden')
  expect(hrefs('h1 .world-switch')).toEqual(['#/'])
  expect(all('.world-switch')[0]?.getAttribute('aria-label')).toBe('World garden. All worlds')
  expect(hrefs('.paths a')).toEqual(['#/module/tea'])
  expect(hrefs('.tabs a')).toEqual(['#/world/garden', '#/world/garden/review', '#/world/garden/profile'])
  expect(all('.tab-dot')[0]?.textContent).toBe('1 due')
  expect(all('.chip')[1]?.getAttribute('aria-label')).toBe('Lv 1, Seed')
  expect(hrefs('.home-links a').at(-1)).toBe('#/world/garden/side-quests')
  await go('#/world/garden/side-quests')
  expect(all('.bookmark-question').map((question) => question.textContent)).toEqual(['Why tea?'])
  expect(hrefs('.back-link')).toEqual(['#/world/garden'])
  await go('#/world/garden/glossary')
  expect(new Set(all('.term-module').map((name) => name.textContent))).toEqual(new Set([fixtureModule('tea').title]))
  await go('#/world/main/glossary')
  expect(new Set(all('.term-module').map((name) => name.textContent))).toEqual(new Set([fixtureModule('coffee').title]))
  // One whose module is gone is still somewhere.
  await go('#/world/main/side-quests')
  expect(all('.bookmark-question').map((question) => question.textContent)).toEqual(['Why gone?'])
  await go('#/world/garden/settings')
  expect(hrefs('.back-link')).toEqual(['#/world/garden/profile'])
  await go('#/module/tea')
  expect(hrefs('.back-link')).toEqual(['#/world/garden'])
  expect(hrefs('.tabs a')[1]).toBe('#/world/garden/review')
})

it('keeps the last module and a half-played review per world', async () => {
  const screen = await open('#/world/garden/review')
  await act(async () => all('.review-hero .button')[0]!.click())
  expect(all('.player').length).toBe(1)
  screen.unmount()
  const { saveRun, reviewPlace } = await import('./lib/runs.ts')
  saveRun({ id: 'r', place: reviewPlace({ id: 'garden' }), seed: 1, keys: [teaStep], fingerprint: 1, moves: [], savedAt: Date.now() }, [])
  await open('#/world/garden')
  expect(hrefs('.due')).toEqual(['#/world/garden/review/continue'])
  await go('#/world/main')
  expect(hrefs('.due')).toEqual([])
  await go('#/play/coffee/taste')
  await go('#/play/tea/steeping')
  expect(JSON.parse(data.get('learn-app:ui')!)).toMatchObject({ lastModules: { main: 'coffee', garden: 'tea' }, lastModuleId: 'tea' })
})

it('goes on with the module opened last in that world, whatever was opened elsewhere', async () => {
  await open('#/module/tea')
  data.set('learn-app:ui', JSON.stringify({ welcomed: true, lastModules: { main: 'espresso', garden: 'tea' }, lastModuleId: 'tea' }))
  await open('#/world/main')
  expect(all('.hero .kicker')[0]?.textContent).toContain(fixtureModule('espresso').title)
})

it('changes settings for all worlds, and nothing else', async () => {
  await open('#/world/garden/settings')
  click(all('.goal-picker input')[1]!)
  expect(current).toEqual({ ...START, settings: { ...START.settings, dailyGoal: 40 } })
})

it('leaves nothing of a review behind when the world changes', async () => {
  await open('#/world/garden/review')
  await act(async () => all('.review-hero .button')[0]!.click())
  expect(all('.tabs')).toEqual([])
  await go('#/world/main/review')
  expect(all('.player')).toEqual([])
})

it('puts the look of the world on the page', async () => {
  await open('#/world/garden')
  expect(document.documentElement.className).toBe('scene-tree palette-grove')
  await go('#/world/main')
  expect(document.documentElement.className).toBe('scene-lights')
  // The place to choose belongs to none of them.
  await go('#/')
  expect(document.documentElement.className).toBe('')
  expect(all('.world-card').map((card) => card.className)).toEqual(['world-card scene-lights', 'world-card scene-tree palette-grove'])
})

it('marks a unit as done once its boss is beaten', async () => {
  await open('#/module/tea')
  expect(all('.unit-done')).toEqual([])
  const boss = fixtureModule('tea').units[0]!.boss
  await open('#/module/tea', { progress: { ...START, lessons: { ...START.lessons, [`tea/${boss}`]: { stars: 1, completions: 1, losses: 0, firstCompletedAt: 2 } } } })
  expect(all('.unit-done').map((line) => line.textContent)).toEqual(['Branch shaped'])
})

it('opens what was built up from the picture, and keeps what is chosen there', async () => {
  const level9 = { ...START, worlds: { ...START.worlds, garden: { ...EMPTY_WORLD, xp: 2000 } } }
  await open('#/world/garden', { progress: level9 })
  expect(hrefs('.hero-view')).toEqual(['#/world/garden/showcase'])
  expect(all('.hero-view')[0]?.getAttribute('aria-label')).toBe('Your tree: 1 sprig')
  await go('#/world/garden/showcase')
  expect(all('h1')[0]?.textContent).toBe('Your tree')
  expect(hrefs('.back-link')).toEqual(['#/world/garden'])
  tap('Clay pot')
  tap('Moss')
  expect(current).toEqual({ ...level9, worlds: { ...level9.worlds, garden: { ...level9.worlds.garden, look: { pot: 'clay', moss: 'none' } } } })
  await go('#/world/garden/settings')
  click(all('[name="hemisphere"]:not(:checked)')[0]!)
  expect(current.worlds['garden']?.look).toEqual({ pot: 'clay', moss: 'none', hemisphere: expect.stringMatching(/^(north|south)$/) })
  await go('#/world/main/showcase')
  expect(all('h1')[0]?.textContent).toBe('Nothing here')
  await go('#/world/main/settings')
  expect(all('[name="hemisphere"]')).toEqual([])})

it('says so when there is no such world, and understands addresses from before', async () => {
  for (const gone of ['#/world/nope', '#/world/empty/review']) {
    await open(gone)
    expect(all('h1')[0]?.textContent).toBe('Nothing here')
  }
  await open('#/review')
  expect(hrefs('.tabs a')).toEqual(['#/world/main', '#/world/main/review', '#/world/main/profile'])
})

it('never mentions worlds when there is only one', async () => {
  for (const hash of ['#/', '#/review', '#/profile', '#/missions', '#/side-quests', '#/glossary', '#/settings', '#/module/tea', '#/world/main']) {
    await open(hash, { worlds: 1 })
    expect(document.body.innerHTML.match(/.{40}world.{20}/i)?.[0], hash).toBeUndefined()
  }
  await open('#/', { worlds: 1 })
  expect(all('h1')[0]?.textContent).toBe('Sidequest')
  expect(hrefs('.paths a')).toEqual(['#/module/tea', '#/module/coffee'])
})
