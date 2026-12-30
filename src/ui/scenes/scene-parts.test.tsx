// @vitest-environment happy-dom
import { expect, it } from 'vitest'
import type { PlayedUnit, StageData } from '../../engine/index.ts'
import { all, render } from '../test-tools.tsx'
import { sceneOf } from './index.ts'
import type { FinishProps } from './types.ts'
import { nextStation, stationOf, stationOrder } from './journey/journey.ts'
import { treeFrom } from './tree/from-stage.ts'
import { displayFrom, hemisphereOf, lookChange, seasonOf } from './tree/look.ts'
import { defaultDisplay } from './tree/shelf.ts'

const unit = (unitId: string, times: number[], doneAt: number | null = null, more: Partial<PlayedUnit> = {}): PlayedUnit => ({
  moduleId: 'm', unitId, title: `Title ${unitId}`, icon: 'i', total: 3, doneAt, lessons: times.map((finishedAt) => ({ stars: 3, finishedAt })), ...more,
})
const data = (more: Partial<StageData> = {}): StageData => ({ units: [], due: 0, daysAway: 0, day: '2026-07-10', timeZone: 'Australia/Sydney', level: 9, look: {}, ...more })
const { FinishPicture, HomePicture, words } = sceneOf({ scene: 'tree' })
const journey = sceneOf({ scene: 'journey' })

it('shows what was chosen, and what is best where nothing was', () => {
  expect(displayFrom({}, 5)).toEqual(defaultDisplay(5))
  expect(displayFrom({ pot: 'tray', stand: 'none', moss: 'none', stone: 'out' }, 9)).toEqual({ pot: 'tray', stand: null, moss: false, stone: true })
  // Not unlocked, or never heard of.
  expect(displayFrom({ pot: 'celadon', stand: 'table', stone: 'out' }, 5)).toEqual({ pot: 'cobalt', stand: 'slab', moss: true, stone: false })
  expect(displayFrom({ pot: 'slab', stand: 'tray', moss: 'x' }, 9)).toEqual(defaultDisplay(9))
})
it('only saves what changed', () => {
  const before = defaultDisplay(9)
  expect(lookChange(before, { ...before, stand: null })).toEqual({ stand: 'none' })
  expect(lookChange(before, { ...before, stone: false })).toEqual({ stone: 'none' })
  expect(lookChange({ ...before, moss: false }, before)).toEqual({ moss: 'out' })
  expect(displayFrom({ ...lookChange(before, { ...before, pot: 'clay' }) }, 9)).toEqual({ ...before, pot: 'clay' })
})
it('takes the half of the world from the time zone until the learner says otherwise', () => {
  expect(seasonOf(data())).toBe('winter')
  expect(seasonOf(data({ look: { hemisphere: 'north' } }))).toBe('summer')
  expect(hemisphereOf(data({ look: { hemisphere: 'moon' } }))).toBe('south')
})

