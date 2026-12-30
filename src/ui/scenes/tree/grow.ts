/**
 * The bonsai as numbers. The same lessons always grow the same tree, so its shape is never saved.
 *
 * Between two lessons it only grows. A branch moves once: when its unit is finished, because until then
 * wire holds it up. The ground is at y = 0, and up is negative as everywhere in SVG.
 */
import { noise } from '../../lib/noise.ts'
import { mix, onCurve, type Point } from '../../lib/shapes.ts'

export interface TreeUnit {
  /** The stars of each finished lesson, the first finished one first. */
  sprigs: readonly number[]
  /** The boss is beaten. */
  isDone: boolean
}

export interface Sprig extends Point {
  radius: number
  stars: number
  /** Which unit and which of its sprigs this is. */
  unit: number
  index: number
}

export interface Limb {
  unit: number
  from: Point
  bow: Point
  to: Point
  width: number
  isBehind: boolean
  isDone: boolean
}

/** The sprigs of one unit. */
export interface Pad {
  unit: number
  isBehind: boolean
  /** Where its twigs come from. */
  stem: Point
  sprigs: Sprig[]
}

export interface Tree {
  /** All sprigs. */
  total: number
  /** 0 for a seedling, close to 1 for an old tree. */
  age: number
  height: number
  potWidth: number
  /** Points on the middle of the trunk from the ground up, and how thick it is there. */
  trunk: (Point & { width: number })[]
  limbs: Limb[]
  pads: Pad[]
}

/** Where the branch of each unit leaves the trunk. The first unit is the crown. */
const SLOTS = [
  { at: 0.42, side: -1, length: 1.12, isBehind: false },
  { at: 0.54, side: 1, length: 0.9, isBehind: false },
  { at: 0.68, side: -1, length: 0.68, isBehind: false },
  { at: 0.76, side: 1, length: 0.62, isBehind: false },
  { at: 0.58, side: 1, length: 0.3, isBehind: true },
  { at: 0.3, side: 1, length: 0.72, isBehind: false },
  { at: 0.86, side: -1, length: 0.4, isBehind: false },
  { at: 0.46, side: -1, length: 0.42, isBehind: true },
] as const

/** Places of the sprigs in a finished branch, in sprig radii: flat below and domed above. */
const PAD_PLACES = [
  [0, -0.3], [-1.35, 0.05], [1.35, 0], [-0.62, -0.95], [0.75, -1], [-2.5, 0.35],
  [2.5, 0.3], [0.05, -1.65], [-1.8, -0.7], [1.9, -0.75], [-3.5, 0.6], [3.5, 0.55],
] as const
/** The crown is rounder. */
const CROWN_PLACES = [
  [0, -0.6], [-1.25, 0.1], [1.3, 0.15], [-0.6, -1.35], [0.75, -1.3], [0.05, -2.1],
  [-2, -0.5], [2.05, -0.45], [-1.4, -1.75], [1.5, -1.7], [-2.6, 0.5], [2.6, 0.55],
] as const

const TRUNK_POINTS = 27
/** Lessons until the tree is about two thirds of its final size. */
const LESSONS_TO_GROW = 24

/** It never stops growing, it only slows down. */
export const treeAge = (sprigs: number): number => 1 - Math.exp(-sprigs / LESSONS_TO_GROW)

/** Where a sprig sits in its pad. A very long unit starts again, a little higher. */
export function padPlace(places: readonly (readonly [number, number])[], index: number): [number, number] {
  const [x, y] = places[index % places.length] ?? [0, 0]
  const round = Math.floor(index / places.length)
  return [x + 0.4 * round, y - 0.8 * round]
}

