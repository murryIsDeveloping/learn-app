import { describe, expect, it } from 'vitest'
import type { Clock } from './dates.ts'
import { EMPTY_STREAK, missedDays, recordActivity, viewStreak, type Streak } from './streak.ts'

const clock = (iso: string, timeZone = 'UTC'): Clock => ({ now: Date.parse(iso), timeZone })
const streak = (changes: Partial<Streak>): Streak => ({
  current: 5, best: 5, freezes: 0, lastDay: '2026-05-10', lastTimeZone: 'UTC', ...changes,
})
const quiet = { extended: false, lost: false, freezesUsed: 0, freezeEarned: false }

describe('recordActivity', () => {
  it('starts at 1', () => {
    expect(recordActivity(EMPTY_STREAK, clock('2026-05-10T12:00Z'))).toEqual({
      streak: { current: 1, best: 1, freezes: 0, lastDay: '2026-05-10', lastTimeZone: 'UTC' },
      extended: true, lost: false, freezesUsed: 0, freezeEarned: false,
    })
  })
  it('counts a day once', () => {
    const today = streak({})
    expect(recordActivity(today, clock('2026-05-10T23:59:59Z'))).toEqual({ streak: today, ...quiet })
  })
  it('extends right after midnight', () => {
    expect(recordActivity(streak({}), clock('2026-05-11T00:00:00Z'))).toMatchObject({ extended: true, streak: { current: 6, best: 6, lastDay: '2026-05-11' } })
  })
  it('does not call it a loss when there was no streak', () => {
    expect(recordActivity(streak({ current: 0 }), clock('2026-05-20T10:00Z'))).toMatchObject({ extended: true, lost: false, streak: { current: 1, best: 5 } })
  })
  it('keeps a higher best', () => {
    expect(recordActivity(streak({ best: 20 }), clock('2026-05-11T10:00Z')).streak.best).toBe(20)
  })
  it('restarts after a missed day without a freeze', () => {
    expect(recordActivity(streak({}), clock('2026-05-12T10:00Z'))).toMatchObject({
      extended: true, lost: true, freezesUsed: 0, streak: { current: 1, best: 5, lastDay: '2026-05-12' },
    })
  })
  it('spends one freeze per missed day', () => {
    expect(recordActivity(streak({ freezes: 2 }), clock('2026-05-12T10:00Z'))).toMatchObject({ lost: false, freezesUsed: 1, streak: { current: 6, freezes: 1 } })
    expect(recordActivity(streak({ freezes: 2, current: 3 }), clock('2026-05-13T10:00Z'))).toMatchObject({ lost: false, freezesUsed: 2, streak: { current: 4, freezes: 0 } })
  })
  it('loses the streak and the freezes when there are too few', () => {
    expect(recordActivity(streak({ freezes: 2 }), clock('2026-05-14T10:00Z'))).toMatchObject({ lost: true, freezesUsed: 2, streak: { current: 1, freezes: 0 } })
  })
  it('earns a freeze every 7 days and holds at most 2', () => {
    const next = clock('2026-05-11T10:00Z')
    expect(recordActivity(streak({ current: 6 }), next)).toMatchObject({ freezeEarned: true, streak: { current: 7, freezes: 1 } })
    expect(recordActivity(streak({ current: 7 }), next)).toMatchObject({ freezeEarned: false, streak: { current: 8, freezes: 0 } })
    expect(recordActivity(streak({ current: 13, freezes: 1 }), next)).toMatchObject({ freezeEarned: true, streak: { freezes: 2 } })
    expect(recordActivity(streak({ current: 20, freezes: 2 }), next)).toMatchObject({ freezeEarned: false, streak: { current: 21, freezes: 2 } })
  })
  it('can refill a freeze on the day one is spent', () => {
    expect(recordActivity(streak({ current: 6, freezes: 2 }), clock('2026-05-12T10:00Z'))).toMatchObject({ freezesUsed: 1, freezeEarned: true, streak: { current: 7, freezes: 2 } })
  })
})

describe('daylight saving time', () => {
  it('extends over 23 and 25 hour days', () => {
    // Clocks go forward on 29 March 2026 and back on 25 October 2026 in London.
    for (const [last, now] of [['2026-03-28', '2026-03-29T22:59Z'], ['2026-03-29', '2026-03-29T23:00Z'], ['2026-10-25', '2026-10-26T00:00Z']] as const) {
      const result = recordActivity(streak({ lastDay: last, lastTimeZone: 'Europe/London' }), clock(now, 'Europe/London'))
      expect(result).toMatchObject({ extended: true, lost: false, streak: { current: 6 } })
    }
  })
  it('does not count the repeated hour as another day', () => {
    const result = recordActivity(streak({ lastDay: '2026-10-25', lastTimeZone: 'Europe/London' }), clock('2026-10-25T23:59Z', 'Europe/London'))
    expect(result.extended).toBe(false)
  })
})

