import { describe, expect, it } from 'vitest'
import { fixtureModule } from '../../tests/helpers/content.ts'
import { EMPTY_VIEW, playSession, SEASONED_VIEW } from '../../tests/helpers/progress.ts'
import { EMPTY_DAY, isQuestDone, questsForDay, type DayStats } from './daily.ts'
import { addDays, type Clock } from './dates.ts'
import { addToDay, completeRecord, finishLesson, finishReview, recordBossLoss } from './finish.ts'
import { EMPTY_LESSON_RECORD, updateSettings } from './progress.ts'
import { createSession, type Session } from './session.ts'
import type { WorldView } from './worlds.ts'

const modules = [fixtureModule('coffee'), fixtureModule('tea')]
const today = '2026-05-10'
const clock: Clock = { now: Date.parse(`${today}T12:00:00Z`), timeZone: 'UTC' }
const later = { now: clock.now + 5000, timeZone: 'UTC' }

/** Finishes coffee/taste. Six questions between cards, unless a session is given. */
const finish = (progress: WorldView, session: Session = playSession('lesson', 'cqqqcqqq'), at = clock) =>
  finishLesson(progress, { moduleId: 'coffee', lessonId: 'taste', kind: 'lesson', session }, modules, at)
const withMisses = (count: number) => playSession('lesson', 'cqqqcqqq', 'n'.repeat(count))
const ids = (items: { id: string }[]) => items.map((item) => item.id)

