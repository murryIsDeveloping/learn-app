/**
 * Where everything in a `drawing` is, and what can be wrong with it. Used by the schema, so that a mark
 * that points at nothing never reaches a learner, and by the renderer.
 *
 * The canvas is 100 wide. x goes right and y goes down. Angles are in degrees: 0 is up, 90 is right.
 */
import { checkUniqueIds, type Problem } from './step-checks.ts'

export const DRAWING_WIDTH = 100
export const DRAWING_HEIGHT = 80

export type Side = 'left' | 'right' | 'up' | 'down'
export type Place = readonly [number, number] | { on: string; at: number; side?: Side | undefined }

/** A line with a direction and a width. Stems and leaves have one, so that other things can sit on them. */
export interface AxisPoint {
  x: number
  y: number
  angle: number
  width: number
}

interface StemShape {
  shape: 'stem'
  id: string
  from: Place
  angle: number
  length: number
  width: readonly [number, number]
  bend?: number | readonly number[] | undefined
}
interface LeafShape {
  shape: 'leaf'
  id: string
  from: Place
  angle: number
  length: number
  width?: number | undefined
}
interface AreaShape {
  shape: 'mass' | 'box'
  id: string
  at: Place
  size: readonly [number, number]
}
interface ArrowShape {
  shape: 'arrow'
  id: string
  from: Place
  angle: number
  length: number
}
interface CoilShape {
  shape: 'coil'
  id: string
  on: string
  from: number
  to: number
}
export type DrawingPart = StemShape | LeafShape | AreaShape | ArrowShape | CoilShape
export interface DrawingMark {
  id: string
  at: Place
  side?: Side | undefined
  cut?: boolean | undefined
  label?: string | undefined
  tone?: string | undefined
}
export interface DrawingShape {
  height?: number | undefined
  parts: readonly DrawingPart[]
  marks?: readonly DrawingMark[] | undefined
}

const radians = (degrees: number) => (degrees * Math.PI) / 180
/** One step in a direction. */
export const towards = (angle: number): { x: number; y: number } => ({ x: Math.sin(radians(angle)), y: -Math.cos(radians(angle)) })
const mix = (from: number, to: number, share: number) => from + (to - from) * share

const SIDES: Record<Side, { x: number; y: number }> = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
}

const PIECES = 24

/** Follows a stem from its start. Each bend is turned evenly over its own share of the length. */
export function stemAxis(stem: Omit<StemShape, 'id' | 'shape' | 'from'>, start: { x: number; y: number }): AxisPoint[] {
  const bends = typeof stem.bend === 'number' ? [stem.bend] : (stem.bend ?? [])
  let { x, y } = start
  let { angle } = stem
  const axis: AxisPoint[] = [{ x, y, angle, width: stem.width[0] }]
  for (let piece = 0; piece < PIECES; piece++) {
    const turn = ((bends[Math.floor((piece / PIECES) * bends.length)] ?? 0) * bends.length) / PIECES
    // Half before and half after the step, or a curve would drift outwards.
    const step = towards(angle + turn / 2)
    angle += turn
    x += (step.x * stem.length) / PIECES
    y += (step.y * stem.length) / PIECES
    axis.push({ x, y, angle, width: mix(stem.width[0], stem.width[1], (piece + 1) / PIECES) })
  }
  return axis
}

export const leafWidth = (leaf: { length: number; width?: number | undefined }): number => leaf.width ?? leaf.length * 0.48

function leafAxis(leaf: LeafShape, start: { x: number; y: number }): AxisPoint[] {
  const step = towards(leaf.angle)
  return Array.from({ length: PIECES + 1 }, (_, piece) => {
    const share = piece / PIECES
    return {
      x: start.x + step.x * leaf.length * share,
      y: start.y + step.y * leaf.length * share,
      angle: leaf.angle,
      width: leafWidth(leaf) * Math.sin(Math.PI * share),
    }
  })
}

export function pointOn(axis: readonly AxisPoint[], share: number): AxisPoint {
  const position = Math.max(0, Math.min(1, share)) * (axis.length - 1)
  const index = Math.min(axis.length - 2, Math.floor(position))
  const [before, after] = [axis[index], axis[index + 1]]
  if (!before || !after) return { x: 0, y: 0, angle: 0, width: 0 }
  const rest = position - index
  return {
    x: mix(before.x, after.x, rest),
    y: mix(before.y, after.y, rest),
    angle: mix(before.angle, after.angle, rest),
    width: mix(before.width, after.width, rest),
  }
}

