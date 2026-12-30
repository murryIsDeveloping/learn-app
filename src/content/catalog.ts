/** Read access to all content. Built from the generated index, see scripts/lib/content-plugin.ts. */
import { parseStepKey, stepKey, type StepKey } from '../engine/keys.ts'
import { phraseUses } from './speech-checks.ts'
import { parsePhrases, type PhraseLoaders, type PlayablePhrase } from './phrases.ts'
import {
  isGraded,
  lessonSchema,
  type GradedStep,
  type Lesson,
  type LessonKind,
  type Mission,
  type Module,
  type World,
} from './schema.ts'
import { findDefaultWorld, groupByWorld, type WorldContent } from './worlds.ts'

/** What screens can show without loading the lesson. */
export interface LessonSummary {
  id: string
  kind: LessonKind
  title: string
  goal: string
  minutes: number
  gradedStepIds: string[]
  mission?: Mission
}

export interface ModuleEntry {
  module: Module
  /** By lesson id, bosses included. */
  lessons: Record<string, LessonSummary>
}

export interface ReviewStep {
  key: StepKey
  step: GradedStep
  module: Module
  lesson: Lesson
}

/** Loads the raw JSON of one lesson. Keys are "module-id/lesson-id". */
export type LessonLoaders = Readonly<Record<string, () => Promise<{ default: unknown }>>>

export interface Catalog {
  /** Sorted by `order`. */
  modules: readonly Module[]
  getModule(moduleId: string): Module | undefined
  /** Sorted by `order`, each with its modules. */
  worlds: readonly WorldContent[]
  /** For a module that is not in the content, the default world. */
  worldOf(moduleId: string): WorldContent
  getSummary(moduleId: string, lessonId: string): LessonSummary | undefined
  /** Rejects when the lesson does not exist or cannot be loaded. Loads the phrases it plays too. */
  loadLesson(moduleId: string, lessonId: string): Promise<Lesson>
  /** Known once a lesson that uses it is loaded. */
  getPhrase(moduleId: string, phraseId: string): PlayablePhrase | undefined
  /** All of a module, once a lesson that uses one was loaded. */
  getPhrases(moduleId: string): PlayablePhrase[]
  /** False for steps that were removed from the content. Pass this to dueSteps(). */
  hasStep(key: StepKey): boolean
  /** Loads steps for a review, in the given order. Steps that no longer exist are left out. */
  loadReviewSteps(keys: readonly StepKey[]): Promise<ReviewStep[]>
}

export function summariseLesson(lesson: Lesson): LessonSummary {
  return {
    id: lesson.id,
    kind: lesson.kind,
    title: lesson.title,
    goal: lesson.goal,
    minutes: lesson.minutes,
    gradedStepIds: lesson.steps.filter(isGraded).map((step) => step.id),
    ...(lesson.mission && { mission: lesson.mission }),
  }
}

export function createCatalog(entries: readonly ModuleEntry[], loaders: LessonLoaders, worldList: readonly World[], phraseLoaders: PhraseLoaders = {}): Catalog {
  const byId = new Map(entries.map((entry) => [entry.module.id, entry]))
  const modules = entries
    .map((entry) => entry.module)
    .toSorted((a, b) => a.order - b.order || a.id.localeCompare(b.id))
  const worlds = groupByWorld(worldList, modules)
  const defaultWorld = worlds.find(({ world }) => world === findDefaultWorld(worldList))
  if (!defaultWorld) throw new Error('No world is the default. Run "npm run validate"')
  const knownSteps = new Set(
    entries.flatMap(({ module, lessons }) =>
      Object.values(lessons).flatMap((lesson) =>
        lesson.gradedStepIds.map((stepId) => stepKey(module.id, lesson.id, stepId)),
      ),
    ),
  )
  const loaded = new Map<string, Promise<Lesson>>()

  const phrases = new Map<string, ReadonlyMap<string, PlayablePhrase>>()

  const loadLesson = (moduleId: string, lessonId: string): Promise<Lesson> => {
    const key = `${moduleId}/${lessonId}`
    const existing = loaded.get(key)
    if (existing) return existing
    const load = async () => {
      const loader = loaders[key]
      if (!loader) throw new Error(`There is no lesson "${key}"`)
      const lesson = lessonSchema.parse((await loader()).default)
      if (phraseUses(lesson.steps).length > 0 && !phrases.has(moduleId)) {
        phrases.set(moduleId, parsePhrases(await phraseLoaders[moduleId]?.()))
      }
      return lesson
    }
    const promise = load()
    loaded.set(key, promise)
    // A failed load (for example a lost connection) must not be remembered.
    promise.catch(() => loaded.delete(key))
    return promise
  }

  return {
    modules,
    getModule: (moduleId) => byId.get(moduleId)?.module,
    worlds,
    worldOf: (moduleId) => worlds.find((content) => content.modules.some(({ id }) => id === moduleId)) ?? defaultWorld,
    getSummary: (moduleId, lessonId) => byId.get(moduleId)?.lessons[lessonId],
    loadLesson,
    getPhrases: (moduleId) => [...(phrases.get(moduleId)?.values() ?? [])],
    getPhrase: (moduleId, phraseId) => phrases.get(moduleId)?.get(phraseId),
    hasStep: (key) => knownSteps.has(key),
    async loadReviewSteps(keys) {
      const steps = await Promise.all(
        keys.map(async (key): Promise<ReviewStep | null> => {
          const ids = parseStepKey(key)
          const module = ids && byId.get(ids.moduleId)?.module
          if (!ids || !module || !knownSteps.has(key)) return null
          const lesson = await loadLesson(ids.moduleId, ids.lessonId)
          const step = lesson.steps.find((candidate) => candidate.id === ids.stepId)
          return step && isGraded(step) ? { key, step, module, lesson } : null
        }),
      )
      return steps.filter((step) => step !== null)
    },
  }
}
