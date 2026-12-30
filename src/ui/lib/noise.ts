/** A number from 0 to 1 that looks random but always follows from what it is made of. */
import { hashString } from '../../engine/index.ts'

export function noise(...parts: readonly (string | number)[]): number {
  let mixed = hashString(parts.join('|'))
  mixed ^= mixed >>> 15
  mixed = Math.imul(mixed, 2246822507)
  mixed ^= mixed >>> 13
  return (mixed >>> 0) / 4294967296
}
