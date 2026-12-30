/** How a stamp looks. It follows from the id of the place alone, so it is never saved and never changes. */
import { noise } from '../../lib/noise.ts'
import { disc, round } from '../../lib/shapes.ts'

export type StampShape = 'circle' | 'octagon' | 'cog'
const STAMP_INKS = ['red', 'blue', 'green'] as const
export type StampInk = (typeof STAMP_INKS)[number]

const SHAPES: readonly StampShape[] = ['circle', 'octagon', 'cog']
/** Nobody stamps perfectly straight. */
const MAX_TILT = 9

export interface StampLook {
  shape: StampShape
  ink: StampInk
  /** In degrees. */
  tilt: number
}

const pick = <T,>(from: readonly T[], what: string, id: string): T | undefined => from[Math.floor(noise(what, id) * from.length)]

export function stampLook(id: string): StampLook {
  return {
    shape: pick(SHAPES, 'shape', id) ?? 'circle',
    ink: pick(STAMP_INKS, 'ink', id) ?? 'red',
    tilt: round((noise('tilt', id) - 0.5) * 2 * MAX_TILT),
  }
}

function around(points: number, radiusAt: (index: number) => number, start = 0): string {
  const corners = Array.from({ length: points }, (_, index) => {
    const angle = start + (index / points) * Math.PI * 2
    return `${round(Math.cos(angle) * radiusAt(index))} ${round(Math.sin(angle) * radiusAt(index))}`
  })
  return `M${corners.join('L')}Z`
}

/** The edge of a stamp around 0, 0. */
export function stampRim(shape: StampShape, radius: number): string {
  if (shape === 'circle') return disc(0, 0, radius)
  if (shape === 'octagon') return around(8, () => radius * 1.05, Math.PI / 8)
  return around(48, (index) => radius * (index % 4 < 2 ? 1.02 : 0.96))
}

/** Long names get smaller letters, so that they stay on the arc. */
export const stampLetterSize = (place: string): number => round(Math.min(15.5, 150 / Math.max(1, place.length)))
