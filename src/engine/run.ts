/**
 * A session together with what is on screen, driven by the learner's moves. Because the moves alone
 * decide everything, an interrupted run is saved as its list of moves and played back: the result
 * cannot differ from a run that was never interrupted.
 */
import { isGraded, type Step } from '../content/schema.ts'
import { gradeStep, type Answer, type Grade } from './grading.ts'
import type { StepKey } from './keys.ts'
import { hashString } from './random.ts'
import {
  continueSession,
  createSession,
  currentStep,
  isRetry,
  noteSpoken,
  submitAnswer,
  type Session,
  type SessionKind,
} from './session.ts'

export interface RunItem {
  key: StepKey
  step: Step
}

/** `spoken`: the phrase of the say step on screen was understood. */
export type Move = Answer | { type: 'continue' } | { type: 'spoken' }

export interface Run {
  session: Session
  /** Goes up with every step shown, so a repeated step starts fresh. */
  turn: number
  /** The answer on screen, null until the current step is answered. */
  result: { answer: Answer; grade: Grade; isRetry: boolean } | null
}

export const RESUME_WITHIN_MS = 24 * 60 * 60 * 1000

export function startRun(kind: SessionKind, items: readonly RunItem[]): Run {
  const steps = items.map(({ key, step }) => ({ key, graded: isGraded(step) }))
  return { session: createSession(kind, steps), turn: 0, result: null }
}

/** Returns the same run when the move does not fit the moment, so double taps are safe. */
export function applyMove(run: Run, items: readonly RunItem[], move: Move): Run {
  const { session, turn } = run
  if (move.type === 'continue') {
    const next = continueSession(session)
    return next === session ? run : { session: next, turn: turn + 1, result: null }
  }
  const key = currentStep(session)?.key
  const step = items.find((item) => item.key === key)?.step
  if (move.type === 'spoken') {
    if (step?.type !== 'say') return run
    const next = noteSpoken(session, step.phrase)
    return next === session ? run : { ...run, session: next }
  }
  if (run.result || !step || !isGraded(step)) return run
  const grade = gradeStep(step, move)
  return {
    session: submitAnswer(session, grade.correct),
    turn,
    result: { answer: move, grade, isRetry: isRetry(session) },
  }
}

/** Plays saved moves back. Null when they do not fit these steps, or when the run had already ended. */
export function replayRun(
  kind: SessionKind,
  items: readonly RunItem[],
  moves: readonly Move[],
): Run | null {
  try {
    let run = startRun(kind, items)
    for (const move of moves) {
      const next = applyMove(run, items, move)
      if (next === run) return null
      run = next
    }
    return currentStep(run.session) ? run : null
  } catch {
    // An answer of the wrong type for its step.
    return null
  }
}

/** Changes whenever anything in the steps, or their order, changes. */
export function runFingerprint(kind: SessionKind, items: readonly RunItem[]): number {
  return hashString(JSON.stringify([kind, items.map(({ key, step }) => [key, step])]))
}

/** False when it was saved too long ago, or in the future because the clock was changed. */
export function isResumable(savedAt: number, now: number): boolean {
  return savedAt <= now && now - savedAt <= RESUME_WITHIN_MS
}
