/**
 * The content contract (docs/PRODUCT_SPEC.md section 4) as code, and the only definition of it.
 * All content types are inferred from here.
 */
import { z } from './zod.ts'
import {
  checkBlank,
  checkChoice,
  checkFlow,
  checkLineNumbers,
  checkMatch,
  checkMulti,
  checkScenario,
  checkSimulate,
  checkSpot,
  checkSwipe,
  checkUniqueIds,
  checkUniqueTexts,
  type Problem,
} from './step-checks.ts'
import { checkBuild } from './speech-checks.ts'

export const CONTENT_SCHEMA_VERSION = 1

// --- Text -------------------------------------------------------------------

export const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const id = z.string().regex(ID_PATTERN, {
  error: 'must be kebab-case: lowercase letters, digits and single hyphens, e.g. "my-id"',
})

/** Shown exactly as written. */
const plainText = z.string().regex(/\S/, { error: 'must not be empty' })

/** Returns what is wrong with a formatted text, or null. Code spans may contain anything. */
export function findForbiddenMarkup(text: string): string | null {
  const outsideCode = text.replace(/`[^`]*`/g, '')
  if (/<\/?[a-z][^>]*>|<!--/i.test(outsideCode)) {
    return 'contains HTML, which is shown as plain characters. Remove it, or wrap it in `backticks` if it is an example'
  }
  if (/\[[^\]]*\]\([^)]*\)/.test(outsideCode)) {
    return 'contains a markdown link, which is not supported. Put links in "sources" in module.json'
  }
  if (outsideCode.includes('`')) {
    return 'has a `backtick` that is never closed. Add the missing one'
  }
  return null
}

/** Supports **bold**, *italic*, `code` and line breaks. */
const richText = plainText.superRefine((text, context) => {
  const message = findForbiddenMarkup(text)
  if (message) context.addIssue({ code: 'custom', message })
})

export const AUDIO_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*\.(?:ogg|mp3)$/

const icon = z.string().regex(/^[^A-Za-z\s]{1,16}$/, { error: 'must be a single emoji' })
const lineNumber = z.number().int().min(1)

/** Turns a check function into a Zod refinement, keeping its fix advice. */
// NoInfer: T comes from the schema being refined, not from what the first check happens to need.
function verify<T>(...checks: ((value: NoInfer<T>) => Problem[])[]) {
  return (value: T, context: z.RefinementCtx<T>) => {
    for (const { path, problem, fix } of checks.flatMap((check) => check(value))) {
      context.addIssue({ code: 'custom', message: problem, path, params: { fix } })
    }
  }
}

// --- Visuals ----------------------------------------------------------------

export const toneSchema = z.enum(['neutral', 'good', 'bad', 'warn', 'info'])

const compareSide = z.strictObject({
  title: plainText,
  tone: toneSchema,
  lines: z.array(richText).min(1),
})

export const visualSchema = z.discriminatedUnion('kind', [
  z
    .strictObject({
      kind: z.literal('flow'),
      nodes: z
        .array(z.strictObject({ id, label: plainText, icon, tone: toneSchema.optional() }))
        .min(2)
        .max(5),
      edges: z
        .array(
          z.strictObject({
            from: id,
            to: id,
            label: plainText.optional(),
            tone: toneSchema.optional(),
            animated: z.boolean().optional(),
          }),
        )
        .min(1),
    })
    .superRefine(verify(checkFlow)),
  z.strictObject({
    kind: z.literal('layers'),
    layers: z
      .array(
        z.strictObject({
          label: plainText,
          icon: icon.optional(),
          detail: richText.optional(),
          tone: toneSchema.optional(),
        }),
      )
      .min(2)
      .max(6),
  }),
  z.strictObject({ kind: z.literal('compare'), left: compareSide, right: compareSide }),
  z
    .strictObject({
      kind: z.literal('code'),
      language: plainText,
      lines: z.array(z.string()).min(1),
      highlight: z.array(lineNumber).optional(),
      caption: richText.optional(),
    })
    .superRefine(
      verify((visual) => checkLineNumbers(visual.highlight ?? [], visual.lines, 'highlight')),
    ),
  z.strictObject({
    kind: z.literal('terminal'),
    lines: z
      .array(
        z.strictObject({
          kind: z.enum(['input', 'output', 'error', 'success']),
          text: z.string(),
        }),
      )
      .min(1),
  }),
  z.strictObject({
    kind: z.literal('bars'),
    items: z
      .array(
        z.strictObject({ label: plainText, value: z.number().min(0), tone: toneSchema.optional() }),
      )
      .min(2)
      .max(6),
    unit: plainText.optional(),
    caption: richText.optional(),
  }),
  z.strictObject({
    kind: z.literal('timeline'),
    events: z
      .array(
        z.strictObject({
          label: plainText,
          detail: richText,
          icon: icon.optional(),
          tone: toneSchema.optional(),
        }),
      )
      .min(2)
      .max(6),
  }),
])

