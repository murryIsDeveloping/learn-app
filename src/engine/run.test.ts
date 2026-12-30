import { describe, expect, it } from 'vitest'
import { EMPTY_VIEW } from '../../tests/helpers/progress.ts'
import type { Step } from '../content/schema.ts'
import { fixtureStep } from '../../tests/helpers/content.ts'
import { finishLesson } from './finish.ts'
import { createRng, type Rng } from './random.ts'
import {
  applyMove, isResumable, replayRun, RESUME_WITHIN_MS, runFingerprint, startRun, type Move, type Run, type RunItem,
} from './run.ts'
import type { SessionKind } from './session.ts'

const choice = (id: string): RunItem => ({
  key: `m/l/${id}`,
  step: {
    id, type: 'choice', prompt: 'Prompt', explanation: 'Because',
    options: [{ id: 'y', text: 'Yes', correct: true }, { id: 'n', text: 'No', correct: false, feedback: 'No' }],
  },
})
const concept: RunItem = { key: 'm/l/c', step: { ...fixtureStep('concept'), id: 'c' } }
const items = [concept, choice('a'), choice('b'), choice('d')]
const yes: Move = { type: 'choice', optionId: 'y' }
const no: Move = { type: 'choice', optionId: 'n' }
const go: Move = { type: 'continue' }
const play = (kind: SessionKind, moves: readonly Move[]) =>
  moves.reduce((run, move) => applyMove(run, items, move), startRun(kind, items))
const hasEnded = (run: Run) => run.session.phase === 'won' || run.session.phase === 'lost'

/** A whole run with random mistakes, as moves and as the state after each. */
function randomRun(kind: SessionKind, rng: Rng) {
  const moves: Move[] = []
  const states = [startRun(kind, items)]
  for (let run = states[0] as Run; !hasEnded(run); states.push(run)) {
    const isQuestion = run.session.phase === 'showing' && run.session.queue[0]?.graded
    const move = isQuestion ? (rng() < 0.6 ? yes : no) : go
    moves.push(move)
    run = applyMove(run, items, move)
  }
  return { moves, states }
}

describe('applyMove', () => {
  it('keeps the answer on screen until the learner continues', () => {
    const asked = play('lesson', [go])
    expect(asked).toMatchObject({ turn: 1, result: null })
    const answered = applyMove(asked, items, no)
    expect(answered).toMatchObject({
      turn: 1,
      session: { phase: 'feedback', mistakes: 1 },
      result: { answer: no, grade: { correct: false, wrong: ['n'], missed: ['y'] }, isRetry: false },
    })
    expect(applyMove(answered, items, go)).toMatchObject({ turn: 2, result: null, session: { phase: 'showing' } })
  })
  it('knows when an answer is a second try', () => {
    expect(play('lesson', [go, no, go, yes, go, yes, go, yes]).result?.isRetry).toBe(true)
  })
  it('ignores moves that do not fit, returning the same run', () => {
    const start = startRun('lesson', items)
    expect(applyMove(start, items, yes)).toBe(start)
    const asked = play('lesson', [go])
    expect(applyMove(asked, items, go)).toBe(asked)
    const answered = applyMove(asked, items, yes)
    expect(applyMove(answered, items, no)).toBe(answered)
    const won = play('lesson', [go, yes, go, yes, go, yes, go])
    expect(won.session.phase).toBe('won')
    expect(applyMove(won, items, yes)).toBe(won)
    expect(applyMove(won, items, go)).toBe(won)
  })
})

describe('replayRun', () => {
  it.each<SessionKind>(['lesson', 'boss', 'review'])('interrupted anywhere, a %s ends exactly the same', (kind) => {
    const endings = new Set<string>()
    for (let seed = 1; seed <= 40; seed++) {
      const { moves, states } = randomRun(kind, createRng(seed))
      const end = states.at(-1) as Run
      endings.add(end.session.phase)
      for (let cut = 0; cut < moves.length; cut++) {
        const saved = JSON.parse(JSON.stringify(moves.slice(0, cut))) as Move[]
        const resumed = replayRun(kind, items, saved)
        expect(resumed).toEqual(states[cut])
        expect(moves.slice(cut).reduce((run, move) => applyMove(run, items, move), resumed as Run)).toEqual(end)
      }
    }
    expect([...endings].sort()).toEqual(kind === 'boss' ? ['lost', 'won'] : ['won'])
  })
  it('gives the same rewards', () => {
    const moves = [go, no, go, yes, go, yes, go, yes, go]
    const resumed = moves.slice(4).reduce((run, move) => applyMove(run, items, move), replayRun('lesson', items, moves.slice(0, 4)) as Run)
    const finish = ({ session }: Run) =>
      finishLesson(EMPTY_VIEW, { moduleId: 'm', lessonId: 'l', kind: 'lesson', session }, [], { now: 1e12, timeZone: 'UTC' })
    expect(finish(resumed)).toEqual(finish(play('lesson', moves)))
  })
  it('refuses a run that had ended, so it cannot be finished again', () => {
    expect(replayRun('lesson', items, [go, yes, go, yes, go, yes])?.session.phase).toBe('feedback')
    expect(replayRun('lesson', items, [go, yes, go, yes, go, yes, go])).toBeNull()
    expect(replayRun('boss', items, [go, no, go, no, go, no])?.session.shields).toBe(0)
    expect(replayRun('boss', items, [go, no, go, no, go, no, go])).toBeNull()
  })
  it.each<[string, Move[]]>([
    ['an answer to a concept', [yes]],
    ['two answers in a row', [go, yes, yes]],
    ['a skipped question', [go, go]],
    ['an answer of another type', [go, { type: 'spot', lines: [1] }]],
    ['a damaged answer', [go, { type: 'nonsense' } as unknown as Move]],
  ])('refuses %s', (_, moves) => expect(replayRun('lesson', items, moves)).toBeNull())
  it('refuses to start without steps', () => {
    expect(replayRun('review', [], [])).toBeNull()
  })
})

describe('runFingerprint', () => {
  const before = runFingerprint('lesson', items)
  it('stays the same for the same content', () => {
    expect(runFingerprint('lesson', structuredClone(items))).toBe(before)
    expect(runFingerprint('lesson', items.map((item) => ({ ...item, source: 'Elsewhere' })))).toBe(before)
  })
  it('changes with the kind, the order, a key or any text', () => {
    const [first, second, ...rest] = items as [RunItem, RunItem, ...RunItem[]]
    const changed = [
      runFingerprint('boss', items),
      runFingerprint('lesson', [second, first, ...rest]),
      runFingerprint('lesson', items.slice(1)),
      runFingerprint('lesson', [{ ...first, key: 'm/l/other' }, second, ...rest]),
      runFingerprint('lesson', [first, { ...second, step: { ...second.step, explanation: 'Because.' } as Step }, ...rest]),
    ]
    expect(new Set([before, ...changed]).size).toBe(6)
  })
})

describe('isResumable', () => {
  it('lasts a day', () => {
    expect(RESUME_WITHIN_MS).toBe(86_400_000)
    expect(isResumable(1000, 1000)).toBe(true)
    expect(isResumable(1000, 86_401_000)).toBe(true)
    expect(isResumable(1000, 86_401_001)).toBe(false)
    expect(isResumable(1000, 999)).toBe(false)
  })
})
