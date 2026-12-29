import { describe, expect, it } from 'vitest'
import { dueSteps, intervalForBox, isDue, pickQuickReview, scheduleReview, updateSchedule, type ReviewItem } from './review.ts'

const today = '2026-05-10'
const item = (changes: Partial<ReviewItem> = {}): ReviewItem => ({ box: 2, dueDay: today, lastDay: '2026-05-07', misses: 0, ...changes })

it('boxes wait 1, 3, 7, 14 and 30 days', () => {
  expect([1, 2, 3, 4, 5].map(intervalForBox)).toEqual([1, 3, 7, 14, 30])
  expect([0, 6].map(intervalForBox)).toEqual([1, 30])
})

describe('isDue', () => {
  it('is due from its day on', () => {
    expect(isDue(item({ dueDay: '2026-05-09' }), today)).toBe(true)
    expect(isDue(item({ dueDay: today }), today)).toBe(true)
    expect(isDue(item({ dueDay: '2026-05-11' }), today)).toBe(false)
  })
  it('does not get stuck in the future after a wrong clock', () => {
    expect(isDue(item({ dueDay: '2030-02-01', lastDay: '2030-01-01' }), today)).toBe(true)
    expect(isDue(item({ dueDay: '2026-05-14', lastDay: '2026-05-11' }), today)).toBe(false)
  })
})

describe('scheduleReview', () => {
  it('starts in box 2 when known and box 1 when missed', () => {
    expect(scheduleReview(undefined, true, today)).toEqual({ box: 2, dueDay: '2026-05-13', lastDay: today, misses: 0 })
    expect(scheduleReview(undefined, false, today)).toEqual({ box: 1, dueDay: '2026-05-11', lastDay: today, misses: 1 })
  })
  it('moves up one box when due and right', () => {
    expect(scheduleReview(item({ misses: 2 }), true, today)).toEqual({ box: 3, dueDay: '2026-05-17', lastDay: today, misses: 2 })
    expect(scheduleReview(item({ box: 5 }), true, today)).toEqual({ box: 5, dueDay: '2026-06-09', lastDay: today, misses: 0 })
  })
  it('does not move up early', () => {
    const early = item({ dueDay: '2026-05-11' })
    expect(scheduleReview(early, true, today)).toBe(early)
  })
  it('falls back to box 1 when wrong, due or not', () => {
    const expected = { box: 1, dueDay: '2026-05-11', lastDay: today, misses: 3 }
    expect(scheduleReview(item({ box: 4, misses: 2 }), false, today)).toEqual(expected)
    expect(scheduleReview(item({ box: 4, misses: 2, dueDay: '2026-05-20' }), false, today)).toEqual(expected)
  })
})

it('updateSchedule touches only the steps that were answered', () => {
  const schedule = { 'm/l/a': item(), 'm/l/b': item() }
  const next = updateSchedule(schedule, { 'm/l/a': false, 'm/l/c': true }, today)
  expect(next['m/l/a']?.box).toBe(1)
  expect(next['m/l/b']).toBe(schedule['m/l/b'])
  expect(next['m/l/c']?.box).toBe(2)
  expect(schedule['m/l/a'].box).toBe(2)
})

describe('dueSteps', () => {
  it('puts weak, often missed and overdue steps first', () => {
    const schedule = {
      'm/l/z': item({ box: 1 }),
      'm/l/fresh': item({ box: 1, dueDay: '2026-05-11' }),
      'm/l/b': item({ box: 2, dueDay: '2026-05-08' }),
      'm/l/a': item({ box: 2, dueDay: '2026-05-09' }),
      'm/l/missed': item({ box: 2, misses: 4 }),
      'm/l/y': item({ box: 1 }),
      'm/l/gone': item({ box: 1 }),
    }
    expect(dueSteps(schedule, today, (key) => key !== 'm/l/gone')).toEqual(['m/l/y', 'm/l/z', 'm/l/missed', 'm/l/b', 'm/l/a'])
  })
  it('limits a quick review to 10', () => {
    const keys = Array.from({ length: 12 }, (_, i) => `k${i}`)
    expect(pickQuickReview(keys)).toEqual(keys.slice(0, 10))
    expect(pickQuickReview(['a'])).toEqual(['a'])
  })
})
