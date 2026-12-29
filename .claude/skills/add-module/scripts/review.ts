/**
 * node review.ts stats <module-id>              patterns the validator does not report
 * node review.ts quiz  <module-id> [lesson-id]  every question alone, without its answer
 */
import { isGraded, type GradedStep, type Lesson, type Step } from '../../../../src/content/schema.ts'
import { validateContent } from '../../../../src/content/validate.ts'
import { reachableOutcomes } from '../../../../src/content/step-checks.ts'
import { readContent } from '../../../../scripts/lib/read-content.ts'

// --- stats ------------------------------------------------------------------

/** Words that often mean "you have just seen the previous card". Only a hint. */
const NEEDS_CONTEXT =
  /\b(?:again|this time|as before|previous(?:ly)?|earlier|above|same (?:one|app|example|person|query|recipe)|just (?:saw|learned|read)|what now|what next|now what)\b/i
const MARKUP = /`|\*\*/

const MIN_VISUAL_MOMENTS = 2

/** Steps that show a picture. A simulator counts once, however many outcomes have one. */
const visualMoments = (lesson: Lesson) =>
  lesson.steps.filter(
    (step) => step.visual || (step.type === 'simulate' && step.outcomes.some((outcome) => outcome.visual)),
  ).length

function lengthRank(step: Extract<Step, { type: 'choice' }>): 'longest' | 'shortest' | 'middle' {
  const right = step.options.find((option) => option.correct)?.text.length ?? 0
  const wrong = step.options.filter((option) => !option.correct).map((option) => option.text.length)
  if (right > Math.max(...wrong)) return 'longest'
  if (right < Math.min(...wrong)) return 'shortest'
  return 'middle'
}

function printStats(lessons: readonly Lesson[]): void {
  const look: string[] = []
  const typeTotals = new Map<string, number>()
  const ranks = { longest: [] as string[], shortest: [] as string[] }
  const prompts = new Map<string, string>()
  let choices = 0
  let expected = 0

  for (const lesson of lessons) {
    const graded = lesson.steps.filter(isGraded)
    const moments = visualMoments(lesson)
    const reading = lesson.steps.length - graded.length
    console.log(
      `${lesson.id.padEnd(30)} ${lesson.kind.padEnd(6)} ${graded.length} questions, ${reading} to read, ${moments} visual moments: ${lesson.steps.map((step) => step.type).join(' ')}${lesson.mission ? `, mission: ${lesson.mission.title} (${lesson.mission.minutes} min)` : ''}`,
    )
    if (reading > graded.length) look.push(`${lesson.id}: more reading than doing`)
    if (moments < MIN_VISUAL_MOMENTS) look.push(`${lesson.id}: ${moments} visual moment(s), aim for ${MIN_VISUAL_MOMENTS} or more`)
    for (const step of lesson.steps) {
      const name = `${lesson.id}/${step.id}`
      typeTotals.set(step.type, (typeTotals.get(step.type) ?? 0) + 1)
      if (!isGraded(step)) continue
      const hint = NEEDS_CONTEXT.exec(step.prompt)
      if (hint) look.push(`${name}: the prompt says "${hint[0]}". Does it make sense alone in Quick review?`)
      const twin = prompts.get(step.prompt)
      if (twin) look.push(`${name}: same prompt as ${twin}`)
      prompts.set(step.prompt, name)
      if (step.type === 'choice') {
        choices++
        expected += 1 / step.options.length
        const rank = lengthRank(step)
        if (rank !== 'middle') ranks[rank].push(name)
      }
      if (step.type === 'simulate') {
        const bare = step.outcomes.filter((outcome) => !outcome.visual).length
        if (bare > 0) look.push(`${name}: ${bare} of ${step.outcomes.length} outcomes have no visual. Is the text itself the picture?`)
        if (reachableOutcomes(step).has(-1)) look.push(`${name}: some combinations fall back to defaultOutput, which cannot show a visual. Write outcomes for them`)
        const outputs = [step.defaultOutput ?? '', ...step.outcomes.map((outcome) => outcome.output)]
        if (outputs.some((output) => MARKUP.test(output))) {
          look.push(`${name}: simulator output contains markup, which is shown as plain characters`)
        }
      }
    }
  }

  console.log(`\nStep types: ${[...typeTotals].sort((a, b) => b[1] - a[1]).map(([type, count]) => `${type} ${count}`).join(', ')}`)
  console.log(`\nChoice questions: ${choices}. By chance, about ${Math.round(expected)} right answers would be the longest, and as many the shortest.`)
  for (const [rank, names] of Object.entries(ranks)) {
    console.log(`  right answer is the ${rank}: ${names.length}`)
    // Small modules vary a lot by luck, so allow some room.
    if (names.length > expected * 1.5 + 1) {
      look.push(`the right answer is the ${rank} too often. Rewrite some of: ${names.join(', ')}`)
    }
  }
  console.log(look.length > 0 ? `\n${look.map((line) => `LOOK  ${line}`).join('\n')}` : '\nNothing stands out.')
}

// --- quiz -------------------------------------------------------------------

/** Alphabetical, so the order in the file does not reveal the answer. */
const list = (texts: readonly string[]) => texts.toSorted((a, b) => a.localeCompare(b)).map((text) => `  - ${text}`)

function questionBody(step: GradedStep): string[] {
  switch (step.type) {
    case 'choice':
      return ['Pick one:', ...list(step.options.map((option) => option.text))]
    case 'multi':
      return ['Pick all that apply:', ...list(step.options.map((option) => option.text))]
    case 'swipe':
      return [`Sort into "${step.leftLabel}" or "${step.rightLabel}":`, ...list(step.cards.map((card) => card.text))]
    case 'blank':
      return [step.template, 'Words:', ...list([...step.answers, ...step.distractors])]
    case 'match':
      return ['Match these:', ...list(step.pairs.map((pair) => pair.left)), 'with these:', ...list(step.pairs.map((pair) => pair.right))]
    case 'order':
      return ['Put in order:', ...list(step.items.map((item) => item.text))]
    case 'spot':
      return [`Tap ${step.targets.length} line(s):`, ...step.code.map((line, index) => `  ${index + 1}  ${line}`)]
    case 'scenario':
      return step.nodes.flatMap((node, index) => [
        `Scene ${index + 1}${node.id === step.start ? ' (start)' : ''}: ${node.text}`,
        ...list(node.choices.map((choice) => choice.text)),
      ])
    case 'simulate':
      return [
        step.intro,
        'Find the settings that work:',
        ...step.controls.map((control) => `  ${control.label}: ${control.options.map((option) => option.label).join(' | ')}`),
      ]
  }
}

function printQuiz(lessons: readonly Lesson[]): void {
  for (const lesson of lessons) {
    for (const step of lesson.steps.filter(isGraded)) {
      const visual = step.visual ? [`[picture: ${JSON.stringify(step.visual)}]`] : []
      console.log([`## ${lesson.id}/${step.id}`, step.prompt, ...visual, ...questionBody(step), ''].join('\n'))
    }
  }
}

