import { describe, expect, it } from 'vitest'
import { carsFor, carStarts, lunchParts, trainWidth } from './journey.ts'
import { LINE_LEANS, railPath, railway } from './line.ts'
import { stampLetterSize, stampLook, stampRim } from './stamps.ts'

describe('the train', () => {
  it('gets a car every third level, up to four', () => {
    expect([-2, 0, 1, 2, 3, 6, 9, 40].map(carsFor)).toEqual([1, 1, 1, 1, 2, 3, 4, 4])
  })
  it('is as long as its cars and what joins them', () => {
    expect(trainWidth(1)).toBe(118)
    expect(trainWidth(3)).toBe(368)
    expect(carStarts(3)).toEqual([0, 125, 250])
  })
})

describe('the lunch', () => {
  it('fills up part by part and is only full at the goal', () => {
    expect([-1, 0, 0.19, 0.2, 0.6, 0.99, 1, 3].map(lunchParts)).toEqual([0, 0, 0, 1, 3, 4, 5, 5])
  })
  it('has no gaps for any share of a goal', () => {
    for (let part = 0; part <= 5; part++) expect(lunchParts(part / 5)).toBe(part)
  })
})

describe('the line', () => {
  it('runs straight between stops in one column', () => {
    expect(railPath({ x: 40, y: 0 }, { x: 40, y: 118 })).toBe('M40 0V118')
  })
  it('bends by 45 degrees in the middle', () => {
    expect(railPath({ x: 100, y: 0 }, { x: 20, y: 120 })).toBe('M100 0V20L20 100V120')
    expect(railPath({ x: 20, y: 0 }, { x: 100, y: 120 })).toBe('M20 0V20L100 100V120')
  })
  it('gets steeper instead of going back up when there is no room', () => {
    expect(railPath({ x: 0, y: 0 }, { x: 200, y: 100 })).toBe('M0 0V10L200 90V100')
  })
  it('only has leans that fit a bend', () => {
    LINE_LEANS.forEach((lean, index) => expect(Math.abs(lean - (LINE_LEANS[(index + 1) % LINE_LEANS.length] ?? 0))).toBeLessThan(118 * 0.8))
  })
  it('splits into where the train has been and what is ahead', () => {
    const stop = (y: number, isDone: boolean) => ({ x: 0, y, isDone })
    expect(railway([stop(0, true), stop(10, true), stop(20, false), stop(30, false)])).toEqual({ travelled: 'M0 0V10M0 10V20', ahead: 'M0 20V30' })
    expect(railway([stop(0, true)])).toEqual({ travelled: '', ahead: '' })
    expect(railway([])).toEqual({ travelled: '', ahead: '' })
  })
})

describe('stamps', () => {
  const looks = Array.from({ length: 200 }, (_, index) => stampLook(`place-${index}`))
  it('always looks the same for one place', () => {
    expect(stampLook('place-7')).toEqual(looks[7])
  })
  it('tilts both ways, but only a little', () => {
    const tilts = looks.map((look) => look.tilt)
    expect(Math.min(...tilts)).toBeLessThan(-7)
    expect(Math.max(...tilts)).toBeGreaterThan(7)
    expect(Math.max(...tilts.map(Math.abs))).toBeLessThanOrEqual(9)
  })
  it('uses all nine kinds about equally often', () => {
    const names = looks.map(({ shape, ink }) => `${ink} ${shape}`)
    const counts = [...new Set(names)].map((name) => names.filter((other) => other === name).length)
    expect(counts).toHaveLength(9)
    expect(Math.min(...counts)).toBeGreaterThan(10)
  })
  it('draws the edge of every shape', () => {
    expect(stampRim('circle', 60)).toBe('M-60 0a60 60 0 1 1 120 0a60 60 0 1 1 -120 0Z')
    expect(stampRim('octagon', 60).split('L')).toHaveLength(8)
    expect(stampRim('cog', 60).split('L')).toHaveLength(48)
    expect(stampRim('cog', 100)).toMatch(/^M102 0L/)
    expect(stampRim('cog', 100)).toContain('L67.9 67.9L')
  })
  it('writes long names smaller', () => {
    expect(stampLetterSize('Kyoto')).toBe(15.5)
    expect(stampLetterSize('Fujikawaguchiko')).toBe(10)
    expect(stampLetterSize('')).toBe(15.5)
  })
})
