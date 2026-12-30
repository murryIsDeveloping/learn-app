import { expect, it } from 'vitest'
import { lampString } from './lights-card.ts'

const unit = (total: number, ...finishedAt: number[]) => ({ moduleId: 'm', unitId: 'u', title: 'U', icon: 'i', total, doneAt: null, lessons: finishedAt.map((at) => ({ stars: 1, finishedAt: at })) })
const show = (...units: Parameters<typeof lampString>[0]) => lampString(units).map((isLit) => (isLit ? 'x' : '.')).join('')

it('shows the unit played last', () => {
  expect(show(unit(5, 1, 9), unit(4, 5, 6, 7), unit(3))).toBe('xx...')
  expect(show(unit(3), unit(4))).toBe('...')
  expect(show()).toBe('')
})
it('fits long units, without a full string too early or an empty one too late', () => {
  const played = (count: number) => show(unit(9, ...Array.from({ length: count }, (_, n) => n)))
  expect([played(0), played(1), played(5), played(8), played(9)]).toEqual(['......', 'x.....', 'xxx...', 'xxxxx.', 'xxxxxx'])
})
