import { expect, it } from 'vitest'
import { fixtureLesson, fixtureModule } from '../../tests/helpers/content.ts'
import { SEASONED_VIEW } from '../../tests/helpers/progress.ts'
import type { Mission } from '../content/schema.ts'
import { EMPTY_DAY } from './daily.ts'
import { completeMission, countMissionsDone, isMissionDone, reopenMission, unlockedMissions } from './missions.ts'
import type { WorldView } from './worlds.ts'

const modules = [fixtureModule('coffee'), fixtureModule('tea')]
const mission = fixtureLesson('coffee', 'taste').mission as Mission
// A day on which 20 XP is one of the quests, and nothing was played yet.
const clock = { now: Date.parse('2026-05-14T12:00Z'), timeZone: 'UTC' }
const today = '2026-05-14'
const KEY = 'coffee/basics-boss'
const complete = (progress: WorldView, key = KEY) => completeMission(progress, key, modules, clock)

it('gives XP for the day and nothing else', () => {
  const { progress, rewards } = complete(SEASONED_VIEW)
  expect(rewards).toMatchObject({ xp: 15, levelBefore: 2, levelAfter: 2, goalReached: false })
  expect(progress).toMatchObject({
    xp: 135,
    missions: { ...SEASONED_VIEW.missions, [KEY]: { doneAt: clock.now } },
    days: { ...SEASONED_VIEW.days, [today]: { ...EMPTY_DAY, xp: 15 } },
  })
  // Only lessons and reviews keep a streak alive.
  for (const part of ['lessons', 'streak', 'review', 'settings', 'countedRuns'] as const) expect(progress[part]).toEqual(SEASONED_VIEW[part])
})

it('can level up and reach the daily goal', () => {
  const start = { ...SEASONED_VIEW, xp: 140, days: { [today]: { ...EMPTY_DAY, xp: 30 } } }
  expect(complete(start).rewards).toMatchObject({ levelBefore: 2, levelAfter: 3, goalReached: true })
})

it('gives its XP once, however often it is unticked', () => {
  let { progress } = complete(SEASONED_VIEW)
  for (let times = 0; times < 3; times++) {
    progress = reopenMission(progress, KEY)
    expect(progress.missions).toEqual({ ...SEASONED_VIEW.missions, [KEY]: { doneAt: null } })
    const again = complete(progress)
    expect(again.rewards).toBeNull()
    progress = again.progress
    expect(isMissionDone(progress, KEY)).toBe(true)
  }
  expect(progress.xp).toBe(135)
  expect(progress.days[today]?.xp).toBe(15)
})

it('changes nothing when there is nothing to change', () => {
  expect(complete(SEASONED_VIEW, 'coffee/taste')).toEqual({ progress: SEASONED_VIEW, rewards: null })
  expect(reopenMission(SEASONED_VIEW, 'tea/steeping')).toBe(SEASONED_VIEW)
  expect(reopenMission(SEASONED_VIEW, 'never/ticked')).toBe(SEASONED_VIEW)
})

const lost = { stars: 0, completions: 0, losses: 2, firstCompletedAt: null } as const

it('needs the lesson to be finished', () => {
  const start = { ...SEASONED_VIEW, lessons: { ...SEASONED_VIEW.lessons, 'tea/leaves-boss': lost } }
  expect(complete(start, 'coffee/tools')).toEqual({ progress: start, rewards: null })
  expect(complete(start, 'tea/leaves-boss')).toEqual({ progress: start, rewards: null })
  expect(unlockedMissions(modules, () => mission, start)).toEqual(unlockedMissions(modules, () => mission, SEASONED_VIEW))
})

it('lists missions of finished lessons, latest first', () => {
  // Finished long before the lesson had a mission, which must not matter.
  const list = unlockedMissions(modules, () => mission, SEASONED_VIEW)
  expect(list.map(({ key, module, lessonId, isDone }) => [key, module.id, lessonId, isDone])).toEqual([
    ['tea/steeping', 'tea', 'steeping', false],
    [KEY, 'coffee', 'basics-boss', false],
    ['coffee/taste', 'coffee', 'taste', true],
  ])
  const only = unlockedMissions(modules, (_, lessonId) => (lessonId === 'taste' ? mission : undefined), SEASONED_VIEW)
  expect(only.map(({ key, mission: found }) => [key, found.title])).toEqual([['coffee/taste', mission.title]])
})

it('ignores missions that are gone from the content, but still counts them', () => {
  const progress = { ...SEASONED_VIEW, missions: { ...SEASONED_VIEW.missions, 'cocoa/old': { doneAt: 0 } } }
  expect(unlockedMissions(modules, () => undefined, progress)).toEqual([])
  expect(countMissionsDone(progress)).toBe(2)
})
