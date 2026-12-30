// @vitest-environment happy-dom
import { useState, type ReactNode } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Mood, SnufferMood } from '../../components/Mascot.tsx'
import { all, button, render, tap } from '../../test-tools.tsx'
import { JourneyStage } from '../journey/JourneyStage.tsx'
import { PeraPera } from '../journey/PeraPera.tsx'
import { Pon } from '../journey/Pon.tsx'
import { NewStamp, StampBook } from '../journey/StampBook.tsx'
import { StationSign } from '../journey/StationSign.tsx'
import { BonsaiTree } from './BonsaiTree.tsx'
import { BranchLine } from './BranchLine.tsx'
import { Koke } from './Koke.tsx'
import { defaultDisplay } from './shelf.ts'
import { SunDial } from './SunDial.tsx'
import { Tangle } from './Tangle.tsx'
import { TreeShelf } from './TreeShelf.tsx'
import { TreeStage } from './TreeStage.tsx'
import type { TreeUnit } from './grow.ts'

const MOODS: Mood[] = ['idle', 'happy', 'cheer', 'oops', 'think', 'sleep', 'brave', 'sad']
const RIVAL_MOODS: SnufferMood[] = ['smug', 'gloat', 'desperate', 'hit', 'beaten', 'won']
const units = (lessons: number): TreeUnit[] => Array.from({ length: lessons / 5 }, () => ({ sprigs: [1, 2, 3, 2, 3], isDone: true }))

/** Every id once, and nothing that points nowhere. */
function expectSoundIds() {
  const ids = all('[id]').map((element) => element.id)
  expect(new Set(ids).size).toBe(ids.length)
  const html = document.body.innerHTML
  const used = [...html.matchAll(/(?:href="#|url\(#)([^")]+)/g)].map((match) => match[1])
  expect(used.filter((id) => !ids.includes(id ?? ''))).toEqual([])
  expect(html).not.toMatch(/NaN|undefined|Infinity/)
  return used.length
}

beforeEach(() => {
  document.body.innerHTML = ''
})

describe('scenes on one page', () => {
  it('can appear twice without sharing ids', () => {
    render(
      <>
        {[1, 2].map((copy) => (
          <div key={copy}>
            <TreeStage use="home" units={units(20)} season="autumn" />
            <SunDial share={0.5} />
            <JourneyStage use="card" level={4} />
            <NewStamp place={{ id: 'a', place: 'Kyoto', icon: '🏯', number: 2 }} have={2} total={6} next="Osaka" />
          </div>
        ))}
      </>,
    )
    expect(expectSoundIds()).toBeGreaterThan(20)
  })

  it.each(['spring', 'summer', 'autumn', 'winter'] as const)('draws whole trees in %s, of any age and size', (season) => {
    for (const lessons of [0, 5, 200]) for (const size of [150, 300]) render(<BonsaiTree units={units(lessons)} season={season} size={size} fresh={{ unit: 0, index: 1 }} />)
    expectSoundIds()
  })
})