/** On the edge of a line instead of in its middle: the edge that lies furthest to that side. */
function toEdge(point: AxisPoint, side: Side): AxisPoint {
  const across = towards(point.angle + 90)
  const wanted = SIDES[side]
  const sign = across.x * wanted.x + across.y * wanted.y < 0 ? -1 : 1
  return { ...point, x: point.x + (sign * across.x * point.width) / 2, y: point.y + (sign * across.y * point.width) / 2 }
}

export interface PlacedMark {
  id: string
  /** What it points at. The width is 0 when that is not a line. */
  target: AxisPoint
  /** The middle of the round sign beside it. */
  pin: { x: number; y: number }
}

export interface Layout {
  height: number
  axes: Map<string, AxisPoint[]>
  /** Where each mass and box is, and where each arrow starts. */
  spots: Map<string, AxisPoint>
  marks: PlacedMark[]
  /** Places that name a part that is not there, or not there yet. */
  lost: { path: (string | number)[]; on: string }[]
}

export const PIN_RADIUS = 5
const PIN_DISTANCE = 12

export function layoutDrawing(drawing: DrawingShape): Layout {
  const axes: Layout['axes'] = new Map()
  const spots: Layout['spots'] = new Map()
  const lost: Layout['lost'] = []

  const find = (place: Place, path: (string | number)[]): AxisPoint => {
    if (!('on' in place)) return { x: place[0], y: place[1], angle: 0, width: 0 }
    const axis = axes.get(place.on)
    if (!axis) {
      lost.push({ path: [...path, 'on'], on: place.on })
      return { x: DRAWING_WIDTH / 2, y: DRAWING_HEIGHT / 2, angle: 0, width: 0 }
    }
    const point = pointOn(axis, place.at)
    return place.side ? toEdge(point, place.side) : point
  }

  drawing.parts.forEach((part, index) => {
    const path = ['parts', index]
    if (part.shape === 'stem') axes.set(part.id, stemAxis(part, find(part.from, [...path, 'from'])))
    else if (part.shape === 'leaf') axes.set(part.id, leafAxis(part, find(part.from, [...path, 'from'])))
    else if (part.shape === 'coil') {
      if (!axes.has(part.on)) lost.push({ path: [...path, 'on'], on: part.on })
    } else if (part.shape === 'arrow') spots.set(part.id, { ...find(part.from, [...path, 'from']), angle: part.angle })
    else spots.set(part.id, find(part.at, [...path, 'at']))
  })

  const marks = (drawing.marks ?? []).map((mark, index): PlacedMark => {
    const target = find(mark.at, ['marks', index, 'at'])
    const away = SIDES[mark.side ?? 'right']
    // Counted from the edge, or the sign would lie on a thick trunk.
    const distance = PIN_DISTANCE + (typeof mark.at === 'object' && 'side' in mark.at ? 0 : target.width / 2)
    return { id: mark.id, target, pin: { x: target.x + away.x * distance, y: target.y + away.y * distance } }
  })
  return { height: drawing.height ?? DRAWING_HEIGHT, axes, spots, marks, lost }
}

/** A finger needs about 44px, and the canvas is about 330px wide on a small phone. */
const PIN_SPACE = 13.5
/** Outlines and round ends may touch the edge. */
const EDGE = 1

