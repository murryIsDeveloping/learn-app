/** From what the learner did to the rooms of the burrow. Plain numbers in, no idea what the lessons are about. */
import type { PlayedUnit } from '../../../engine/index.ts'

/** What fits in one room. A longer unit goes on in a second room. */
export const THINGS_PER_ROOM = 8

export interface BurrowRoom {
  /** Title of the unit it was dug for. */
  title: string
  /** 0 for the first room of a unit, 1 for the second. */
  part: number
  /** One for each finished lesson. The boss brings none, it finishes the room. */
  things: number
  isDone: boolean
}

/** What the last finished lesson brought. `thing` is null when it was a boss. */
export interface NewestSpot {
  room: number
  thing: number | null
}

export interface Burrow {
  rooms: BurrowRoom[]
  newest: NewestSpot | null
}

type Unit = Pick<PlayedUnit, 'title' | 'lessons' | 'doneAt'>

/** When each thing came, the earliest first. */
export function thingTimes({ lessons, doneAt }: Pick<Unit, 'lessons' | 'doneAt'>): number[] {
  const times = lessons.map((lesson) => lesson.finishedAt)
  const boss = doneAt === null ? -1 : times.lastIndexOf(doneAt)
  return times.filter((_, index) => index !== boss).toSorted((a, b) => a - b)
}

function roomsOf(unit: Unit) {
  const times = thingTimes(unit)
  const isDone = unit.doneAt !== null
  if (times.length === 0 && !isDone) return []
  return Array.from({ length: Math.max(1, Math.ceil(times.length / THINGS_PER_ROOM)) }, (_, part) => {
    const own = times.slice(part * THINGS_PER_ROOM, (part + 1) * THINGS_PER_ROOM)
    return { title: unit.title, part, things: own.length, isDone, unit, startedAt: own[0] ?? unit.doneAt ?? 0, lastAt: own.at(-1) ?? 0 }
  })
}

/**
 * Rooms are in the order in which they were started, and things in the order in which they came. So a
 * lesson or unit that is added later, wherever it is on the path, never moves what is there already.
 */
export function digBurrow(units: readonly Unit[]): Burrow {
  const rooms = units.flatMap(roomsOf).toSorted((a, b) => a.startedAt - b.startedAt)
  const latest = Math.max(...units.flatMap(({ lessons, doneAt }) => [...lessons.map((lesson) => lesson.finishedAt), doneAt ?? -Infinity]))
  const finished = rooms.findLastIndex((room) => room.unit.doneAt === latest)
  const filled = rooms.findLastIndex((room) => room.things > 0 && room.lastAt === latest)
  return {
    rooms: rooms.map(({ title, part, things, isDone }) => ({ title, part, things, isDone })),
    newest: finished !== -1 ? { room: finished, thing: null } : filled !== -1 ? { room: filled, thing: (rooms[filled]?.things ?? 1) - 1 } : null,
  }
}

export const countThings = (rooms: readonly BurrowRoom[]): number => rooms.reduce((sum, room) => sum + room.things, 0)

/** Rooms with something to check: the latest ones, one for each question that is due. */
export const firstToCheck = (rooms: number, due: number): number => rooms - Math.min(rooms, Math.max(0, due))
