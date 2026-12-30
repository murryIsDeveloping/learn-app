// @vitest-environment happy-dom
import { act } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Module, StepOf } from '../../content/schema.ts'
import { EMPTY_PROGRESS, totalXp } from '../../engine/index.ts'
import { createProgressRepository, PROGRESS_KEY } from '../../storage/index.ts'
import { keepWithEntry } from '../lib/router.ts'
import { createProgressStore, StoreContext } from '../lib/store.ts'
import { all, button, click, render, tap, wait } from '../test-tools.tsx'
import { HomeScreen } from './HomeScreen.tsx'
import { LessonScreen } from './LessonScreen.tsx'
import { ReviewScreen } from './ReviewScreen.tsx'

const { lessons } = vi.hoisted(() => {
  const question = (id: string) => ({
    id, type: 'choice', prompt: `Prompt ${id}`, explanation: `Why ${id}`,
    options: [{ id: 'y', text: 'Yes', correct: true }, { id: 'n', text: 'No', correct: false, feedback: 'No' }],
  }) as StepOf<'choice'>
  const lessons = {
    first: { id: 'first', kind: 'lesson', title: 'First', takeaway: null, mission: { title: 'Try it', brief: 'Why', minutes: 5, steps: ['One', 'Two'], done: 'Done' }, steps: [question('a')] },
    boss: { id: 'boss', kind: 'boss', title: 'Boss', takeaway: null, steps: ['b', 'c', 'd', 'e'].map(question) },
  }
  return { lessons }
})
vi.mock('../../content/index.ts', async (original) => {
  const module = { id: 'm', title: 'M', units: [{ id: 'u', title: 'U', lessons: ['first'], boss: 'boss' }] } as unknown as Module
  const content = { world: { id: 'security', scene: 'lights', default: true }, modules: [module] }
  return {
    ...(await original<object>()),
    catalog: {
      modules: [module],
      worlds: [content],
      worldOf: () => content,
      getModule: () => module,
      getSummary: (_: string, id: 'first' | 'boss') => ({ ...lessons[id], minutes: 2 }),
      loadLesson: async (_: string, id: 'first' | 'boss') => lessons[id],
      hasStep: () => true,
      loadReviewSteps: async () => [{ key: 'm/first/a', step: lessons.first.steps[0], module: { icon: '' }, lesson: lessons.first }],
    },
  }
})

let isFull = false
type Place = 'first' | 'boss' | 'review' | 'home'
/** Opens the app in a fresh page. Nothing but the storage is kept. */
async function open(lessonId: Place, resume = false) {
  keepWithEntry(undefined)
  return reload(lessonId, resume)
}
/** Loads the same page again, as phones do with a page that was in the background. */
async function reload(lessonId: Place, resume = false) {
  document.body.innerHTML = ''
  const store = createProgressStore(createProgressRepository(localStorage, () => 1))
  const node = lessonId === 'home' ? <HomeScreen /> : lessonId === 'review' ? <ReviewScreen resume={resume} onImmersive={() => {}} /> : <LessonScreen moduleId="m" lessonId={lessonId} />
  render(<StoreContext value={store}>{node}</StoreContext>)
  await act(async () => {})
  return store
}
const text = () => document.body.textContent
const answer = (given: 'Yes' | 'No') => {
  click(all('.option').find((option) => option.textContent?.startsWith(given))!.querySelector('input')!)
  tap('Check')
}
const go = () => {
  wait(300)
  tap('Continue')
}

beforeEach(() => {
  vi.useFakeTimers()
  Element.prototype.scrollIntoView = () => {}
  isFull = false
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem(key: string, value: string) {
      if (isFull) throw new Error('full')
      data.set(key, value)
    },
  })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('counts a lesson once when it could only be saved on the second try', async () => {
  await open('first')
  answer('Yes')
  isFull = true
  go()
  expect(text()).toContain('Not saved.')
  isFull = false
  tap('Try again')
  const store = await open('first')
  const xp = totalXp(store.getState().progress)
  expect(xp).toBeGreaterThan(0)
  // Not offered again: this is a new run.
  expect(text()).not.toContain('Pick up where you left off?')
  expect(text()).toContain('Prompt a')
  // At home, the next lesson is up instead.
  await open('home')
  expect(text()).toContain('Boss')
  expect(document.body.innerHTML).not.toContain('/continue')
})

it('shows a finished lesson again after a reload, without another reward', async () => {
  await open('first')
  answer('Yes')
  go()
  const shown = document.querySelector('.complete')!.textContent
  expect(shown).toContain('Lamp lit')
  const { progress } = (await reload('first')).getState()
  expect(document.querySelector('.complete')?.textContent).toBe(shown)
  expect(progress.lessons['m/first']?.completions).toBe(1)
  expect(progress).toEqual((await reload('first')).getState().progress)
})

it('goes on with a lesson that could not be saved, even though its end was shown', async () => {
  await open('first')
  answer('Yes')
  isFull = true
  go()
  expect(text()).toContain('Lamp lit')
  isFull = false
  await reload('first')
  expect(text()).toContain('Pick up where you left off?')
})

it('offers a lesson again when it was never saved, and counts it then', async () => {
  await open('first')
  answer('Yes')
  isFull = true
  go()
  isFull = false
  const store = await open('first')
  expect(totalXp(store.getState().progress)).toBe(0)
  tap('Carry on')
  go()
  expect(totalXp(store.getState().progress)).toBeGreaterThan(0)
  expect(text()).toContain('Lamp lit')
})

