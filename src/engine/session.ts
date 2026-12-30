/**
 * One run through a lesson, boss or review, as a small state machine:
 *
 *   showing --submitAnswer--> feedback --continueSession--> showing | won | lost
 *   showing --continueSession--> showing | won            (concept and explore steps)
 *
 * Wrong answers go back to the end of the queue until they are answered correctly.
 */

export type SessionKind = 'lesson' | 'boss' | 'review'
export type SessionPhase = 'showing' | 'feedback' | 'won' | 'lost'

export interface SessionStep {
  /** Any unique string. Use stepKey() so results can feed the review schedule. */
  key: string
  graded: boolean
}

export interface Session {
  kind: SessionKind
  phase: SessionPhase
  /** Steps still to do. The first is on screen. */
  queue: readonly SessionStep[]
  /** Number of different steps, requeued ones counted once. */
  total: number
  gradedTotal: number
  /** Whether each answered step was right the first time. */
  firstTry: Readonly<Record<string, boolean>>
  /** Phrases that were said and understood, each once. They only ever add. */
  spoken: readonly string[]
  mistakes: number
  combo: number
  bestCombo: number
  /** Shields left in a boss, otherwise null. */
  shields: number | null
}

export const BOSS_SHIELDS = 3

export function createSession(kind: SessionKind, steps: readonly SessionStep[]): Session {
  if (steps.length === 0) throw new Error('A session needs at least one step')
  return {
    kind,
    phase: 'showing',
    queue: steps,
    total: steps.length,
    gradedTotal: steps.filter((step) => step.graded).length,
    firstTry: {},
    spoken: [],
    mistakes: 0,
    combo: 0,
    bestCombo: 0,
    shields: kind === 'boss' ? BOSS_SHIELDS : null,
  }
}

export function currentStep(session: Session): SessionStep | null {
  if (session.phase === 'won' || session.phase === 'lost') return null
  return session.queue[0] ?? null
}

/** Records an answer. Ignored unless a graded step is waiting for one, so double taps are safe. */
export function submitAnswer(session: Session, correct: boolean): Session {
  const step = currentStep(session)
  if (session.phase !== 'showing' || !step?.graded) return session
  const combo = correct ? session.combo + 1 : 0
  return {
    ...session,
    phase: 'feedback',
    // The answered step stays in front until the learner continues.
    queue: correct ? session.queue : [...session.queue, step],
    firstTry: Object.hasOwn(session.firstTry, step.key)
      ? session.firstTry
      : { ...session.firstTry, [step.key]: correct },
    mistakes: session.mistakes + (correct ? 0 : 1),
    combo,
    bestCombo: Math.max(session.bestCombo, combo),
    shields: session.shields === null || correct ? session.shields : session.shields - 1,
  }
}

/** Notes a phrase that was understood. The same phrase counts once in a run, however often it is said. */
export function noteSpoken(session: Session, phrase: string): Session {
  if (session.phase !== 'showing' || session.spoken.includes(phrase)) return session
  return { ...session, spoken: [...session.spoken, phrase] }
}

/** Moves on. Ignored while a graded step still needs an answer. */
export function continueSession(session: Session): Session {
  const step = currentStep(session)
  if (!step || (session.phase === 'showing' && step.graded)) return session
  if (session.shields === 0) return { ...session, phase: 'lost' }
  const queue = session.queue.slice(1)
  return { ...session, queue, phase: queue.length === 0 ? 'won' : 'showing' }
}

export function countFirstTryCorrect(session: Pick<Session, 'firstTry'>): number {
  return Object.values(session.firstTry).filter(Boolean).length
}

/** Different questions answered so far. A lost boss ends before all of them were asked. */
export function countAnswered(session: Pick<Session, 'firstTry'>): number {
  return Object.keys(session.firstTry).length
}

/** Share of steps that are done, from 0 to 1. Never goes backwards when a step is requeued. */
export function sessionProgress(session: Session): number {
  // The step on screen is done once it is answered. A wrong answer has put it back at the end.
  const remaining = session.queue.length - (session.phase === 'feedback' ? 1 : 0)
  return (session.total - remaining) / session.total
}

/** True when the step on screen came back after a mistake. */
export function isRetry(session: Session): boolean {
  const step = currentStep(session)
  return (
    step !== null && session.phase === 'showing' && Object.hasOwn(session.firstTry, step.key)
  )
}
