import { expect, it } from 'vitest'
import { lessonKey, parseStepKey, stepKey } from './keys.ts'

it('builds and reads keys', () => {
  expect(lessonKey('coffee', 'taste')).toBe('coffee/taste')
  expect(stepKey('coffee', 'taste', 's1')).toBe('coffee/taste/s1')
  expect(parseStepKey('coffee/taste/s1')).toEqual({ moduleId: 'coffee', lessonId: 'taste', stepId: 's1' })
})

it.each(['', 'a', 'a/b', 'a/b/', '/b/c', 'a//c', 'a/b/c/d'])('rejects %j', (key) => {
  expect(parseStepKey(key)).toBeNull()
})
