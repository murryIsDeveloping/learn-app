/** How a room looks. All of it follows from its number and these lists, so the lists must never change after the release. */
import type { Point } from '../../lib/shapes.ts'
import { ROOM_KINDS, type RoomKind, type Thing } from './things.ts'

export const WALLPAPERS = ['stripes', 'dots', 'planks', 'waves'] as const
export type Wallpaper = (typeof WALLPAPERS)[number]
/** Ten colours for eight kinds: a kind has to come back ten times before it wears one again. */
export const WALL_COLORS = ['#f6c983', '#9ed0c4', '#e9a792', '#f7ead2', '#aebfe0', '#bcd08a', '#f3b8a8', '#d9b4d6', '#8fc3dd', '#e6d27c'] as const

export interface RoomLook {
  kind: RoomKind
  wall: string
  wallpaper: Wallpaper
}

/** How often its kind was there before. */
const roundOf = (room: number): number => Math.floor(room / ROOM_KINDS.length)

const cycled = <T>(list: readonly T[], index: number): T => list[index % list.length] as T

export function roomLook(room: number): RoomLook {
  const round = roundOf(room)
  return {
    kind: cycled(ROOM_KINDS, room),
    wall: cycled(WALL_COLORS, (room % ROOM_KINDS.length) + round * 3),
    wallpaper: cycled(WALLPAPERS, room + round),
  }
}

/** Two stand on the floor, five on the shelf, and the last one on the floor in front. */
const ON_FLOOR = 2
const PAIRS = [[0, 1], [2, 0], [1, 2]] as const

/** The things of a room in the order in which they come. No room has one twice. */
export function thingAt(room: number, place: number): Thing {
  const round = roundOf(room)
  const { big, small } = cycled(ROOM_KINDS, room)
  return place < ON_FLOOR
    ? cycled(big, cycled(PAIRS, round)[place] ?? 0)
    : cycled(small, place - ON_FLOOR + round * 2)
}

export const FLOOR = 78
export const SHELF = 35
/** The middle of the shelf first, so that it looks right with any number of things. */
const PLACES: readonly Point[] = [
  { x: 29, y: FLOOR }, { x: 80, y: FLOOR },
  { x: 54, y: SHELF }, { x: 22, y: SHELF }, { x: 86, y: SHELF }, { x: 38, y: SHELF }, { x: 70, y: SHELF },
  { x: 55, y: FLOOR },
]

export function placeOf(room: number, place: number): Point {
  // Every other time the floor is the other way round.
  const isSwapped = place < ON_FLOOR && roundOf(room) % 2 === 1
  return PLACES[isSwapped ? 1 - place : place] ?? { x: 0, y: FLOOR }
}

export const needsShelf = (things: number): boolean => things > ON_FLOOR
