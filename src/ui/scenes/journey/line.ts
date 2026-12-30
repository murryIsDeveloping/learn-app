/** The path of a unit as a railway line: straight pieces and 45 degree bends, like a network map. */
import type { Point } from '../../lib/shapes.ts'

/** How far each stop leans from the middle. Neighbours stay close enough for a bend of 45 degrees. */
export const LINE_LEANS: readonly number[] = [-44, 36, 36, -44, -44, 36]

export interface Stop extends Point {
  /** The lesson here is finished, so the train has left it. */
  isDone: boolean
}

/** Straight down, over to the side, and straight down again. Steeper when 45 degrees do not fit. */
export function railPath(from: Point, to: Point): string {
  const across = Math.abs(to.x - from.x)
  const down = to.y - from.y
  if (across === 0) return `M${from.x} ${from.y}V${to.y}`
  const straight = Math.max(down * 0.1, (down - across) / 2)
  return `M${from.x} ${from.y}V${from.y + straight}L${to.x} ${to.y - straight}V${to.y}`
}

/** The whole line in two parts: where the train has been, and what is ahead. */
export function railway(stops: readonly Stop[]): { travelled: string; ahead: string } {
  const parts = { travelled: '', ahead: '' }
  stops.slice(1).forEach((to, index) => {
    const from = stops[index]
    if (from) parts[from.isDone ? 'travelled' : 'ahead'] += railPath(from, to)
  })
  return parts
}
