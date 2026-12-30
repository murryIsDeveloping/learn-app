import { expect, it, vi } from 'vitest'
import { SEASONED_VIEW } from '../../tests/helpers/progress.ts'
import { countOnce, MAX_COUNTED } from './counted.ts'
import type { WorldView } from './worlds.ts'

const addTen = (progress: WorldView) => ({ progress: { ...progress, xp: progress.xp + 10 }, rewards: 'ten' })

it('counts a run once', () => {
  const first = countOnce(SEASONED_VIEW, 'new', addTen)
  expect(first.progress).toEqual({ ...SEASONED_VIEW, xp: 130, countedRuns: ['run-a', 'run-b', 'new'] })
  expect(first.counted?.rewards).toBe('ten')
  const count = vi.fn(addTen)
  expect(countOnce(first.progress, 'new', count)).toEqual({ progress: first.progress, counted: null })
  expect(count).not.toHaveBeenCalled()
  expect(countOnce(first.progress, 'newer', addTen).progress.xp).toBe(140)
})

it('remembers the latest runs, without growing for ever', () => {
  let progress = SEASONED_VIEW
  for (let n = 1; n <= MAX_COUNTED; n++) progress = countOnce(progress, `run-${n}`, addTen).progress
  expect(MAX_COUNTED).toBe(200)
  expect(progress.countedRuns).toHaveLength(200)
  expect(countOnce(progress, 'run-1', addTen).counted).toBeNull()
  expect(countOnce(progress, 'run-b', addTen).counted).not.toBeNull()
})
