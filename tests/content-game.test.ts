/** Plays all the real content the way a keen learner would, to prove the game's goals can be met. */
import { expect, it } from 'vitest'
import { isGraded, type Lesson, type Module } from '../src/content/schema.ts'
import { validateContent } from '../src/content/validate.ts'
import {
  BADGES,
  buildPath,
  createSession,
  DEFAULT_SETTINGS,
  finishLesson,
  finishReview,
  lessonXp,
  moduleBadge,
  nextNode,
  recordBossLoss,
  stepKey,
  type WorldView,
} from '../src/engine/index.ts'
import { continueSession, submitAnswer, type Session, type SessionKind } from '../src/engine/session.ts'
import { EMPTY_VIEW } from './helpers/progress.ts'
import { readContent } from '../scripts/lib/read-content.ts'

const report = validateContent(readContent())
// A module with errors is not in the app. The validator reports it.
const broken = new Set(report.findings.filter(({ severity }) => severity === 'error').map(({ module }) => module))
const content = new Map([...report.modules].filter(([folder]) => !broken.has(folder)))
type ModuleContent = { module: Module; lessons: ReadonlyMap<string, Lesson> }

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

/** Plays like a learner, and never looks at more than `modules`: every finish checks all their badges. */
function newGame(modules: readonly Module[]) {
  const game = { progress: EMPTY_VIEW as WorldView, day: 0 }
  const clock = () => ({ now: Date.UTC(2026, 0, 1 + game.day, 12), timeZone: 'UTC' })
  const finish = (moduleId: string, lesson: Lesson) => {
    if (lesson.kind === 'boss') {
      const session = play('boss', moduleId, lesson, false)
      game.progress = recordBossLoss(game.progress, { moduleId, lessonId: lesson.id, session }, clock())
    }
    const session = play(lesson.kind, moduleId, lesson)
    const result = { moduleId, lessonId: lesson.id, kind: lesson.kind, session }
    game.progress = finishLesson(game.progress, result, modules, clock()).progress
  }
  const review = (moduleId: string, lesson: Lesson) => {
    const graded = { ...lesson, steps: lesson.steps.filter(isGraded) }
    game.progress = finishReview(game.progress, play('review', moduleId, graded), modules, clock()).progress
  }
  return { game, finish, review }
}

/** Only ever plays what is unlocked, so this also proves that the path can be finished. */
function finishModule({ game, finish }: ReturnType<typeof newGame>, { module, lessons }: ModuleContent) {
  const next = () => nextNode(buildPath(module, game.progress.lessons))
  for (let node = next(); node; node = next()) finish(module.id, lessons.get(node.lessonId) as Lesson)
}

// Two tests, so that the work grows with the content and not with its square. A module's badge
// depends on nothing but that module.
it('every module can be finished, which earns its badge', () => {
  for (const entry of content.values()) {
    const player = newGame([entry.module])
    finishModule(player, entry)
    expect(player.game.progress.badges).toHaveProperty([moduleBadge(entry.module).id])
  }
})

it('all other badges can be earned with the content there is', () => {
  const opened: Module[] = []
  const player = newGame(opened)
  const missing = () => BADGES.filter((badge) => !Object.hasOwn(player.game.progress.badges, badge.id)).map(({ id }) => id)
  const [first] = content.values()
  const lesson = first?.lessons.get(first.module.units[0]?.lessons[0] ?? '') as Lesson
  opened.push(first?.module as Module)
  for (player.game.day = 0; player.game.day < 30; player.game.day++) {
    for (let times = 0; times < 4; times++) player.finish(first?.module.id ?? '', lesson)
    player.review(first?.module.id ?? '', lesson)
  }
  // Then one module after another, only until nothing is missing: more content cannot take a badge away.
  for (const entry of content.values()) {
    if (missing().length === 0) break
    if (entry !== first) opened.push(entry.module)
    finishModule(player, entry)
  }
  expect(missing()).toEqual([])
})

it('any first perfect lesson reaches the default daily goal', () => {
  for (const { lessons } of content.values()) {
    for (const lesson of lessons.values()) {
      const graded = lesson.steps.filter(isGraded).length
      const { total } = lessonXp({ kind: lesson.kind, firstTryCorrect: graded, graded, spoken: 0, isReplay: false })
      expect(total, lesson.id).toBeGreaterThanOrEqual(DEFAULT_SETTINGS.dailyGoal)
    }
  }
})