// --- Steps ------------------------------------------------------------------

const stepBase = { id, visual: visualSchema.optional() }
const gradedBase = {
  ...stepBase,
  prompt: richText,
  explanation: richText.max(320),
  hint: richText.optional(),
}

const conceptStep = z.strictObject({
  ...stepBase,
  type: z.literal('concept'),
  title: plainText,
  body: richText.max(320),
})

const exploreStep = z
  .strictObject({
    ...stepBase,
    type: z.literal('explore'),
    title: plainText,
    body: richText,
    hotspots: z
      .array(z.strictObject({ id, label: plainText, icon, detail: richText }))
      .min(3)
      .max(6),
  })
  .superRefine(verify((step) => checkUniqueIds(step.hotspots, 'hotspots')))

const choiceStep = z
  .strictObject({
    ...gradedBase,
    type: z.literal('choice'),
    options: z
      .array(
        z.strictObject({ id, text: richText, correct: z.boolean(), feedback: richText.optional() }),
      )
      .min(2)
      .max(4),
  })
  .superRefine(
    verify(
      checkChoice,
      (step) => checkUniqueIds(step.options, 'options'),
      (step) => checkUniqueTexts(step.options, 'options'),
    ),
  )

const multiStep = z
  .strictObject({
    ...gradedBase,
    type: z.literal('multi'),
    options: z.array(z.strictObject({ id, text: richText, correct: z.boolean() })).min(3).max(6),
  })
  .superRefine(
    verify(
      checkMulti,
      (step) => checkUniqueIds(step.options, 'options'),
      (step) => checkUniqueTexts(step.options, 'options'),
    ),
  )

const swipeStep = z
  .strictObject({
    ...gradedBase,
    type: z.literal('swipe'),
    leftLabel: plainText,
    rightLabel: plainText,
    cards: z
      .array(z.strictObject({ id, text: richText, side: z.enum(['left', 'right']) }))
      .min(4)
      .max(8),
  })
  .superRefine(
    verify(
      checkSwipe,
      (step) => checkUniqueIds(step.cards, 'cards'),
      (step) => checkUniqueTexts(step.cards, 'cards'),
    ),
  )

const blankStep = z
  .strictObject({
    ...gradedBase,
    type: z.literal('blank'),
    /** Plain text when `code` is true, otherwise formatted text. */
    template: plainText,
    answers: z.array(plainText).min(1),
    distractors: z.array(plainText).min(1).max(4),
    code: z.boolean(),
    /** A phrase of the module, offered after the answer so that it gives nothing away. */
    phrase: id.optional(),
  })
  .superRefine(verify(checkBlank))

const matchStep = z
  .strictObject({
    ...gradedBase,
    type: z.literal('match'),
    pairs: z.array(z.strictObject({ id, left: richText, right: richText })).min(3).max(5),
  })
  .superRefine(verify(checkMatch, (step) => checkUniqueIds(step.pairs, 'pairs')))

