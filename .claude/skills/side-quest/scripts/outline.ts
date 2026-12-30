/**
 * node outline.ts                              every module, and the side quests that exist
 * node outline.ts <module-id>                  its lessons, numbered in path order
 * node outline.ts <module-id> <lesson-id> ...  what those lessons say, with answers
 *
 * Reads the JSON as it is, so a half-written module elsewhere does not get in the way.
 */
import { readContent } from '../../../../scripts/lib/read-content.ts'
import { lessonSchema, type Lesson, type Step, type Visual } from '../../../../src/content/schema.ts'

interface LooseModule {
  title?: string
  units?: { title?: string; lessons?: string[]; boss?: string }[]
  sideQuest?: { from?: { module?: string; lesson?: string }; question?: string; bookmarks?: string[] }
}
interface LooseLesson {
  title?: string
  goal?: string
}

function parse<T>(text: string | undefined): T | null {
  try {
    return text === undefined ? null : (JSON.parse(text) as T)
  } catch {
    return null
  }
}

const modules = readContent().map((files) => ({
  id: files.folder,
  files,
  data: parse<LooseModule>(files.module?.text),
}))

function describeSideQuest(id: string, quest: NonNullable<LooseModule['sideQuest']>): string {
  const code = quest.bookmarks?.length ? ` [bookmarks ${quest.bookmarks.join(', ')}]` : ' [no bookmark]'
  return `${id}, from ${quest.from?.module}/${quest.from?.lesson}${code}: ${quest.question}`
}

function printAll(): void {
  console.log('Modules')
  for (const { id, files, data } of modules) {
    if (data?.sideQuest) continue
    console.log(`  ${id}: ${data?.title ?? '(module.json missing or not valid)'}, ${files.lessons.length} lessons and bosses`)
  }
  const quests = modules.flatMap(({ id, data }) => (data?.sideQuest ? [describeSideQuest(id, data.sideQuest)] : []))
  console.log(`\nSide quests\n${quests.length > 0 ? quests.map((line) => `  ${line}`).join('\n') : '  none yet'}`)
}

function printModule(id: string): number {
  const found = modules.find((candidate) => candidate.id === id)
  if (!found?.data) {
    console.error(`There is no readable module "${id}". Found: ${modules.map((module) => module.id).join(', ')}`)
    return 1
  }
  const lessons = new Map(found.files.lessons.map((file) => [file.name, parse<LooseLesson>(file.text)]))
  console.log(`${id}: ${found.data.title}`)
  let number = 0
  for (const unit of found.data.units ?? []) {
    console.log(`\n${unit.title}`)
    for (const lessonId of unit.lessons ?? []) {
      number++
      const lesson = lessons.get(lessonId)
      console.log(`  ${number}. ${lessonId}: "${lesson?.title ?? 'not readable'}" ${lesson?.goal ?? ''}`)
    }
    console.log(`  boss. ${unit.boss}: "${lessons.get(unit.boss ?? '')?.title ?? 'not readable'}"`)
  }
  const quests = modules.flatMap((module) =>
    module.data?.sideQuest?.from?.module === id ? [describeSideQuest(module.id, module.data.sideQuest)] : [],
  )
  if (quests.length > 0) console.log(`\nSide quests from here\n${quests.map((line) => `  ${line}`).join('\n')}`)
  return 0
}

// --- One lesson --------------------------------------------------------------

function visualText(visual: Visual): string {
  switch (visual.kind) {
    case 'drawing':
      return [visual.alt, ...(visual.marks ?? []).flatMap((mark) => mark.label ?? [])].join('; ')
    case 'flow': {
      const label = new Map(visual.nodes.map((node) => [node.id, node.label]))
      return visual.edges.map((edge) => `${label.get(edge.from)} -${edge.label ? ` ${edge.label} -` : ''}> ${label.get(edge.to)}`).join('; ')
    }
    case 'layers':
      return visual.layers.map((layer) => (layer.detail ? `${layer.label} (${layer.detail})` : layer.label)).join(' > ')
    case 'compare':
      return [visual.left, visual.right].map((side) => `${side.title}: ${side.lines.join(', ')}`).join(' | ')
    case 'code':
      return visual.lines.join(' / ')
    case 'terminal':
      return visual.lines.map((line) => line.text).join(' / ')
    case 'bars':
      return visual.items.map((item) => `${item.label} ${item.value}`).join(', ')
    case 'timeline':
      return visual.events.map((event) => `${event.label}: ${event.detail}`).join('; ')
  }
}

const tick = (isRight: boolean) => (isRight ? '+' : '-')

