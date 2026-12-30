import type { GradedStep } from '../../content/index.ts'
import type { Grade } from '../../engine/index.ts'

/** What the learner reads after the answer. A scene has explained each question already. */
export function explanationOf(step: GradedStep, grade: Grade): string {
  if (step.type !== 'scene') return step.explanation
  const { questions } = step
  const [only] = questions
  if (questions.length === 1 && only) return only.explanation
  return `${questions.length - grade.wrong.length} of ${questions.length} answers were right. Tap a line to hear it again.`
}
