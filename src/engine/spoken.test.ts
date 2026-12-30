import { expect, it } from 'vitest'
import { fixtureModule } from '../../tests/helpers/content.ts'
import { EMPTY_VIEW } from '../../tests/helpers/progress.ts'
import type { Step } from '../content/schema.ts'
import { finishLesson } from './finish.ts'
import { applyMove, replayRun, startRun, type Move, type RunItem } from './run.ts'
import { noteSpoken } from './session.ts'

const say = (id: string, phrase: string): RunItem => ({ key: `coffee/taste/${id}`, step: { id, type: 'say', phrase, mode: 'repeat' } })
const question: Step = { id: 'q', type: 'choice', prompt: 'P', explanation: 'E', options: [{ id: 'y', text: 'Y', correct: true }, { id: 'n', text: 'N', correct: false }] }
const items: RunItem[] = [say('a', 'hi'), say('b', 'hi'), say('c', 'bye'), { key: 'coffee/taste/q', step: question }]
const spoken: Move = { type: 'spoken' }
const next: Move = { type: 'continue' }
const right: Move = { type: 'choice', optionId: 'y' }
const wrong: Move = { type: 'choice', optionId: 'n' }
const play = (...moves: Move[]) => moves.reduce((run, move) => applyMove(run, items, move), startRun('lesson', items))

it('counts each phrase once in a run, also when another step asks for it again', () => {
  expect(play(spoken).session.spoken).toEqual(['hi'])
  const once = play(spoken)
  expect(applyMove(once, items, spoken)).toBe(once)
  expect(play(spoken, next, spoken, next, spoken).session.spoken).toEqual(['hi', 'bye'])
})
it('changes nothing else, and stays on the step', () => {
  const start = startRun('lesson', items)
  expect(play(spoken)).toEqual({ ...start, session: { ...start.session, spoken: ['hi'] } })
})
it('is ignored where nothing is to be said', () => {
  const atQuestion = play(next, next, next)
  expect(applyMove(atQuestion, items, spoken)).toBe(atQuestion)
  const answered = applyMove(atQuestion, items, right)
  expect(applyMove(answered, items, spoken)).toBe(answered)
  expect(noteSpoken(answered.session, 'hi')).toBe(answered.session)
})
it('is there again when a half-finished lesson is picked up, and still counts once', () => {
  const resumed = replayRun('lesson', items, [spoken, next])
  expect(resumed?.session.spoken).toEqual(['hi'])
  expect(applyMove(resumed!, items, spoken)).toBe(resumed)
  // A run that was saved by the version before has no such moves.
  expect(replayRun('lesson', items, [next])?.session.spoken).toEqual([])
})
it('adds 1 XP per phrase, and is never needed for stars or the perfect bonus', () => {
  const finish = (view: typeof EMPTY_VIEW, ...moves: Move[]) =>
    finishLesson(view, { moduleId: 'coffee', lessonId: 'taste', kind: 'lesson', session: play(...moves).session }, [fixtureModule('coffee')], { now: 1e12, timeZone: 'UTC' })
  const silent = finish(EMPTY_VIEW, next, next, next, right, next)
  const loud = finish(EMPTY_VIEW, spoken, next, spoken, next, spoken, next, right, next)
  expect(silent.rewards).toMatchObject({ stars: 3, xp: { base: 10, correct: 1, spoken: 0, perfect: 6, total: 17 } })
  expect(loud.rewards).toMatchObject({ stars: 3, xp: { base: 10, correct: 1, spoken: 2, perfect: 6, total: 19 } })
  expect(loud.progress.xp).toBe(19)
  expect({ ...loud.progress.totals }).toEqual(silent.progress.totals)
  expect(loud.progress.review).toEqual(silent.progress.review)
  // Speaking does not repair a mistake either.
  expect(finish(EMPTY_VIEW, spoken, next, next, next, wrong, next, right, next).rewards).toMatchObject({ stars: 1, xp: { spoken: 1, perfect: 0, total: 11 } })
  // The lesson again pays half of everything, as always.
  expect(finish(loud.progress, spoken, next, next, spoken, next, right, next).rewards.xp).toMatchObject({ isReplay: true, spoken: 2, total: 9 })
})
