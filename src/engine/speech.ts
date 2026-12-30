/** Rules for build and scene steps. How speech is judged is in judge.ts. */
import type { GradedStep, StepOf } from '../content/schema.ts'
import { createRng, hashString } from './random.ts'

/** Every tile on screen: those of the answer, plus the ones that do not belong. */
export const buildTiles = (step: Pick<StepOf<'build'>, 'answers' | 'distractors'>): string[] => [
  ...(step.answers[0] ?? []),
  ...step.distractors,
]

/** Places where two orders of tiles differ, counted from 1. A tile that one of them lacks counts too. */
export function differences(tiles: readonly string[], answer: readonly string[]): number[] {
  const length = Math.max(tiles.length, answer.length)
  return Array.from({ length }, (_, index) => index + 1).filter((place) => tiles[place - 1] !== answer[place - 1])
}

/** The correct order that is most like what the learner built. The first one wins a tie. */
export function closestAnswer(
  answers: StepOf<'build'>['answers'],
  tiles: readonly string[],
): readonly string[] {
  return answers.reduce<readonly string[]>(
    (best, answer) => (differences(tiles, answer).length < differences(tiles, best).length ? answer : best),
    answers[0] ?? [],
  )
}

/** A scene comes back whole in a review, but asks only one of its questions. The same seed asks the same one. */
export function stepForReview(step: GradedStep, seed: number): GradedStep {
  if (step.type !== 'scene') return step
  const pick = Math.floor(createRng(seed + hashString(step.id))() * step.questions.length)
  return { ...step, questions: step.questions.filter((_, index) => index === pick) }
}
