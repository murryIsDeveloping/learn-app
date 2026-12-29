/** Seeded randomness. The engine never calls Math.random(): callers pass an Rng. */

/** Returns a number from 0 (inclusive) to 1 (exclusive). */
export type Rng = () => number

/** Mulberry32: the same seed always gives the same sequence. */
export function createRng(seed: number): Rng {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = state
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

/** FNV-1a: turns text such as a date into a seed. */
export function hashString(text: string): number {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index++) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193)
  }
  return hash >>> 0
}

export function pickOne<T>(items: readonly T[], rng: Rng): T {
  if (items.length === 0) throw new Error('Cannot pick from an empty list')
  return items[Math.floor(rng() * items.length)] as T
}

/** Fisher-Yates. Returns a new array. */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const result = [...items]
  for (let last = result.length - 1; last > 0; last--) {
    const other = Math.floor(rng() * (last + 1))
    const moved = result[last] as T
    result[last] = result[other] as T
    result[other] = moved
  }
  return result
}

/**
 * The same order or its reverse, equally likely. For scales such as 5, 15, 60, which a shuffle would
 * make hard to read.
 */
export function maybeReverse<T>(items: readonly T[], rng: Rng): T[] {
  return rng() < 0.5 ? [...items] : items.toReversed()
}

/** Shuffles so that the result never equals the input order. Use for `order` steps. */
export function shuffleApart<T>(items: readonly T[], rng: Rng): T[] {
  const result = shuffle(items, rng)
  const unchanged = result.every((item, index) => item === items[index])
  if (!unchanged || items.length < 2) return result
  return [...result.slice(1), result[0] as T]
}