describe('finishLesson', () => {
  it('records a perfect first lesson, cards not counting as questions', () => {
    const { progress, rewards } = finish(EMPTY_VIEW)
    expect(progress.xp).toBe(22)
    expect(progress.lessons).toEqual({ 'coffee/taste': { stars: 3, completions: 1, losses: 0, firstCompletedAt: clock.now } })
    expect(progress.days).toEqual({ [today]: { xp: 22, lessons: 1, reviews: 0, correct: 6, perfects: 1, goodRuns: 1, bestCombo: 6 } })
    expect(progress.streak).toEqual({ current: 1, best: 1, freezes: 0, lastDay: today, lastTimeZone: 'UTC' })
    expect(progress.totals).toEqual({ correct: 6, perfects: 1, bestCombo: 6, reviews: 0, questDays: expect.any(Number), comebacks: 0 })
    expect(Object.keys(progress.review).toSorted()).toEqual(['s2', 's3', 's4', 's6', 's7', 's8'].map((id) => `coffee/taste/${id}`))
    expect(progress.badges).toEqual({ 'first-steps': clock.now, flawless: clock.now })
    expect(rewards).toMatchObject({
      stars: 3, isNewBest: true, isFirstCompletion: true, levelBefore: 1, levelAfter: 1, goalReached: true,
      xp: { base: 10, correct: 6, perfect: 6, total: 22, isReplay: false }, streak: { extended: true },
    })
    expect(ids(rewards.badges)).toEqual(['first-steps', 'flawless'])
  })

  it('adds to what an experienced learner already has', () => {
    // s1 is a card. s2 is missed after a run of 1, then three are right in a row.
    const session = playSession('lesson', 'cqqqq', 'ynyy')
    expect(session).toMatchObject({ bestCombo: 3, firstTry: { 'coffee/taste/s2': true, 'coffee/taste/s3': false } })
    const { progress, rewards } = finish(SEASONED_VIEW, session)
    expect(progress).toEqual({
      xp: 126,
      lessons: { ...SEASONED_VIEW.lessons, 'coffee/taste': { stars: 2, completions: 4, losses: 0, firstCompletedAt: 1000 } },
      streak: { current: 5, best: 9, freezes: 1, lastDay: today, lastTimeZone: 'UTC' },
      days: { ...SEASONED_VIEW.days, [today]: { xp: 11, lessons: 3, reviews: 3, correct: 7, perfects: 1, goodRuns: 1, bestCombo: 3 } },
      badges: { ...SEASONED_VIEW.badges, 'boss-slayer': clock.now, 'comeback-kid': clock.now, flawless: clock.now, 'streak-7': clock.now, 'combo-8': clock.now, 'memory-keeper': clock.now },
      review: {
        ...SEASONED_VIEW.review,
        'coffee/taste/s2': { box: 4, dueDay: '2026-05-24', lastDay: today, misses: 2 },
        'coffee/taste/s3': { box: 1, dueDay: '2026-05-11', lastDay: today, misses: 1 },
        'coffee/taste/s5': { box: 2, dueDay: '2026-05-13', lastDay: today, misses: 0 },
      },
      totals: { correct: 53, perfects: 3, bestCombo: 8, reviews: 11, questDays: 2 + questDaysGained(progress), comebacks: 6 },
      look: SEASONED_VIEW.look,
      settings: SEASONED_VIEW.settings,
      missions: SEASONED_VIEW.missions,
      bookmarks: SEASONED_VIEW.bookmarks,
      countedRuns: SEASONED_VIEW.countedRuns,
    })
    expect(rewards).toMatchObject({ stars: 1, isNewBest: false, isFirstCompletion: false, xp: { total: 6, isReplay: true }, goalReached: false })
  })

  it('does not change its input', () => {
    const before = structuredClone(SEASONED_VIEW)
    finish(SEASONED_VIEW)
    expect(SEASONED_VIEW).toEqual(before)
  })
  it('calls only better stars a new best', () => {
    const rate = (misses: number) => {
      const { rewards, progress } = finish(SEASONED_VIEW, withMisses(misses))
      return [rewards.stars, rewards.isNewBest, progress.lessons['coffee/taste']?.stars]
    }
    // The best so far is 2 stars.
    expect([rate(0), rate(1), rate(2)]).toEqual([[3, true, 3], [2, false, 2], [1, false, 2]])
    const perfect = finish(SEASONED_VIEW).progress
    expect(finish(perfect).rewards).toMatchObject({ stars: 3, isNewBest: false })
  })
  it('counts 2 stars as a good run but not as perfect', () => {
    expect(finish(EMPTY_VIEW, withMisses(1)).progress.days[today]).toMatchObject({ goodRuns: 1, perfects: 0, correct: 5, bestCombo: 6 })
    expect(finish(EMPTY_VIEW, withMisses(2)).progress.days[today]).toMatchObject({ goodRuns: 0, perfects: 0, correct: 4 })
    expect(finish(EMPTY_VIEW, withMisses(1)).progress.totals.perfects).toBe(0)
  })
  it('records the best combo, not the last one', () => {
    const { progress } = finish(EMPTY_VIEW, playSession('lesson', 'qqqq', 'yyyn'))
    expect(progress.days[today]?.bestCombo).toBe(3)
    expect(progress.totals.bestCombo).toBe(3)
  })
  it('raises the best combo of all time only when it is beaten', () => {
    expect(finish(SEASONED_VIEW).progress.totals.bestCombo).toBe(8)
    expect(finish(SEASONED_VIEW, playSession('lesson', 'qqqqqqqqq')).progress.totals.bestCombo).toBe(9)
  })
  it('reports the daily goal only when it is crossed', () => {
    const start = updateSettings(EMPTY_VIEW, { dailyGoal: 40 })
    const one = finish(start)
    expect(one.rewards.goalReached).toBe(false)
    const two = finish({ ...one.progress, lessons: {} })
    expect(two.progress.days[today]?.xp).toBe(44)
    expect(two.rewards.goalReached).toBe(true)
    expect(finish(two.progress).rewards.goalReached).toBe(false)
  })
  it('reports a level up', () => {
    expect(finish({ ...EMPTY_VIEW, xp: 28 }).rewards).toMatchObject({ levelBefore: 1, levelAfter: 2 })
    expect(finish({ ...EMPTY_VIEW, xp: 27 }).rewards).toMatchObject({ levelBefore: 1, levelAfter: 1 })
  })
  it('keeps earlier badges and the time they were earned', () => {
    const first = finish(EMPTY_VIEW, withMisses(1))
    expect(first.progress.badges).toEqual({ 'first-steps': clock.now })
    const second = finish(first.progress, undefined, later)
    expect(ids(second.rewards.badges)).toEqual(['flawless'])
    expect(second.progress.badges).toEqual({ 'first-steps': clock.now, flawless: later.now })
  })
  it('uses the local day of the learner', () => {
    const tokyo = { now: Date.parse('2026-05-10T15:30:00Z'), timeZone: 'Asia/Tokyo' }
    expect(Object.keys(finish(EMPTY_VIEW, undefined, tokyo).progress.days)).toEqual(['2026-05-11'])
  })
  it('refuses a session that is not won', () => {
    const open = createSession('lesson', [{ key: 'coffee/taste/s1', graded: true }])
    expect(() => finish(EMPTY_VIEW, open)).toThrow('won')
    expect(() => finish(EMPTY_VIEW, playSession('boss', 'qqq', 'nnn'))).toThrow('won')
  })
})

