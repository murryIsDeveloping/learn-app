// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import type { VisualOf } from '../../content/index.ts'
import { all, render } from '../test-tools.tsx'
import { arrowAt, describeFlow } from './FlowVisual.tsx'
import { findChain, FLOW_WIDTH, labelSize, layoutFlow, NODE_RADIUS, rankNodes } from './flow-layout.ts'
import { VisualView } from './index.tsx'

afterEach(() => {
  document.body.innerHTML = ''
})

const flow = (count: number, links: [number, number][]): VisualOf<'flow'> => ({
  kind: 'flow',
  nodes: Array.from({ length: count }, (_, i) => ({ id: `n${i}`, label: `Node ${i}`, icon: '🙂' })),
  edges: links.map(([from, to]) => ({ from: `n${from}`, to: `n${to}`, label: 'label' })),
})

describe('flow layout', () => {
  it('finds chains whatever way the arrows point', () => {
    expect(findChain(3, [[0, 1], [2, 1]])).toEqual([0, 1, 2])
    expect(findChain(3, [[2, 0], [0, 1]])).toEqual([1, 0, 2])
    expect(findChain(3, [[0, 1], [1, 0], [0, 2]])).toEqual([1, 0, 2])
    expect(findChain(4, [[0, 1], [0, 2], [0, 3]])).toBeNull()
    expect(findChain(3, [[0, 1]])).toBeNull()
    expect(findChain(3, [[0, 1], [1, 2], [2, 0]])).toBeNull()
  })
  it('ranks by longest distance and ignores the edge that closes a loop', () => {
    expect(rankNodes(4, [[0, 1], [0, 2], [2, 3], [1, 3]])).toEqual([0, 1, 1, 2])
    expect(rankNodes(3, [[0, 2], [2, 1], [1, 0]])).toEqual([0, 2, 1])
  })
  it.each<[string, number, [number, number][]]>([
    ['pair', 2, [[0, 1]]], ['chain', 4, [[0, 1], [1, 2], [2, 3]]], ['two-way', 3, [[0, 1], [1, 0], [1, 2]]],
    ['loop', 3, [[0, 2], [2, 1], [1, 0]]], ['fan', 4, [[0, 1], [0, 2], [0, 3]]], ['long chain', 5, [[0, 1], [1, 2], [2, 3], [3, 4]]],
    ['fan with a way back', 5, [[0, 1], [1, 2], [1, 3], [3, 4], [4, 0]]],
  ])('keeps a %s inside the canvas without overlaps', (_, count, links) => {
    const { nodes, edges, height } = layoutFlow(flow(count, links))
    for (const [i, a] of nodes.entries()) {
      expect(a.x).toBeGreaterThanOrEqual(NODE_RADIUS)
      expect(a.x).toBeLessThanOrEqual(FLOW_WIDTH - NODE_RADIUS)
      expect(a.y + NODE_RADIUS).toBeLessThan(height)
      for (const b of nodes.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(NODE_RADIUS * 2)
    }
    for (const edge of edges) {
      expect(edge.path).toMatch(/^M/)
      expect(edge.path).not.toMatch(/NaN|undefined/)
      expect(edge.label!.y).toBeGreaterThan(0)
      expect(edge.label!.y).toBeLessThan(height)
    }
  })
  it('says which way each label of a two-way pair goes', () => {
    expect(layoutFlow(flow(2, [[0, 1], [1, 0]])).edges.map((edge) => edge.arrow)).toEqual(['→', '←'])
    expect(layoutFlow(flow(2, [[0, 1]])).edges[0]?.arrow).toBeUndefined()
  })
  it('points the arrow along the last piece of the path', () => {
    expect(arrowAt('M0 0L10 0')).toBe('translate(10 0) rotate(0.0)')
    expect(arrowAt('M0 50V60Q0 70 10 70H90Q100 70 100 60V40')).toBe('translate(100 40) rotate(-90.0)')
  })
})

it('describes a flow in words, with its tones', () => {
  const visual = flow(2, [[0, 1]])
  visual.edges[0]!.tone = 'bad'
  expect(describeFlow(visual)).toBe('Node 0 to Node 1: label (bad)')
})

it('scales percentages to 100 and other units to the largest value', () => {
  const widths = (unit: string) => {
    document.body.innerHTML = ''
    render(<VisualView visual={{ kind: 'bars', unit, items: [{ label: 'a', value: 40 }, { label: 'b', value: 80 }, { label: 'c', value: 0 }] }} />)
    return all('.bars-track span').map((bar) => bar.style.width)
  }
  expect(widths('%')).toEqual(['40%', '80%', '0%'])
  expect(widths('days')).toEqual(['50%', '100%', '0%'])
})

describe('long words', () => {
  const row = (labels: string[]) => ({
    nodes: labels.map((label, index) => ({ id: `n${index}`, label, icon: '🔦' })),
    edges: labels.slice(1).map((_, index) => ({ from: `n${index}`, to: `n${index + 1}` })),
  })
  it('get smaller letters, but never tiny ones', () => {
    expect(labelSize('Phone', 80)).toBe(14)
    expect(labelSize('Contractors', 80)).toBeLessThan(14)
    expect(labelSize('Contractors', 80)).toBeGreaterThanOrEqual(12)
    expect(labelSize('Confidentiality', 60)).toBe(12)
    // Names may break after a dot, so only their longest piece counts.
    expect(labelSize('playlist.internal', 80)).toBe(14)
  })
  it('move every second label down when they do not fit side by side', () => {
    const short = layoutFlow(row(['You', 'App', 'Server', 'Data']), 288)
    expect(short.nodes.map((node) => node.labelDrop)).toEqual([0, 0, 0, 0])
    const long = layoutFlow(row(['Authentication', 'Authorisation', 'Server', 'Confidentiality']), 288)
    expect(long.height).toBeGreaterThan(short.height)
    expect(long.nodes.map((node) => node.labelDrop! > 0)).toEqual([false, true, false, true])
    for (const { x, labelWidth, labelShift = 0 } of long.nodes) {
      expect(x + labelShift - labelWidth / 2).toBeGreaterThanOrEqual(0)
      expect(x + labelShift + labelWidth / 2).toBeLessThanOrEqual(288)
    }
    expect(long.nodes[3]!.labelWidth).toBeGreaterThan(15 * 6)
  })
})
