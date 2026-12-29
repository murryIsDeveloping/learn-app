import { describe, expect, it } from 'vitest'
import { createRng, hashString, maybeReverse, pickOne, shuffle, shuffleApart } from './random.ts'

const sequence = (...values: number[]) => () => values.shift() ?? 0

describe('createRng', () => {
  it('repeats the same sequence for the same seed', () => {
    const a = createRng(42)
    const b = createRng(42)
    const first = [a(), a(), a()]
    expect([b(), b(), b()]).toEqual(first)
    expect(new Set(first).size).toBe(3)
  })
  it('matches the published mulberry32 sequence', () => {
    // Reference values: changing them would change everyone's quests of the day.
    const rng = createRng(1)
    expect(rng()).toBeCloseTo(0.6270739405881613, 12)
    expect(rng()).toBeCloseTo(0.002735721180215478, 12)
    expect(rng()).toBeCloseTo(0.5274470399599522, 12)
  })
  it('stays within 0 and 1 and spreads evenly', () => {
    const rng = createRng(7)
    const values = Array.from({ length: 10_000 }, rng)
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...values)).toBeLessThan(1)
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length
    expect(Math.abs(mean - 0.5)).toBeLessThan(0.02)
  })
})

describe('hashString', () => {
  it('matches known FNV-1a values', () => {
    expect(hashString('')).toBe(0x811c9dc5)
    expect(hashString('a')).toBe(0xe40c292c)
    expect(hashString('foobar')).toBe(0xbf9cf968)
  })
})

describe('pickOne', () => {
  it('reaches the first and the last item', () => {
    expect(pickOne(['a', 'b', 'c'], () => 0)).toBe('a')
    expect(pickOne(['a', 'b', 'c'], () => 0.999)).toBe('c')
  })
  it('refuses an empty list', () => {
    expect(() => pickOne([], () => 0)).toThrow('empty')
  })
})

describe('shuffle', () => {
  it('swaps from the end using the given randomness', () => {
    expect(shuffle(['a', 'b', 'c', 'd'], () => 0)).toEqual(['b', 'c', 'd', 'a'])
    expect(shuffle(['a', 'b', 'c'], sequence(0.5, 0.9))).toEqual(['a', 'c', 'b'])
    expect(shuffle(['a', 'b', 'c', 'd'], () => 0.999)).toEqual(['a', 'b', 'c', 'd'])
  })
  it('does not change its input', () => {
    const input = [1, 2, 3]
    shuffle(input, () => 0)
    expect(input).toEqual([1, 2, 3])
  })
  it('gives every order about equally often', () => {
    const rng = createRng(3)
    const counts: Record<string, number> = {}
    for (let i = 0; i < 6000; i++) {
      const key = shuffle([1, 2, 3], rng).join('')
      counts[key] = (counts[key] ?? 0) + 1
    }
    expect(Object.keys(counts)).toHaveLength(6)
    for (const count of Object.values(counts)) expect(Math.abs(count - 1000)).toBeLessThan(150)
  })
})

describe('maybeReverse', () => {
  it('keeps or reverses the order, and nothing else', () => {
    const scale = [5, 15, 60]
    expect(maybeReverse(scale, () => 0.499)).toEqual([5, 15, 60])
    expect(maybeReverse(scale, () => 0.5)).toEqual([60, 15, 5])
    expect(scale).toEqual([5, 15, 60])
  })
})

describe('shuffleApart', () => {
  it('never returns the original order', () => {
    expect(shuffleApart(['a', 'b', 'c'], () => 0.999)).toEqual(['b', 'c', 'a'])
    expect(shuffleApart(['a', 'b'], () => 0.999)).toEqual(['b', 'a'])
    expect(shuffleApart(['a', 'b'], () => 0)).toEqual(['b', 'a'])
    const rng = createRng(1)
    for (let i = 0; i < 200; i++) expect(shuffleApart([1, 2, 3], rng)).not.toEqual([1, 2, 3])
  })
  it('keeps a shuffle that already differs', () => {
    expect(shuffleApart(['a', 'b', 'c', 'd'], () => 0)).toEqual(['b', 'c', 'd', 'a'])
  })
  it('accepts lists that cannot be reordered', () => {
    expect(shuffleApart([], () => 0)).toEqual([])
    expect(shuffleApart(['a'], () => 0)).toEqual(['a'])
  })
})
