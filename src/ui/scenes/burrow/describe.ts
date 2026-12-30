/** The burrow in words, for those who cannot see it. */
import { count } from '../../lib/count.ts'
import { thingAt } from './furnish.ts'
import { countThings, type BurrowRoom } from './rooms.ts'

export function describeBurrow(rooms: readonly BurrowRoom[], isResting: boolean): string {
  if (rooms.length === 0) return 'A green hill with a hatch. Nothing is dug yet.'
  const finished = rooms.filter((room) => room.isDone).length
  return [
    `Your burrow under the hill: ${count(rooms.length, 'room', 'rooms')}, ${finished} finished, with ${count(countThings(rooms), 'thing', 'things')}.`,
    isResting && 'The lamps are low.',
  ].filter(Boolean).join(' ')
}

/** Everything in a room, as in "a sack of rice, a barrel of water". */
export const listThings = (room: number, things: number): string =>
  Array.from({ length: things }, (_, place) => thingAt(room, place).name).join(', ')
