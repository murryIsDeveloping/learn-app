/**
 * The content contract (docs/PRODUCT_SPEC.md section 4) as code, and the only definition of it.
 * All content types are inferred from here.
 */
import { z } from './zod.ts'
import { checkDrawing, checkPins } from './drawing.ts'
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
import { checkBuild, checkOrders, checkScene, checkVoiceNames } from './speech-checks.ts'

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

// A drawing is made of parts on a canvas that is 100 wide. See drawing.ts for how it is measured.
const side = z.enum(['left', 'right', 'up', 'down'])
const share = z.number().min(0).max(1)
const angle = z.number().min(-360).max(360)
const place = z.union(
  [z.tuple([z.number(), z.number()]), z.strictObject({ on: id, at: share, side: side.optional() })],
  { error: 'must be a point such as [50, 40], or a place on a stem such as { "on": "trunk", "at": 0.5 }' },
)
const size = z.tuple([z.number().min(1).max(100), z.number().min(1).max(140)])

/** What a part is made of. It decides the colours. */
export const lookSchema = z.enum(['wood', 'green', 'root', 'rotten', 'dead', 'soil', 'clay', 'metal', 'water', 'plain', 'ghost'])

const partSchema = z.discriminatedUnion('shape', [
  /** A line that gets thinner: a trunk, a root, a river. */
  z.strictObject({
    shape: z.literal('stem'),
    id,
    from: place,
    angle,
    length: z.number().min(2).max(160),
    width: z.tuple([z.number().min(0.4).max(50), z.number().min(0.4).max(50)]),
    /** Degrees that it turns on its way, or several turns one after the other. */
    bend: z.union([z.number().min(-360).max(360), z.array(z.number().min(-180).max(180)).min(1).max(6)]).optional(),
    look: lookSchema,
  }),
  /** Short and fat, it is a bud. */
  z.strictObject({
    shape: z.literal('leaf'),
    id,
    from: place,
    angle,
    length: z.number().min(2).max(120),
    width: z.number().min(1).max(80).optional(),
    look: lookSchema,
    /** Teeth along the edge, or only on the half towards the tip. */
    teeth: z.enum(['all', 'upper']).optional(),
    damage: z.enum(['tip', 'edge', 'between-veins', 'spots', 'one-side']).optional(),
  }),
  /** Something round. `at` is its middle. */
  z.strictObject({ shape: z.literal('mass'), id, at: place, size, look: lookSchema }),
  /** `at` is the middle of its top edge. `foot` is how wide the bottom is, compared with the top. */
  z.strictObject({ shape: z.literal('box'), id, at: place, size, foot: z.number().min(0.2).max(2).optional(), look: lookSchema }),
  /** Something that moves, such as water or a force. */
  z.strictObject({ shape: z.literal('arrow'), id, from: place, angle, length: z.number().min(5).max(100), look: lookSchema }),
  /** Wound around a stem. `angle` is the one between the two. */
  z.strictObject({
    shape: z.literal('coil'),
    id,
    on: id,
    from: share,
    to: share,
    angle: z.number().min(15).max(85),
    width: z.number().min(0.5).max(8).optional(),
    look: lookSchema.optional(),
  }),
])

const markSchema = z.strictObject({
  id,
  at: place,
  /** Where its sign goes, seen from the place it points at. */
  side: side.optional(),
  /** Draws a line through the stem. `slant` tilts it. */
  cut: z.boolean().optional(),
  slant: z.number().min(-70).max(70).optional(),
  /** Left out when a hotspot or option has the same id. Then the mark can be tapped. */
  label: plainText.max(60).optional(),
  tone: toneSchema.optional(),
})

