/** Builders of SVG paths. Points are in the units of the drawing they are for. */
import { noise } from './noise.ts'

export interface Point {
  x: number
  y: number
}

/** One decimal is finer than any screen shows, and keeps the paths short. */
export const round = (value: number): number => Math.round(value * 10) / 10

export const mix = (from: number, to: number, share: number): number => from + (to - from) * share

export function disc(x: number, y: number, radius: number): string {
  const r = round(radius)
  return `M${round(x - radius)} ${round(y)}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z`
}

/** A pointed leaf that starts at a point and grows in the direction of `angle`, in radians. */
export function leaf(x: number, y: number, angle: number, length: number, width: number): string {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  const at = (along: number, across: number) =>
    `${round(x + cos * along - sin * across)} ${round(y + sin * along + cos * across)}`
  return `M${at(0, 0)}Q${at(length * 0.45, -width)} ${at(length, 0)}Q${at(length * 0.45, width)} ${at(0, 0)}Z`
}

/** How many different outlines a sprig can have. Enough to look grown, few enough to share. */
export const SPRIG_VARIANTS = 6

/** The outline of a sprig: a round heart with leaf tips all around it. More stars, more tips. */
export function sprigPath(radius: number, stars: number, variant: number, x = 0, y = 0): string {
  const tips = 7 + stars
  const turn = noise('turn', variant) * Math.PI * 2
  let path = disc(x, y, radius * 0.82)
  for (let tip = 0; tip < tips; tip++) {
    const angle = turn + (tip / tips) * Math.PI * 2 + (noise('angle', variant, tip) - 0.5) * 0.3
    const length = radius * (0.66 + 0.16 * noise('length', variant, tip))
    path += leaf(x + Math.cos(angle) * radius * 0.5, y + Math.sin(angle) * radius * 0.5, angle, length, radius * 0.42)
  }
  return path
}

/** The light leaves on top of a sprig. */
export function sprigShine(radius: number, variant: number, x = 0, y = 0): string {
  return [-2.6, -1.8, -1, 0.1]
    .map((angle, index) =>
      leaf(x + Math.cos(angle) * radius * 0.22, y + Math.sin(angle) * radius * 0.22, angle + (noise('shine', variant, index) - 0.5) * 0.6, radius * 0.58, radius * 0.16),
    )
    .join('')
}

/** Points on a curve that bends towards `bow`. */
export const onCurve = (from: Point, bow: Point, to: Point, share: number): Point => ({
  x: (1 - share) ** 2 * from.x + 2 * share * (1 - share) * bow.x + share ** 2 * to.x,
  y: (1 - share) ** 2 * from.y + 2 * share * (1 - share) * bow.y + share ** 2 * to.y,
})

/**
 * A line that changes its width, as a closed shape. `isStanding` keeps the first end level, or the foot
 * of a leaning trunk would point into the air.
 */
export function taper(points: readonly Point[], widths: readonly number[], isStanding = false): string {
  const left: string[] = []
  const right: string[] = []
  points.forEach((point, index) => {
    const before = points[Math.max(0, index - 1)] ?? point
    const after = points[Math.min(points.length - 1, index + 1)] ?? point
    const length = Math.hypot(after.x - before.x, after.y - before.y) || 1
    let across = { x: -(after.y - before.y) / length, y: (after.x - before.x) / length }
    if (isStanding) {
      const y = across.y * Math.min(1, index / 7)
      across = { x: Math.sqrt(1 - y * y), y }
    }
    const half = (widths[index] ?? 0) / 2
    left.push(`${round(point.x + across.x * half)} ${round(point.y + across.y * half)}`)
    right.unshift(`${round(point.x - across.x * half)} ${round(point.y - across.y * half)}`)
  })
  return `M${left.join('L')}L${right.join('L')}Z`
}
