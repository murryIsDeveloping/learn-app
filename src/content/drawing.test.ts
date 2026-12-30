import { describe, expect, it } from 'vitest'
import { checkDrawing, checkPins, layoutDrawing, pinnedIds, pointOn, stemAxis, type DrawingMark, type DrawingPart, type DrawingShape } from './drawing.ts'
import { stepSchema } from './schema.ts'

const trunk: DrawingPart = { shape: 'stem', id: 'trunk', from: [50, 70], angle: 0, length: 60, width: [12, 4] }
const drawing = (parts: DrawingPart[], marks: DrawingMark[] = []): DrawingShape => ({ parts, marks })
const problems = (shape: DrawingShape) => checkDrawing(shape).map(({ path, problem }) => `${path.join('.')} ${problem}`)

describe('stems', () => {
  it('go up at 0 degrees and to the right at 90', () => {
    const [up, right] = [0, 90].map((angle) => stemAxis({ angle, length: 20, width: [4, 2] }, { x: 50, y: 50 }).at(-1))
    expect(up).toMatchObject({ x: expect.closeTo(50), y: expect.closeTo(30), width: 2 })
    expect(right).toMatchObject({ x: expect.closeTo(70), y: expect.closeTo(50) })
  })
  it('turn by the whole bend, evenly', () => {
    const axis = stemAxis({ angle: 0, length: 20, width: [4, 2], bend: 90 }, { x: 0, y: 0 })
    expect(axis.at(-1)?.angle).toBeCloseTo(90)
    expect(pointOn(axis, 0.5).angle).toBeCloseTo(45)
    // A quarter of a circle ends as far to the side as it is high.
    expect(axis.at(-1)?.x).toBeCloseTo(-(axis.at(-1)?.y ?? 0))
  })
  it('take several bends one after the other', () => {
    const axis = stemAxis({ angle: 10, length: 20, width: [4, 2], bend: [40, -60] }, { x: 0, y: 0 })
    expect(pointOn(axis, 0.5).angle).toBeCloseTo(50)
    expect(axis.at(-1)?.angle).toBeCloseTo(-10)
  })
})

describe('places', () => {
  it('follow the part they are on', () => {
    const { axes } = layoutDrawing(drawing([trunk, { shape: 'stem', id: 'branch', from: { on: 'trunk', at: 0.5 }, angle: 90, length: 10, width: [2, 1] }]))
    expect(axes.get('branch')?.[0]).toMatchObject({ x: expect.closeTo(50), y: expect.closeTo(40) })
  })
  it('can be on either edge, whichever way the stem runs', () => {
    for (const angle of [0, 180]) {
      const stem: DrawingPart = { shape: 'stem', id: 's', from: [50, 40], angle, length: 20, width: [10, 10] }
      const { marks } = layoutDrawing(drawing([stem], [
        { id: 'l', at: { on: 's', at: 0.5, side: 'left' }, side: 'left' },
        { id: 'r', at: { on: 's', at: 0.5, side: 'right' }, side: 'right' },
      ]))
      expect(marks.map(({ target }) => Math.round(target.x))).toEqual([45, 55])
      expect(marks.map(({ pin }) => Math.round(pin.x))).toEqual([33, 67])
    }
  })
  it('can be on the upper or lower edge of a stem that lies flat', () => {
    for (const angle of [90, 270]) {
      const stem: DrawingPart = { shape: 'stem', id: 's', from: [50, 40], angle, length: 20, width: [10, 10] }
      const { marks } = layoutDrawing(drawing([stem], [
        { id: 'u', at: { on: 's', at: 0.5, side: 'up' }, side: 'up' },
        { id: 'd', at: { on: 's', at: 0.5, side: 'down' }, side: 'down' },
      ]))
      expect(marks.map(({ target }) => Math.round(target.y))).toEqual([35, 45])
    }
  })
  it('put the sign outside a thick stem', () => {
    const { marks } = layoutDrawing(drawing([{ ...trunk, width: [30, 30] } as DrawingPart], [{ id: 'm', at: { on: 'trunk', at: 0.5 }, side: 'left' }]))
    expect(marks[0]?.pin.x).toBeCloseTo(50 - 15 - 12)
  })
})