it('shows the mission after the lesson, also when that was picked up again', async () => {
  await open('first')
  answer('Yes')
  expect(text()).not.toContain('Try it')
  const store = await open('first')
  tap('Carry on')
  go()
  expect(text()).toContain('Try it')
  const xp = totalXp(store.getState().progress)
  tap('I did it, +15 XP')
  expect(store.getState().progress).toMatchObject({ worlds: { security: { xp: xp + 15 } }, missions: { 'm/first': {} } })
  button('Home')
})

it('counts a lesson once when it was open in two tabs', async () => {
  await open('first')
  answer('Yes')
  const other = createProgressStore(createProgressRepository(localStorage, () => 2))
  document.body.innerHTML = ''
  render(<StoreContext value={other}><LessonScreen moduleId="m" lessonId="first" /></StoreContext>)
  await act(async () => {})
  tap('Carry on')
  // Meanwhile the first tab finishes it.
  const page = [...document.body.children]
  const first = await open('first')
  tap('Carry on')
  go()
  const xp = totalXp(first.getState().progress)
  document.body.replaceChildren(...page)
  go()
  expect(other.getState().progress).toMatchObject({ worlds: { security: { xp } }, lessons: { 'm/first': { completions: 1 } } })
  expect(text()).not.toContain('Lamp lit')
  expect(location.hash).toBe('#/module/m')
})

const playFirst = () => localStorage.setItem(PROGRESS_KEY, JSON.stringify({
  app: 'learn-app', version: 2, savedAt: 1,
  progress: { ...EMPTY_PROGRESS, lessons: { 'm/first': { stars: 3, completions: 1, losses: 0, firstCompletedAt: 1 } } },
}))
const loseBoss = () => {
  tap('Bring it on')
  answer('No')
  go()
  answer('No')
  go()
  answer('No')
}
const LOST = { lessons: { 'm/boss': { losses: 1, completions: 0 } }, review: { 'm/boss/b': { misses: 1 }, 'm/boss/c': { misses: 1 }, 'm/boss/d': { misses: 1 } } }

it('records a lost boss with the last answer and shows the end on return, once', async () => {
  playFirst()
  let store = await open('boss')
  loseBoss()
  expect(store.getState().progress).toMatchObject(LOST)
  store = await open('boss')
  expect(text()).toContain('Lights out')
  expect(text()).toContain('You got 0 of the 3')
  expect(text()).not.toContain('shields left')
  expect(store.getState().progress).toMatchObject(LOST)
  store = await open('boss')
  expect(button('Bring it on')).toBeTruthy()
  expect(store.getState().progress).toMatchObject(LOST)
})

it('records a lost boss once when it is played to the end', async () => {
  playFirst()
  const store = await open('boss')
  loseBoss()
  go()
  expect(text()).toContain('Lights out')
  expect(store.getState().progress).toMatchObject(LOST)
  const again = await open('boss')
  expect(button('Bring it on')).toBeTruthy()
  expect(again.getState().progress).toMatchObject(LOST)
})

it('counts each new try at a boss', async () => {
  playFirst()
  const store = await open('boss')
  loseBoss()
  go()
  tap('Relight and retry')
  for (const [index, given] of (['No', 'No', 'No'] as const).entries()) {
    answer(given)
    if (index < 2) go()
  }
  expect(store.getState().progress.lessons['m/boss']?.losses).toBe(2)
})

it('records the loss on return when the app closed before it was saved', async () => {
  playFirst()
  const before = localStorage.getItem(PROGRESS_KEY)!
  await open('boss')
  loseBoss()
  localStorage.setItem(PROGRESS_KEY, before)
  const store = await open('boss')
  expect(text()).toContain('Lights out')
  expect(store.getState().progress).toMatchObject(LOST)
})

const makeReviewDue = () =>
  localStorage.setItem(PROGRESS_KEY, JSON.stringify({
    app: 'learn-app', version: 2, savedAt: 1,
    progress: { ...EMPTY_PROGRESS, review: { 'm/first/a': { box: 1, dueDay: '2020-01-02', lastDay: '2020-01-01', misses: 0 } } },
  }))

it('counts a review once when it could only be saved on the second try', async () => {
  makeReviewDue()
  await open('review')
  click(button(/^Review 1/))
  await act(async () => {})
  answer('Yes')
  isFull = true
  go()
  isFull = false
  tap('Try again')
  const store = await open('review')
  expect(store.getState().progress.worlds['security']?.totals.reviews).toBe(1)
  expect(text()).not.toContain('Pick up where you left off?')
  // Not from a link that picks it up either.
  await open('review', true)
  expect(text()).toContain('Quick review')
  await open('home')
  expect(document.body.innerHTML).not.toContain('/continue')
})

it('goes back to the overview when the review was finished in another tab', async () => {
  makeReviewDue()
  await open('review')
  click(button(/^Review 1/))
  await act(async () => {})
  answer('Yes')
  const page = [...document.body.children]
  await open('home')
  expect(document.body.innerHTML).toContain('/continue')
  await open('review', true)
  go()
  expect(text()).toContain('Review done')
  document.body.replaceChildren(...page)
  go()
  expect(text()).toContain('Quick review')
  expect(createProgressRepository(localStorage, () => 1).load().progress.worlds['security']?.totals.reviews).toBe(1)
})