const orderStep = z
  .strictObject({
    ...gradedBase,
    type: z.literal('order'),
    items: z.array(z.strictObject({ id, text: richText })).min(3).max(6),
  })
  .superRefine(
    verify(
      (step) => checkUniqueIds(step.items, 'items'),
      (step) => checkUniqueTexts(step.items, 'items'),
    ),
  )

const spotStep = z
  .strictObject({
    ...gradedBase,
    type: z.literal('spot'),
    language: plainText,
    code: z.array(z.string().max(60)).min(3).max(24),
    targets: z.array(lineNumber).min(1).max(3),
  })
  .superRefine(verify(checkSpot))

const scenarioStep = z
  .strictObject({
    ...gradedBase,
    type: z.literal('scenario'),
    start: id,
    nodes: z
      .array(
        z.strictObject({
          id,
          text: richText,
          choices: z
            .array(
              z.strictObject({
                text: richText,
                next: id,
                quality: z.enum(['good', 'ok', 'bad']),
                feedback: richText,
              }),
            )
            .min(2)
            .max(4),
        }),
      )
      .min(1),
    endings: z
      .array(z.strictObject({ id, title: plainText, text: richText, success: z.boolean() }))
      .min(1),
  })
  .superRefine(
    verify(
      (step) => checkUniqueIds(step.nodes, 'nodes'),
      (step) => checkUniqueIds(step.endings, 'endings'),
      checkScenario,
    ),
  )

const simulateStep = z
  .strictObject({
    ...gradedBase,
    type: z.literal('simulate'),
    intro: richText,
    controls: z
      .array(
        z
          .strictObject({
            id,
            label: plainText,
            options: z.array(z.strictObject({ id, label: plainText })).min(2).max(4),
          })
          .superRefine(verify((control) => checkUniqueIds(control.options, 'options'))),
      )
      .min(1)
      .max(3),
    outcomes: z
      .array(
        z.strictObject({
          when: z.record(id, id).refine((when) => Object.keys(when).length > 0, {
            error: 'must name at least one control. Use "defaultOutput" for everything else',
          }),
          /** Shown exactly as written, like program output. */
          output: plainText,
          visual: visualSchema.optional(),
          success: z.boolean(),
        }),
      )
      .min(1),
    /** Shown after a run that matches no outcome. Required when that can happen. */
    defaultOutput: plainText.optional(),
  })
  .superRefine(verify((step) => checkUniqueIds(step.controls, 'controls'), checkSimulate))

/** Say a phrase aloud, record it and compare. Not graded: only the learner can judge it. */
const sayStep = z.strictObject({
  ...stepBase,
  type: z.literal('say'),
  phrase: id,
  /** `repeat`: hear it first. `recall`: see what it means and say it from memory. */
  mode: z.enum(['repeat', 'recall']),
  /** One thing to compare in the recording. */
  listenFor: richText.max(160).optional(),
})

const tile = z.string().regex(/^\S(?:.*\S)?$/, { error: 'must not be empty, or start or end with a space' })

/** Hear a phrase and build what it means from tiles. */
const buildStep = z
  .strictObject({
    ...gradedBase,
    type: z.literal('build'),
    phrase: id,
    /** Every correct order. The first one is shown after a mistake, unless another is closer. */
    answers: z.array(z.array(tile).min(2).max(8)).min(1).max(8),
    distractors: z.array(tile).min(1).max(4),
  })
  .superRefine(verify(checkBuild))

export const stepSchema = z.discriminatedUnion('type', [
  conceptStep,
  exploreStep,
  choiceStep,
  multiStep,
  swipeStep,
  blankStep,
  matchStep,
  orderStep,
  spotStep,
  scenarioStep,
  simulateStep,
  sayStep,
  buildStep,
])

// --- Lessons ----------------------------------------------------------------

export const MAX_CONSECUTIVE_CONCEPTS = 2
export const STEP_COUNT = {
  lesson: { min: 6, max: 10 },
  boss: { min: 8, max: 12 },
} as const