export function growTree(units: readonly TreeUnit[]): Tree {
  const total = units.reduce((sum, unit) => sum + unit.sprigs.length, 0)
  const age = treeAge(total)
  const height = 30 + 142 * age
  const baseWidth = 6.5 + 33 * age ** 1.2
  const bend = 4 + 30 * age
  const middle = (at: number): Point => ({ x: bend * Math.sin(1.8 * Math.PI * at) * (1 - 0.42 * at), y: -height * at })
  const thickness = (at: number) =>
    baseWidth * (0.13 + 0.87 * (1 - at) ** 0.85) + (at < 0.16 ? baseWidth * 0.85 * (1 - at / 0.16) ** 2 : 0)
  const radius = 8.6 + 5.4 * age

  const limbs = units.slice(1).map((unit, index): Limb => {
    const slot = SLOTS[index % SLOTS.length] ?? SLOTS[0]
    // Once every place is taken, new branches grow a little above the old ones.
    const storey = Math.floor(index / SLOTS.length)
    const at = Math.min(0.92, slot.at + storey * 0.07)
    const from = middle(at)
    const grown = 0.45 + 0.55 * Math.min(1, unit.sprigs.length / 5)
    const length =
      (26 + 66 * age) * slot.length * (storey > 0 ? 0.62 : 1) * grown * (unit.isDone ? 1 : 1.25) + (unit.isDone ? 0 : 20 + 8 * age)
    const angle = unit.isDone ? -0.04 - 0.14 * noise('lift', index) : 0.5
    const to = {
      x: from.x + slot.side * (length * Math.cos(angle) + thickness(at) * 0.4),
      y: from.y - length * Math.sin(angle) + (unit.isDone ? 5 : 0),
    }
    const bow = {
      x: mix(from.x, to.x, 0.5),
      y: mix(from.y, to.y, 0.5) + (unit.isDone ? -9 : 10) * (0.5 + age / 2),
    }
    return { unit: index + 1, from, bow, to, width: Math.max(5, thickness(at) * 0.52), isBehind: slot.isBehind, isDone: unit.isDone }
  })

  const top = middle(1)
  const pads = units.map((unit, unitIndex): Pad => {
    const limb = limbs[unitIndex - 1]
    const middleOfPad = limb ? onCurve(limb.from, limb.bow, limb.to, 0.86) : { x: top.x, y: top.y + 2 }
    const sprigs = unit.sprigs.map((stars, index): Sprig => {
      const size = radius * (0.84 + 0.08 * stars)
      const base = { stars, unit: unitIndex, index }
      if (limb && !unit.isDone) {
        // Along the wired branch, one on each side.
        const point = onCurve(limb.from, limb.bow, limb.to, Math.max(0.3, 1 - index * 0.19))
        const side = index === 0 ? 0 : index % 2 === 1 ? 1 : -1
        return {
          ...base,
          x: point.x + side * size * 0.45,
          y: point.y - (index % 2 === 1 ? size * 0.5 : size * -0.1),
          radius: size * 0.86,
        }
      }
      const [x, y] = padPlace(limb ? PAD_PLACES : CROWN_PLACES, index)
      return {
        ...base,
        x: middleOfPad.x + x * radius + (noise('x', unitIndex, index) - 0.5) * 2.4,
        y: middleOfPad.y + y * radius + (noise('y', unitIndex, index) - 0.5) * 2.4,
        radius: size,
      }
    })
    const stem = limb ? onCurve(limb.from, limb.bow, limb.to, 0.8) : middle(0.93)
    return { unit: unitIndex, isBehind: limb?.isBehind ?? false, stem, sprigs }
  })

  const trunk = Array.from({ length: TRUNK_POINTS }, (_, index) => {
    const at = index / (TRUNK_POINTS - 1)
    return { ...middle(at), width: thickness(at) }
  })
  return { total, age, height, potWidth: 58 + 108 * age, trunk, limbs, pads }
}

/**
 * How far the branch of a unit comes down when the unit is finished and its wire goes, in degrees.
 * Null when there is no such branch: the first unit is the crown.
 */
export function settleAngle(units: readonly TreeUnit[], unit: number): number | null {
  const angleOf = (isDone: boolean) => {
    const limb = growTree(units.map((entry, index) => (index === unit ? { ...entry, isDone } : entry))).limbs.find((entry) => entry.unit === unit)
    return limb && (Math.atan2(limb.to.y - limb.from.y, limb.to.x - limb.from.x) * 180) / Math.PI
  }
  const [wired, free] = [angleOf(false), angleOf(true)]
  if (wired === undefined || free === undefined) return null
  // The short way round, also for a branch to the left.
  return ((((wired - free) % 360) + 540) % 360) - 180
}
