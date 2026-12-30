/** Decides whether an answer is right, and which parts to mark. */
import type { GradedStep, StepOf } from '../content/schema.ts'
import { matchOutcome } from '../content/step-checks.ts'
import { closestAnswer, differences } from './speech.ts'

export type Answer =
  | { type: 'choice'; optionId: string }
  | { type: 'multi'; optionIds: readonly string[] }
  | { type: 'swipe'; sides: Readonly<Record<string, 'left' | 'right'>> }
  /** Words in marker order: words[0] fills {{1}}. */
  | { type: 'blank'; words: readonly string[] }
  /** Every pairing tried, including wrong ones. Both sides are pair ids. */
  | { type: 'match'; attempts: readonly { left: string; right: string }[] }
  | { type: 'order'; itemIds: readonly string[] }
  /** 1-based line numbers. */
  | { type: 'spot'; lines: readonly number[] }
  | { type: 'scenario'; endingId: string }
  /** Submit once a success is found: trying other settings first is not a mistake. */
  | { type: 'simulate'; settings: Readonly<Record<string, string>> }
  /** Tile texts in the order they were placed. */
  | { type: 'build'; tiles: readonly string[] }
  /** The first option picked for each question, by question id. */
  | { type: 'scene'; picks: Readonly<Record<string, string>> }

export interface Grade {
  correct: boolean
  /**
   * What the learner got wrong: option, card, pair, item, question or ending ids. For `blank` the marker
   * numbers, for `spot` the line numbers and for `build` the places counted from 1, as strings.
   */
  wrong: string[]
  /** What the learner should have picked but did not. Same ids. */
  missed: string[]
}

function toGrade(wrong: string[], missed: string[] = []): Grade {
  return { correct: wrong.length === 0 && missed.length === 0, wrong, missed }
}

export function gradeChoice(step: Pick<StepOf<'choice'>, 'options'>, optionId: string): Grade {
  const answer = step.options.find((option) => option.correct)?.id
  if (answer === optionId) return toGrade([])
  return toGrade([optionId], answer === undefined ? [] : [answer])
}

/** Compares a picked set with the right set. */
export function gradeSelection(picked: readonly string[], right: readonly string[]): Grade {
  return toGrade(
    [...new Set(picked)].filter((id) => !right.includes(id)),
    right.filter((id) => !picked.includes(id)),
  )
}

export function gradeMulti(
  step: Pick<StepOf<'multi'>, 'options'>,
  optionIds: readonly string[],
): Grade {
  return gradeSelection(
    optionIds,
    step.options.filter((option) => option.correct).map((option) => option.id),
  )
}

export function gradeSwipe(
  step: Pick<StepOf<'swipe'>, 'cards'>,
  sides: Readonly<Record<string, 'left' | 'right'>>,
): Grade {
  return toGrade(step.cards.filter((card) => sides[card.id] !== card.side).map((card) => card.id))
}

export function gradeBlank(step: Pick<StepOf<'blank'>, 'answers'>, words: readonly string[]): Grade {
  return toGrade(
    step.answers.flatMap((answer, index) => (words[index] === answer ? [] : [String(index + 1)])),
  )
}

export function gradeMatch(
  step: Pick<StepOf<'match'>, 'pairs'>,
  attempts: readonly { left: string; right: string }[],
): Grade {
  const wrong = new Set(attempts.filter((a) => a.left !== a.right).map((a) => a.left))
  const matched = new Set(attempts.filter((a) => a.left === a.right).map((a) => a.left))
  const missed = step.pairs.map((pair) => pair.id).filter((id) => !matched.has(id))
  return toGrade([...wrong], missed)
}

/** Each item in the wrong position is marked. */
export function gradeOrder(
  step: Pick<StepOf<'order'>, 'items'>,
  itemIds: readonly string[],
): Grade {
  return toGrade(
    step.items.map((item) => item.id).filter((id, index) => itemIds[index] !== id),
  )
}

export function gradeSpot(step: Pick<StepOf<'spot'>, 'targets'>, lines: readonly number[]): Grade {
  return gradeSelection(lines.map(String), step.targets.map(String))
}

