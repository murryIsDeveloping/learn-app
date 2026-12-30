// @vitest-environment happy-dom
import { act } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { stemAxis } from '../../content/drawing.ts'
import { stepSchema, type Step } from '../../content/schema.ts'
import { all, button, click, playStep, render } from '../test-tools.tsx'
import { coilPath, cutLine, grains, leafPath, toothedLeafPath } from './drawing-paths.ts'
import { VisualView } from './index.tsx'

afterEach(() => {
  document.body.innerHTML = ''
})

const alt = 'A trunk with two cuts through it, one high and one low.'
const trunk = { shape: 'stem', id: 'trunk', from: [50, 78], angle: 0, length: 70, width: [12, 8], look: 'wood' }
const marks = [
  { id: 'high', at: { on: 'trunk', at: 0.8 }, cut: true },
  { id: 'low', at: { on: 'trunk', at: 0.2 }, cut: true },
]
const visual = { kind: 'drawing', alt, parts: [trunk], marks }
const choice = stepSchema.parse({
  id: 's', type: 'choice', prompt: 'Where?', explanation: 'Because', visual,
  options: [{ id: 'nowhere', text: 'Nowhere', correct: false }, { id: 'high', text: 'Up there', correct: false }, { id: 'low', text: 'Down here', correct: true }],
})
const pins = () => all('.mark')
const signs = () => pins().map((pin) => pin.querySelector('text')?.textContent)
const tapPin = (index: number) => act(() => { pins()[index]?.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
const letterOf = (text: string) => all('.option').find((option) => option.textContent?.includes(text))?.querySelector('.option-letter')?.textContent

describe('a drawing', () => {
  const show = (more: object) => {
    const step = stepSchema.parse({ id: 'c', type: 'concept', title: 'T', body: 'B', visual: { ...visual, ...more } }) as Extract<Step, { type: 'concept' }>
    if (step.visual) render(<VisualView visual={step.visual} />)
  }
  it('says what can be seen and lists its labels', () => {
    show({ marks: marks.map((mark) => ({ ...mark, label: `The ${mark.id} one` })) })
    expect(all('svg[role=img]')[0]?.getAttribute('aria-label')).toBe(alt)
    expect(signs()).toEqual(['1', '2'])
    expect(all('.drawing-legend li').map((item) => item.textContent)).toEqual([expect.stringContaining('The high one'), expect.stringContaining('The low one')])
  })
  it('draws every shape and look without a broken number', () => {
    const looks = ['wood', 'green', 'root', 'rotten', 'dead', 'soil', 'clay', 'metal', 'water', 'plain', 'ghost']
    show({
      marks: [],
      parts: looks.flatMap((look, i) => [
        { ...trunk, id: `s${i}`, look, bend: [40, -30] },
        { shape: 'leaf', id: `l${i}`, from: { on: `s${i}`, at: 0.5, side: 'left' }, angle: -40, length: 20, look, teeth: i % 2 ? 'all' : 'upper', damage: (['tip', 'edge', 'between-veins', 'spots', 'one-side'] as const)[i % 5] },
        { shape: 'mass', id: `m${i}`, at: [50, 40], size: [30, 20], look },
        { shape: 'box', id: `b${i}`, at: [50, 40], size: [30, 20], look },
        { shape: 'arrow', id: `a${i}`, from: [50, 40], angle: 20, length: 20, look },
      ]).concat([{ shape: 'coil', id: 'coil', on: 's0', from: 0, to: 1, angle: 45 } as never]),
    })
    expect(all('.drawing path').length).toBeGreaterThan(100)
    expect(document.body.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
  })
})

describe('a drawing that can be tapped', () => {
  it('gives the marks the letters of the options, from top to bottom', () => {
    playStep(choice)
    expect(all('.drawing')).toHaveLength(1)
    expect(all('.option-letter').map((letter) => letter.textContent)).toEqual(['A', 'B'])
    expect(signs()).toEqual([letterOf('Up there'), letterOf('Down here')])
    expect(letterOf('Nowhere')).toBeUndefined()
  })
  it('picks the option, and shows afterwards what was right', () => {
    const { showResult } = playStep(choice)
    tapPin(0)
    expect(all('input:checked').map((input) => input.closest('.option')?.textContent)).toEqual([expect.stringContaining('Up there')])
    expect(pins()[0]?.classList).toContain('is-picked')
    click(button('Check'))
    showResult()
    expect(signs()).toEqual(['✕', '✓'])
    expect(pins()[1]?.classList).toContain('is-missed')
    tapPin(1)
    expect(all('input:checked').map((input) => input.closest('.option')?.textContent)).toEqual([expect.stringContaining('Up there')])
  })
  it('opens the hotspot of the mark', () => {
    playStep(stepSchema.parse({
      id: 'e', type: 'explore', title: 'T', body: 'B', visual,
      hotspots: [{ id: 'high', label: 'High', icon: '🔥', detail: 'Hot up here' }, { id: 'low', label: 'Low', icon: '🧊', detail: 'Cold down here' }, { id: 'air', label: 'Air', icon: '💨', detail: 'All around' }],
    }))
    expect(signs()).toEqual(['🔥', '🧊'])
    tapPin(1)
    expect(document.body.textContent).toContain('Cold down here')
    expect(pins()[1]?.classList).toContain('is-picked')
    tapPin(0)
    expect(pins()[1]?.classList).toContain('is-found')
  })
})

describe('paths', () => {
  const axis = stemAxis({ angle: 90, length: 80, width: [8, 8] }, { x: 0, y: 40 })
  const turns = (angle: number) => coilPath(axis, 0, 1, angle).split('M').length - 1
  it('winds closer the more the wire runs across', () => {
    expect(turns(78)).toBeGreaterThan(2 * turns(45))
    expect(turns(45)).toBeGreaterThan(turns(25))
  })
  it('winds the same wire from either end', () => {
    expect(coilPath(axis, 0.2, 0.8, 45)).toContain('M')
    expect(coilPath(axis, 0.8, 0.2, 45)).toBe(coilPath(axis, 0.2, 0.8, 45))
  })
  it('puts fewer grains in a small box, and never too many', () => {
    const count = (width: number, height: number) => grains(50, 40, width, height).split('M').length - 1
    expect(count(20, 17)).toBe(10)
    expect(count(100, 80)).toBe(60)
  })
  it('cuts through the whole stem, also at a slant', () => {
    for (const slant of [0, 40]) {
      const { from, to } = cutLine({ x: 50, y: 50, angle: 0, width: 20 }, slant)
      expect(from.x).toBeLessThan(40)
      expect(to.x).toBeGreaterThan(60)
      expect(to.y > from.y).toBe(slant > 0)
    }
  })
  it('puts teeth on the whole edge or only near the tip', () => {
    const count = (path: string) => path.split('L').length
    expect(count(toothedLeafPath(50, 24, 0))).toBeGreaterThan(count(toothedLeafPath(50, 24, 0.5)))
    expect(leafPath(50, 24)).not.toContain('L')
  })
})
