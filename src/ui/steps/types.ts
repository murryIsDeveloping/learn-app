import type { Step } from '../../content/index.ts'
import type { Answer, Grade } from '../../engine/index.ts'

export interface StepResult {
  answer: Answer
  grade: Grade
}

export interface StepProps<S extends Step> {
  step: S
  /** Fixes the shuffle while this step is on screen. */
  seed: number
  /**
   * Set once answered. The step then shows what was right and stops taking input. It can be there
   * from the start, when a run is picked up again.
   */
  result: StepResult | null
  onAnswer: (answer: Answer) => void
  /** The phrase of a say step was understood. */
  onSpoken?: (() => void) | undefined
  /** For steps without an answer. */
  onContinue: () => void
}
