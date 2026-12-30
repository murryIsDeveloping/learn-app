import { describe, expect, it } from 'vitest'
import { growTree, padPlace, settleAngle, treeAge, type Tree, type TreeUnit } from './grow.ts'

const PER_UNIT = 5
/** The first `lessons` lessons of a course with units of five. */
const course = (lessons: number): TreeUnit[] =>
  Array.from({ length: Math.ceil(lessons / PER_UNIT) }, (_, unit) => {
    const have = Math.min(PER_UNIT, lessons - unit * PER_UNIT)
    return { sprigs: Array.from({ length: have }, (_, index) => 1 + ((unit + index) % 3)), isDone: have === PER_UNIT }
  })
const sprigsOf = (tree: Tree) => tree.pads.flatMap((pad) => pad.sprigs)
const numbersIn = (value: unknown): number[] =>
  typeof value === 'number' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(numbersIn) : []

describe('growTree', () => {
  it('is a seedling without lessons', () => {
    const tree = growTree([])
    expect(tree).toMatchObject({ total: 0, age: 0, height: 30, potWidth: 58, limbs: [], pads: [] })
    expect(tree.trunk[0]).toMatchObject({ x: 0 })
    expect(tree.trunk.at(-1)?.y).toBe(-30)
  })

  it('has one sprig on top after the first lesson', () => {
    const tree = growTree(course(1))
    expect(tree.total).toBe(1)
    expect(tree.limbs).toEqual([])
    const [sprig] = sprigsOf(tree)
    expect(sprig).toMatchObject({ unit: 0, index: 0, stars: 1 })
    expect(sprig?.y).toBeLessThan(-tree.height)
  })

  it('stays inside its frame after 200 lessons, all of them with real numbers', () => {
    const tree = growTree(course(200))
    expect(tree.total).toBe(200)
    expect(sprigsOf(tree)).toHaveLength(200)
    expect(tree.limbs).toHaveLength(39)
    expect(numbersIn(tree).every(Number.isFinite)).toBe(true)
    for (const { x, y, radius } of sprigsOf(tree)) {
      expect(Math.abs(x) + radius).toBeLessThan(155)
      expect(-y + radius).toBeLessThan(222)
      expect(y).toBeLessThan(0)
    }
  })

  it('grows the same tree from the same lessons', () => {
    expect(growTree(course(43))).toEqual(growTree(course(43)))
  })

  it('never shrinks and never loses a sprig', () => {
    let before = growTree([])
    for (let lessons = 1; lessons <= 200; lessons++) {
      const tree = growTree(course(lessons))
      expect(sprigsOf(tree)).toHaveLength(lessons)
      expect(tree.height).toBeGreaterThan(before.height)
      expect(tree.potWidth).toBeGreaterThan(before.potWidth)
      tree.trunk.forEach((point, index) => expect(point.width).toBeGreaterThanOrEqual(before.trunk[index]?.width ?? 0))
      const old = new Map(sprigsOf(before).map((sprig) => [`${sprig.unit} ${sprig.index}`, sprig]))
      for (const sprig of sprigsOf(tree)) {
        const earlier = old.get(`${sprig.unit} ${sprig.index}`)
        if (!earlier) continue
        expect(sprig.radius).toBeGreaterThanOrEqual(earlier.radius * 0.99)
        // Only the unit that has just been finished moves far: its branch comes down.
        const isBeingShaped = lessons % PER_UNIT === 0 && sprig.unit === lessons / PER_UNIT - 1
        if (!isBeingShaped) expect(Math.hypot(sprig.x - earlier.x, sprig.y - earlier.y)).toBeLessThan(14)
      }
      before = tree
    }
  })

  it('keeps a branch on its side and in front or behind for good', () => {
    const early = growTree(course(45))
    const late = growTree(course(200))
    early.limbs.forEach((limb, index) => {
      const later = late.limbs[index]
      expect(later?.isBehind).toBe(limb.isBehind)
      expect(Math.sign((later?.to.x ?? 0) - (later?.from.x ?? 0))).toBe(Math.sign(limb.to.x - limb.from.x))
    })
    expect(early.limbs.map((limb) => limb.isBehind)).toEqual([false, false, false, false, true, false, false, true])
  })

  it('holds a branch up until its unit is finished, then sets it nearly level', () => {
    const limb = (isDone: boolean) => growTree([{ sprigs: [3, 3, 3, 3, 3], isDone: true }, { sprigs: [3, 3, 3, 3, 3], isDone }]).limbs[0]
    const [wild, set] = [limb(false), limb(true)]
    expect(wild?.isDone).toBe(false)
    expect((wild?.from.y ?? 0) - (wild?.to.y ?? 0)).toBeGreaterThan(20)
    expect(Math.abs((set?.from.y ?? 0) - (set?.to.y ?? 0))).toBeLessThan(15)
  })

  it('makes better sprigs fuller', () => {
    const radius = (stars: number) => sprigsOf(growTree([{ sprigs: [stars], isDone: false }]))[0]?.radius ?? 0
    expect(radius(2)).toBeGreaterThan(radius(1))
    expect(radius(3)).toBeGreaterThan(radius(2))
  })

  it('keeps every branch thick enough to see', () => {
    for (const lessons of [6, 20, 200]) for (const limb of growTree(course(lessons)).limbs) expect(limb.width).toBeGreaterThanOrEqual(5)
  })
})

describe('treeAge', () => {
  it('goes from 0 towards 1, two thirds after 24 lessons or so', () => {
    expect(treeAge(0)).toBe(0)
    expect(treeAge(24)).toBeCloseTo(0.632, 3)
    expect(treeAge(200)).toBeGreaterThan(0.99)
    expect(treeAge(200)).toBeLessThan(1)
  })
})

describe('padPlace', () => {
  const places = [[0, 0], [1, 2]] as const
  it('starts again a little higher when all places are taken', () => {
    expect(padPlace(places, 1)).toEqual([1, 2])
    expect(padPlace(places, 2)).toEqual([0.4, -0.8])
    const [x, y] = padPlace(places, 5)
    expect(x).toBeCloseTo(1.8)
    expect(y).toBeCloseTo(0.4)
  })
})

describe('settleAngle', () => {
  const four: TreeUnit[] = Array.from({ length: 4 }, () => ({ sprigs: [2, 2, 2], isDone: true }))
  it('starts above the final place, on both sides of the trunk', () => {
    // Turning is clockwise, so up is negative on the right and positive on the left.
    const [left, right] = [settleAngle(four, 1), settleAngle(four, 2)]
    expect(left).toBeGreaterThan(5)
    expect(left).toBeLessThan(90)
    expect(right).toBeLessThan(-5)
    expect(right).toBeGreaterThan(-90)
  })
  it('knows no branch for the crown or a unit that is not there', () => {
    expect(settleAngle(four, 0)).toBeNull()
    expect(settleAngle(four, 9)).toBeNull()
  })
})