/** "+" marks what is right, "-" what is wrong. */
function stepLines(step: Step): string[] {
  switch (step.type) {
    case 'concept':
      return [...(step.phrase === undefined ? [] : [`meet "${step.phrase}"`]), step.body]
    case 'explore':
      return [step.body, ...step.hotspots.map((spot) => `* ${spot.label}: ${spot.detail}`)]
    case 'choice':
      return [
        ...(step.phrase === undefined ? [] : [`hear "${step.phrase}"`]),
        ...step.options.map((option) => `${tick(option.correct)} ${option.text}${option.feedback ? ` (${option.feedback})` : ''}`),
      ]
    case 'multi':
      return step.options.map((option) => `${tick(option.correct)} ${option.text}`)
    case 'swipe':
      return (['left', 'right'] as const).map(
        (side) => `${step[`${side}Label`]}: ${step.cards.filter((card) => card.side === side).map((card) => card.text).join('; ')}`,
      )
    case 'blank':
      return [step.template.replace(/\{\{(\d+)\}\}/g, (_, marker) => `[${step.answers[Number(marker) - 1]}]`), `not: ${step.distractors.join(', ')}`]
    case 'say':
      return [...(step.situation ? [step.situation] : []), `say "${step.phrase}"${step.replyTo ? ` to answer "${step.replyTo}"` : ''}${step.listenFor ? `, listen for: ${step.listenFor}` : ''}`]
    case 'build':
      return [`hear "${step.phrase}"`, ...step.answers.map((answer) => `+ ${answer.join(' | ')}`), `not: ${step.distractors.join(', ')}`]
    case 'scene':
      return [
        ...step.lines.map((line, index) => `${index + 1}. ${line.who}: "${line.phrase}"`),
        ...step.questions.flatMap((question) => [`${question.prompt} (line ${question.evidence})`, ...question.options.map((option) => `${tick(option.correct)} ${option.text}${option.feedback ? ` (${option.feedback})` : ''}`), `why: ${question.explanation}`]),
      ]
    case 'match':
      return step.pairs.map((pair) => `${pair.left} = ${pair.right}`)
    case 'order':
      return step.items.map((item, index) => `${index + 1}. ${item.text}`)
    case 'spot':
      return step.code.map((line, index) => `${step.targets.includes(index + 1) ? '>' : ' '} ${line}`)
    case 'scenario':
      return [
        ...step.nodes.flatMap((node) => [
          `[${node.id}] ${node.text}`,
          ...node.choices.map((choice) => `  ${choice.quality}: ${choice.text} -> ${choice.next} (${choice.feedback})`),
        ]),
        ...step.endings.map((ending) => `${tick(ending.success)} [${ending.id}] ${ending.title}: ${ending.text}`),
      ]
    case 'simulate': {
      const label = (controlId: string, optionId: string) =>
        step.controls.find((control) => control.id === controlId)?.options.find((option) => option.id === optionId)?.label
      return [
        step.intro,
        ...step.outcomes.map((outcome) => `${tick(outcome.success)} ${Object.entries(outcome.when).map(([control, option]) => label(control, option)).join(' + ')}: ${outcome.output.replaceAll('\n', ' / ')}`),
      ]
    }
  }
}

function lessonText(lesson: Lesson): string {
  const steps = lesson.steps.map((step) =>
    [
      `\n#${step.id} ${step.type}: ${'prompt' in step ? step.prompt : step.type === 'say' ? step.mode : step.type === 'scene' ? step.setting : step.title}`,
      ...(step.visual ? [`(${step.visual.kind}: ${visualText(step.visual)})`] : []),
      ...stepLines(step),
      ...('explanation' in step ? [`why: ${step.explanation}`] : []),
    ].join('\n'),
  )
  return [
    `=== ${lesson.id} (${lesson.kind}): ${lesson.title}`,
    lesson.goal,
    ...steps,
    `\ntakeaway: ${lesson.takeaway}`,
    ...(lesson.mission ? [`mission: ${lesson.mission.title}. ${lesson.mission.brief}`] : []),
  ].join('\n')
}

function printLessons(moduleId: string, lessonIds: readonly string[]): number {
  const files = modules.find((candidate) => candidate.id === moduleId)?.files.lessons ?? []
  let missing = 0
  for (const lessonId of lessonIds) {
    const parsed = lessonSchema.safeParse(parse<unknown>(files.find((file) => file.name === lessonId)?.text))
    if (parsed.success) {
      console.log(`${lessonText(parsed.data)}\n`)
      continue
    }
    missing++
    console.error(`"${moduleId}/${lessonId}" does not exist or has errors. Check with: npm run validate -- ${moduleId}`)
  }
  return missing > 0 ? 1 : 0
}

const [moduleId, ...lessonIds] = process.argv.slice(2)
if (moduleId === undefined) printAll()
else process.exitCode = lessonIds.length > 0 ? printLessons(moduleId, lessonIds) : printModule(moduleId)
