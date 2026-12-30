// @vitest-environment happy-dom
import { act } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { Mission, Module } from '../../content/schema.ts'
import { EMPTY_PROGRESS, totalXp, type Progress } from '../../engine/index.ts'
import { createProgressRepository, PROGRESS_KEY, type KeyValueStore } from '../../storage/index.ts'
import { createProgressStore, StoreContext } from '../lib/store.ts'
import { all, button, render, tap } from '../test-tools.tsx'
import { HomeScreen } from './HomeScreen.tsx'
import { MissionsScreen } from './MissionsScreen.tsx'

vi.mock('../../content/index.ts', async (original) => {
  const module = { id: 'm', title: 'Spanish', color: 'teal', units: [{ id: 'u', title: 'U', lessons: ['cafe', 'bar'], boss: 'boss' }] } as unknown as Module
  const content = { world: { id: 'security', scene: 'lights', default: true }, modules: [module] }
  const mission = (title: string): Mission => ({ title, brief: 'Why', minutes: 5, steps: ['Order **one**', 'Pay'], done: 'You drank it', caution: 'It is hot' })
  const missions: Record<string, Mission> = { cafe: mission('Order a coffee'), bar: mission('Order a beer') }
  return {
    ...(await original<object>()),
    catalog: {
      modules: [module],
      worlds: [content],
      worldOf: () => content,
      getModule: () => module,
      getSummary: (_: string, id: string) => ({ id, kind: 'lesson', title: id, minutes: 2, mission: missions[id] }),
      hasStep: () => true,
    },
  }
})

const finished = (firstCompletedAt: number) => ({ stars: 1, completions: 1, losses: 0, firstCompletedAt }) as const
const START: Progress = { ...EMPTY_PROGRESS, lessons: { 'm/cafe': finished(1), 'm/bar': finished(2) }, missions: { 'gone/lesson': { doneAt: 1 } } }

let data: Map<string, string>
const storage: KeyValueStore = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) }
const openStore = () => createProgressStore(createProgressRepository(storage, () => 1))
function open(screen: 'missions' | 'home', progress?: Progress) {
  document.body.innerHTML = ''
  const store = openStore()
  if (progress) store.replace(progress)
  render(<StoreContext value={store}>{screen === 'home' ? <HomeScreen /> : <MissionsScreen />}</StoreContext>)
  return store
}
const lists = () => all('section').map((section) => [section.getAttribute('aria-label'), [...section.querySelectorAll('.mission-head strong')].map((title) => title.textContent)])
const inCard = (index: number, name: RegExp) => {
  const [found] = [...all('.mission')[index]!.querySelectorAll('button')].filter((element) => name.test(element.textContent ?? ''))
  if (!found) throw new Error(`No ${name}`)
  act(() => found.click())
}

beforeEach(() => {
  data = new Map()
})

it('ticks a mission off in place, saves it, and lists it as done next time', () => {
  const store = open('missions', START)
  expect(lists()).toEqual([['To do', ['Order a beer', 'Order a coffee']]])
  inCard(0, /I did it, \+15 XP/)
  expect(store.getState().progress).toMatchObject({ worlds: { security: { xp: 15 } }, missions: { 'm/bar': { doneAt: expect.any(Number) }, 'gone/lesson': { doneAt: 1 } } })
  // It must not jump away under the learner's thumb.
  expect(lists()).toEqual([['To do', ['Order a beer', 'Order a coffee']]])
  expect(all('.mission')[0]?.textContent).toContain('+15 XP.')
  const later = open('missions')
  expect(lists()).toEqual([['To do', ['Order a coffee']], ['Done', ['Order a beer']]])
  tap('Not done after all')
  expect(document.body.textContent).not.toContain('+15 XP.')
  inCard(1, /^I did it$/)
  expect(totalXp(later.getState().progress)).toBe(15)
})

it('gives the XP once when two tabs tick the same mission', () => {
  const first = open('missions', START)
  const page = [...document.body.children]
  const second = open('missions')
  inCard(0, /I did it/)
  document.body.replaceChildren(...page)
  inCard(0, /I did it/)
  expect(totalXp(second.getState().progress)).toBe(15)
  expect(first.getState().progress).toMatchObject({ worlds: { security: { xp: 15 } }, missions: { 'm/bar': { doneAt: expect.any(Number) } } })
  expect(JSON.parse(data.get(PROGRESS_KEY) ?? '')).toMatchObject({ progress: { worlds: { security: { xp: 15 } } } })
})

it('has a way in from home once there is one', () => {
  open('home', EMPTY_PROGRESS)
  expect(all('[href="#/missions"]')).toEqual([])
  open('home', START)
  expect(all('[href="#/missions"]')[0]?.textContent).toContain('2 to do')
  const done = { doneAt: 1 }
  open('home', { ...START, missions: { 'm/cafe': done, 'm/bar': done } })
  expect(all('[href="#/missions"]')[0]?.textContent).toContain('All done')
})

it('explains itself when empty', () => {
  open('missions', EMPTY_PROGRESS)
  expect(document.body.textContent).toContain('Nothing here yet')
  expect(() => button(/did it/)).toThrow()
})
