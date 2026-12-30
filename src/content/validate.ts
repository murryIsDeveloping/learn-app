/**
 * Validates whole modules: every file against the schema, plus the rules that span files.
 * Works on file text in memory. `scripts/validate-content.ts` does the reading and printing.
 */
import type { z } from 'zod'
import { describeIssue, formatPath, locateStep } from './issue-text.ts'
import {
  isGraded,
  lessonSchema,
  moduleSchema,
  type GradedStep,
  type Lesson,
  type Module,
  type Step,
  type StepOf,
  type World,
} from './schema.ts'
import { checkTaught } from './validate-taught.ts'
import { checkSpeech, type AudioFolder } from './validate-speech.ts'
import { findCycle, positionWins } from './step-checks.ts'
import { checkModuleWorlds, validateWorlds } from './validate-worlds.ts'

export interface ContentFile {
  /** Path as shown to people, e.g. content/modules/demo/lessons/intro.json */
  path: string
  /** File name without .json */
  name: string
  text: string
}

export interface ModuleFiles {
  folder: string
  /** Folder path as shown to people. */
  path: string
  module: ContentFile | null
  lessons: ContentFile[]
  /** Recordings for `phrases`. Missing when there is no audio folder. */
  audio?: AudioFolder
  /** Files that have no business being here. */
  unexpected: string[]
}

export interface Finding {
  severity: 'error' | 'warning'
  module: string
  file: string
  /** Which step, e.g. `step "s3" (choice)`. */
  step?: string
  /** Field inside the step or file, e.g. options[1].text */
  field?: string
  problem: string
  fix: string
}

export interface ContentReport {
  findings: Finding[]
  modules: Map<string, { module: Module; lessons: Map<string, Lesson> }>
  worlds: World[]
}

// --- Parsing one file -------------------------------------------------------

type ParseOutcome<T> = { value: T; findings: [] } | { value: null; findings: Finding[] }

export function parseFile<T>(
  file: ContentFile,
  folder: string,
  schema: z.ZodType<T>,
): ParseOutcome<T> {
  let raw: unknown
  try {
    raw = JSON.parse(file.text)
  } catch (error) {
    return {
      value: null,
      findings: [
        {
          severity: 'error',
          module: folder,
          file: file.path,
          problem: `is not valid JSON: ${error instanceof Error ? error.message : String(error)}`,
          fix: 'fix the syntax. Common causes: trailing commas, comments, unescaped quotes or backslashes',
        },
      ],
    }
  }
  const result = schema.safeParse(raw)
  if (result.success) return { value: result.data, findings: [] }
  return {
    value: null,
    findings: result.error.issues.map((issue) => {
      const { step, rest } = locateStep(raw, issue.path)
      return {
        severity: 'error' as const,
        module: folder,
        file: file.path,
        ...(step ? { step } : {}),
        ...(rest.length > 0 ? { field: formatPath(rest) } : {}),
        ...describeIssue(issue, raw),
      }
    }),
  }
}

// --- Rules for one lesson ---------------------------------------------------

type LessonFinding = Omit<Finding, 'module' | 'file'>

export const MIN_GRADED_TYPES = 3

const stepName = (step: Step) => `step "${step.id}" (${step.type})`

export function countVisuals(steps: readonly Step[]): number {
  return steps.reduce((count, step) => {
    const inOutcomes =
      step.type === 'simulate' ? step.outcomes.filter((outcome) => outcome.visual).length : 0
    return count + (step.visual ? 1 : 0) + inOutcomes
  }, 0)
}

export function checkVariety(lesson: Lesson): LessonFinding[] {
  const findings: LessonFinding[] = []
  // The spec asks this of every lesson. A boss is only nudged, it exists to test and not to teach.
  const severity = lesson.kind === 'lesson' ? 'error' : 'warning'
  const types = new Set(lesson.steps.filter(isGraded).map((step) => step.type))
  if (types.size < MIN_GRADED_TYPES) {
    findings.push({
      severity,
      problem: `uses ${types.size} graded step type(s) (${[...types].join(', ') || 'none'}), needs at least ${MIN_GRADED_TYPES}`,
      fix: 'turn some questions into another type, e.g. swipe, blank, match, spot or simulate',
    })
  }
  // Meeting a phrase by ear, with its meaning and parts, explains more than a picture of it would, and a scene shows its people.
  if (countVisuals(lesson.steps) === 0 && !lesson.steps.some((step) => step.type === 'scene' || (step.type === 'concept' && step.phrase !== undefined))) {
    findings.push({
      severity,
      problem: 'has no visual',
      fix: 'add a "visual" to the step where a picture explains more than words',
    })
  }
  if (lesson.kind === 'boss' && lesson.steps.some((step) => step.type === 'explore' || step.type === 'say')) {
    findings.push({
      severity: 'warning',
      problem: 'a boss contains an explore or say step, which is practice and not a question',
      fix: 'replace it with a graded step',
    })
  }
  return findings
}

