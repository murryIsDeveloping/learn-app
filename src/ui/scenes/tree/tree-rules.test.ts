import { describe, expect, it } from 'vitest'
import { describeTree } from './describe.ts'
import { noise } from '../../lib/noise.ts'
import { isResting } from '../rest.ts'
import { isThirsty, thirstFor, treeProgress, type PlayedUnit } from './progress.ts'
import { hemisphereFor, seasonFor } from './season.ts'
import { disc, leaf, sprigPath, taper } from '../../lib/shapes.ts'
import { choose, defaultDisplay, isOut, newOnShelf, SHELF } from './shelf.ts'
import { branchCurve, branchWidth } from './trail.ts'

const played = (isDone: boolean, ...lessons: [stars: number, finishedAt: number][]): PlayedUnit => ({
  isDone,
  lessons: lessons.map(([stars, finishedAt]) => ({ stars, finishedAt })),
})

describe('treeProgress', () => {
  it('is empty before the first lesson', () => {
    expect(treeProgress([])).toEqual({ units: [], newest: null })
    expect(treeProgress([played(false)])).toEqual({ units: [], newest: null })
  })

  it('orders units and lessons by when they were finished, not by the path', () => {
    expect(treeProgress([played(false, [1, 50]), played(false), played(true, [3, 40], [2, 10])])).toEqual({
      units: [{ sprigs: [2, 3], isDone: true }, { sprigs: [1], isDone: false }],
      newest: { unit: 1, index: 0 },
    })
  })

  it('never moves old sprigs when two units are played in turn', () => {
    const turns = Array.from({ length: 12 }, (_, turn) => ({ unit: turn % 2, lesson: [1 + (turn % 3), turn * 10] as [number, number] }))
    let before = treeProgress([])
    for (let done = 1; done <= turns.length; done++) {
      const lessonsOf = (unit: number) => turns.slice(0, done).filter((turn) => turn.unit === unit).map((turn) => turn.lesson)
      // The unit that was started second comes first on the path.
      const now = treeProgress([played(false, ...lessonsOf(1)), played(false, ...lessonsOf(0))])
      before.units.forEach((unit, index) => expect(now.units[index]?.sprigs.slice(0, unit.sprigs.length)).toEqual(unit.sprigs))
      expect(now.newest).toEqual({ unit: (done - 1) % 2, index: Math.ceil(done / 2) - 1 })
      before = now
    }
  })

  it('does not change what it is given', () => {
    const units = [played(false, [1, 50], [2, 20]), played(false, [3, 10])]
    const copy = structuredClone(units)
    treeProgress(units)
    expect(units).toEqual(copy)
  })
})

describe('thirst and rest', () => {
  it('dries with the reviews that are due', () => {
    expect([-1, 0, 4, 10, 30].map(thirstFor)).toEqual([0, 0, 0.4, 1, 1])
    expect(isThirsty(0.4)).toBe(false)
    expect(isThirsty(0.5)).toBe(true)
  })
  it('rests only after a full week', () => {
    expect(isResting(7)).toBe(false)
    expect(isResting(8)).toBe(true)
  })
})

describe('seasons', () => {
  const YEAR = Array.from({ length: 12 }, (_, month) => `2026-${String(month + 1).padStart(2, '0')}-15`)
  it('follows the months, and is the other way round in the south', () => {
    const letters = (hemisphere: 'north' | 'south') => YEAR.map((day) => seasonFor(day, hemisphere).slice(0, 2)).join(' ')
    expect(letters('north')).toBe('wi wi sp sp sp su su su au au au wi')
    expect(letters('south')).toBe('su su au au au wi wi wi sp sp sp su')
  })
  it('guesses the hemisphere from the time zone', () => {
    for (const zone of ['Australia/Hobart', 'Pacific/Auckland', 'America/Argentina/Ushuaia', 'Africa/Johannesburg', 'America/Sao_Paulo']) expect(hemisphereFor(zone)).toBe('south')
    for (const zone of ['Europe/London', 'Asia/Tokyo', 'America/New_York', 'UTC', 'Nowhere/Known', '']) expect(hemisphereFor(zone)).toBe('north')
  })
  it('only lists zones that exist', () => {
    // A typing mistake would silently give the wrong season.
    for (const zone of ['Africa/Nairobi', 'Indian/Reunion', 'Pacific/Galapagos']) {
      expect(() => new Intl.DateTimeFormat('en', { timeZone: zone })).not.toThrow()
      expect(hemisphereFor(zone)).toBe('south')
    }
  })
})