// --- main -------------------------------------------------------------------

function main([mode, moduleId, lessonId]: string[]): number {
  if ((mode !== 'stats' && mode !== 'quiz') || !moduleId) {
    console.error('Usage: review.ts stats <module-id> | review.ts quiz <module-id> [lesson-id]')
    return 1
  }
  const files = readContent().find((candidate) => candidate.folder === moduleId)
  if (!files) {
    console.error(`There is no module "${moduleId}"`)
    return 1
  }
  const content = validateContent([files]).modules.get(moduleId)
  if (!content || content.lessons.size < files.lessons.length) {
    console.error(`Some files have errors. Fix them first: npm run validate -- ${moduleId}`)
    return 1
  }
  const inPathOrder = content.module.units
    .flatMap((unit) => [...unit.lessons, unit.boss])
    .map((id) => content.lessons.get(id))
    .filter((lesson) => lesson !== undefined)
  const chosen = inPathOrder.filter((lesson) => !lessonId || lesson.id === lessonId)
  if (chosen.length === 0) {
    console.error(`No lesson "${lessonId}" is on the path of "${moduleId}"`)
    return 1
  }
  if (mode === 'stats') printStats(chosen)
  else printQuiz(chosen)
  return 0
}

process.exitCode = main(process.argv.slice(2))