/** Longest comfortable length on a 360px screen. Going over is a warning. */
const COMFORTABLE = {
  prompt: 220,
  option: 120,
  card: 110,
  pairSide: 70,
  orderItem: 100,
  word: 32,
  flowLabel: 24,
  hotspotDetail: 300,
  tile: 22,
} as const

function stepTexts(step: Step): { field: string; text: string; limit: number }[] {
  const texts: { field: string; text: string; limit: number }[] = []
  const add = (field: string, text: string, limit: number) => texts.push({ field, text, limit })
  if ('prompt' in step) add('prompt', step.prompt, COMFORTABLE.prompt)
  if (step.type === 'scene') {
    step.questions.forEach((question, q) => {
      add(`questions[${q}].prompt`, question.prompt, COMFORTABLE.prompt)
      question.options.forEach((option, i) => add(`questions[${q}].options[${i}].text`, option.text, COMFORTABLE.option))
    })
  }
  if (step.type === 'choice' || step.type === 'multi') {
    step.options.forEach((option, i) => add(`options[${i}].text`, option.text, COMFORTABLE.option))
  }
  if (step.type === 'swipe') {
    step.cards.forEach((card, i) => add(`cards[${i}].text`, card.text, COMFORTABLE.card))
  }
  if (step.type === 'match') {
    step.pairs.forEach((pair, i) => {
      add(`pairs[${i}].left`, pair.left, COMFORTABLE.pairSide)
      add(`pairs[${i}].right`, pair.right, COMFORTABLE.pairSide)
    })
  }
  if (step.type === 'order') {
    step.items.forEach((item, i) => add(`items[${i}].text`, item.text, COMFORTABLE.orderItem))
  }
  if (step.type === 'blank') {
    step.answers.forEach((word, i) => add(`answers[${i}]`, word, COMFORTABLE.word))
    step.distractors.forEach((word, i) => add(`distractors[${i}]`, word, COMFORTABLE.word))
  }
  if (step.type === 'build') {
    step.answers[0]?.forEach((text, i) => add(`answers[0][${i}]`, text, COMFORTABLE.tile))
    step.distractors.forEach((text, i) => add(`distractors[${i}]`, text, COMFORTABLE.tile))
  }
  if (step.type === 'explore') {
    step.hotspots.forEach((hotspot, i) =>
      add(`hotspots[${i}].detail`, hotspot.detail, COMFORTABLE.hotspotDetail),
    )
  }
  if (step.visual?.kind === 'flow') {
    step.visual.nodes.forEach((node, i) =>
      add(`visual.nodes[${i}].label`, node.label, COMFORTABLE.flowLabel),
    )
  }
  return texts
}

export function checkTextLengths(lesson: Lesson): LessonFinding[] {
  return lesson.steps.flatMap((step) =>
    stepTexts(step)
      .filter(({ text, limit }) => text.length > limit)
      .map(({ field, text, limit }) => ({
        severity: 'warning' as const,
        step: stepName(step),
        field,
        problem: `is ${text.length} characters long, which is cramped on a phone`,
        fix: `aim for ${limit} or fewer`,
      })),
  )
}

const POSITION_PATTERNS = [
  /\boptions? (?:[A-F]|[1-6])\b/i,
  /\b(?:the )?(?:first|second|third|fourth|last) (?:option|answer|choice)\b/i,
  /\b(?:all|none|both) of the above\b/i,
]

/** Finds wording that breaks when the app shuffles the answers, e.g. "option A". */
export function findPositionReference(text: string): string | null {
  for (const pattern of POSITION_PATTERNS) {
    const match = pattern.exec(text)
    if (match) return match[0]
  }
  return null
}

