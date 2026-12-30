import { expect, it } from 'vitest'
import type { Module } from '../../content/index.ts'
import { allBadges, QUEST_GROUPS, type LessonRewards } from '../../engine/index.ts'
import { packFinished, unpackFinished } from './finished.ts'

const module = { id: 'm', title: 'M', icon: 'x', units: [{ id: 'u', title: 'U', lessons: ['one'], boss: 'boss' }] } as unknown as Module
const badge = (id: string) => allBadges([module]).find((candidate) => candidate.id === id)!
const rewards: LessonRewards = {
  xp: { base: 10, correct: 6, spoken: 0, perfect: 5, total: 21, isReplay: false },
  streak: { streak: { current: 4, best: 9, freezes: 1, lastDay: '2026-01-02', lastTimeZone: 'UTC' }, extended: true, lost: false, freezesUsed: 0, freezeEarned: false },
  levelBefore: 1, levelAfter: 2, goalReached: true, stars: 3, isNewBest: true, isFirstCompletion: true,
  quests: [QUEST_GROUPS[1]![0]!], badges: [badge('first-steps'), badge('module/m')],
}
/** What the browser gives back after a reload. It refuses functions. */
const saved = (runId = 'run') => structuredClone(packFinished(runId, rewards)) as { rewards: Record<string, unknown> }

it('brings back everything that was earned', () => {
  const found = unpackFinished(saved(), ['other', 'run'], [module])
  expect(found).toEqual({ ...rewards, badges: [expect.objectContaining({ id: 'first-steps' }), expect.objectContaining({ id: 'module/m', title: 'M' })] })
})
it('shows nothing when the run was never counted', () => {
  expect(unpackFinished(saved(), ['other'], [module])).toBeNull()
})
it('leaves out badges and quests that are gone', () => {
  const old = saved()
  old.rewards['badges'] = ['gone', 'first-steps']
  old.rewards['quests'] = ['gone']
  expect(unpackFinished(old, ['run'], [])).toMatchObject({ quests: [], badges: [{ id: 'first-steps' }] })
})
it.each<[string, unknown]>([['nothing', undefined], ['text', 'x'], ['no rewards', { runId: 'run' }], ['another version', { ...saved(), rewards: { ...saved().rewards, stars: 7 } }]])(
  'shows nothing for %s', (_, value) => expect(unpackFinished(value, ['run'], [module])).toBeNull())
