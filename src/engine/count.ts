/** Everything the app counts is a whole number up to this. Saved progress above it is invalid. */
export const MAX_COUNT = Number.MAX_SAFE_INTEGER

/** Adds to a counter without ever leaving the valid range, so saved progress always loads again. */
export function addCount(count: number, gained: number): number {
  return Math.min(count + gained, MAX_COUNT)
}
