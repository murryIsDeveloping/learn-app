/** Checks saved and imported progress. Mirrors the engine's types, which the compiler enforces. */
import { BOOKMARK_CODE, ID_PATTERN } from '../content/schema.ts'
import { z } from '../content/zod.ts'
import { DAILY_GOALS, MAX_BOX, MAX_COUNT, MAX_FREEZES, MAX_QUESTION, type Progress } from '../engine/index.ts'

const KEBAB = '[a-z0-9]+(?:-[a-z0-9]+)*'
const lessonKey = z.string().regex(new RegExp(`^${KEBAB}/${KEBAB}$`))
const stepKey = z.string().regex(new RegExp(`^${KEBAB}/${KEBAB}/${KEBAB}$`))
const badgeKey = z.string().regex(new RegExp(`^${KEBAB}(?:/${KEBAB})?$`))

const count = z.number().int().min(0).max(MAX_COUNT)
const timestamp = z.number().int().min(0)
/** A real calendar date, so date sums never produce NaN. */
const day = z.iso.date()

const lessonRecord = z.object({
  stars: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  completions: count,
  losses: count,
  firstCompletedAt: timestamp.nullable(),
})

const dayStats = z.object({
  xp: count,
  lessons: count,
  reviews: count,
  correct: count,
  perfects: count,
  goodRuns: count,
  bestCombo: count,
})

const reviewItem = z.object({
  box: z.number().int().min(1).max(MAX_BOX),
  dueDay: day,
  lastDay: day,
  misses: count,
})

const streak = z.object({
  current: count,
  best: count,
  freezes: count.max(MAX_FREEZES),
  lastDay: day.nullable(),
  lastTimeZone: z.string().max(100).nullable(),
})

const missionRecord = z.object({ doneAt: timestamp.nullable() })

const contentId = z.string().regex(ID_PATTERN)
const bookmark = z.object({
  module: contentId,
  lesson: contentId,
  step: contentId.nullable(),
  question: z.string().max(MAX_QUESTION),
  createdAt: timestamp,
})
const bookmarkCode = z.string().regex(BOOKMARK_CODE)

const totals = z.object({
  correct: count,
  perfects: count,
  bestCombo: count,
  reviews: count,
  questDays: count,
  comebacks: count,
})

const settings = z.object({
  dailyGoal: z.literal(DAILY_GOALS),
  sound: z.boolean(),
  haptics: z.boolean(),
})

/** Only the form is checked. A strict list would make a choice from a newer app look like damage. */
const lookName = z.string().regex(/^[a-z][a-zA-Z0-9]{0,29}$/)
const lookValue = z.string().max(50)

export const worldId = contentId
export const runId = z.string().min(1).max(100)

/** Sections holding many independent entries. One bad entry must not cost the others. */
export const recordSections = {
  lessons: { key: lessonKey, value: lessonRecord },
  review: { key: stepKey, value: reviewItem },
  missions: { key: lessonKey, value: missionRecord },
  bookmarks: { key: bookmarkCode, value: bookmark },
} as const

/** Sections that are kept or dropped field by field. */
export const objectSections = { streak, settings } as const

export const badgeSection = { key: badgeKey, value: timestamp } as const

/** The sections of each world. */
export const worldSections = { xp: count, days: { key: day, value: dayStats }, totals, look: { key: lookName, value: lookValue } } as const

const worldProgress = z.object({
  xp: count,
  days: z.record(day, dayStats),
  totals,
  badges: z.record(badgeKey, timestamp),
  look: z.record(lookName, lookValue),
})

export const progressSchema = z.object({
  lessons: z.record(lessonKey, lessonRecord),
  streak,
  badges: z.record(badgeKey, timestamp),
  review: z.record(stepKey, reviewItem),
  settings,
  missions: z.record(lessonKey, missionRecord),
  bookmarks: z.record(bookmarkCode, bookmark),
  countedRuns: z.array(runId),
  worlds: z.record(worldId, worldProgress),
}) satisfies z.ZodType<Progress>
