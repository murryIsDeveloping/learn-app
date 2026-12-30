/** Where the rooms are, and which part of the burrow a picture shows. Units are those of the drawing. */
import type { Point } from '../../lib/shapes.ts'

export const WIDTH = 380
export const ROOM_WIDTH = 108
export const ROOM_HEIGHT = 80
/** From one floor to the next. */
export const ROW_HEIGHT = 88
/** The top of the first floor. Above it is the hill. */
export const TOP = 74
/** Earth below the lowest floor in a picture. */
const BELOW = 12
const PER_ROW = 3
/** Dug from the ladder outwards. The room on the right comes last, because the guide stands there. */
const COLUMNS = [144, 8, 258] as const

export function roomAt(index: number): Point {
  return { x: COLUMNS[index % PER_ROW] ?? 0, y: TOP + rowOf(index) * ROW_HEIGHT }
}

export const rowOf = (index: number): number => Math.floor(index / PER_ROW)

export type BurrowUse = 'home' | 'card' | 'finish'
const HEIGHTS: Record<BurrowUse, number> = { home: 262, card: 190, finish: 304 }

export interface View {
  y: number
  height: number
}

/**
 * The part around one room, always at the same size however many there are. The room on the right is only
 * ever shown one floor up, because in the lowest floor the guide stands in front of it.
 */
export function viewOf(use: BurrowUse, focus: number | null): View {
  const lowest = Math.max(use === 'card' ? 0 : 1, focus === null ? 0 : rowOf(focus + 1))
  const height = HEIGHTS[use]
  return { y: TOP + (lowest + 1) * ROW_HEIGHT + BELOW - height, height }
}

/** From the top of the sky to below the place where the next room will be. */
export function wholeView(rooms: number): View {
  const y = -30
  return { y, height: TOP + (rowOf(rooms) + 1) * ROW_HEIGHT + BELOW - y }
}

/** The rooms of which at least a part is in view. */
export function roomsIn({ y, height }: View, rooms: number): number[] {
  return Array.from({ length: rooms }, (_, index) => index).filter((index) => {
    const top = roomAt(index).y
    return top < y + height && top + ROOM_HEIGHT > y
  })
}
