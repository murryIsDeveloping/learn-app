/**
 * The result of a finished lesson, kept in the browser's history entry of that lesson. Phones throw
 * background pages away, and without this a reload would start the lesson again.
 */
import { z } from '../../content/zod.ts'
import { allBadges, QUEST_GROUPS, type LessonRewards } from '../../engine/index.ts'
import type { Module } from '../../content/index.ts'

const count = z.number().int().nonnegative()
const savedSchema = z.object({
  runId: z.string(),
  // The app may have been updated since, so nothing here is certain.
  rewards: z.object({
    xp: z.object({ base: count, correct: count, spoken: count.default(0), perfect: count, total: count, isReplay: z.boolean() }),
    streak: z.object({
      streak: z.object({ current: count, best: count, freezes: count, lastDay: z.string().nullable(), lastTimeZone: z.string().nullable() }),
      extended: z.boolean(),
      lost: z.boolean(),
      freezesUsed: count,
      freezeEarned: z.boolean(),
    }),
    levelBefore: count,
    levelAfter: count,
    goalReached: z.boolean(),
    stars: z.literal([1, 2, 3]),
    isNewBest: z.boolean(),
    isFirstCompletion: z.boolean(),
    quests: z.array(z.string()),
    badges: z.array(z.string()),
  }),
})

/** Plain data: badges contain functions, which a history entry cannot hold. */
export const packFinished = (runId: string, rewards: LessonRewards): unknown => ({
  runId,
  rewards: { ...rewards, quests: rewards.quests.map(({ id }) => id), badges: rewards.badges.map(({ id }) => id) },
})

/** Null when there is nothing to show again. Only shows: whatever it says was already added to the progress. */
export function unpackFinished(saved: unknown, countedRuns: readonly string[], modules: readonly Module[]): LessonRewards | null {
  const parsed = savedSchema.safeParse(saved)
  // Not counted means that saving failed, so the run itself is still there and goes on.
  if (!parsed.success || !countedRuns.includes(parsed.data.runId)) return null
  const { rewards } = parsed.data
  return {
    ...rewards,
    quests: QUEST_GROUPS.flat().filter(({ id }) => rewards.quests.includes(id)),
    badges: allBadges(modules).filter(({ id }) => rewards.badges.includes(id)),
  }
}
