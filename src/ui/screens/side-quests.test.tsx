// @vitest-environment happy-dom
import { act } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Module } from '../../content/schema.ts'
import { EMPTY_PROGRESS, lessonKey, stepKey, totalXp, type Progress } from '../../engine/index.ts'
import { createProgressRepository, type KeyValueStore } from '../../storage/index.ts'
import { findUpNext } from '../lib/continue.ts'
import { createProgressStore, StoreContext } from '../lib/store.ts'
import { all, button, click, render, tap } from '../test-tools.tsx'
import { HomeScreen } from './HomeScreen.tsx'
import { LessonScreen } from './LessonScreen.tsx'
import { ModuleScreen } from './ModuleScreen.tsx'
import { SideQuestsScreen } from './SideQuestsScreen.tsx'

const { modules, lesson, content } = vi.hoisted(() => {
  const question = (id: string) => ({
    id, type: 'multi', prompt: `Prompt ${id}`, explanation: 'Why',
    options: [{ id: 'y', text: 'Yes', correct: true }, { id: 'z', text: 'Also', correct: true }, { id: 'n', text: 'No', correct: false }],
  })
  const lesson = { id: 'one', kind: 'lesson', title: 'One', goal: 'G', minutes: 2, takeaway: null, steps: ['a', 'b', 'c'].map(question) }
  const module = (id: string, sideQuest?: object) => ({
    id, title: `Title ${id}`, tagline: 'T', description: 'D', icon: 'x', color: 'teal', order: 1, prerequisites: [], sources: [], glossary: [], ...(sideQuest && { sideQuest }),
    units: [{ id: 'u', title: 'U', description: 'D', icon: 'x', lessons: ['one'], boss: 'boss' }],
  }) as unknown as Module
  const from = (id: string, more = {}) => ({ from: { module: id, lesson: 'one' }, question: `Why ${id}?`, ...more })
  // Side quests first, because the order in a file must not put them up front.
  const modules = [module('left', from('main', { bookmarks: ['ready'] })), module('right', from('main')), module('deep', from('left')), module('lost', from('gone')), module('main')]
  return { modules, lesson, content: { world: { id: 'security', scene: 'lights', default: true }, modules } }
})
vi.mock('../../content/index.ts', async (original) => ({
  ...(await original<object>()),
  catalog: {
    modules,
    worlds: [content],
    worldOf: () => content,
    getModule: (id: string) => modules.find((module) => module.id === id),
    getSummary: (id: string, lessonId: string) => (id === 'gone' ? undefined : { ...lesson, id: lessonId, kind: lessonId === 'boss' ? 'boss' : 'lesson' }),
    loadLesson: async () => lesson,
    hasStep: () => true,
  },
}))

const bookmark = { module: 'main', lesson: 'one', step: null, question: 'Is it safe?', createdAt: 1 }
let data: Map<string, string>
const storage: KeyValueStore = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) }
async function open(screen: React.ReactNode, changes?: Partial<Progress>) {
  document.body.innerHTML = ''
  const store = createProgressStore(createProgressRepository(storage, () => 1))
  if (changes) store.replace({ ...EMPTY_PROGRESS, ...changes })
  render(<StoreContext value={store}>{screen}</StoreContext>)
  await act(async () => {})
  return store
}
const text = () => document.body.textContent
const links = () => all('a').map((link) => link.getAttribute('href'))
const type = (value: string) => act(() => {
  const box = document.querySelector<HTMLTextAreaElement>('textarea')!
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box, value)
  box.dispatchEvent(new Event('input', { bubbles: true }))
})
const pick = (...answers: string[]) => answers.forEach((answer) => click(all('.option').find((option) => option.textContent?.startsWith(answer))!.querySelector('input')!))

beforeEach(() => {
  data = new Map()
  vi.stubGlobal('localStorage', { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => data.set(key, value) })
  Element.prototype.scrollIntoView = () => {}
})
afterEach(() => vi.unstubAllGlobals())

it('shows each branch at its lesson, playable from the start', async () => {
  await open(<ModuleScreen moduleId="main" />, {})
  expect(all('.branch').map((link) => link.getAttribute('href'))).toEqual(['#/module/left', '#/module/right'])
  await open(<ModuleScreen moduleId="left" />, {})
  expect(all('.branch').map((link) => link.getAttribute('href'))).toEqual(['#/module/deep'])
  expect(text()).toContain('Why main?')
  expect(links()[0]).toBe('#/module/main')
})