export function checkStepCount(lesson: {
  kind: 'lesson' | 'boss'
  steps: readonly unknown[]
}): Problem[] {
  const { min, max } = STEP_COUNT[lesson.kind]
  const count = lesson.steps.length
  if (count >= min && count <= max) return []
  return [
    {
      path: ['steps'],
      problem: `a ${lesson.kind} needs ${min} to ${max} steps, found ${count}`,
      fix: count < min ? `add ${min - count} or more` : `remove ${count - max} or more, or split the lesson`,
    },
  ]
}

export function checkConceptRuns(steps: readonly { type: string }[]): Problem[] {
  const problems: Problem[] = []
  let run = 0
  steps.forEach((step, index) => {
    run = step.type === 'concept' ? run + 1 : 0
    if (run === MAX_CONSECUTIVE_CONCEPTS + 1) {
      problems.push({
        path: ['steps', index],
        problem: `more than ${MAX_CONSECUTIVE_CONCEPTS} concept cards in a row`,
        fix: 'put a question or an explore step before this card',
      })
    }
  })
  return problems
}

export function checkBossSteps(lesson: {
  kind: 'lesson' | 'boss'
  steps: readonly { type: string }[]
}): Problem[] {
  if (lesson.kind !== 'boss') return []
  return lesson.steps.flatMap((step, index) =>
    step.type === 'concept'
      ? [
          {
            path: ['steps', index],
            problem: 'a boss cannot contain concept steps',
            fix: 'replace it with a question about the unit',
          },
        ]
      : [],
  )
}

/** One real-world task to do away from the app, unlocked by finishing the lesson. */
export const missionSchema = z.strictObject({
  title: plainText.max(60),
  /** Why it is worth doing. */
  brief: richText.max(240),
  minutes: z.number().positive(),
  /** Concrete actions, in order. */
  steps: z.array(richText.max(200)).min(2).max(6),
  /** The evidence that shows it is finished. */
  done: richText.max(200),
  /** Limits to respect. */
  caution: richText.max(200).optional(),
})

export const lessonSchema = z
  .strictObject({
    schemaVersion: z.literal(CONTENT_SCHEMA_VERSION),
    id,
    kind: z.enum(['lesson', 'boss']),
    title: plainText.max(40),
    goal: richText.max(120),
    minutes: z.number().positive(),
    steps: z.array(stepSchema),
    takeaway: richText.max(200),
    mission: missionSchema.optional(),
  })
  .superRefine(
    verify(
      checkStepCount,
      checkBossSteps,
      (lesson) => checkUniqueIds(lesson.steps, 'steps'),
      (lesson) => checkConceptRuns(lesson.steps),
    ),
  )

// --- Modules ----------------------------------------------------------------

export const MODULE_COLORS = [
  'violet',
  'blue',
  'teal',
  'green',
  'amber',
  'orange',
  'red',
  'pink',
] as const

const unitSchema = z.strictObject({
  id,
  title: plainText,
  description: richText,
  icon,
  lessons: z.array(id).min(1),
  boss: id,
})

/** A lesson belongs to one place on the path, because progress is stored per lesson. */
export function checkLessonPlacement(module: {
  units: readonly { lessons: readonly string[]; boss: string }[]
}): Problem[] {
  const seen = new Set<string>()
  const problems: Problem[] = []
  const visit = (lessonId: string, path: (string | number)[]) => {
    if (seen.has(lessonId)) {
      problems.push({
        path,
        problem: `the lesson ${quotedId(lessonId)} is listed more than once in this module`,
        fix: 'list every lesson and boss in one place only',
      })
    }
    seen.add(lessonId)
  }
  module.units.forEach((unit, unitIndex) => {
    unit.lessons.forEach((lesson, index) => visit(lesson, ['units', unitIndex, 'lessons', index]))
    visit(unit.boss, ['units', unitIndex, 'boss'])
  })
  return problems
}

const quotedId = (value: string) => JSON.stringify(value)

/** Short, so that it can be read aloud or typed. The app makes them without letters that look alike. */
export const BOOKMARK_CODE = /^[a-z0-9]{5}$/

function checkUniqueCodes(codes: readonly string[]): Problem[] {
  return codes.flatMap((code, index) =>
    codes.indexOf(code) === index ? [] : [{ path: [index], problem: `repeats "${code}"`, fix: 'remove it' }],
  )
}

