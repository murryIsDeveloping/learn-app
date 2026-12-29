import { expect, it } from 'vitest'
import { addCount, MAX_COUNT } from './count.ts'

it('adds up to the largest valid count', () => {
  expect(addCount(3, 4)).toBe(7)
  expect(addCount(MAX_COUNT - 5, 5)).toBe(MAX_COUNT)
  expect(addCount(MAX_COUNT - 5, 6)).toBe(MAX_COUNT)
  expect(addCount(MAX_COUNT, MAX_COUNT)).toBe(MAX_COUNT)
})
