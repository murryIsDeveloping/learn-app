import { readContent, REPO_ROOT } from '../../scripts/lib/read-content.ts'
import type { Lesson, Module, StepOf, StepType } from '../../src/content/schema.ts'
import { validateContent, type ModuleFiles } from '../../src/content/validate.ts'
import { join } from 'node:path'

export const FIXTURES = join(REPO_ROOT, 'tests', 'fixtures', 'content')

/** A fresh copy of the fixture files, safe to change. */
export const fixtureFiles = (): ModuleFiles[] => readContent(FIXTURES)

const parsed = validateContent(fixtureFiles())

export function fixtureModule(id: string): Module {
  const found = parsed.modules.get(id)
  if (!found) throw new Error(`No fixture module ${id}`)
  return structuredClone(found.module)
}

export function fixtureLesson(moduleId: string, lessonId: string): Lesson {
  const found = parsed.modules.get(moduleId)?.lessons.get(lessonId)
  if (!found) throw new Error(`No fixture lesson ${moduleId}/${lessonId}`)
  return structuredClone(found)
}

/** A valid step of any type, to be changed by a test. */
export function fixtureStep<T extends StepType>(type: T): StepOf<T> {
  for (const { lessons } of parsed.modules.values()) {
    for (const lesson of lessons.values()) {
      const step = lesson.steps.find((candidate) => candidate.type === type)
      if (step) return structuredClone(step) as StepOf<T>
    }
  }
  throw new Error(`No fixture step of type ${type}`)
}
