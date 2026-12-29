/** Plays all the real content the way a keen learner would, to prove the game's goals can be met. */
import { expect, it } from 'vitest'
import { isGraded, type Lesson } from '../src/content/schema.ts'
import { validateContent } from '../src/content/validate.ts'
import {
  allBadges,
  buildPath,
  createSession,
  DEFAULT_SETTINGS,
  EMPTY_PROGRESS,
  finishLesson,
  finishReview,
  lessonXp,
  nextNode,
  recordBossLoss,
  stepKey,
  type Progress,
} from '../src/engine/index.ts'
import { continueSession, submitAnswer, type Session, type SessionKind } from '../src/engine/session.ts'
import { readContent } from '../scripts/lib/read-content.ts'

const report = validateContent(readContent())
// A module with errors is not in the app. The validator reports it.
const broken = new Set(report.findings.filter(({ severity }) => severity === 'error').map(({ module }) => module))
const content = new Map([...report.modules].filter(([folder]) => !broken.has(folder)))
const modules = [...content.values()].map((entry) => entry.module)

function play(kind: SessionKind, moduleId: string, lesson: Lesson, correct = true): Session {
  let session = createSession(
    kind,
    lesson.steps.map((step) => ({ key: stepKey(moduleId, lesson.id, step.id), graded: isGraded(step) })),
  )
  while (session.phase !== 'won' && session.phase !== 'lost') {
    session = continueSession(submitAnswer(session, correct))
  }
  return session
}

it('every badge can be earned with the content there is', () => {
  let progress: Progress = EMPTY_PROGRESS
  let day = 0
  const clock = () => ({ now: Date.UTC(2026, 0, 1 + day, 12), timeZone: 'UTC' })
  const finish = (moduleId: string, lesson: Lesson) => {
    if (lesson.kind === 'boss') {
      const session = play('boss', moduleId, lesson, false)
      progress = recordBossLoss(progress, { moduleId, lessonId: lesson.id, session }, clock())
    }
    const session = play(lesson.kind, moduleId, lesson)
    const result = { moduleId, lessonId: lesson.id, kind: lesson.kind, session }
    progress = finishLesson(progress, result, modules, clock()).progress
  }
  for (const { module, lessons } of content.values()) {
    // Only ever plays what is unlocked, so this also proves that every path can be finished.
    for (let next = nextNode(buildPath(module, progress.lessons)); next; next = nextNode(buildPath(module, progress.lessons))) {
      finish(module.id, lessons.get(next.lessonId) as Lesson)
    }
  }
  const [first] = content.values()
  const lesson = first?.lessons.get(first.module.units[0]?.lessons[0] ?? '') as Lesson
  for (day = 1; day < 30; day++) {
    for (let times = 0; times < 4; times++) finish(first?.module.id ?? '', lesson)
    const reviewed = { ...lesson, steps: lesson.steps.filter(isGraded) }
    progress = finishReview(progress, play('review', first?.module.id ?? '', reviewed), modules, clock()).progress
  }
  const missing = allBadges(modules).filter((badge) => !Object.hasOwn(progress.badges, badge.id))
  expect(missing.map((badge) => badge.id)).toEqual([])
})

it('any first perfect lesson reaches the default daily goal', () => {
  for (const { lessons } of content.values()) {
    for (const lesson of lessons.values()) {
      const graded = lesson.steps.filter(isGraded).length
      const { total } = lessonXp({ kind: lesson.kind, firstTryCorrect: graded, graded, isReplay: false })
      expect(total, lesson.id).toBeGreaterThanOrEqual(DEFAULT_SETTINGS.dailyGoal)
    }
  }
})
