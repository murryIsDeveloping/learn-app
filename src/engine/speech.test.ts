import { describe, expect, it } from 'vitest'
import type { StepOf } from '../content/schema.ts'
import { gradeBuild, gradeStep } from './grading.ts'
import { startRun, replayRun } from './run.ts'
import { buildTiles, closestAnswer, differences, heardParts } from './speech.ts'

const step: StepOf<'build'> = {
  id: 'b', type: 'build', phrase: 'p', prompt: 'P', explanation: 'E',
  answers: [['tomorrow', 'I drink', 'coffee'], ['I drink', 'coffee', 'tomorrow']],
  distractors: ['tea', 'yesterday'],
}

describe('build', () => {
  it('shows the tiles of one answer and the wrong ones', () => {
    expect(buildTiles(step)).toEqual(['tomorrow', 'I drink', 'coffee', 'tea', 'yesterday'])
  })
  it('accepts every listed order and nothing else', () => {
    for (const answer of step.answers) expect(gradeBuild(step, answer)).toEqual({ correct: true, wrong: [], missed: [] })
    expect(gradeBuild(step, ['coffee', 'I drink', 'tomorrow']).correct).toBe(false)
    expect(gradeBuild(step, ['tomorrow', 'I drink']).correct).toBe(false)
    expect(gradeBuild(step, ['tomorrow', 'I drink', 'coffee', 'tea']).correct).toBe(false)
    expect(gradeBuild(step, []).correct).toBe(false)
  })
  it('marks the places that differ from the closest order', () => {
    expect(gradeBuild(step, ['I drink', 'tea', 'tomorrow'])).toMatchObject({ wrong: ['2'] })
    expect(gradeBuild(step, ['tomorrow', 'I drink'])).toMatchObject({ wrong: ['3'] })
    expect(differences(['a', 'b', 'c'], ['a'])).toEqual([2, 3])
    expect(differences([], [])).toEqual([])
  })
  it('compares with the first order when several are as close', () => {
    expect(closestAnswer(step.answers, ['tea'])).toBe(step.answers[0])
    expect(closestAnswer(step.answers, ['I drink'])).toBe(step.answers[1])
  })
  it('is graded like the other steps and can be picked up again', () => {
    const tiles = step.answers[1] as string[]
    expect(gradeStep(step, { type: 'build', tiles }).correct).toBe(true)
    const items = [{ key: 'm/l/s', step: { id: 's', type: 'say' as const, phrase: 'p', mode: 'repeat' as const } }, { key: 'm/l/b', step }]
    expect(startRun('lesson', items).session.gradedTotal).toBe(1)
    const run = replayRun('lesson', items, [{ type: 'continue' }, { type: 'build', tiles }])
    expect(run?.result?.grade.correct).toBe(true)
    // Going past a say step leaves nothing for the review schedule.
    expect(Object.keys(run?.session.firstTry ?? {})).toEqual(['m/l/b'])
  })
})

describe('what the speech service heard', () => {
  const phrase = {
    say: 'Eki wa doko desu ka', text: '駅はどこですか。',
    parts: [{ say: 'Eki wa', accept: ['駅は', 'えきは'] }, { say: 'doko', accept: ['どこ'] }, { say: 'desu ka', accept: ['ですか'] }],
  }
  const heard = (...guesses: string[]) => heardParts(phrase, guesses).map((part) => `${part.isHeard ? '+' : '-'}${part.say}`).join(' ')
  it('names each part in Latin letters', () => {
    expect(heard('駅はどこですか')).toBe('+Eki wa +doko +desu ka')
    expect(heard('えきは 何 ですか？')).toBe('+Eki wa -doko +desu ka')
    expect(heard('hello')).toBe('-Eki wa -doko -desu ka')
    expect(heard()).toBe('-Eki wa -doko -desu ka')
  })
  it('uses the best single guess and does not add them up', () => {
    expect(heard('駅は', '駅はどこ')).toBe('+Eki wa +doko -desu ka')
    expect(heard('駅は', 'どこ')).toBe('+Eki wa -doko -desu ka')
  })
  it('ignores spaces, punctuation, case and width', () => {
    expect(heard('駅 は、どこ で す か')).toBe('+Eki wa +doko +desu ka')
    expect(heardParts({ say: 'Hola, ¿qué tal?', text: 'Hola, ¿qué tal?' }, ['hola que tal', 'HOLA QUÉ TAL'])).toEqual([{ say: 'Hola, ¿qué tal?', isHeard: true }])
    expect(heardParts({ say: 'ＯＫ', text: 'OK' }, ['ｏｋ'])[0]?.isHeard).toBe(true)
  })
  it('never counts a spelling that is only punctuation', () => {
    expect(heardParts({ say: 'x', text: '。' }, ['駅'])).toEqual([{ say: 'x', isHeard: false }])
  })
})
