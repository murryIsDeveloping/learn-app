/** Turns the parts of a drawing into SVG paths. */
import { pointOn, towards, type AxisPoint } from '../../content/drawing.ts'
import { noise } from '../lib/noise.ts'
import { disc, round, taper } from '../lib/shapes.ts'

const at = (x: number, y: number) => `${round(x)} ${round(y)}`

export const stemPath = (axis: readonly AxisPoint[]): string => taper(axis, axis.map((point) => point.width))

/** A darker strip along the right side of a stem. */
export function stemShade(axis: readonly AxisPoint[]): string {
  const strip = axis.map((point) => {
    const across = towards(point.angle + 90)
    const sign = across.x < 0 ? -1 : 1
    const away = sign * point.width * 0.26
    return { x: point.x + across.x * away, y: point.y + across.y * away }
  })
  return taper(strip, axis.map((point) => point.width * 0.48))
}

/** A leaf along the x axis, from 0 to its length. */
export function leafPath(length: number, width: number): string {
  const half = width / 2
  return `M0 0C${at(length * 0.12, -half * 1.25)} ${at(length * 0.62, -half * 1.25)} ${at(length, 0)}C${at(length * 0.62, half * 1.25)} ${at(length * 0.12, half * 1.25)} 0 0Z`
}

const TOOTH = 2.6
/** The same leaf with teeth that point at the tip. From `start` on, which is a share of its length. */
export function toothedLeafPath(length: number, width: number, start: number): string {
  const steps = Math.max(8, Math.round(length / TOOTH))
  const side = (sign: number) =>
    Array.from({ length: steps }, (_, index) => {
      const t = (index + 1) / steps
      const x = length * (3 * (1 - t) ** 2 * t * 0.12 + 3 * (1 - t) * t ** 2 * 0.62 + t ** 3)
      const y = 3 * (1 - t) * t * (width / 2) * 1.25
      // Out to a point, and straight back in to where the next tooth starts.
      return x / length < start || t === 1 ? at(x, sign * y) : `${at(x + TOOTH * 0.35, sign * (y + width * 0.05))}L${at(x, sign * (y - width * 0.02))}`
    })
  return `M0 0L${side(-1).join('L')}Z M0 0L${side(1).join('L')}Z`
}

/** An arrow along the x axis. */
export const arrowPath = (length: number): string => `M0 0H${round(length - 1)}M${at(length - 4.5, -3.5)}L${at(length, 0)}L${at(length - 4.5, 3.5)}`

const VEINS = 5
export function leafVeins(length: number, width: number): string {
  let path = `M0 0H${round(length * 0.96)}`
  for (let vein = 0; vein < VEINS; vein++) {
    const x = length * (0.14 + 0.15 * vein)
    const reach = width * 0.42 * Math.sin(Math.PI * Math.min(0.92, x / length + 0.14))
    for (const side of [-1, 1]) path += `M${at(x, 0)}L${at(x + length * 0.13, side * reach)}`
  }
  return path
}

/** Small round patches inside a leaf, always in the same places. */
export function leafSpots(length: number, width: number): string {
  return Array.from({ length: 13 }, (_, index) => {
    const x = length * (0.12 + 0.74 * noise('spot-x', index))
    const y = (noise('spot-y', index) - 0.5) * width * 0.8 * Math.sin((Math.PI * x) / length)
    return disc(x, y, width * (0.035 + 0.045 * noise('spot-r', index)))
  }).join('')
}

/** A round mass with bumps along its edge, like the outline of a bush. */
export function bushPath(x: number, y: number, width: number, height: number): string {
  const bumps = Math.max(7, Math.round((Math.PI * (width + height)) / 2 / 6.5))
  const point = (index: number) => {
    const angle = (index / bumps) * Math.PI * 2
    return { x: x + Math.cos(angle) * width * 0.45, y: y + Math.sin(angle) * height * 0.45 }
  }
  let path = `M${at(point(0).x, point(0).y)}`
  for (let index = 1; index <= bumps; index++) {
    const [from, to] = [point(index - 1), point(index)]
    const radius = Math.hypot(to.x - from.x, to.y - from.y) * 0.56
    path += `A${round(radius)} ${round(radius)} 0 0 1 ${at(to.x, to.y)}`
  }
  return `${path}Z`
}

export const ovalPath = (x: number, y: number, width: number, height: number): string =>
  `M${at(x - width / 2, y)}a${round(width / 2)} ${round(height / 2)} 0 1 1 ${round(width)} 0a${round(width / 2)} ${round(height / 2)} 0 1 1 ${round(-width)} 0Z`

export const boxPath = (x: number, y: number, width: number, height: number, foot: number): string =>
  `M${at(x - width / 2, y)}H${round(x + width / 2)}L${at(x + (width * foot) / 2, y + height)}H${round(x - (width * foot) / 2)}Z`

/** Grains in a box of soil. */
export function grains(x: number, y: number, width: number, height: number): string {
  const count = Math.min(60, Math.round((width * height) / 34))
  return Array.from({ length: count }, (_, index) =>
    disc(x + (noise('grain-x', index) - 0.5) * width * 0.9, y + height * (0.08 + 0.84 * noise('grain-y', index)), 0.5 + 0.6 * noise('grain-r', index)),
  ).join('')
}

const lengthOf = (axis: readonly AxisPoint[]) =>
  axis.slice(1).reduce((sum, point, index) => sum + Math.hypot(point.x - (axis[index]?.x ?? 0), point.y - (axis[index]?.y ?? 0)), 0)

const MOST_TURNS = 40

/**
 * The half of each turn that can be seen. The space between the turns follows from the angle, as it does
 * with real wire: nearly across the stem, they lie close together.
 */
export function coilPath(axis: readonly AxisPoint[], from: number, to: number, angle: number): string {
  const total = lengthOf(axis)
  if (total === 0) return ''
  const slope = Math.tan((angle * Math.PI) / 180)
  let path = ''
  let share = Math.min(from, to)
  const end = Math.max(from, to)
  for (let turn = 0; turn < MOST_TURNS; turn++) {
    // Out over both edges a little, so that the wire goes round and not only over.
    const width = pointOn(axis, share).width + 1.2
    const forward = width / slope / total
    if (share + forward > end + 0.001) break
    const [low, high] = [pointOn(axis, share), pointOn(axis, share + forward)]
    const [a, b] = [towards(low.angle - 90), towards(high.angle + 90)]
    path += `M${at(low.x + (a.x * width) / 2, low.y + (a.y * width) / 2)}L${at(high.x + (b.x * width) / 2, high.y + (b.y * width) / 2)}`
    share += forward * 2
  }
  return path
}

/** Straight through the stem and a little further on both sides. */
export function cutLine(target: AxisPoint, slant: number): { from: { x: number; y: number }; to: { x: number; y: number } } {
  const across = towards(target.angle + 90 + slant)
  const reach = target.width / 2 / Math.cos((slant * Math.PI) / 180) + 4
  return {
    from: { x: target.x - across.x * reach, y: target.y - across.y * reach },
    to: { x: target.x + across.x * reach, y: target.y + across.y * reach },
  }
}
