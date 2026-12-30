import { describe, expect, it } from 'vitest'
import {
  continueSession, countAnswered, countFirstTryCorrect, createSession, currentStep, isRetry, sessionProgress, submitAnswer, type Session,
} from './session.ts'

const q = (key: string) => ({ key, graded: true })
const card = (key: string) => ({ key, graded: false })
const play = (session: Session, ...answers: boolean[]) =>
  answers.reduce((state, correct) => continueSession(submitAnswer(state, correct)), session)

describe('createSession', () => {
  it('starts at the first step', () => {
    expect(createSession('lesson', [card('c'), q('a'), q('b')])).toEqual({
      kind: 'lesson', phase: 'showing', queue: [card('c'), q('a'), q('b')], total: 3, gradedTotal: 2,
      firstTry: {}, mistakes: 0, combo: 0, bestCombo: 0, shields: null, spoken: [],
    })
  })
  it('gives shields to bosses only', () => {
    expect(createSession('boss', [q('a')]).shields).toBe(3)
    expect(createSession('review', [q('a')]).shields).toBeNull()
  })
  it('refuses an empty session', () => {
    expect(() => createSession('lesson', [])).toThrow('at least one step')
  })
})

describe('a lesson', () => {
  it('is won once everything is answered', () => {
    const start = createSession('lesson', [card('c'), q('a')])
    const atQuestion = continueSession(start)
    expect(currentStep(atQuestion)?.key).toBe('a')
    const answered = submitAnswer(atQuestion, true)
    expect(answered.phase).toBe('feedback')
    expect(currentStep(answered)?.key).toBe('a')
    const done = continueSession(answered)
    expect(done.phase).toBe('won')
    expect(currentStep(done)).toBeNull()
  })
  it('repeats a missed step at the end until it is right', () => {
    let session = play(createSession('lesson', [q('a'), q('b')]), false)
    expect(currentStep(session)?.key).toBe('b')
    expect(isRetry(session)).toBe(false)
    session = play(session, true)
    expect(currentStep(session)?.key).toBe('a')
    expect(isRetry(session)).toBe(true)
    session = play(session, false)
    expect(currentStep(session)?.key).toBe('a')
    session = play(session, true)
    expect(session).toMatchObject({ phase: 'won', mistakes: 2, firstTry: { a: false, b: true } })
    expect(countFirstTryCorrect(session)).toBe(1)
  })
  it('is never lost', () => {
    const session = play(createSession('lesson', [q('a')]), false, false, false, false)
    expect(session).toMatchObject({ phase: 'showing', shields: null, mistakes: 4 })
  })
})

describe('input that comes at the wrong time', () => {
  const start = createSession('lesson', [q('a'), card('c')])
  it('is ignored', () => {
    expect(continueSession(start)).toBe(start)
    const answered = submitAnswer(start, false)
    expect(submitAnswer(answered, true)).toBe(answered)
    const onCard = continueSession(submitAnswer(start, true))
    expect(submitAnswer(onCard, true)).toBe(onCard)
    const won = continueSession(onCard)
    expect(continueSession(won)).toBe(won)
    expect(submitAnswer(won, true)).toBe(won)
  })
})

describe('combo', () => {
  it('grows, resets on a mistake and remembers the best', () => {
    let session = play(createSession('lesson', ['a', 'b', 'c', 'd'].map(q)), true, true)
    expect(session).toMatchObject({ combo: 2, bestCombo: 2 })
    session = play(session, false)
    expect(session).toMatchObject({ combo: 0, bestCombo: 2 })
    session = play(session, true)
    expect(session).toMatchObject({ combo: 1, bestCombo: 2 })
  })
  it('is not broken by concept cards', () => {
    const session = continueSession(play(createSession('lesson', [q('a'), card('c'), q('b')]), true))
    expect(play(session, true).combo).toBe(2)
  })
})

describe('a boss', () => {
  const start = createSession('boss', ['a', 'b', 'c', 'd'].map(q))
  it('survives two mistakes', () => {
    const session = play(start, false, false, true, true, true, true)
    expect(session).toMatchObject({ phase: 'won', shields: 1 })
  })
  it('is lost at the third, after showing the explanation', () => {
    const third = submitAnswer(play(start, false, false), false)
    expect(third).toMatchObject({ phase: 'feedback', shields: 0 })
    const lost = continueSession(third)
    expect(lost.phase).toBe('lost')
    expect(currentStep(lost)).toBeNull()
    expect(continueSession(lost)).toBe(lost)
  })
  it('counts mistakes on repeated questions too', () => {
    expect(play(createSession('boss', [q('a')]), false, false, false)).toMatchObject({ phase: 'lost', mistakes: 3 })
  })
})

describe('sessionProgress', () => {
  it('counts a step when it is right and never goes back', () => {
    const start = createSession('lesson', [card('c'), q('a'), q('b'), q('d')])
    expect(sessionProgress(start)).toBe(0)
    const second = continueSession(start)
    expect(sessionProgress(second)).toBe(0.25)
    expect(sessionProgress(submitAnswer(second, false))).toBe(0.25)
    expect(sessionProgress(submitAnswer(second, true))).toBe(0.5)
    expect(sessionProgress(play(second, false))).toBe(0.25)
    expect(sessionProgress(play(second, false, true))).toBe(0.5)
    expect(sessionProgress(play(second, true, true, true))).toBe(1)
  })
  it('does not call an answered retry a retry any more', () => {
    const retry = play(createSession('lesson', [q('a')]), false)
    expect(isRetry(retry)).toBe(true)
    expect(isRetry(submitAnswer(retry, true))).toBe(false)
    expect(isRetry(play(retry, true))).toBe(false)
  })
})

describe('countAnswered', () => {
  it('counts each question once, and only when it was asked', () => {
    const start = createSession('boss', [q('a'), q('b'), q('c')])
    expect(countAnswered(start)).toBe(0)
    expect(countAnswered(play(start, false, true))).toBe(2)
    expect(countAnswered(play(start, false, true, true, false))).toBe(3)
  })
})