export function gradeScenario(
  step: Pick<StepOf<'scenario'>, 'endings'>,
  endingId: string,
): Grade {
  const ending = step.endings.find((candidate) => candidate.id === endingId)
  return toGrade(ending?.success ? [] : [endingId])
}

/** Any of the orders is right. Otherwise the places that differ from the closest one are marked. */
export function gradeBuild(step: Pick<StepOf<'build'>, 'answers'>, tiles: readonly string[]): Grade {
  return toGrade(differences(tiles, closestAnswer(step.answers, tiles)).map(String))
}

/** Right when every question was. The wrong ones are marked. */
export function gradeScene(step: Pick<StepOf<'scene'>, 'questions'>, picks: Readonly<Record<string, string>>): Grade {
  return toGrade(step.questions.filter((question) => !gradeChoice(question, picks[question.id] ?? '').correct).map(({ id }) => id))
}

export type SimulationResult = {
  output: string
  success: boolean
  visual?: StepOf<'simulate'>['outcomes'][number]['visual']
  /** Position in `outcomes`, or -1 for the default output. */
  outcomeIndex: number
}

/** What the playground shows for these control settings. */
export function runSimulation(
  step: Pick<StepOf<'simulate'>, 'outcomes' | 'defaultOutput'>,
  settings: Readonly<Record<string, string>>,
): SimulationResult {
  const outcomeIndex = matchOutcome(step.outcomes, settings)
  const outcome = step.outcomes[outcomeIndex]
  // The schema demands a default whenever this can happen.
  if (!outcome) return { output: step.defaultOutput ?? '', success: false, outcomeIndex }
  return {
    output: outcome.output,
    success: outcome.success,
    outcomeIndex,
    ...(outcome.visual ? { visual: outcome.visual } : {}),
  }
}

/** The controls that still need a choice. A run only makes sense when there are none. */
export function openControls<C extends { id: string; options: readonly { id: string }[] }>(
  controls: readonly C[],
  settings: Readonly<Record<string, string>>,
): C[] {
  return controls.filter((control) => !control.options.some((option) => option.id === settings[control.id]))
}

export type ScenarioPosition =
  | { kind: 'node'; node: StepOf<'scenario'>['nodes'][number] }
  | { kind: 'ending'; ending: StepOf<'scenario'>['endings'][number] }

/** Looks up a node or ending: use with `start`, then with each choice's `next`. */
export function scenarioAt(
  step: Pick<StepOf<'scenario'>, 'nodes' | 'endings'>,
  id: string,
): ScenarioPosition {
  const node = step.nodes.find((candidate) => candidate.id === id)
  if (node) return { kind: 'node', node }
  const ending = step.endings.find((candidate) => candidate.id === id)
  if (ending) return { kind: 'ending', ending }
  throw new Error(`The scenario has no node or ending "${id}"`)
}

export function gradeStep(step: GradedStep, answer: Answer): Grade {
  if (step.type === 'choice' && answer.type === 'choice') return gradeChoice(step, answer.optionId)
  if (step.type === 'multi' && answer.type === 'multi') return gradeMulti(step, answer.optionIds)
  if (step.type === 'swipe' && answer.type === 'swipe') return gradeSwipe(step, answer.sides)
  if (step.type === 'blank' && answer.type === 'blank') return gradeBlank(step, answer.words)
  if (step.type === 'match' && answer.type === 'match') return gradeMatch(step, answer.attempts)
  if (step.type === 'order' && answer.type === 'order') return gradeOrder(step, answer.itemIds)
  if (step.type === 'spot' && answer.type === 'spot') return gradeSpot(step, answer.lines)
  if (step.type === 'scenario' && answer.type === 'scenario') {
    return gradeScenario(step, answer.endingId)
  }
  if (step.type === 'build' && answer.type === 'build') return gradeBuild(step, answer.tiles)
  if (step.type === 'scene' && answer.type === 'scene') return gradeScene(step, answer.picks)
  if (step.type === 'simulate' && answer.type === 'simulate') {
    return toGrade(runSimulation(step, answer.settings).success ? [] : Object.keys(answer.settings))
  }
  throw new Error(`A ${answer.type} answer was given to the ${step.type} step "${step.id}"`)
}