describe('time zone travel', () => {
  it('flying west onto an earlier date changes nothing', () => {
    // Active on the 11th in Tokyo, then it is still the 10th in Los Angeles.
    const before = streak({ lastDay: '2026-05-11', lastTimeZone: 'Asia/Tokyo' })
    const la = 'America/Los_Angeles'
    expect(recordActivity(before, clock('2026-05-11T05:00Z', la))).toEqual({ streak: before, ...quiet })
    expect(recordActivity(before, clock('2026-05-11T20:00Z', la)).extended).toBe(false)
    expect(recordActivity(before, clock('2026-05-12T20:00Z', la))).toMatchObject({ extended: true, streak: { current: 6 } })
  })
  it('flying east over a skipped date does not break the streak', () => {
    // Sunday 10 May in Los Angeles, landing in Sydney on Tuesday 12 May. Monday barely existed.
    const before = streak({ lastTimeZone: 'America/Los_Angeles' })
    const landed = clock('2026-05-11T20:00Z', 'Australia/Sydney')
    expect(missedDays(before, landed)).toBe(0)
    expect(recordActivity(before, landed)).toMatchObject({ lost: false, streak: { current: 6, lastDay: '2026-05-12', lastTimeZone: 'Australia/Sydney' } })
  })
  it('a day that was really missed still counts as missed', () => {
    const before = streak({ lastTimeZone: 'America/Los_Angeles' })
    expect(missedDays(before, clock('2026-05-12T20:00Z', 'Australia/Sydney'))).toBe(1)
  })
  it('ignores a previous zone this device does not know', () => {
    expect(missedDays(streak({ lastTimeZone: 'Mars/Olympus' }), clock('2026-05-12T10:00Z'))).toBe(1)
    expect(missedDays(streak({ lastTimeZone: null }), clock('2026-05-12T10:00Z'))).toBe(1)
  })
})

describe('a clock moved backwards', () => {
  it('keeps the streak and resumes from the corrected day', () => {
    const wrong = streak({ lastDay: '2030-01-01' })
    const fixed = recordActivity(wrong, clock('2026-05-10T10:00Z'))
    expect(fixed).toEqual({ streak: { ...wrong, lastDay: '2026-05-10' }, ...quiet })
    expect(recordActivity(fixed.streak, clock('2026-05-11T10:00Z'))).toMatchObject({ extended: true, streak: { current: 6 } })
  })
  it('also takes over the zone the learner is in now', () => {
    const wrong = streak({ lastDay: '2026-05-17', lastTimeZone: 'Asia/Tokyo', freezes: 1, best: 8 })
    const london = clock('2026-05-10T10:00Z', 'Europe/London')
    expect(recordActivity(wrong, london).streak).toEqual({ current: 5, best: 8, freezes: 1, lastDay: '2026-05-10', lastTimeZone: 'Europe/London' })
  })
  it('treats two days ahead as a wrong clock, one day as travel', () => {
    const now = clock('2026-05-10T10:00Z')
    expect(recordActivity(streak({ lastDay: '2026-05-11' }), now).streak.lastDay).toBe('2026-05-11')
    expect(recordActivity(streak({ lastDay: '2026-05-12' }), now).streak.lastDay).toBe('2026-05-10')
  })
})

describe('missedDays', () => {
  it('counts the days in between', () => {
    const days = (iso: string) => missedDays(streak({}), clock(iso))
    expect([days('2026-05-09T10:00Z'), days('2026-05-10T10:00Z'), days('2026-05-11T10:00Z'), days('2026-05-12T10:00Z'), days('2026-05-20T10:00Z')]).toEqual([0, 0, 0, 1, 9])
    expect(missedDays(EMPTY_STREAK, clock('2026-05-10T10:00Z'))).toBe(0)
  })
})

describe('viewStreak', () => {
  it('shows the streak as active today', () => {
    expect(viewStreak(streak({ best: 9, freezes: 1 }), clock('2026-05-10T10:00Z'))).toEqual({ current: 5, best: 9, freezes: 1, activeToday: true })
    expect(viewStreak(streak({ lastDay: '2026-05-11' }), clock('2026-05-10T10:00Z')).activeToday).toBe(true)
  })
  it('is still alive the next day but not active yet', () => {
    expect(viewStreak(streak({}), clock('2026-05-11T10:00Z'))).toMatchObject({ current: 5, activeToday: false })
  })
  it('shows spent freezes and a lost streak before the next activity', () => {
    expect(viewStreak(streak({ freezes: 1 }), clock('2026-05-12T10:00Z'))).toMatchObject({ current: 5, freezes: 0 })
    expect(viewStreak(streak({ freezes: 1 }), clock('2026-05-13T10:00Z'))).toMatchObject({ current: 0, freezes: 0 })
  })
  it('survives a corrected clock', () => {
    expect(viewStreak(streak({ lastDay: '2030-01-01' }), clock('2026-05-10T10:00Z'))).toMatchObject({ current: 5, activeToday: false })
  })
  it('is zero for a new learner', () => {
    expect(viewStreak(EMPTY_STREAK, clock('2026-05-10T10:00Z'))).toEqual({ current: 0, best: 0, freezes: 0, activeToday: false })
  })
})
