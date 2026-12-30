// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest'
import { EMPTY_VIEW, fromView, WORLD } from '../../../tests/helpers/progress.ts'
import { changeWorld, EMPTY_PROGRESS, totalXp, updateSettings, type Progress } from '../../engine/index.ts'
import { createProgressRepository, PROGRESS_KEY, type KeyValueStore, type ProgressRepository, type SaveResult } from '../../storage/index.ts'
import { createProgressStore } from './store.ts'

const addXp = (amount: number) => (progress: Progress) =>
  changeWorld(progress, WORLD, (view) => ({ progress: { ...view, xp: view.xp + amount }, before: view.xp }))
const withXp = (xp: number) => fromView({ ...EMPTY_VIEW, xp })

/** Two tabs over the same storage. Events arrive only when `deliver` is called. */
function openTwoTabs() {
  const data = new Map<string, string>()
  const listeners = new Set<(key: string) => void>()
  let isFull = false
  let isBlocked = false
  const storage: KeyValueStore = {
    getItem(key) {
      if (isBlocked) throw new Error('blocked')
      return data.get(key) ?? null
    },
    setItem(key, value) {
      if (isFull) throw new Error('full')
      data.set(key, value)
    },
    onExternalChange(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
  let now = 0
  const open = () => createProgressStore(createProgressRepository(storage, () => ++now))
  return {
    data,
    a: open(),
    b: open(),
    open,
    deliver: () => listeners.forEach((listener) => listener(PROGRESS_KEY)),
    fill: () => (isFull = true),
    block: (value: boolean) => (isBlocked = value),
  }
}

it('switches to what another tab saved and tells the screens', () => {
  const { a, b, deliver } = openTwoTabs()
  let calls = 0
  a.subscribe(() => calls++)
  b.update(addXp(10))
  deliver()
  expect(totalXp(a.getState().progress)).toBe(10)
  expect(calls).toBe(1)
  a.update(addXp(5))
  expect(a.getState()).toMatchObject({ progress: { worlds: { security: { xp: 15 } } }, saveFailed: false })
})

it('redoes a change on top of a save it did not know about', () => {
  const { a, b, open } = openTwoTabs()
  b.update((progress) => ({ progress: updateSettings(addXp(10)(progress).progress, { dailyGoal: 60 }) }))
  // The returned value has to describe the run that was saved, because rewards come from it.
  expect(a.update(addXp(5)).before).toBe(10)
  expect(a.getState()).toMatchObject({ progress: { worlds: { security: { xp: 15 } }, settings: { dailyGoal: 60 } }, saveFailed: false, status: 'new' })
  expect(open().getState().progress).toEqual(a.getState().progress)
})

it('reports damage found while redoing a change', () => {
  const { a, data } = openTwoTabs()
  a.update(addXp(1))
  data.set(PROGRESS_KEY, 'garbage')
  data.delete('learn-app:backup')
  a.update(addXp(5))
  expect(a.getState()).toMatchObject({ status: 'lost', progress: { worlds: { security: { xp: 5 } } }, saveFailed: false })
})

it('keeps playing in memory when storage is full, and says so', () => {
  const { a, fill } = openTwoTabs()
  fill()
  a.update(addXp(5))
  expect(a.getState()).toMatchObject({ progress: { worlds: { security: { xp: 5 } } }, saveFailed: true })
})

it('starts working again when another tab saves good data after a newer version blocked saving', () => {
  const { data, open, b, deliver } = openTwoTabs()
  b.update(addXp(3))
  const good = data.get(PROGRESS_KEY)!
  data.set(PROGRESS_KEY, good.replace(/"version":\d+/, '"version":99'))
  const blocked = open()
  expect(blocked.getState().status).toBe('newer')
  blocked.update(addXp(1))
  expect(blocked.getState().saveFailed).toBe(false)
  data.set(PROGRESS_KEY, good)
  deliver()
  expect(blocked.getState()).toMatchObject({ status: 'ok', progress: withXp(3) })
})

it('keeps a message about damage on screen when another tab saves', () => {
  const { data, open, b, deliver } = openTwoTabs()
  data.set(PROGRESS_KEY, 'garbage')
  data.delete('learn-app:backup')
  const hurt = open()
  expect(hurt.getState().status).toBe('lost')
  b.update(addXp(2))
  data.set(PROGRESS_KEY, data.get(PROGRESS_KEY)!.replace('"xp":2', '"xp":3'))
  deliver()
  expect(hurt.getState()).toMatchObject({ status: 'lost', progress: { worlds: { security: { xp: 3 } } } })
  hurt.dismissStatus()
  expect(hurt.getState().status).toBe('ok')
})

it('drops the warning about blocked storage once good data arrives', () => {
  const { open, b, block, deliver } = openTwoTabs()
  block(true)
  const blocked = open()
  expect(blocked.getState().status).toBe('unavailable')
  block(false)
  b.update(addXp(4))
  deliver()
  expect(blocked.getState()).toMatchObject({ status: 'ok', progress: { worlds: { security: { xp: 4 } } } })
  expect(totalXp(blocked.update(addXp(1)).progress)).toBe(5)
  expect(totalXp(open().getState().progress)).toBe(5)
})

it('gives up after five tries against a tab that never stops saving, and says so', () => {
  const load = vi.fn(() => ({ progress: withXp(100), status: 'ok' as const, corruptKey: null }))
  const save = vi.fn((): SaveResult => ({ ok: false, reason: 'conflict' }))
  const store = createProgressStore({ load, save, subscribe: () => () => {} } as unknown as ProgressRepository)
  store.update(addXp(5))
  expect(save).toHaveBeenCalledTimes(5)
  // The change is applied once to the newest progress, not once per try.
  expect(store.getState()).toMatchObject({ progress: { worlds: { security: { xp: 105 } } }, saveFailed: true })
})

it('changes nothing on screen when an import or a reset does not fit', () => {
  const { a, open, fill } = openTwoTabs()
  a.update(addXp(7))
  fill()
  let calls = 0
  a.subscribe(() => calls++)
  expect(a.replace(EMPTY_PROGRESS).ok).toBe(false)
  expect(calls).toBe(0)
  expect(totalXp(a.getState().progress)).toBe(7)
  expect(totalXp(open().getState().progress)).toBe(7)
})

it('shows and keeps an import, and clears old warnings', () => {
  const { data, open } = openTwoTabs()
  data.set(PROGRESS_KEY, 'garbage')
  data.delete('learn-app:backup')
  const store = open()
  expect(store.replace(withXp(50)).ok).toBe(true)
  expect(store.getState()).toEqual({ progress: withXp(50), status: 'ok', corruptKey: null, saveFailed: false })
  expect(totalXp(open().getState().progress)).toBe(50)
})

it('stops telling a screen that is gone', () => {
  const { a } = openTwoTabs()
  let calls = 0
  const stop = a.subscribe(() => calls++)
  stop()
  a.update(addXp(1))
  expect(calls).toBe(0)
})

it('keeps adding up while nothing can be stored, until the warning is closed or another tab saves', () => {
  const { a, b, data, fill, deliver } = openTwoTabs()
  b.update(addXp(1))
  const saved = data.get(PROGRESS_KEY)!
  deliver()
  fill()
  a.update(addXp(1))
  a.update(addXp(1))
  expect(a.getState()).toMatchObject({ progress: { worlds: { security: { xp: 3 } } }, saveFailed: true })
  a.dismissStatus()
  expect(a.getState()).toMatchObject({ progress: { worlds: { security: { xp: 3 } } }, saveFailed: false })
  a.update(addXp(1))
  expect(a.getState().saveFailed).toBe(true)
  data.set(PROGRESS_KEY, saved.replace('"xp":1', '"xp":9'))
  deliver()
  expect(a.getState()).toMatchObject({ progress: { worlds: { security: { xp: 9 } } }, saveFailed: false })
})