/** Makes a module a branch of one lesson, which is itself never changed for it. */
export const sideQuestSchema = z.strictObject({
  from: z.strictObject({ module: id, lesson: id }),
  /** What the learner wanted to know. */
  question: plainText.max(200),
  /** The bookmarks it answers. Listing one here is what marks it as ready in the app. */
  bookmarks: z
    .array(z.string().regex(BOOKMARK_CODE, { error: 'must be the 5 letters and digits from the request, such as "k7m2q"' }))
    .superRefine(verify((codes) => checkUniqueCodes(codes)))
    .optional(),
})

/** Something to hear and say. Any language: nothing here is about one of them. */
export const phraseSchema = z.strictObject({
  id,
  /** A language tag such as es-ES. Only the optional speech check needs it. */
  lang: z.string().regex(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/, { error: 'must be a language tag such as "es-ES"' }),
  /** As it is normally written in that language. Never shown. */
  text: plainText,
  /** As the learner reads it, in Latin letters. */
  say: plainText.max(80),
  meaning: plainText.max(120),
  /** File names in the module's audio folder. Without `slow`, the normal one is played slower. */
  audio: z.string().regex(AUDIO_NAME, { error: 'must be a kebab-case file name ending in .ogg or .mp3' }),
  slow: z.string().regex(AUDIO_NAME, { error: 'must be a kebab-case file name ending in .ogg or .mp3' }).optional(),
  /** The phrase in pieces, so that the speech check can say which ones it understood. */
  parts: z
    .array(z.strictObject({ say: plainText, /** Spellings that count. */ accept: z.array(plainText).min(1) }))
    .min(1)
    .max(8)
    .optional(),
})

export const moduleSchema = z
  .strictObject({
    schemaVersion: z.literal(CONTENT_SCHEMA_VERSION),
    id,
    title: plainText,
    tagline: plainText.max(60),
    description: richText.max(240),
    icon,
    color: z.enum(MODULE_COLORS),
    category: plainText,
    order: z.number(),
    prerequisites: z.array(id),
    sideQuest: sideQuestSchema.optional(),
    units: z.array(unitSchema).min(1),
    phrases: z.array(phraseSchema).min(1).optional(),
    /** Who made the audio, shown in the app. Required with phrases. */
    audioCredit: plainText.max(80).optional(),
    glossary: z.array(z.strictObject({ term: plainText, definition: richText })),
    sources: z.array(
      z.strictObject({
        title: plainText,
        url: z.url({ protocol: /^https$/, error: 'must be a full https:// address' }),
      }),
    ),
  })
  .superRefine(verify((module) => checkUniqueIds(module.units, 'units'), (module) => checkUniqueIds(module.phrases ?? [], 'phrases'), checkLessonPlacement))

// --- Types ------------------------------------------------------------------

export type Tone = z.infer<typeof toneSchema>
export type Visual = z.infer<typeof visualSchema>
export type VisualKind = Visual['kind']
export type VisualOf<K extends VisualKind> = Extract<Visual, { kind: K }>
export type Step = z.infer<typeof stepSchema>
export type StepType = Step['type']
export type StepOf<T extends StepType> = Extract<Step, { type: T }>
export type UngradedStep = StepOf<'concept' | 'explore' | 'say'>
export type GradedStep = Exclude<Step, UngradedStep>
export type GradedStepType = GradedStep['type']
export type Lesson = z.infer<typeof lessonSchema>
export type Mission = z.infer<typeof missionSchema>
export type LessonKind = Lesson['kind']
export type Module = z.infer<typeof moduleSchema>
export type SideQuest = z.infer<typeof sideQuestSchema>
export type Phrase = z.infer<typeof phraseSchema>
export type Unit = Module['units'][number]
export type ModuleColor = Module['color']

export function isGraded(step: Step): step is GradedStep {
  return step.type !== 'concept' && step.type !== 'explore' && step.type !== 'say'
}