function questDaysGained(progress: WorldView): number {
  const before = SEASONED_VIEW.days[today] as DayStats
  const after = progress.days[today] as DayStats
  const all = (day: DayStats) => questsForDay(today).every((quest) => isQuestDone(quest, day))
  return all(after) && !all(before) ? 1 : 0
}

describe('quests', () => {
  it('are reported once and all three count as a quest day', () => {
    let progress = SEASONED_VIEW
    const already = ids(questsForDay(today).filter((quest) => isQuestDone(quest, SEASONED_VIEW.days[today] as DayStats)))
    const reported: string[] = []
    for (let i = 0; i < 6; i++) {
      const result = finish(progress)
      reported.push(...ids(result.rewards.quests))
      progress = result.progress
    }
    expect([...already, ...reported].toSorted()).toEqual(ids(questsForDay(today)).toSorted())
    expect(progress.totals.questDays).toBe(3)
    const tomorrow = { ...clock, now: Date.parse(`${addDays(today, 1)}T12:00:00Z`) }
    for (let i = 0; i < 6; i++) progress = finish(progress, undefined, tomorrow).progress
    expect(progress.totals.questDays).toBe(4)
  })
  it('do not count as a quest day while one is open', () => {
    const { progress, rewards } = finish(EMPTY_VIEW, playSession('lesson', 'qq', 'nn'))
    expect(questsForDay(today).every((quest) => isQuestDone(quest, progress.days[today] as DayStats))).toBe(false)
    expect(rewards.quests.length).toBeLessThan(3)
    expect(progress.totals.questDays).toBe(0)
  })
})

describe('a boss', () => {
  const key = 'coffee/basics-boss'
  const boss = { moduleId: 'coffee', lessonId: 'basics-boss', kind: 'boss' } as const
  const lost = playSession('boss', 'qqqqqqqq', 'ynnn', key)
  const won = playSession('boss', 'qqqqqqqq', '', key)
  const beat = (progress: WorldView) => finishLesson(progress, { ...boss, session: won }, modules, clock)
  const lose = (progress: WorldView) => recordBossLoss(progress, { ...boss, session: lost }, clock)

  it('gives nothing for a first loss but remembers it', () => {
    expect(lost.phase).toBe('lost')
    const progress = lose(EMPTY_VIEW)
    expect(progress).toEqual({
      ...EMPTY_VIEW,
      lessons: { [key]: { stars: 0, completions: 0, losses: 1, firstCompletedAt: null } },
      review: {
        [`${key}/s1`]: { box: 2, dueDay: '2026-05-13', lastDay: today, misses: 0 },
        [`${key}/s2`]: { box: 1, dueDay: '2026-05-11', lastDay: today, misses: 1 },
        [`${key}/s3`]: { box: 1, dueDay: '2026-05-11', lastDay: today, misses: 1 },
        [`${key}/s4`]: { box: 1, dueDay: '2026-05-11', lastDay: today, misses: 1 },
      },
    })
    expect(() => recordBossLoss(EMPTY_VIEW, { ...boss, session: won }, clock)).toThrow('lost')
  })
  it('takes nothing away when a beaten boss wins the rematch', () => {
    const progress = lose(SEASONED_VIEW)
    expect(progress.lessons).toEqual({ ...SEASONED_VIEW.lessons, [key]: { stars: 2, completions: 1, losses: 5, firstCompletedAt: 1500 } })
    expect(progress.review).toMatchObject(SEASONED_VIEW.review)
    expect({ ...progress, lessons: null, review: null }).toEqual({ ...SEASONED_VIEW, lessons: null, review: null })
  })
  it('gives full XP and a comeback after a loss, once', () => {
    const { progress, rewards } = beat(lose(EMPTY_VIEW))
    expect(rewards.xp).toMatchObject({ total: 39, isReplay: false })
    expect(progress.lessons[key]).toEqual({ stars: 3, completions: 1, losses: 1, firstCompletedAt: clock.now })
    expect(progress.totals.comebacks).toBe(1)
    expect(ids(rewards.badges)).toContain('comeback-kid')
    expect(beat(progress).progress.totals.comebacks).toBe(1)
    expect(beat(SEASONED_VIEW).progress.totals.comebacks).toBe(6)
  })
  it('is no comeback without a loss, and lessons never are', () => {
    expect(beat(EMPTY_VIEW).progress.totals.comebacks).toBe(0)
    const lessons = { 'coffee/taste': { ...EMPTY_LESSON_RECORD, losses: 2 } }
    expect(finish({ ...EMPTY_VIEW, lessons }).progress.totals.comebacks).toBe(0)
  })
})