it('opens a side quest whose lesson is gone', async () => {
  await open(<ModuleScreen moduleId="lost" />, {})
  expect(links()[0]).toBe('#/side-quests')
  expect(text()).toContain('not in the app any more')
})

it('keeps side quests off the main list, with a way in from home', async () => {
  await open(<HomeScreen />, { bookmarks: { waits: bookmark } })
  expect(all('.paths a').map((card) => card.getAttribute('href'))).toEqual(['#/module/main'])
  expect(all('[href="#/side-quests"]')[0]?.textContent).toContain('4 ready, 1 waiting')
})

it('only offers a side quest as the next thing after it was opened', () => {
  const done = { stars: 1, completions: 1, losses: 0, firstCompletedAt: 5 } as const
  const next = (lessons: Progress['lessons'], last: string | null) => findUpNext(modules, { ...EMPTY_PROGRESS, lessons }, last)?.module.id
  expect(next({}, null)).toBe('main')
  expect(next({}, 'right')).toBe('right')
  expect(next({ [lessonKey('right', 'one')]: done }, null)).toBe('right')
  expect(next({ 'main/one': done, 'main/boss': done }, null)).toBeUndefined()
})

it('bookmarks in the middle of a lesson and leaves the run alone', async () => {
  const store = await open(<LessonScreen moduleId="main" lessonId="one" />, {})
  pick('Yes', 'Also')
  tap(/^Check/)
  vi.spyOn(performance, 'now').mockReturnValue(1e9)
  tap('Continue')
  pick('Yes')
  tap('Go deeper')
  type('What if\n both?')
  // A tap next to the sheet must not throw the text away.
  click(document.querySelector('dialog')!)
  tap('Save')
  const { bookmarks } = store.getState().progress
  expect(Object.values(bookmarks)).toMatchObject([{ module: 'main', lesson: 'one', step: 'b', question: 'What if both?' }])
  expect(totalXp(store.getState().progress)).toBe(0)
  expect(text()).toContain('Prompt b')
  expect(all('.option input').map((input) => (input as HTMLInputElement).checked).filter(Boolean)).toHaveLength(1)
  pick('Also')
  tap(/^Check/)
  expect(all('.combo')[0]?.textContent).toContain('2 in a row')
  button('Go deeper, already bookmarked')
  vi.restoreAllMocks()
})

it('edits, hands over and deletes bookmarks', async () => {
  const copied: string[] = []
  vi.stubGlobal('navigator', { clipboard: { writeText: async (value: string) => void copied.push(value) }, share: async () => { throw new DOMException('no', 'AbortError') } })
  const store = await open(<SideQuestsScreen />, { bookmarks: { waits: bookmark, ready: bookmark, gone2: { ...bookmark, module: 'gone', step: 's1', question: '', createdAt: 2 } } })
  expect(all('.bookmarks li').map((item) => item.querySelector('p')?.textContent)).toEqual(['Go deeper here', 'Is it safe?'])
  expect(all('.bookmarks li')[0]?.textContent).toContain('gone/one, which is not in the app any more')
  tap('Hand all 2 to Claude')
  await act(async () => button('Copy').click())
  expect(copied).toEqual(['Build a side quest\nFrom: gone/one#s1\nBookmark: gone2\n\nBuild a side quest\nFrom: main/one\nBookmark: waits\nQuestion: Is it safe?'])
  expect(text()).toContain('Copied')
  await act(async () => button('Share').click())
  expect(text()).not.toContain('did not work')
  tap('Close')
  click(all('.bookmarks li')[1]!.querySelectorAll('button')[1]!)
  type('Is it fast?')
  tap('Save')
  expect(store.getState().progress.bookmarks['waits']).toEqual({ ...bookmark, question: 'Is it fast?' })
  click(all('.bookmarks li')[0]!.querySelectorAll('button')[2]!)
  tap('Delete it')
  expect(Object.keys(store.getState().progress.bookmarks)).toEqual(['waits', 'ready'])
  // The one that is ready shows as its side quest.
  expect(all('.module-card').map((card) => card.getAttribute('href'))).toContain('#/module/left')
})

it('leaves the text to copy by hand when the browser does not help', async () => {
  vi.stubGlobal('navigator', {})
  await open(<SideQuestsScreen />, { bookmarks: { waits: bookmark } })
  tap('Hand to Claude')
  expect(all('dialog button').map((element) => element.textContent)).toEqual(['Copy', 'Close'])
  await act(async () => button('Copy').click())
  expect(text()).toContain('Copy the selected text yourself')
  expect(document.querySelector('textarea')?.value).toContain(`From: ${stepKey('main', 'one', 'x').replace('/x', '')}`)
})
