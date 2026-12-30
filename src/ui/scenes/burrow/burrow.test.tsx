// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlayedUnit, StageData } from '../../../engine/index.ts'
import { all, button, click, render } from '../../test-tools.tsx'
import type { GuideMood } from '../GuideFace.tsx'
import { sceneOf } from '../index.ts'
import type { SnufferMood as RivalMood } from '../../components/Mascot.tsx'
import type { FinishProps } from '../types.ts'

const unit = (title: string, times: number[], doneAt: number | null = null): PlayedUnit => ({
  moduleId: 'm', unitId: title, title, icon: 'i', total: 5, doneAt,
  lessons: [...times, ...(doneAt === null ? [] : [doneAt])].map((finishedAt) => ({ stars: 3, finishedAt })),
})
const data = (units: PlayedUnit[] = [], more: Partial<StageData> = {}): StageData => ({ units, due: 0, daysAway: 0, day: '2026-07-10', timeZone: 'UTC', level: 9, look: {}, ...more })
const many = (rooms: number) => Array.from({ length: rooms }, (_, room) => unit(`Unit ${room}`, [room * 10 + 1, room * 10 + 2, room * 10 + 3, room * 10 + 4], room * 10 + 5))
const { Guide, Rival, QuietGuide, HomePicture, CardPicture, FinishPicture, FinishNews, DayMeter, LessonMark, showcase, words } = sceneOf({ scene: 'burrow' })
const Screen = showcase!.Screen
const News = FinishNews!

beforeEach(() => {
  document.body.innerHTML = ''
})

describe('the burrow', () => {
  it('draws every mood and size without broken shapes or shared ids', () => {
    render(
      <>
        {(['idle', 'happy', 'cheer', 'oops', 'think', 'sleep', 'brave', 'sad', 'speak'] satisfies GuideMood[]).map((mood) => <Guide key={mood} mood={mood} />)}
        {(['smug', 'gloat', 'desperate', 'hit', 'beaten', 'won'] satisfies RivalMood[]).map((mood) => <Rival key={mood} mood={mood} />)}
        {[0, 0.4, 2].map((share) => <DayMeter key={share} share={share} />)}
        {(['locked', 'available', 'completed'] as const).map((status) => <LessonMark key={status} status={status} stars={1} size={50} data={data()} />)}
        <Screen data={data(many(20))} onLook={() => {}} />
      </>,
    )
    const ids = all('[id]').map((element) => element.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(document.body.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
  })
  it('draws only the rooms in view, however many there are', () => {
    render(<HomePicture next="lesson" data={data(many(60))} />)
    expect(all('.room').length).toBeLessThan(13)
    expect(document.body.innerHTML.length).toBeLessThan(90_000)
  })
  it('hangs notes in the newest rooms and lets Tuck sleep after a break', () => {
    render(<HomePicture next="boss" data={data(many(4), { due: 2, daysAway: 9 })} />)
    expect(all('.room-note')).toHaveLength(2)
    expect(all('.room-dark')).toHaveLength(4)
    expect(all('.tuck.is-sleep')).toHaveLength(1)
    render(<CardPicture data={data()} />)
    expect(all('.tuck.is-idle')).toHaveLength(1)
  })
})

describe('the end of a lesson', () => {
  const show = (props: Partial<FinishProps>) => {
    document.body.innerHTML = ''
    render(<FinishPicture kind="lesson" isFirst isSmall={false} data={data([unit('a', [1, 2])], { due: 3 })} {...props} />)
    return { fresh: all('.is-fresh').length, finishing: all('.is-finishing').length, ticks: all('.room-tick').length }
  }
  it('lights up only what is new', () => {
    expect(show({})).toEqual({ fresh: 1, finishing: 0, ticks: 0 })
    expect(show({ isFirst: false })).toEqual({ fresh: 0, finishing: 0, ticks: 0 })
    expect(show({ kind: 'boss', data: data([unit('a', [1, 2], 3), unit('b', [2])]) })).toEqual({ fresh: 0, finishing: 1, ticks: 0 })
    expect(show({ kind: 'review', isFirst: false })).toEqual({ fresh: 0, finishing: 0, ticks: 1 })
    expect(all('.room-note')).toHaveLength(0)
  })
  it('names it', () => {
    render(<News kind="lesson" isFirst isSmall={false} data={data([unit('a', [1, 2])])} />)
    expect(document.body.textContent).toBe('New in the pantry: a barrel of water.')
    document.body.innerHTML = ''
    render(<News kind="boss" isFirst isSmall={false} data={data([unit('a', [1, 2], 3)])} />)
    expect(document.body.textContent).toBe('The pantry is finished. 1 room is ready now.')
    document.body.innerHTML = ''
    render(<News kind="lesson" isFirst={false} isSmall={false} data={data([unit('a', [1, 2])])} />)
    expect(document.body.textContent).toBe('')
  })
  it('is calm after a serious lesson, with a lantern and no saucepan', () => {
    show({ isQuiet: true })
    expect(all('.tuck.is-quiet .tuck-lantern')).toHaveLength(1)
    expect(all('.tuck-pan')).toHaveLength(0)
    document.body.innerHTML = ''
    render(<>{QuietGuide && <QuietGuide mood="cheer" />}</>)
    expect(all('.tuck.is-quiet')).toHaveLength(1)
  })
})

describe('Your burrow', () => {
  it('lists every room with all it holds, the newest first', () => {
    render(<Screen data={data([unit('Water', [1, 2], 3), unit('Food', [4])])} onLook={() => {}} />)
    expect(all('.room-list li').map((item) => item.textContent)).toEqual([
      '2. Power roomFood, not finished yetA big battery',
      '1. PantryWaterA sack of rice, a barrel of water',
    ])
    expect(all('[role="img"]')[0]?.getAttribute('aria-label')).toContain('2 rooms, 1 finished')
    expect(all('.burrow-down')).toHaveLength(0)
  })
  it('has a way down when it is deep', () => {
    render(<Screen data={data(many(12))} onLook={() => {}} />)
    const scroll = vi.fn()
    all('h2')[0]!.scrollIntoView = scroll
    click(button('To the newest room'))
    expect(scroll).toHaveBeenCalled()
    expect(document.activeElement).toBe(all('h2')[0])
  })
  it('is a hill before the first lesson', () => {
    render(<Screen data={data()} onLook={() => {}} />)
    expect(all('.room, .room-list')).toHaveLength(0)
    expect(all('.next-room')).toHaveLength(1)
  })
})

it('sums it up for the chooser and the home screen', () => {
  expect(words.progress(data())).toBe('a hill to dig in')
  expect(words.progress(data([unit('a', [1])]))).toBe('1 thing in 1 room')
  expect(words.homeNote?.(data([], { daysAway: 8 }))).toContain('asleep')
  expect(words.homeNote?.(data([], { daysAway: 7 }))).toBeNull()
})