const ORDINAL = '(?:first|second|third|fourth|fifth|last|top|bottom|middle)'
const PLACE_PATTERNS = [
  /\b(?:[Oo]ption|[Aa]nswer|[Cc]ard|[Cc]hoice)s? (?:[A-F]|[1-6])\b/,
  new RegExp(`\\bthe ${ORDINAL} (?:(?:two|three|four|five) )?(?:options?|answers?|choices?|cards?|pairs?)\\b`, 'i'),
]
/** In a story, or in text with gaps, these can point at an event or a gap, which do keep their order. */
const LIST_PATTERNS = [
  // A plural after the number names something else: "the last two lines", "the first three days".
  /\bthe (?:first|last|top|bottom|middle) (?:two|three|four|five)\b(?! (?!always|is|was)[a-z]+s\b| people\b)/i,
  new RegExp(`\\bonly the ${ORDINAL} one\\b`, 'i'),
  // Only at the very start: later on, "the last one" mostly means something the text just named.
  new RegExp(`^the ${ORDINAL}(?: one\\b| (?:is|are|was)\\b| and (?:the )?${ORDINAL}\\b(?! [a-z]+s\\b))`, 'i'),
]

/** Finds explanations that point at an answer by its place, e.g. "The first two get mixed up". */
export function findAnswerPlace(text: string, type: GradedStep['type']): string | null {
  if (type === 'order' || type === 'spot' || type === 'simulate') return null
  // Code keeps its order, and emphasis would hide a phrase.
  const plain = text.replace(/`[^`]*`/g, 'code').replaceAll('*', '')
  const patterns = type === 'scenario' || type === 'blank' ? PLACE_PATTERNS : [...PLACE_PATTERNS, ...LIST_PATTERNS]
  for (const pattern of patterns) {
    const match = pattern.exec(plain)
    if (match) return match[0]
  }
  return null
}

export function checkPositionReferences(lesson: Lesson): LessonFinding[] {
  return lesson.steps.filter(isGraded).flatMap((step) => {
    const texts: [string, string | undefined][] =
      step.type === 'scene'
        ? step.questions.flatMap((question, q): [string, string | undefined][] => [
            [`questions[${q}].prompt`, question.prompt],
            [`questions[${q}].explanation`, question.explanation],
            ...question.options.flatMap((option, i): [string, string | undefined][] => [
              [`questions[${q}].options[${i}].text`, option.text],
              [`questions[${q}].options[${i}].feedback`, option.feedback],
            ]),
          ])
        : [
            ['prompt', step.prompt],
            ['explanation', step.explanation],
            ['hint', step.hint],
          ]
    if (step.type === 'choice' || step.type === 'multi') {
      step.options.forEach((option, i) => texts.push([`options[${i}].text`, option.text]))
    }
    if (step.type === 'choice') {
      step.options.forEach((option, i) =>
        texts.push([`options[${i}].feedback`, option.feedback]),
      )
    }
    if (step.type === 'scenario') {
      step.nodes.forEach((node, n) =>
        node.choices.forEach((choice, c) => texts.push([`nodes[${n}].choices[${c}].feedback`, choice.feedback])),
      )
    }
    return texts.flatMap(([field, text]) => {
      if (text === undefined) return []
      const isAfterAnswer = /(?:explanation|feedback)$/.test(field)
      const reference = findPositionReference(text) ?? (isAfterAnswer ? findAnswerPlace(text, step.type) : null)
      if (!reference) return []
      return [
        {
          severity: 'warning' as const,
          step: stepName(step),
          field,
          problem: `says "${reference}", but answers are shuffled`,
          fix: 'every learner sees another order, so name each answer by what it says instead of where it is',
        },
      ]
    })
  })
}

export function checkCanFail(lesson: Lesson): LessonFinding[] {
  return lesson.steps.flatMap((step): LessonFinding[] => {
    if (step.type === 'scenario' && step.endings.every((ending) => ending.success)) {
      return [
        {
          severity: 'warning',
          step: stepName(step),
          field: 'endings',
          problem: 'every ending is a success, so the choices do not matter',
          fix: 'add an ending with "success": false',
        },
      ]
    }
    if (step.type === 'simulate') {
      if (positionWins(step).chance < 1) return []
      return [
        {
          severity: 'warning',
          step: stepName(step),
          field: 'outcomes',
          problem: 'every combination of controls is a success, so there is nothing to discover',
          fix: 'add a combination that does not succeed',
        },
      ]
    }
    return []
  })
}

/** Longer than this needs planning, and then it does not happen. */
export const MISSION_MAX_MINUTES = 60

export function checkMission({ mission }: Pick<Lesson, 'mission'>): LessonFinding[] {
  if (!mission || mission.minutes <= MISSION_MAX_MINUTES) return []
  return [
    {
      severity: 'warning',
      field: 'mission.minutes',
      problem: `is ${mission.minutes}, which is too long to do in one go`,
      fix: `make the mission smaller, so it takes ${MISSION_MAX_MINUTES} minutes or less`,
    },
  ]
}

export function checkLesson(lesson: Lesson): LessonFinding[] {
  return [
    ...checkVariety(lesson),
    ...checkTextLengths(lesson),
    ...checkPositionReferences(lesson),
    ...checkCanFail(lesson),
    ...checkMission(lesson),
  ]
}

// --- Rules for one module ---------------------------------------------------

/**
 * How often the correct option may be the longest (or shortest) of its step. With 3 or 4 options,
 * chance gives 25% to 33%. Any difference in length counts, because small ones add up to a pattern.
 */
export const LENGTH_TELL_MAX_SHARE = 0.4
export const LENGTH_TELL_MIN_STEPS = 8

/** Whether the correct option is strictly longer, or strictly shorter, than all others. */
export function lengthTell(step: Pick<StepOf<'choice'>, 'options'>): 'longest' | 'shortest' | null {
  const correct = step.options.filter((o) => o.correct).map((o) => o.text.length)
  const wrong = step.options.filter((o) => !o.correct).map((o) => o.text.length)
  if (Math.min(...correct) > Math.max(...wrong)) return 'longest'
  if (Math.max(...correct) < Math.min(...wrong)) return 'shortest'
  return null
}

/** Warns when picking the longest or the shortest option is a good way to guess. */
export function checkLengthTells(lessons: readonly Lesson[]): Pick<Finding, 'problem' | 'fix'>[] {
  const choices = lessons.flatMap((lesson) =>
    lesson.steps.flatMap((step) => {
      const name = `${lesson.id}/${step.id}`
      if (step.type === 'choice') return [{ name, tell: lengthTell(step) }]
      return step.type === 'scene' ? step.questions.map((question) => ({ name: `${name}/${question.id}`, tell: lengthTell(question) })) : []
    }),
  )
  if (choices.length < LENGTH_TELL_MIN_STEPS) return []
  return (['longest', 'shortest'] as const).flatMap((tell) => {
    const giveaways = choices.filter((choice) => choice.tell === tell)
    if (giveaways.length / choices.length <= LENGTH_TELL_MAX_SHARE) return []
    return [
      {
        problem: `the correct option is the ${tell} in ${giveaways.length} of ${choices.length} choice steps, so learners can guess by length: ${giveaways.map(({ name }) => name).join(', ')}`,
        fix: `rewrite options until this is true for at most ${LENGTH_TELL_MAX_SHARE * 100}% of them`,
      },
    ]
  })
}

function checkLessonFiles(
  files: ModuleFiles,
  module: Module,
  kinds: ReadonlyMap<string, Lesson['kind']>,
): Finding[] {
  const findings: Finding[] = []
  const moduleFile = `${files.path}/module.json`
  const present = new Set(files.lessons.map((file) => file.name))
  const listed = new Set<string>()

  const expect = (lessonId: string, kind: Lesson['kind'], field: string) => {
    listed.add(lessonId)
    if (!present.has(lessonId)) {
      findings.push({
        severity: 'error',
        module: files.folder,
        file: moduleFile,
        field,
        problem: `lists "${lessonId}", but there is no lessons/${lessonId}.json`,
        fix: `create ${files.path}/lessons/${lessonId}.json, or remove it from the unit`,
      })
      return
    }
    const actual = kinds.get(lessonId)
    if (actual && actual !== kind) {
      findings.push({
        severity: 'error',
        module: files.folder,
        file: `${files.path}/lessons/${lessonId}.json`,
        field: 'kind',
        problem: `is "${actual}", but module.json uses this lesson as a ${kind}`,
        fix: `set "kind": "${kind}", or move the id in module.json`,
      })
    }
  }

  module.units.forEach((unit, unitIndex) => {
    unit.lessons.forEach((lessonId, index) =>
      expect(lessonId, 'lesson', `units[${unitIndex}].lessons[${index}]`),
    )
    expect(unit.boss, 'boss', `units[${unitIndex}].boss`)
  })
  for (const file of files.lessons) {
    if (listed.has(file.name)) continue
    findings.push({
      severity: 'error',
      module: files.folder,
      file: file.path,
      problem: 'is not used by any unit',
      fix: `add "${file.name}" to a unit in ${moduleFile}, or delete the file`,
    })
  }
  return findings
}

export function checkIdMatches(
  folder: string,
  file: string,
  actual: string,
  expected: string,
  source: 'folder' | 'filename',
): Finding[] {
  if (actual === expected) return []
  return [
    {
      severity: 'error',
      module: folder,
      file,
      field: 'id',
      problem: `is "${actual}", but the ${source} is "${expected}"`,
      fix: `set "id": "${expected}", or rename the ${source === 'folder' ? 'folder' : 'file'}`,
    },
  ]
}

/** A unit has the tone of its module, so saying it again hides which one counts. */
export const checkTone = (module: Pick<Module, 'tone'> & { units: readonly Pick<Module['units'][number], 'tone'>[] }) =>
  module.units.flatMap((unit, index) =>
    module.tone && unit.tone
      ? [{ severity: 'warning' as const, field: `units[${index}].tone`, problem: 'the whole module is quiet already', fix: 'remove it from the unit, or from the module if only some units are serious' }]
      : [])

interface ParsedModule {
  findings: Finding[]
  module: Module | null
  lessons: Map<string, Lesson>
}

export function validateModule(files: ModuleFiles): ParsedModule {
  const findings: Finding[] = files.unexpected.map((path) => ({
    severity: 'error',
    module: files.folder,
    file: path,
    problem: 'is not part of the module format',
    fix: 'keep only module.json, lessons/<lesson-id>.json and audio/ in a module folder',
  }))
  const lessons = new Map<string, Lesson>()
  for (const file of files.lessons) {
    const parsed = parseFile(file, files.folder, lessonSchema)
    findings.push(...parsed.findings)
    if (!parsed.value) continue
    lessons.set(file.name, parsed.value)
    findings.push(
      ...checkIdMatches(files.folder, file.path, parsed.value.id, file.name, 'filename'),
      ...checkLesson(parsed.value).map((finding) => ({
        ...finding,
        module: files.folder,
        file: file.path,
      })),
    )
  }
  if (!files.module) {
    findings.push({
      severity: 'error',
      module: files.folder,
      file: `${files.path}/module.json`,
      problem: 'does not exist',
      fix: 'create it, see docs/PRODUCT_SPEC.md section 4',
    })
    return { findings, module: null, lessons }
  }
  const { path } = files.module
  const parsed = parseFile(files.module, files.folder, moduleSchema)
  findings.push(...parsed.findings)
  const module = parsed.value
  if (!module) return { findings, module: null, lessons }

  const kinds = new Map([...lessons].map(([name, lesson]) => [name, lesson.kind]))
  findings.push(
    ...checkIdMatches(files.folder, files.module.path, module.id, files.folder, 'folder'),
    ...checkLessonFiles(files, module, kinds),
    ...checkTone(module).map((finding) => ({ ...finding, module: files.folder, file: path })),
    ...checkSpeech(files, module, lessons),
  )
  for (const tell of checkLengthTells([...lessons.values()])) {
    findings.push({ severity: 'warning', module: files.folder, file: files.module.path, ...tell })
  }
  return { findings, module, lessons }
}

// --- Rules across modules ---------------------------------------------------

function checkPrerequisites(
  folder: string,
  file: string,
  module: Module,
  known: ReadonlySet<string>,
): Finding[] {
  return module.prerequisites.flatMap((prerequisite, index): Finding[] => {
    const base = {
      severity: 'error' as const,
      module: folder,
      file,
      field: `prerequisites[${index}]`,
    }
    if (prerequisite === folder) {
      return [{ ...base, problem: 'the module lists itself', fix: 'remove it' }]
    }
    if (known.has(prerequisite)) return []
    return [
      {
        ...base,
        problem: `there is no module "${prerequisite}"`,
        fix: `use an existing module id (${[...known].join(', ')}) or remove it. If someone is writing that module now, this clears once its folder exists`,
      },
    ]
  })
}

function checkSideQuest(
  file: string,
  module: Module,
  /** Lesson names by folder, for every folder there is, also those with errors. */
  lessons: ReadonlyMap<string, ReadonlySet<string>>,
  /** Side quest folder to the module it grows from. */
  parents: ReadonlyMap<string, string>,
): Finding[] {
  if (!module.sideQuest) return []
  const { from } = module.sideQuest
  const base = { severity: 'error' as const, module: module.id, file }
  const known = lessons.get(from.module)
  if (!known) {
    return [
      {
        ...base,
        field: 'sideQuest.from.module',
        problem: `there is no module "${from.module}"`,
        fix: 'use the id of the module whose lesson raised the question',
      },
    ]
  }
  const findings: Finding[] = []
  if (!known.has(from.lesson)) {
    findings.push({
      ...base,
      field: 'sideQuest.from.lesson',
      problem: `module "${from.module}" has no lesson "${from.lesson}"`,
      fix: `use one of its lessons: ${[...known].join(', ')}`,
    })
  }
  const trail = [module.id]
  let next = parents.get(module.id)
  while (next !== undefined && !trail.includes(next)) {
    trail.push(next)
    next = parents.get(next)
  }
  // Only for the modules in the circle, not for those that branch off it.
  if (next === module.id) {
    findings.push({
      ...base,
      field: 'sideQuest.from',
      problem: `side quests grow from each other in a circle: ${[...trail, next].join(' -> ')}`,
      fix: 'let one of them grow from a lesson outside the circle',
    })
  }
  return findings
}

/**
 * Validates every module given. Prerequisites are looked up among all of them. Without `worldFiles`
 * nothing about worlds is checked, for tools that look at a single module.
 */
export function validateContent(input: readonly ModuleFiles[], worldFiles?: readonly ContentFile[]): ContentReport {
  const findings: Finding[] = []
  const modules: ContentReport['modules'] = new Map()
  const known = new Set(input.map((files) => files.folder))
  const prerequisites = new Map<string, readonly string[]>()
  const orders = new Map<number, string>()
  const shelves = new Map<string, Module>()

  for (const files of input) {
    const result = validateModule(files)
    findings.push(...result.findings)
    if (!result.module) continue
    const { module, lessons } = result
    const file = `${files.path}/module.json`
    modules.set(files.folder, { module, lessons })
    findings.push(...checkPrerequisites(files.folder, file, module, known))
    prerequisites.set(
      files.folder,
      module.prerequisites.filter((id) => id !== files.folder),
    )
    const shelf = module.category.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    const sameShelf = shelves.get(shelf) ?? module
    if (sameShelf.category !== module.category) {
      findings.push({
        severity: 'warning',
        module: files.folder,
        file,
        field: 'category',
        problem: `is "${module.category}", but module "${sameShelf.id}" has "${sameShelf.category}", so they are shown on two shelves`,
        fix: 'spell both the same way',
      })
    }
    shelves.set(shelf, sameShelf)
    const sameOrder = orders.get(module.order)
    if (sameOrder !== undefined) {
      findings.push({
        severity: 'warning',
        module: files.folder,
        file,
        field: 'order',
        problem: `is ${module.order}, the same as module "${sameOrder}"`,
        fix: 'pick a number that no other module uses',
      })
    }
    orders.set(module.order, files.folder)
  }

  const lessonNames = new Map(input.map((files) => [files.folder, new Set(files.lessons.map((file) => file.name))]))
  const parents = new Map(
    [...modules].flatMap(([folder, { module }]) => (module.sideQuest ? [[folder, module.sideQuest.from.module] as const] : [])),
  )
  for (const files of input) {
    const module = modules.get(files.folder)?.module
    // Under its folder name: a wrong id is already an error of its own.
    if (module) findings.push(...checkSideQuest(`${files.path}/module.json`, { ...module, id: files.folder }, lessonNames, parents))
  }

  findings.push(...checkTaught(modules, (folder) => input.find((files) => files.folder === folder)?.path ?? folder))

  const cycle = findCycle(prerequisites)
  if (cycle) {
    const folder = cycle[0] as string
    findings.push({
      severity: 'error',
      module: folder,
      file: `${input.find((files) => files.folder === folder)?.path}/module.json`,
      field: 'prerequisites',
      problem: `modules recommend each other in a circle: ${cycle.join(' -> ')}`,
      fix: 'remove one of these prerequisites',
    })
  }
  let worlds: World[] = []
  if (worldFiles) {
    const checked = validateWorlds(worldFiles)
    worlds = checked.worlds
    findings.push(
      ...checked.findings,
      ...checkModuleWorlds(modules, worlds, (folder) => `${input.find((files) => files.folder === folder)?.path}/module.json`),
    )
  }
  return { findings, modules, worlds }
}