export const visualSchema = z.discriminatedUnion('kind', [
  z
    .strictObject({
      kind: z.literal('drawing'),
      /** The drawing in words, for everyone who cannot see it. */
      alt: plainText.min(30).max(400),
      height: z.number().min(30).max(140).optional(),
      parts: z.array(partSchema).min(1).max(60),
      marks: z.array(markSchema).max(8).optional(),
      caption: richText.optional(),
    })
    .superRefine(verify(checkDrawing)),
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
  /** Introduces this phrase: how it sounds, what it means and what it is made of. `body` says when to use it. */
  phrase: id.optional(),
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

const answerOptions = z
  .array(z.strictObject({ id, text: richText, correct: z.boolean(), feedback: richText.optional() }))
  .min(2)
  .max(4)

const choiceStep = z
  .strictObject({
    ...gradedBase,
    type: z.literal('choice'),
    /** Played before the answer: hear it, then pick what it means. */
    phrase: id.optional(),
    options: answerOptions,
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
  /** Another phrase, said to the learner first. The step is then an answer to it, in an exchange. */
  replyTo: id.optional(),
  /** Where the learner is and what is going on, for an exchange. */
  situation: richText.max(160).optional(),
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

/** Follow people who talk, without words on the screen, and answer questions about it. */
const sceneStep = z
  .strictObject({
    ...stepBase,
    type: z.literal('scene'),
    /** Where it is. Never what the questions are about. */
    setting: richText.max(160),
    people: z.array(z.strictObject({ id, name: plainText.max(16), icon })).min(1).max(4),
    lines: z
      .array(
        z.strictObject({
          who: id,
          phrase: id,
          /** The `voice` of one of the phrase's recordings. */
          voice: id,
          /** Silence before the line. */
          pauseMs: z.number().int().min(0).max(3000).optional(),
        }),
      )
      .min(2)
      .max(12),
    /** Offers the slower button after the first full listen. */
    allowSlow: z.boolean(),
    questions: z
      .array(
        z
          .strictObject({
            id,
            prompt: richText,
            /** The number of the line that holds the answer, from 1. It plays after a mistake. */
            evidence: lineNumber,
            options: answerOptions,
            explanation: richText.max(320),
          })
          .superRefine(
            verify(
              checkChoice,
              (question) => checkUniqueIds(question.options, 'options'),
              (question) => checkUniqueTexts(question.options, 'options'),
            ),
          ),
      )
      .min(1)
      .max(3),
  })
  .superRefine(
    verify(
      checkScene,
      (step) => checkUniqueIds(step.people, 'people'),
      (step) => checkUniqueIds(step.questions, 'questions'),
    ),
  )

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
  sceneStep,
]).superRefine(verify(checkPins))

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

/** Drawings for the stamp of a place, in src/ui/scenes/journey. */
export const STAMP_MOTIFS = ['boat', 'castle', 'peak', 'gate'] as const

/** `quiet` is for serious lessons, in any world: calm colours, no rival, no jokes. */
export const contentToneSchema = z.literal('quiet', { error: 'must be "quiet", or left out' })

const unitSchema = z.strictObject({
  id,
  title: plainText,
  description: richText,
  icon,
  /** Where the unit ends, for a scene that travels. Without it the title is the name of the place. */
  place: z.strictObject({
    name: plainText.max(24),
    /** The name in its own script. Decoration, nothing in the app needs reading it. */
    local: plainText.max(16).optional(),
    /** Without a drawing the icon of the unit is stamped. */
    motif: z.enum(STAMP_MOTIFS).optional(),
  }).optional(),
  tone: contentToneSchema.optional(),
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

/** How a world shows progress. Each is code in src/ui/scenes, so a new one starts there. */
export const SCENES = ['lights', 'tree', 'journey', 'burrow'] as const

/** One area of life. It keeps its own XP, level, days and badges under its id, which never changes. */
export const worldSchema = z.strictObject({
  schemaVersion: z.literal(CONTENT_SCHEMA_VERSION),
  /** Progress is looked up by it, so it must not be a name that every object has. */
  id: id.refine((name) => !(name in {}), { error: 'has a meaning in JavaScript, use another name' }),
  title: plainText.max(40),
  order: z.number(),
  /** Set in one world: the one of all modules that name none. */
  default: z.literal(true).optional(),
  scene: z.enum(SCENES),
  /** Names for the levels, lowest first. The last one stays. */
  ranks: z.array(plainText.max(24)).min(1).optional(),
})

const audioName = z.string().regex(AUDIO_NAME, { error: 'must be a kebab-case file name ending in .ogg or .mp3' })

/** What a learner does with a phrase: say it to anyone, say it to friends only, understand it when others say it, or understand it and never say it. */
export const PHRASE_USES = ['say', 'say-friends', 'hear', 'hear-rude'] as const

/** Something to hear and say. Any language: nothing here is about one of them. */
export const phraseSchema = z.strictObject({
  id,
  /** A language tag such as es-ES. Only the speech check needs it. */
  lang: z.string().regex(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/, { error: 'must be a language tag such as "es-ES"' }),
  /** As it is normally written in that language. Never shown. Two people who say the same are two phrases, each with a voice. */
  text: plainText,
  /** As the learner reads it, in Latin letters. */
  say: plainText.max(80),
  meaning: plainText.max(120),
  /** File names in the module's audio folder. Without `slow`, the normal one is played slower. */
  audio: audioName,
  slow: audioName.optional(),
  /** Who speaks in `audio`, such as "f1". Only a scene needs it. */
  voice: id.optional(),
  /** The same words in other voices. The app takes turns when the phrase comes back. */
  voices: z.array(z.strictObject({ voice: id.optional(), audio: audioName, slow: audioName.optional() })).min(1).max(5).optional(),
  /** Shown with the phrase. Required, because a guess could teach someone to be rude. */
  use: z.enum(PHRASE_USES),
  /** For what is not for the learner to say: the phrase they would say. Shown after a scene. */
  sayInstead: id.optional(),
  /** Other phrases of this module that it is put together from. It counts as taught when they all were. */
  madeOf: z.array(id).min(1).max(8).optional(),
  /** The phrase in pieces, so that the speech check can say which ones it understood. */
  parts: z
    .array(z.strictObject({
      say: plainText,
      /** Shown when the phrase is introduced. */
      meaning: plainText.max(60).optional(),
      /** Spellings that count. */
      accept: z.array(plainText).min(1),
    }))
    .min(1)
    .max(8)
    .optional(),
  /** Other orders of the parts that are just as right, each with every part by its number, from 1. */
  orders: z.array(z.array(z.number().int().min(1)).min(2).max(8)).min(1).max(6).optional(),
  /** Words that are easily said or heard instead or on top. When they are heard, the result names them. */
  mixUps: z.array(z.strictObject({ say: plainText.max(40), accept: z.array(plainText).min(1) })).min(1).max(8).optional(),
}).superRefine(verify(checkOrders, checkVoiceNames))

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
    /** The default world when left out. Set it before the first release: progress does not move along. */
    world: id.optional(),
    /** For all units. A single unit can have it too. */
    tone: contentToneSchema.optional(),
    order: z.number(),
    prerequisites: z.array(id),
    sideQuest: sideQuestSchema.optional(),
    units: z.array(unitSchema).min(1),
    phrases: z.array(phraseSchema).min(1).optional(),
    /** Who made the audio, shown in the app. Required with phrases. */
    audioCredit: plainText.max(200).optional(),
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
export type World = z.infer<typeof worldSchema>
export type SceneId = World['scene']
export type SideQuest = z.infer<typeof sideQuestSchema>
export type Phrase = z.infer<typeof phraseSchema>
export type Unit = Module['units'][number]
export type StampMotif = (typeof STAMP_MOTIFS)[number]
export type ModuleColor = Module['color']

export function isGraded(step: Step): step is GradedStep {
  return step.type !== 'concept' && step.type !== 'explore' && step.type !== 'say'
}
