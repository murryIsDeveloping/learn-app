import { expect, it } from 'vitest'
import { describeType, formatPath, locateStep, valueAt } from './issue-text.ts'

it('formats paths', () => {
  expect(formatPath(['options', 1, 'text'])).toBe('options[1].text')
  expect(formatPath(['outcomes', 0, 'when', 'heat'])).toBe('outcomes[0].when.heat')
  expect(formatPath([])).toBe('')
})

it('follows paths safely', () => {
  expect(valueAt({ a: [{ b: 0 }] }, ['a', 0, 'b'])).toBe(0)
  expect(valueAt({ a: null }, ['a', 'b'])).toBeUndefined()
  expect(valueAt({}, ['constructor'])).toBeUndefined()
})

it('names the step', () => {
  const lesson = { steps: [{ id: 's1', type: 'choice' }, {}] }
  expect(locateStep(lesson, ['steps', 0, 'prompt'])).toEqual({ step: 'step "s1" (choice)', rest: ['prompt'] })
  expect(locateStep(lesson, ['steps', 1])).toEqual({ step: 'step number 2', rest: [] })
  expect(locateStep(lesson, ['title'])).toEqual({ step: undefined, rest: ['title'] })
  expect(locateStep(lesson, ['steps'])).toEqual({ step: undefined, rest: ['steps'] })
})

it('describes types', () => {
  expect([null, [], undefined, {}, 1, ''].map(describeType)).toEqual(['null', 'an array', 'nothing', 'an object', 'a number', 'a string'])
})
