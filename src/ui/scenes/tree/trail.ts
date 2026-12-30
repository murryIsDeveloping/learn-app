/** The winding path of a unit in this scene. Same places as the lamps, other line. */
import type { Point } from '../../lib/shapes.ts'

export interface TrailPoint extends Point {
  /** The lesson here is finished, so the piece of the path after it is walked. */
  isDone: boolean
}

/** How far each lesson leans from the middle. */
export const BRANCH_LEANS: readonly number[] = [-62, 44, 66, 6, -66, -28, 58]

export const branchCurve = (from: Point, to: Point): string =>
  `M${from.x} ${from.y}C${from.x} ${from.y + 66} ${to.x} ${to.y - 66} ${to.x} ${to.y}`

/** Every piece is a little thinner than the one before, until it is a twig. */
export const branchWidth = (index: number): number => Math.max(11, 19 - index * 1.6)