it('shapes a branch when its boss is beaten, not before', () => {
  const { units, newest } = treeFrom(data({ units: [unit('a', [1, 2, 3], 3), unit('b', [4, 5]), unit('c', [])] }))
  expect(units.map(({ isDone }) => isDone)).toEqual([true, false])
  expect(newest).toEqual({ unit: 1, index: 1 })
})
it('lights up and settles only what is new', () => {
  const show = (props: Partial<FinishProps>) => {
    document.body.innerHTML = ''
    render(<FinishPicture kind="lesson" isFirst isSmall={false} data={data({ units: [unit('a', [2, 3, 20], 20), unit('b', [1, 9])] })} {...props} />)
    return [all('.is-fresh').length > 0, all('.is-settling').length > 0, all('.is-watered').length > 0]
  }
  expect(show({})).toEqual([true, false, false])
  expect(show({ kind: 'boss' })).toEqual([true, true, false])
  expect(show({ kind: 'boss', isFirst: false })).toEqual([false, false, false])
  expect(show({ kind: 'review', isFirst: false })).toEqual([false, false, true])
})
it('waters the soil after a review, even when more is due', () => {
  render(<FinishPicture kind="review" isFirst={false} isSmall data={data({ due: 10 })} />)
  expect(all('.soil.is-dry')).toEqual([])
  render(<HomePicture next="lesson" data={data({ due: 10 })} />)
  expect(all('.soil.is-dry')).toHaveLength(1)
})
it('lets Koke sleep while the tree rests, and says so', () => {
  render(<HomePicture next="boss" data={data({ daysAway: 8 })} />)
  expect(all('.koke.is-sleep')).toHaveLength(1)
  expect(words.homeNote?.(data({ daysAway: 8 }))).toContain('resting')
  expect(words.homeNote?.(data({ daysAway: 7 }))).toBeNull()
})
it('names what a level puts on the shelf', () => {
  expect(words.levelNews?.(2, 4)).toBe('New on your shelf: Moss, Cobalt pot')
  expect(words.levelNews?.(7, 8)).toBeNull()
  expect(words.finishTag?.(3)).toBe('+1 sprig, a full one')
  expect(words.finishTag?.(2)).toBe('+1 sprig')
})

const kyoto = unit('k', [1], null, { place: { name: 'Kyoto', motif: 'gate' } })
it('counts stations in the order they were reached', () => {
  const units = [unit('new', []), unit('late', [], 90), kyoto, unit('early', [], 10)]
  expect(stationOrder(units).map((entry) => entry.unitId)).toEqual(['early', 'late', 'new', 'k'])
  expect(nextStation(units)).toBe('Title new')
  expect(nextStation([unit('a', [], 1), kyoto])).toBe('Kyoto')
  expect(nextStation([unit('a', [], 1)])).toBeNull()
  expect(stationOf(kyoto)).toEqual({ id: 'm/k', place: 'Kyoto', icon: 'i', motif: 'gate' })
})
it('gives a new stamp for a boss that was beaten for the first time', () => {
  const News = journey.FinishNews!
  const reached = data({ units: [unit('late', [], 90), kyoto, unit('early', [], 10)] })
  render(<><News kind="boss" isFirst={false} isSmall={false} data={reached} /><News kind="lesson" isFirst isSmall={false} data={reached} /></>)
  expect(all('.new-stamp')).toEqual([])
  render(<News kind="boss" isFirst isSmall={false} data={reached} />)
  expect(all('.new-stamp strong')[0]?.textContent).toBe('Title late')
  expect(all('.new-stamp p')[0]?.textContent).toBe('2 of 3 in your stamp book. Next stop: Kyoto.')
})
it.each(['lights', 'tree', 'journey', 'burrow'] as const)('%s has a picture for every place and moment', (scene) => {
  document.body.innerHTML = ''
  const { CardPicture, className, bar, ...parts } = sceneOf({ scene })
  for (const units of [[], [unit('a', [1, 2, 3], 3), kyoto]]) for (const next of ['lesson', 'boss', 'nothing'] as const) {
    render(<><CardPicture data={data({ units })} /><parts.HomePicture next={next} data={data({ units })} /></>)
  }
  expect(className).toContain(`scene-${scene}`)
  expect(bar.light).not.toBe(bar.dark)
  render(<parts.Guide mood="speak" />)
  expect(all('.is-speak').length).toBe(scene === 'journey' || scene === 'burrow' ? 1 : 0)
})
it('lets the tree rest after days away, not because of reviews', () => {
  expect(treeFrom(data({ due: 30 })).isResting).toBe(false)
  expect(treeFrom(data({ daysAway: 8 })).isResting).toBe(true)
})
it('does not say the name of a unit twice in the stamp book', () => {
  const { Screen } = journey.showcase!
  render(<Screen data={data({ units: [unit('a', []), kyoto] })} onLook={() => {}} />)
  expect(all('.stamp-book small').map((small) => small.textContent)).toEqual(['not collected yet', 'Title k, not collected yet'])
})
