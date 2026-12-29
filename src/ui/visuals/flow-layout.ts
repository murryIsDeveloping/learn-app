/**
 * Places the nodes and edges of a flow on a phone-width canvas. Pure, so it can be tested.
 *
 * - A chain becomes one row. Edge labels sit above it, node labels below it.
 * - Anything that branches is stacked in rows, one per distance from the start.
 * - Edges that skip a node, or go back, bend around the others.
 */
import type { VisualOf } from '../../content/index.ts'

import { widestPart } from '../lib/words.tsx'

type Flow = Pick<VisualOf<'flow'>, 'nodes' | 'edges'>

/** Used until the real width is known. */
export const FLOW_WIDTH = 340
export const NODE_RADIUS = 26
const LINE_HEIGHT = 15
const CHARACTER_WIDTH = 7
const NODE_LABEL_HEIGHT = 34
/** Left and right padding of an edge label together. */
const EDGE_PADDING = 4

const LABEL_SIZE = 14
const MIN_LABEL_SIZE = 12

/** A long word gets smaller letters rather than a break in the middle. */
export function labelSize(label: string, width: number): number {
  const wanted = widestPart(label, LABEL_SIZE)
  return wanted <= width ? LABEL_SIZE : Math.max(MIN_LABEL_SIZE, Math.floor((LABEL_SIZE * width * 10) / wanted) / 10)
}

export interface PlacedEdge {
  path: string
  label: { x: number; y: number; width: number } | null
  /** Set when two edges share a gap, so each label can say which way it goes. */
  arrow?: '→' | '←'
}

export interface FlowLayout {
  height: number
  /** `labelShift` and `labelDrop` move a label away from its usual place right below the node. */
  nodes: { x: number; y: number; labelWidth: number; labelShift?: number; labelDrop?: number }[]
  /** Same order as the input. */
  edges: PlacedEdge[]
}

/** Fills lines word by word, as the browser does. */
function linesNeeded(text: string, width: number): number {
  const room = Math.max(1, Math.floor(width / CHARACTER_WIDTH))
  let lines = 1
  let used = 0
  for (const { length } of text.split(/\s+/)) {
    const wanted = used === 0 ? length : used + 1 + length
    if (wanted > room && used > 0) {
      lines++
      used = length
    } else used = wanted
  }
  return lines
}

/** Node positions along a chain, ignoring edge direction, or null when it is not a simple chain. */
export function findChain(count: number, links: readonly (readonly [number, number])[]): number[] | null {
  const neighbours = Array.from({ length: count }, () => new Set<number>())
  for (const [from, to] of links) {
    if (from === to) return null
    neighbours[from]?.add(to)
    neighbours[to]?.add(from)
  }
  const start = neighbours.findIndex((set) => set.size === 1)
  if (start === -1 || neighbours.some((set) => set.size === 0 || set.size > 2)) return null
  const chain = [start]
  while (chain.length < count) {
    const next = [...(neighbours[chain.at(-1) ?? 0] ?? [])].find((index) => !chain.includes(index))
    if (next === undefined) return null
    chain.push(next)
  }
  return chain
}

/** Longest distance from a starting node. Edges that would close a loop are ignored. */
export function rankNodes(count: number, links: readonly (readonly [number, number])[]): number[] {
  const kept: (readonly [number, number])[] = []
  const reaches = (from: number, target: number): boolean =>
    from === target || kept.some(([a, b]) => a === from && reaches(b, target))
  for (const link of links) if (!reaches(link[1], link[0])) kept.push(link)
  const ranks = Array.from({ length: count }, () => 0)
  for (let pass = 0; pass < count; pass++) {
    for (const [from, to] of kept) ranks[to] = Math.max(ranks[to] ?? 0, (ranks[from] ?? 0) + 1)
  }
  return ranks
}

export function layoutFlow(flow: Flow, canvas = FLOW_WIDTH): FlowLayout {
  const indexOf = new Map(flow.nodes.map((node, index) => [node.id, index]))
  const links = flow.edges.map(
    (edge) => [indexOf.get(edge.from) ?? 0, indexOf.get(edge.to) ?? 0] as const,
  )
  const count = flow.nodes.length
  const ranks = rankNodes(count, links)
  const isSingleFile = new Set(ranks).size === count
  const chain =
    findChain(count, links) ??
    (isSingleFile ? ranks.map((_, index) => index).toSorted((a, b) => (ranks[a] ?? 0) - (ranks[b] ?? 0)) : null)

  if (chain && count <= 4) return layoutRow(flow, links, chain, canvas)
  return layoutRanks(flow, links, ranks, canvas)
}