describe('the shelf', () => {
  const item = (id: string) => SHELF.find((each) => each.id === id) ?? expect.fail(id)
  it('has the best of everything out until the learner chooses', () => {
    expect(defaultDisplay(1)).toEqual({ pot: 'clay', stand: null, moss: false, stone: false })
    expect(defaultDisplay(5)).toEqual({ pot: 'cobalt', stand: 'slab', moss: true, stone: false })
    expect(defaultDisplay(50)).toEqual({ pot: 'celadon', stand: 'table', moss: true, stone: true })
  })
  it('swaps pots, but the tree always keeps one', () => {
    const display = defaultDisplay(2)
    expect(choose(item('clay'), display).pot).toBe('clay')
    expect(choose(item('tray'), display)).toEqual(display)
  })
  it('puts other things out and away again', () => {
    const display = defaultDisplay(1)
    for (const id of ['moss', 'stone', 'slab']) {
      const out = choose(item(id), display)
      expect(isOut(item(id), out)).toBe(true)
      expect(choose(item(id), out)).toEqual(display)
    }
    expect(choose(item('table'), { ...display, stand: 'slab' }).stand).toBe('table')
  })
  it('tells what a level brought', () => {
    expect(newOnShelf(1, 1)).toEqual([])
    expect(newOnShelf(2, 4).map(({ id }) => id)).toEqual(['moss', 'cobalt'])
  })
})

describe('describeTree', () => {
  const units = [{ sprigs: [1, 2], isDone: true }, { sprigs: [3], isDone: false }]
  it('says what the picture shows', () => {
    expect(describeTree({ units: [], season: 'winter', thirst: 1 })).toBe('Your tree: a seedling with its first two leaves.')
    expect(describeTree({ units, season: 'summer' })).toBe('Your tree in summer: 3 sprigs, 1 unit shaped.')
    expect(describeTree({ units: units.slice(1), season: 'winter', thirst: 0.9 })).toBe('Your tree in winter: 1 sprig, 0 units shaped. Most sprigs are buds until spring. The soil is dry.')
    expect(describeTree({ units, season: 'spring', thirst: 0.9, isResting: true })).toBe('Your tree in spring: 3 sprigs, 1 unit shaped. It is resting.')
  })
})

describe('shapes', () => {
  it('draws a disc from its left edge, there and back', () => {
    expect(disc(10, 5, 4)).toBe('M6 5a4 4 0 1 1 8 0a4 4 0 1 1 -8 0Z')
  })
  it('draws a leaf in the direction it is told', () => {
    expect(leaf(0, 0, 0, 10, 4)).toBe('M0 0Q4.5 -4 10 0Q4.5 4 0 0Z')
    expect(leaf(1, 1, Math.PI / 2, 10, 4)).toMatch(/ 1 11Q/)
  })
  it('gives sprigs with more stars more tips', () => {
    const tips = (stars: number) => sprigPath(10, stars, 0).split('Q').length
    expect(tips(3)).toBe(tips(1) + 4)
    expect(sprigPath(10, 3, 0)).not.toBe(sprigPath(10, 3, 1))
  })
  it('makes a line as wide as it is told at both ends', () => {
    expect(taper([{ x: 0, y: 0 }, { x: 0, y: -10 }], [6, 2])).toBe('M3 0L1 -10L-1 -10L-3 0Z')
  })
  it('stands level on the ground, even when it leans', () => {
    expect(taper([{ x: 0, y: 0 }, { x: 10, y: -10 }], [6, 2], true)).toMatch(/^M3 0L.*L-3 0Z$/)
  })
  it('has noise from 0 to 1 that depends on every part', () => {
    const values = Array.from({ length: 400 }, (_, index) => noise('a', index))
    expect(Math.min(...values)).toBeLessThan(0.05)
    expect(Math.max(...values)).toBeGreaterThan(0.95)
    expect(values.every((value) => value >= 0 && value <= 1)).toBe(true)
    expect(noise('a', 1)).toBe(noise('a', 1))
    expect(noise('a', 12)).not.toBe(noise('a', 1, 2))
  })
})

describe('the branch of a unit', () => {
  it('gets thinner, down to a twig', () => {
    expect([0, 1, 5, 40].map(branchWidth)).toEqual([19, 17.4, 11, 11])
  })
  it('leaves and arrives upright', () => {
    expect(branchCurve({ x: 10, y: 0 }, { x: 50, y: 118 })).toBe('M10 0C10 66 50 52 50 118')
  })
})