describe('BonsaiTree', () => {
  it('writes each shape once, so an old tree stays small', () => {
    render(<BonsaiTree units={units(120)} season="summer" />)
    expect(all('use.sprig')).toHaveLength(120)
    expect(document.body.innerHTML.length).toBeLessThan(130_000)
  })

  it('lights up only the new sprig, also in winter', () => {
    render(<BonsaiTree units={units(20)} season="winter" fresh={{ unit: 2, index: 3 }} />)
    // The sprig and its outline grow together.
    expect(all('.sprig.is-fresh')).toHaveLength(1)
    expect(all('.sprig-outlines .is-fresh')).toHaveLength(1)
    expect(all('.sprig-rays')).toHaveLength(1)
  })

  it('never hides the new sprig behind the trunk', () => {
    // The fifth branch starts behind it.
    render(<BonsaiTree units={units(30)} season="summer" fresh={{ unit: 5, index: 4 }} />)
    const trunk = all('.trunk')[0]
    const isAfterTrunk = Boolean(trunk && trunk.compareDocumentPosition(all('.is-fresh')[0] as Node) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(isAfterTrunk).toBe(true)
  })

  it('is decoration without a label and a picture with one', () => {
    render(<BonsaiTree units={[]} season="summer" />)
    expect(all('.bonsai')[0]?.getAttribute('aria-hidden')).toBe('true')
    document.body.innerHTML = ''
    render(<BonsaiTree units={[]} season="summer" label="Your tree" />)
    const tree = all('.bonsai')[0]
    expect([tree?.getAttribute('role'), tree?.getAttribute('aria-label'), tree?.getAttribute('aria-hidden')]).toEqual(['img', 'Your tree', null])
  })

  it('lets only the branch of the finished unit sink', () => {
    render(<BonsaiTree units={units(20)} season="summer" settled={2} />)
    // The wood and its sprigs, both around the same place.
    const parts = all('.is-settling')
    expect(parts).toHaveLength(2)
    expect(parts[0]?.style.transformOrigin).toBe(parts[1]?.style.transformOrigin)
    document.body.innerHTML = ''
    render(<BonsaiTree units={units(18)} season="summer" settled={3} />)
    expect(all('.is-settling')).toHaveLength(0)
  })
  it('waters only when asked', () => {
    render(<BonsaiTree units={units(5)} season="summer" />)
    expect(all('.rain')).toHaveLength(0)
    render(<BonsaiTree units={units(5)} season="summer" isWatered />)
    expect(all('.rain path').length).toBeGreaterThan(5)
  })
  it('shows dry soil, and rest before thirst', () => {
    render(<BonsaiTree units={units(5)} season="summer" thirst={0.8} />)
    expect(all('.bonsai.is-dry .soil.is-dry')).toHaveLength(1)
    document.body.innerHTML = ''
    render(<BonsaiTree units={units(5)} season="summer" thirst={0.8} isResting />)
    expect(all('.bonsai.is-resting:not(.is-dry)')).toHaveLength(1)
  })
})

describe('characters', () => {
  const drawingsOf = (nodes: ReactNode[]) => nodes.map((node) => {
    document.body.innerHTML = ''
    render(node)
    expect(all('svg[aria-hidden="true"]')).toHaveLength(1)
    return all('svg')[0]?.innerHTML
  })
  it('has another face or pose for every mood', () => {
    for (const Guide of [Koke, Pon]) expect(new Set(drawingsOf(MOODS.map((mood) => <Guide mood={mood} />))).size).toBe(MOODS.length)
    expect(new Set(drawingsOf(RIVAL_MOODS.map((mood) => <Tangle mood={mood} />))).size).toBe(RIVAL_MOODS.length)
    expect(new Set(drawingsOf(RIVAL_MOODS.map((mood) => <PeraPera mood={mood} />))).size).toBe(RIVAL_MOODS.length)
  })
  it('sleeps in a scene that rests, unless told otherwise', () => {
    render(<><TreeStage use="home" units={[]} season="summer" isResting /><JourneyStage use="home" level={1} isResting /><JourneyStage use="home" level={1} isResting mood="happy" /></>)
    expect(all('.guide').map((guide) => guide.getAttribute('class'))).toEqual(['guide koke is-sleep', 'guide pon is-sleep', 'guide pon is-happy'])
  })
})

describe('BranchLine', () => {
  it('has wood where the learner has been, and dots ahead', () => {
    const point = (y: number, isDone: boolean) => ({ x: 0, y, isDone })
    render(<svg><BranchLine points={[point(0, true), point(118, true), point(236, false), point(354, false)]} /></svg>)
    expect([all('.branch-wood').length, all('.branch-outline').length, all('.branch-ahead').length]).toEqual([2, 2, 1])
    expect(all('.branch-outline').map((path) => path.style.strokeWidth)).toEqual(['19', '17.4'])
  })
})

describe('TreeShelf', () => {
  function Shelf({ level }: { level: number }) {
    const [display, setDisplay] = useState(defaultDisplay(level))
    return <TreeShelf level={level} display={display} onChange={setDisplay} />
  }
  it('puts things out and away, and says so', () => {
    render(<Shelf level={4} />)
    const pressed = () => all('[aria-pressed="true"]').map((element) => element.textContent)
    expect(pressed()).toEqual(['Moss', 'Cobalt pot'])
    tap('Clay pot')
    tap('Moss')
    expect(pressed()).toEqual(['Clay pot'])
  })
  it('names what is still locked, and at which level it opens', () => {
    render(<Shelf level={4} />)
    expect(button('Level 9: Low table').disabled).toBe(true)
  })
})

describe('the stamp book and the station sign', () => {
  it('says which stamps are there and which are missing', () => {
    render(<StampBook places={[
      { id: 'a', place: 'Tokyo', icon: '🗼', title: 'Greetings', collected: '3 Oct' },
      { id: 'b', place: 'Nara', icon: '🦌', title: 'Food', collected: null },
    ]} />)
    expect(all('small').map((small) => small.textContent)).toEqual(['Collected: 3 Oct', 'Food, not collected yet'])
    expect(all('.stamp.is-empty')).toHaveLength(1)
  })
  it('keeps the local script away from screen readers', () => {
    render(<StationSign place="Kyoto" local="きょうと" />)
    expect(all('.station strong')[0]?.textContent).toBe('Kyoto')
    expect(all('small')[0]?.getAttribute('aria-hidden')).toBe('true')
  })
})
