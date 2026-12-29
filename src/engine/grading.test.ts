import { describe, expect, it } from 'vitest'
import { fixtureStep } from '../../tests/helpers/content.ts'
import { gradeStep, openControls, runSimulation, scenarioAt, type Answer } from './grading.ts'

const right = { correct: true, wrong: [], missed: [] }

describe('choice', () => {
  const step = fixtureStep('choice')
  it('accepts only the correct option', () => {
    expect(gradeStep(step, { type: 'choice', optionId: 'sour' })).toEqual(right)
    expect(gradeStep(step, { type: 'choice', optionId: 'bitter' })).toEqual({ correct: false, wrong: ['bitter'], missed: ['sour'] })
  })
})

describe('multi', () => {
  const step = fixtureStep('multi')
  const grade = (...optionIds: string[]) => gradeStep(step, { type: 'multi', optionIds })
  it('needs exactly the correct set, in any order', () => {
    expect(grade('temp', 'grind')).toEqual(right)
    expect(grade('temp', 'grind', 'temp')).toEqual(right)
  })
  it('names extra and missing picks', () => {
    expect(grade('grind')).toEqual({ correct: false, wrong: [], missed: ['temp'] })
    expect(grade('grind', 'temp', 'mug')).toEqual({ correct: false, wrong: ['mug'], missed: [] })
    expect(grade('mug', 'mug', 'grind', 'temp').wrong).toEqual(['mug'])
    expect(grade()).toEqual({ correct: false, wrong: [], missed: ['grind', 'temp'] })
  })
})

describe('swipe', () => {
  const step = fixtureStep('swipe')
  it('checks every card', () => {
    const sides = { coarse: 'left', fine: 'right', quick: 'left', slow: 'right' } as const
    expect(gradeStep(step, { type: 'swipe', sides })).toEqual(right)
    expect(gradeStep(step, { type: 'swipe', sides: { ...sides, fine: 'left' } })).toEqual({ correct: false, wrong: ['fine'], missed: [] })
    expect(gradeStep(step, { type: 'swipe', sides: { coarse: 'left' } }).wrong).toEqual(['fine', 'quick', 'slow'])
  })
})

describe('blank', () => {
  const step = fixtureStep('blank')
  const grade = (...words: string[]) => gradeStep(step, { type: 'blank', words })
  it('compares gap by gap and reports marker numbers', () => {
    expect(grade('15', '250')).toEqual(right)
    expect(grade('250', '15')).toEqual({ correct: false, wrong: ['1', '2'], missed: [] })
    expect(grade('15', '9000').wrong).toEqual(['2'])
    expect(grade('15').wrong).toEqual(['2'])
  })
})

describe('match', () => {
  const step = fixtureStep('match')
  const pair = (left: string, right = left) => ({ left, right })
  const all = [pair('espresso'), pair('filter'), pair('press')]
  it('needs every pair and no wrong attempt', () => {
    expect(gradeStep(step, { type: 'match', attempts: all })).toEqual(right)
    expect(gradeStep(step, { type: 'match', attempts: [pair('filter', 'press'), ...all] })).toEqual({ correct: false, wrong: ['filter'], missed: [] })
    expect(gradeStep(step, { type: 'match', attempts: all.slice(0, 2) })).toEqual({ correct: false, wrong: [], missed: ['press'] })
  })
  it('lists a pair that was only tried wrongly as wrong and missed', () => {
    const attempts = [pair('espresso', 'filter'), pair('filter', 'espresso'), pair('press')]
    expect(gradeStep(step, { type: 'match', attempts })).toEqual({ correct: false, wrong: ['espresso', 'filter'], missed: ['espresso', 'filter'] })
    expect(gradeStep(step, { type: 'match', attempts: [] }).missed).toEqual(['espresso', 'filter', 'press'])
    expect(gradeStep(step, { type: 'match', attempts: [pair('press', 'filter'), pair('press', 'espresso'), ...all] }).wrong).toEqual(['press'])
  })
})

