import { describe, expect, it } from 'vitest'
import { EMPTY_DAY, isGoalReached, isQuestDone, QUEST_GROUPS, questProgress, questsForDay } from './daily.ts'
import { addDays } from './dates.ts'

describe('questsForDay', () => {
  it('is fixed for a date', () => {
    // If this changes, everybody's quests change in the middle of a day.
    expect(questsForDay('2026-12-29').map((quest) => quest.id)).toMatchInlineSnapshot(`
      [
        "lessons-1",
        "correct-15",
        "perfect-1",
      ]
    `)
    expect(questsForDay('2026-12-29')).toEqual(questsForDay('2026-12-29'))
  })
  it('gives one quest from each group and uses all of them over time', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 200; i++) {
      const quests = questsForDay(addDays('2026-01-01', i))
      expect(quests).toHaveLength(3)
      quests.forEach((quest, group) => expect(QUEST_GROUPS[group]).toContain(quest))
      quests.forEach((quest) => seen.add(quest.id))
    }
    expect(seen.size).toBe(QUEST_GROUPS.flat().length)
  })
  it('only has quests that replaying lessons can finish', () => {
    // "reviews" may have nothing due, so it can never be a quest.
    for (const quest of QUEST_GROUPS.flat()) {
      expect(['lessons', 'xp', 'correct', 'bestCombo', 'perfects', 'goodRuns']).toContain(quest.metric)
      expect(quest.target).toBeGreaterThan(0)
    }
    expect(new Set(QUEST_GROUPS.flat().map((quest) => quest.id)).size).toBe(QUEST_GROUPS.flat().length)
  })
})

it('quests are done at the target', () => {
  const quest = { metric: 'xp', target: 20 } as const
  expect(isQuestDone(quest, { ...EMPTY_DAY, xp: 19 })).toBe(false)
  expect(isQuestDone(quest, { ...EMPTY_DAY, xp: 20 })).toBe(true)
  expect(questProgress(quest, { ...EMPTY_DAY, xp: 7 })).toBe(7)
  expect(questProgress(quest, { ...EMPTY_DAY, xp: 99 })).toBe(20)
})

it('the goal is reached at the exact XP', () => {
  expect(isGoalReached({ xp: 39 }, 40)).toBe(false)
  expect(isGoalReached({ xp: 40 }, 40)).toBe(true)
})