describe('checkDrawing', () => {
  it('accepts a sound drawing', () => {
    expect(problems(drawing([trunk, { shape: 'box', id: 'pot', at: [50, 70], size: [40, 10] }], [{ id: 'm', at: { on: 'trunk', at: 0.5 }, cut: true }]))).toEqual([])
  })
  it.each<[string, DrawingShape, string]>([
    ['a part that comes later', drawing([{ ...trunk, from: { on: 'root', at: 0 } } as DrawingPart, { ...trunk, id: 'root' }]), 'parts.0.from.on "root" is not a stem or leaf'],
    ['itself', drawing([{ ...trunk, from: { on: 'trunk', at: 0 } } as DrawingPart]), 'parts.0.from.on "trunk" is not'],
    ['something without a line', drawing([{ shape: 'mass', id: 'm', at: [50, 40], size: [10, 10] }, { shape: 'coil', id: 'c', on: 'm', from: 0, to: 1 }]), 'parts.1.on "m" is not'],
    ['a mark on nothing', drawing([trunk], [{ id: 'm', at: { on: 'x', at: 0 } }]), 'marks.0.at.on "x" is not'],
    ['twice the same id', drawing([trunk, trunk]), 'parts.1.id'],
    ['a stem that leaves the canvas', drawing([{ ...trunk, length: 80 } as DrawingPart]), 'parts.0 reaches x 50, y -3'],
    ['a mass over the side', drawing([{ shape: 'mass', id: 'm', at: [8, 40], size: [20, 10] }]), 'parts.0 reaches x -2, y 35'],
    ['a box below the bottom', drawing([{ shape: 'box', id: 'b', at: [50, 75], size: [20, 10] }]), 'parts.0 reaches x 60, y 85'],
    ['an arrow over the side', drawing([{ shape: 'arrow', id: 'a', from: [90, 40], angle: 90, length: 20 }]), 'parts.0 reaches x 110, y 40'],
    ['a cut through the air', drawing([trunk], [{ id: 'm', at: [20, 20], cut: true }]), 'marks.0.cut a cut needs a stem'],
    ['a sign over the side', drawing([trunk], [{ id: 'm', at: [90, 40] }]), 'marks.0 its sign is outside'],
    ['signs on top of each other', drawing([trunk], [{ id: 'm', at: [50, 40] }, { id: 'n', at: [50, 52] }]), 'marks.1 its sign is too close to the one of "m"'],
    ['such signs with another one listed between them', drawing([trunk], [{ id: 'm', at: [50, 40] }, { id: 'x', at: [20, 20] }, { id: 'n', at: [50, 52] }]), 'marks.2 its sign is too close to the one of "m"'],
  ])('refuses %s', (_, shape, expected) => {
    expect(problems(shape)[0]).toContain(expected)
    expect(problems(shape)).toHaveLength(1)
  })
  it('uses the height of the drawing', () => {
    const tall = drawing([{ ...trunk, from: [50, 110], length: 100 } as DrawingPart])
    expect(problems({ ...tall, height: 116 })).toEqual([])
    expect(problems(tall)).toHaveLength(1)
  })
})

describe('checkPins', () => {
  const step = (marks: Partial<DrawingMark>[], more = {}) => ({
    type: 'choice', options: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], ...more,
    visual: { kind: 'drawing', parts: [], marks: marks.map((mark) => ({ at: [50, 40], ...mark })) },
  })
  const found = (value: Parameters<typeof checkPins>[0]) => checkPins(value).map(({ path }) => path.join('.'))

  it('links marks to options and hotspots by id', () => {
    expect(pinnedIds(step([{ id: 'a' }, { id: 'x', label: 'X' }, { id: 'b' }]))).toEqual(['a', 'b'])
    expect(found(step([{ id: 'a' }, { id: 'b' }]))).toEqual([])
    expect(found(step([{ id: 'x', label: 'X' }]))).toEqual([])
  })
  it('refuses a mark that is neither explained nor linked', () => {
    expect(found(step([{ id: 'a' }, { id: 'b' }, { id: 'x' }]))).toEqual(['visual.marks.2'])
    expect(found(step([{ id: 'x' }], { options: undefined }))).toEqual(['visual.marks.0'])
  })
  it('refuses a label on a linked mark, and a tone that gives the answer away', () => {
    expect(found(step([{ id: 'a', label: 'A' }]))).toEqual(['visual.marks.0.label'])
    expect(found(step([{ id: 'a', tone: 'good' }, { id: 'b' }]))).toEqual(['visual.marks.0.tone'])
  })
  it('refuses one single marked option, but allows one hotspot', () => {
    expect(found(step([{ id: 'a' }]))).toEqual(['visual.marks'])
    expect(found(step([{ id: 'a' }], { options: undefined, hotspots: [{ id: 'a', icon: '1' }] }))).toEqual([])
  })
  it('refuses the same icon for two marked hotspots', () => {
    const hotspots = [{ id: 'a', icon: '1' }, { id: 'b', icon: '1' }]
    expect(found(step([{ id: 'a' }, { id: 'b' }], { options: undefined, hotspots }))).toEqual(['hotspots'])
    expect(found(step([{ id: 'a' }], { options: undefined, hotspots }))).toEqual([])
  })
  it('wants labels in simulator results', () => {
    const outcomes = [{}, { visual: step([{ id: 'a' }]).visual }]
    expect(found({ type: 'simulate', outcomes })).toEqual(['outcomes.1.visual.marks.0'])
    // Also when the main drawing has a linked mark with the same id: only that one can be tapped.
    expect(found(step([{ id: 'a' }, { id: 'b' }], { outcomes: [{ visual: step([{ id: 'a' }]).visual }] }))).toEqual(['outcomes.0.visual.marks.0'])
  })
  it('is part of the schema', () => {
    const concept = (marks: unknown[]) => stepSchema.safeParse({
      id: 'x', type: 'concept', title: 'T', body: 'B',
      visual: { kind: 'drawing', alt: 'One plain trunk that gets thinner towards the top.', parts: [{ ...trunk, look: 'wood' }], marks },
    })
    expect(concept([{ id: 'm', at: [50, 40], label: 'Here' }]).success).toBe(true)
    expect(concept([{ id: 'm', at: [50, 40] }]).success).toBe(false)
    expect(concept([{ id: 'm', at: { on: 'nothing', at: 0 }, label: 'Here' }]).success).toBe(false)
  })
})
