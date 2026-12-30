import { expect, it } from 'vitest'
import { daysAway, playedUnits } from './stage.ts'

const modules = [{ id: 'a', units: [{ id: 'one', title: 'One', icon: '1', place: { name: 'Nara' }, lessons: ['x', 'y'], boss: 'end' }, { id: 'two', title: 'Two', icon: '2', lessons: ['z'], boss: 'last' }] }] as unknown as Parameters<typeof playedUnits>[0]
const done = (stars: 1 | 2 | 3, firstCompletedAt: number | null) => ({ stars, completions: 2, losses: 0, firstCompletedAt })

it('tells for each unit what was finished, and when its boss was beaten', () => {
  const units = playedUnits(modules, {
    'a/y': done(3, 50), 'a/x': done(1, 70), 'a/end': done(2, 90), 'a/z': done(2, null), 'other/x': done(3, 1),
    'a/last': { stars: 0, completions: 0, losses: 3, firstCompletedAt: null },
  })
  expect(units).toEqual([
    { moduleId: 'a', unitId: 'one', title: 'One', icon: '1', place: { name: 'Nara' }, lessons: [{ stars: 1, finishedAt: 70 }, { stars: 3, finishedAt: 50 }, { stars: 2, finishedAt: 90 }], total: 3, doneAt: 90 },
    { moduleId: 'a', unitId: 'two', title: 'Two', icon: '2', lessons: [{ stars: 2, finishedAt: 0 }], total: 2, doneAt: null },
  ])
})

it('counts the days since the last play', () => {
  const day = { xp: 1, lessons: 1, reviews: 0, correct: 0, perfects: 0, goodRuns: 0, bestCombo: 0 }
  expect(daysAway({}, '2026-05-10')).toBe(0)
  expect(daysAway({ '2026-05-08': day, '2026-04-30': day }, '2026-05-10')).toBe(2)
  expect(daysAway({ '2026-05-12': day }, '2026-05-10')).toBe(0)
})
