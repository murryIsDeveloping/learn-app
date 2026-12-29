/** Progress is keyed by permanent content ids. */

/** "module-id/lesson-id" */
export type LessonKey = string
/** "module-id/lesson-id/step-id" */
export type StepKey = string

export const lessonKey = (moduleId: string, lessonId: string): LessonKey =>
  `${moduleId}/${lessonId}`

export const stepKey = (moduleId: string, lessonId: string, stepId: string): StepKey =>
  `${moduleId}/${lessonId}/${stepId}`

export function parseStepKey(
  key: StepKey,
): { moduleId: string; lessonId: string; stepId: string } | null {
  const [moduleId, lessonId, stepId, ...extra] = key.split('/')
  if (!moduleId || !lessonId || !stepId || extra.length > 0) return null
  return { moduleId, lessonId, stepId }
}