describe('order', () => {
  const step = fixtureStep('order')
  const grade = (...itemIds: string[]) => gradeStep(step, { type: 'order', itemIds })
  it('needs the exact order', () => {
    expect(grade('grind', 'pour', 'drink')).toEqual(right)
    expect(grade('grind', 'drink', 'pour')).toEqual({ correct: false, wrong: ['pour', 'drink'], missed: [] })
    expect(grade('grind', 'pour').wrong).toEqual(['drink'])
  })
})

describe('spot', () => {
  const step = { ...fixtureStep('spot'), targets: [1, 3] }
  const grade = (...lines: number[]) => gradeStep(step, { type: 'spot', lines })
  it('needs all target lines and no others', () => {
    expect(grade(3, 1)).toEqual(right)
    expect(grade(1)).toEqual({ correct: false, wrong: [], missed: ['3'] })
    expect(grade(1, 2, 3)).toEqual({ correct: false, wrong: ['2'], missed: [] })
  })
})

describe('scenario', () => {
  const step = fixtureStep('scenario')
  it('is correct only at a success ending', () => {
    expect(gradeStep(step, { type: 'scenario', endingId: 'happy' })).toEqual(right)
    expect(gradeStep(step, { type: 'scenario', endingId: 'sad' })).toEqual({ correct: false, wrong: ['sad'], missed: [] })
    expect(gradeStep(step, { type: 'scenario', endingId: 'door' }).correct).toBe(false)
  })
  it('finds nodes and endings', () => {
    expect(scenarioAt(step, 'taste')).toMatchObject({ kind: 'node', node: { id: 'taste' } })
    expect(scenarioAt(step, 'happy')).toMatchObject({ kind: 'ending', ending: { id: 'happy' } })
    expect(() => scenarioAt(step, 'nowhere')).toThrow('nowhere')
  })
})

describe('simulate', () => {
  const step = fixtureStep('simulate')
  it('uses the first matching outcome, then the default', () => {
    expect(runSimulation(step, { grind: 'coarse', time: 'long' })).toEqual({
      output: 'Balanced!', success: true, outcomeIndex: 0, visual: step.outcomes[0]?.visual,
    })
    expect(runSimulation(step, { grind: 'fine', time: 'long' })).toEqual({ output: 'Bitter * very bitter *', success: false, outcomeIndex: 1, visual: step.outcomes[1]?.visual })
    expect(step.outcomes[1]?.visual).toBeDefined()
    expect(runSimulation(step, { grind: 'coarse', time: 'short' })).toEqual({ output: 'Sour and thin.', success: false, outcomeIndex: -1 })
  })
  it('prefers an earlier outcome when several match', () => {
    const outcomes = [
      { when: { grind: 'fine' }, output: 'first', success: false },
      { when: { grind: 'fine', time: 'long' }, output: 'second', success: true },
    ]
    expect(runSimulation({ outcomes, defaultOutput: '-' }, { grind: 'fine', time: 'long' }).output).toBe('first')
  })
  it('knows which controls still need a choice', () => {
    const open = (settings: Record<string, string>) => openControls(step.controls, settings).map(({ id }) => id)
    expect(open({})).toEqual(['grind', 'time'])
    expect(open({ time: 'long' })).toEqual(['grind'])
    expect(open({ grind: 'coarse' })).toEqual(['time'])
    expect(open({ grind: 'fine', time: 'short' })).toEqual([])
    // An option of another control is no choice, and neither is one that does not exist.
    expect(open({ grind: 'long', time: 'gone' })).toEqual(['grind', 'time'])
  })
  it('is correct when the settings succeed', () => {
    expect(gradeStep(step, { type: 'simulate', settings: { grind: 'coarse', time: 'long' } })).toEqual(right)
    expect(gradeStep(step, { type: 'simulate', settings: { grind: 'fine', time: 'long' } })).toEqual({ correct: false, wrong: ['grind', 'time'], missed: [] })
  })
})

it('refuses an answer of another type', () => {
  for (const type of ['choice', 'multi', 'swipe', 'blank', 'match', 'order', 'spot', 'scenario', 'simulate'] as const) {
    expect(() => gradeStep(fixtureStep(type), { type: 'nonsense' } as unknown as Answer)).toThrow(type)
  }
})