function layoutRow(
  flow: Flow,
  links: readonly (readonly [number, number])[],
  chain: readonly number[],
  canvas: number,
): FlowLayout {
  const pitch = canvas / flow.nodes.length
  const column = flow.nodes.map((_, index) => chain.indexOf(index))
  const isAdjacent = links.map(([from, to]) => Math.abs((column[from] ?? 0) - (column[to] ?? 0)) === 1)
  const slot = (index: number) => {
    const [from, to] = links[index] ?? [0, 0]
    return Math.min(column[from] ?? 0, column[to] ?? 0)
  }
  // Labels that share a gap are stacked, the first edge on top.
  const labelWidth = pitch - 6
  const heights = flow.edges.map((edge) =>
    edge.label ? linesNeeded(`${edge.label} →`, labelWidth - EDGE_PADDING) * LINE_HEIGHT + 4 : 0,
  )
  const below = (index: number) =>
    heights.reduce(
      (sum, height, other) =>
        other > index && isAdjacent[other] && slot(other) === slot(index) ? sum + height : sum,
      0,
    )
  const labelZone = Math.max(
    0,
    ...flow.edges.map((_, index) => (isAdjacent[index] ? below(index) + (heights[index] ?? 0) : 0)),
  )
  const y = labelZone + NODE_RADIUS + 6
  // When a long word does not fit under its node, every second label moves down to make room.
  const isTight = flow.nodes.some((node) => widestPart(node.label, MIN_LABEL_SIZE) > pitch - 6)
  const upperLines = flow.nodes.map((node, index) =>
    (column[index] ?? 0) % 2 === 0 ? linesNeeded(node.label, Math.max(pitch - 6, widestPart(node.label, MIN_LABEL_SIZE))) : 1,
  )
  const drop = isTight ? Math.max(...upperLines) * 16 + 2 : 0
  const nodes = flow.nodes.map((node, index) => {
    const x = pitch * ((column[index] ?? 0) + 0.5)
    const labelWidth = Math.max(pitch - 6, Math.min(widestPart(node.label, MIN_LABEL_SIZE), 2 * pitch - 6))
    const labelX = Math.min(Math.max(x, labelWidth / 2), canvas - labelWidth / 2)
    return { x, y, labelWidth, labelShift: labelX - x, labelDrop: (column[index] ?? 0) % 2 === 1 ? drop : 0 }
  })
  const underside = y + NODE_RADIUS + NODE_LABEL_HEIGHT + drop
  let bends = 0
  const edges = flow.edges.map((edge, index): PlacedEdge => {
    const [from, to] = links[index] ?? [0, 0]
    const [a, b] = [nodes[from], nodes[to]]
    if (!a || !b) return { path: '', label: null }
    if (isAdjacent[index]) {
      const isTwoWay = links.some(([f, t]) => f === to && t === from)
      const direction = b.x > a.x ? 1 : -1
      const shift = isTwoWay ? -7 * direction : 0
      const reach = NODE_RADIUS + 3
      return {
        path: `M${a.x + direction * reach} ${y + shift}L${b.x - direction * (reach + 5)} ${y + shift}`,
        label: edge.label
          ? {
              x: (a.x + b.x) / 2,
              y: labelZone - below(index) - (heights[index] ?? 0) / 2,
              width: labelWidth,
            }
          : null,
        ...(isTwoWay ? { arrow: direction === 1 ? '→' : '←' } : {}),
      }
    }
    const depth = underside + 14 + bends++ * 30
    const inset = b.x > a.x ? 10 : -10
    return {
      path: `M${a.x} ${underside}V${depth - 10}Q${a.x} ${depth} ${a.x + inset} ${depth}H${b.x - inset}Q${b.x} ${depth} ${b.x} ${depth - 10}V${underside + 2}`,
      label: edge.label
        ? { x: (a.x + b.x) / 2, y: depth, width: Math.abs(a.x - b.x) - 24 }
        : null,
    }
  })
  return { height: underside + (bends > 0 ? 14 + bends * 30 : 0), nodes, edges }
}

const RANK_PITCH = NODE_RADIUS * 2 + NODE_LABEL_HEIGHT + 46

function layoutRanks(
  flow: Flow,
  links: readonly (readonly [number, number])[],
  ranks: readonly number[],
  canvas: number,
): FlowLayout {
  const order = [...new Set(ranks)].toSorted((a, b) => a - b)
  const nodes = flow.nodes.map((_, index) => {
    const row = ranks.flatMap((rank, other) => (rank === ranks[index] ? [other] : []))
    const pitch = canvas / row.length
    return {
      x: pitch * (row.indexOf(index) + 0.5),
      y: NODE_RADIUS + 4 + order.indexOf(ranks[index] ?? 0) * RANK_PITCH,
      labelWidth: Math.min(pitch - 6, 150),
    }
  })
  const widest = Math.max(...ranks.map((rank) => ranks.filter((other) => other === rank).length))
  const edges = flow.edges.map((edge, index): PlacedEdge => {
    const [from, to] = links[index] ?? [0, 0]
    const [a, b] = [nodes[from], nodes[to]]
    if (!a || !b) return { path: '', label: null }
    const label = (x: number, y: number, width: number) => (edge.label ? { x, y, width } : null)
    if (b.y - a.y === RANK_PITCH) {
      const startY = a.y + NODE_RADIUS + NODE_LABEL_HEIGHT - 2
      const endY = b.y - NODE_RADIUS - 8
      // Nearer the end that is not shared, where fanned-out labels are furthest apart.
      const isFanOut = links.filter(([f]) => f === from).length > 1
      const along = isFanOut ? 0.68 : 0.42
      return {
        path: `M${a.x} ${startY}L${b.x} ${endY}`,
        label: label(a.x + (b.x - a.x) * along, startY + (endY - startY) * along, (canvas / widest) * (isFanOut ? 0.68 : 1) - 4),
      }
    }
    if (a.y === b.y) {
      const direction = b.x > a.x ? 1 : -1
      const reach = NODE_RADIUS + 3
      return {
        path: `M${a.x + direction * reach} ${a.y}L${b.x - direction * (reach + 5)} ${a.y}`,
        label: label((a.x + b.x) / 2, a.y - 12, Math.abs(a.x - b.x) - 2 * reach),
      }
    }
    const side = canvas - 14
    const turn = b.y > a.y ? 10 : -10
    return {
      path: `M${a.x + NODE_RADIUS + 3} ${a.y}H${side - 10}Q${side} ${a.y} ${side} ${a.y + turn}V${b.y - turn}Q${side} ${b.y} ${side - 10} ${b.y}H${b.x + NODE_RADIUS + 8}`,
      label: label(side - 40, (a.y + b.y) / 2, 90),
    }
  })
  return {
    height: Math.max(...nodes.map((node) => node.y)) + NODE_RADIUS + NODE_LABEL_HEIGHT,
    nodes,
    edges,
  }
}