export function checkDrawing(drawing: DrawingShape): Problem[] {
  const { parts, marks = [] } = drawing
  const layout = layoutDrawing(drawing)
  const { height } = layout
  const problems = [...checkUniqueIds(parts, 'parts'), ...checkUniqueIds(marks, 'marks')]
  for (const { path, on } of layout.lost) {
    problems.push({
      path,
      problem: `${JSON.stringify(on)} is not a stem or leaf that comes before this`,
      fix: 'name a stem or leaf that is higher up in "parts", or give a point such as [50, 40]',
    })
  }
  // Everything else would be measured from a place that is only a guess.
  if (layout.lost.length > 0) return problems

  const isOutside = (x: number, y: number, room: number) => x < room || x > DRAWING_WIDTH - room || y < room || y > height - room
  parts.forEach((part, index) => {
    const spot = layout.spots.get(part.id)
    const corners: { x: number; y: number }[] =
      spot && 'size' in part
        ? part.shape === 'mass'
          ? [{ x: spot.x - part.size[0] / 2, y: spot.y - part.size[1] / 2 }, { x: spot.x + part.size[0] / 2, y: spot.y + part.size[1] / 2 }]
          : [{ x: spot.x - part.size[0] / 2, y: spot.y }, { x: spot.x + part.size[0] / 2, y: spot.y + part.size[1] }]
        : [...(layout.axes.get(part.id) ?? [])]
    if (spot && part.shape === 'arrow') corners.push(spot, { x: spot.x + towards(part.angle).x * part.length, y: spot.y + towards(part.angle).y * part.length })
    const outside = corners.find(({ x, y }) => isOutside(x, y, -EDGE))
    if (!outside) return
    problems.push({
      path: ['parts', index],
      problem: `reaches x ${Math.round(outside.x)}, y ${Math.round(outside.y)}, outside the canvas of ${DRAWING_WIDTH} by ${height}`,
      fix: 'move it, make it smaller, or set a larger "height"',
    })
  })
  marks.forEach((mark, index) => {
    const placed = layout.marks[index]
    if (!placed) return
    if (mark.cut && !('on' in mark.at)) {
      problems.push({ path: ['marks', index, 'cut'], problem: 'a cut needs a stem to go through', fix: 'use "at": { "on": "...", "at": 0.5 }' })
    }
    if (isOutside(placed.pin.x, placed.pin.y, PIN_RADIUS + 0.5)) {
      problems.push({ path: ['marks', index], problem: 'its sign is outside the canvas', fix: 'choose another "side", or move the drawing' })
    }
    const near = layout.marks.slice(0, index).find((other) => Math.hypot(other.pin.x - placed.pin.x, other.pin.y - placed.pin.y) < PIN_SPACE)
    if (near) {
      problems.push({
        path: ['marks', index],
        problem: `its sign is too close to the one of ${JSON.stringify(near.id)}, so a finger would hit both`,
        fix: 'put one of them on the other "side", or draw this part larger',
      })
    }
  })
  return problems
}

interface PinStep {
  type: string
  visual?: { kind: string } | undefined
  hotspots?: readonly { id: string; icon: string }[]
  options?: readonly { id: string }[]
  outcomes?: readonly { visual?: { kind: string } | undefined }[]
}

const marksOf = (visual: { kind: string } | undefined): readonly DrawingMark[] =>
  visual?.kind === 'drawing' ? ((visual as unknown as DrawingShape).marks ?? []) : []

/**
 * The hotspots or options that can be tapped in the drawing of a step: those with a mark that has the
 * same id and no label of its own.
 */
export function pinnedIds(step: PinStep): string[] {
  const ids = new Set((step.hotspots ?? step.options ?? []).map(({ id }) => id))
  return marksOf(step.visual).filter((mark) => mark.label === undefined && ids.has(mark.id)).map((mark) => mark.id)
}

export function checkPins(step: PinStep): Problem[] {
  const problems: Problem[] = []
  const field = step.hotspots ? 'hotspots' : 'options'
  const choices = step.hotspots ?? step.options ?? []
  const pinned = pinnedIds(step)

  const needLabels = (marks: readonly DrawingMark[], path: (string | number)[]) =>
    marks.forEach((mark, index) => {
      if (mark.label !== undefined || (path[0] === 'visual' && pinned.includes(mark.id))) return
      problems.push({
        path: [...path, 'marks', index],
        problem: `the mark ${JSON.stringify(mark.id)} has no label${choices.length > 0 ? ` and is not the id of one of the ${field}` : ''}`,
        fix: choices.length > 0 ? `add a "label", or use the id of the entry in ${field} that it belongs to` : 'add a "label"',
      })
    })
  needLabels(marksOf(step.visual), ['visual'])
  step.outcomes?.forEach((outcome, index) => needLabels(marksOf(outcome.visual), ['outcomes', index, 'visual']))

  marksOf(step.visual).forEach((mark, index) => {
    if (mark.label !== undefined && choices.some(({ id }) => id === mark.id)) {
      problems.push({
        path: ['visual', 'marks', index, 'label'],
        problem: `${JSON.stringify(mark.id)} is also one of the ${field}, which has its own text`,
        fix: 'remove this label to make the mark tappable, or change its id',
      })
    }
    if (mark.tone !== undefined && step.options && pinned.includes(mark.id)) {
      problems.push({ path: ['visual', 'marks', index, 'tone'], problem: 'gives the answer away', fix: 'remove "tone"' })
    }
  })
  if (step.options && pinned.length === 1) {
    problems.push({
      path: ['visual', 'marks'],
      problem: 'only one of the options is marked in the drawing, so it stands out',
      fix: 'mark at least one more',
    })
  }
  const icons = (step.hotspots ?? []).filter(({ id }) => pinned.includes(id)).map(({ icon }) => icon)
  if (new Set(icons).size < icons.length) {
    problems.push({ path: ['hotspots'], problem: 'two marked hotspots have the same icon', fix: 'give each its own, the icon is its sign in the drawing' })
  }
  return problems
}