describe('finishReview', () => {
  it('gives XP per right answer, records the best combo and keeps everything else', () => {
    const session = playSession('review', 'qqqqqq', 'yyyyyn')
    expect(session).toMatchObject({ combo: 1, bestCombo: 5 })
    const { progress, rewards } = finishReview(SEASONED_VIEW, session, modules, clock)
    expect(rewards.xp).toEqual({ base: 0, correct: 5, spoken: 0, perfect: 0, total: 5, isReplay: false })
    expect(progress.xp).toBe(125)
    expect(progress.days).toEqual({ ...SEASONED_VIEW.days, [today]: { xp: 10, lessons: 2, reviews: 4, correct: 9, perfects: 1, goodRuns: 1, bestCombo: 5 } })
    expect(progress.streak.current).toBe(5)
    expect(progress.lessons).toEqual(SEASONED_VIEW.lessons)
    expect(progress.totals).toMatchObject({ correct: 55, reviews: 12, perfects: 3, bestCombo: 8, comebacks: 6 })
  })
  it('is no perfect lesson, and must be won', () => {
    const { progress } = finishReview(EMPTY_VIEW, playSession('review', 'qqq'), modules, clock)
    expect(progress.days[today]).toEqual({ ...EMPTY_DAY, xp: 3, reviews: 1, correct: 3, bestCombo: 3 })
    expect(progress.badges).toEqual({})
    expect(() => finishReview(EMPTY_VIEW, playSession('boss', 'qqq', 'nnn'), modules, clock)).toThrow('won')
  })
})

it('addToDay adds everything except the combo', () => {
  const a: DayStats = { xp: 1, lessons: 2, reviews: 3, correct: 4, perfects: 5, goodRuns: 6, bestCombo: 7 }
  const b: DayStats = { xp: 10, lessons: 20, reviews: 30, correct: 40, perfects: 50, goodRuns: 60, bestCombo: 5 }
  expect(addToDay(a, b)).toEqual({ xp: 11, lessons: 22, reviews: 33, correct: 44, perfects: 55, goodRuns: 66, bestCombo: 7 })
  expect(addToDay(b, a).bestCombo).toBe(7)
})

it('completeRecord keeps the first date and the losses', () => {
  const once = completeRecord({ ...EMPTY_LESSON_RECORD, losses: 2 }, 2, 100)
  expect(once).toEqual({ stars: 2, completions: 1, losses: 2, firstCompletedAt: 100 })
  expect(completeRecord(once, 1, 200)).toEqual({ stars: 2, completions: 2, losses: 2, firstCompletedAt: 100 })
})

it('updateSettings changes only what is given', () => {
  expect(updateSettings(SEASONED_VIEW, { sound: false })).toEqual({ ...SEASONED_VIEW, settings: { dailyGoal: 40, sound: false, haptics: false } })
})
