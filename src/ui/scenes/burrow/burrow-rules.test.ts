import { describe, expect, it } from 'vitest'
import type { PlayedUnit } from '../../../engine/index.ts'
import { describeBurrow, listThings } from './describe.ts'
import { needsShelf, placeOf, roomLook, SHELF, thingAt, WALL_COLORS } from './furnish.ts'
import { roomAt, ROOM_HEIGHT, ROOM_WIDTH, roomsIn, viewOf, wholeView, WIDTH } from './plan.ts'
import { countThings, digBurrow, firstToCheck, THINGS_PER_ROOM, thingTimes } from './rooms.ts'
import { ROOM_KINDS } from './things.ts'

type Unit = Pick<PlayedUnit, 'title' | 'lessons' | 'doneAt'>
/** With a boss, its time is one of the lessons too, as in the real data. */
const unit = (title: string, times: number[], doneAt: number | null = null): Unit =>
  ({ title, doneAt, lessons: [...times, ...(doneAt === null ? [] : [doneAt])].map((finishedAt) => ({ stars: 2, finishedAt })) })
const range = (from: number, count: number) => Array.from({ length: count }, (_, index) => from + index)

describe('rooms', () => {
  it('get a thing for each lesson, and are finished by the boss', () => {
    expect(digBurrow([unit('a', [1, 2, 3], 4), unit('b', [5]), unit('c', [])])).toEqual({
      rooms: [{ title: 'a', part: 0, things: 3, isDone: true }, { title: 'b', part: 0, things: 1, isDone: false }],
      newest: { room: 1, thing: 0 },
    })
    expect(digBurrow([])).toEqual({ rooms: [], newest: null })
    expect(digBurrow([unit('a', [])])).toEqual({ rooms: [], newest: null })
  })
  it('know what came last', () => {
    expect(digBurrow([unit('a', [1, 2], 9), unit('b', [5])]).newest).toEqual({ room: 0, thing: null })
    expect(digBurrow([unit('a', [1, 8]), unit('b', [5], 6)]).newest).toEqual({ room: 0, thing: 1 })
    // A boss that was all there was to do.
    expect(digBurrow([unit('a', [], 3)])).toEqual({ rooms: [{ title: 'a', part: 0, things: 0, isDone: true }], newest: { room: 0, thing: null } })
  })
  it('are in the order in which they were started, wherever the unit is on the path', () => {
    const before = digBurrow([unit('b', [10, 11], 12), unit('c', [20])]).rooms
    const after = digBurrow([unit('a', [30]), unit('b', [10, 11], 12), unit('c', [20])]).rooms
    expect(after.slice(0, 2)).toEqual(before)
    expect(after[2]?.title).toBe('a')
  })
  it('keep every thing where it is when a lesson is added in the middle', () => {
    expect(thingTimes(unit('a', [1, 99, 2], 3))).toEqual([1, 2, 99])
    const { rooms, newest } = digBurrow([unit('a', [1, 99, 2], 3), unit('b', [5])])
    expect(rooms.map(({ title, things, isDone }) => [title, things, isDone])).toEqual([['a', 3, true], ['b', 1, false]])
    expect(newest).toEqual({ room: 0, thing: 2 })
  })
  it('all shine when the boss of a long unit is beaten, the last one first of all', () => {
    const { rooms, newest } = digBurrow([unit('a', range(1, 10), 20)])
    expect(rooms.map((room) => room.isDone)).toEqual([true, true])
    expect(newest).toEqual({ room: 1, thing: null })
  })
  it('go on next door when a unit is long, and later rooms stay where they are', () => {
    const long = unit('a', range(1, THINGS_PER_ROOM))
    const other = unit('b', [50])
    expect(digBurrow([long, other]).rooms).toHaveLength(2)
    const later = digBurrow([unit('a', [...range(1, THINGS_PER_ROOM), 60, 61]), other])
    expect(later.rooms.map(({ title, part, things }) => [title, part, things])).toEqual([['a', 0, 8], ['b', 0, 1], ['a', 1, 2]])
    expect(later.newest).toEqual({ room: 2, thing: 1 })
    expect(countThings(later.rooms)).toBe(11)
  })
  it('only grow, one finished lesson at a time', () => {
    const plan = [['a', 1], ['a', 2], ['b', 3], ['a', 4], ['b', 5], ['c', 6], ['a', 7]] as const
    let before = digBurrow([]).rooms
    for (let done = 1; done <= plan.length; done++) {
      const times = (title: string) => plan.slice(0, done).filter((entry) => entry[0] === title).map((entry) => entry[1])
      const { rooms } = digBurrow(['c', 'a', 'b'].map((title) => unit(title, times(title))))
      before.forEach((room, index) => {
        expect(rooms[index]?.title).toBe(room.title)
        expect(rooms[index]?.things).toBeGreaterThanOrEqual(room.things)
      })
      before = rooms
    }
  })
  it('are checked from the newest back', () => {
    expect([firstToCheck(5, 0), firstToCheck(5, 2), firstToCheck(5, 9), firstToCheck(0, 3)]).toEqual([5, 3, 0, 0])
  })
})

describe('the plan', () => {
  it('has no two rooms in one place, and none on the ladder', () => {
    const spots = range(0, 30).map(roomAt)
    expect(new Set(spots.map(({ x, y }) => `${x} ${y}`)).size).toBe(30)
    for (const { x } of spots) {
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x + ROOM_WIDTH).toBeLessThanOrEqual(WIDTH)
      expect(x + ROOM_WIDTH <= 121 || x >= 139).toBe(true)
    }
  })
  it.each(['home', 'card', 'finish'] as const)('shows the whole newest room in the %s picture, never behind the guide', (use) => {
    for (const focus of range(0, 60)) {
      const view = viewOf(use, focus)
      const { x, y } = roomAt(focus)
      expect(y).toBeGreaterThanOrEqual(view.y)
      expect(y + ROOM_HEIGHT).toBeLessThanOrEqual(view.y + view.height)
      const isRight = x > WIDTH / 2
      if (isRight) expect(y + ROOM_HEIGHT).toBeLessThan(view.y + view.height - ROOM_HEIGHT)
      expect(view.height).toBe(viewOf(use, 0).height)
    }
  })
  it('keeps the place for the next room in the whole view, also before the first', () => {
    for (const rooms of [0, 2, 3, 6, 40]) {
      const { y, height } = wholeView(rooms)
      expect(roomAt(rooms).y + ROOM_HEIGHT).toBeLessThanOrEqual(y + height)
    }
  })
  it('leaves a floor for the guide at home and at the end, but not in the small card', () => {
    const floorsBelow = (use: 'home' | 'card' | 'finish') => {
      const { y, height } = viewOf(use, 0)
      return Math.floor((y + height - roomAt(0).y) / (roomAt(3).y - roomAt(0).y))
    }
    expect([floorsBelow('home'), floorsBelow('finish'), floorsBelow('card')]).toEqual([2, 2, 1])
    expect(viewOf('card', null)).toEqual(viewOf('card', 0))
  })
  it('draws rooms that are cut off by the edge of the picture', () => {
    const { y, height } = viewOf('home', 5)
    expect(roomAt(0).y).toBeLessThan(y)
    expect(roomsIn({ y, height }, 6)).toEqual([0, 1, 2, 3, 4, 5])
    // Nothing of them is left when they only touch it.
    expect(roomsIn({ y: roomAt(0).y + ROOM_HEIGHT, height: 8 }, 6)).toEqual([])
    expect(roomsIn({ y: 0, height: roomAt(3).y + 1 }, 6)).toEqual([0, 1, 2, 3, 4, 5])
  })
  it('shows every room in the whole view', () => {
    for (const rooms of [0, 1, 3, 40]) expect(roomsIn(wholeView(rooms), rooms)).toEqual(range(0, rooms))
    expect(roomsIn(viewOf('home', 40), 41).length).toBeLessThan(13)
    expect(viewOf('home', null)).toEqual(viewOf('home', 0))
  })
})

/** As released: kind, colour, wallpaper and things. */
const OLD_ROOMS = [
  ['pantry', '#f6c983', 'stripes', 'a sack of rice, a barrel of water, a jar of peaches, a tin of beans, a jar of jam, a bottle of oil, a tin of soup, a bag of flour'],
  ['power room', '#9ed0c4', 'dots', 'a big battery, a bicycle, a battery lantern, a radio, a torch, a head torch, a pack of batteries, a spare bulb'],
  ['bunk room', '#e9a792', 'planks', 'a bed, a trunk, a pile of books, a teddy bear, an alarm clock, a folded blanket, a night light, a pair of socks'],
  ['first aid room', '#f7ead2', 'waves', 'a medicine cupboard, a bench, a first aid box, a bottle of soap, a roll of bandage, a box of plasters, a hot water bottle, a stack of towels'],
  ['workshop', '#aebfe0', 'stripes', 'a workbench, a bucket, a roll of tape, a spanner, a ball of string, a box of screws, a hammer, a tin of paint'],
  ['mushroom garden', '#bcd08a', 'dots', 'a bed of mushrooms, a watering can, a pot of mint, a pot of basil, a cactus, a packet of seeds, a pot of chives, a trowel'],
  ['kitchen', '#f3b8a8', 'planks', 'a cool box, a table, a pan, a kettle, a mug, a salt shaker, a bowl of nuts, a tin of tea'],
  ['den', '#d9b4d6', 'waves', 'an armchair, a guitar, two board games, a snow globe, a gold star, a family photo, a pack of cards, a toy train'],
  ['pantry', '#f7ead2', 'dots', 'a crate of apples, a sack of rice, a jar of jam, a bottle of oil, a tin of soup, a bag of flour, a jar of peaches, a tin of beans'],
  ['power room', '#aebfe0', 'planks', 'a solar panel, a big battery, a torch, a head torch, a pack of batteries, a spare bulb, a battery lantern, a radio'],
  ['bunk room', '#bcd08a', 'waves', 'a wardrobe, a bed, an alarm clock, a folded blanket, a night light, a pair of socks, a pile of books, a teddy bear'],
  ['first aid room', '#f3b8a8', 'stripes', 'a washstand, a medicine cupboard, a roll of bandage, a box of plasters, a hot water bottle, a stack of towels, a first aid box, a bottle of soap'],
  ['workshop', '#d9b4d6', 'dots', 'a toolbox, a workbench, a ball of string, a box of screws, a hammer, a tin of paint, a roll of tape, a spanner'],
  ['mushroom garden', '#8fc3dd', 'planks', 'a lemon tree, a bed of mushrooms, a cactus, a packet of seeds, a pot of chives, a trowel, a pot of mint, a pot of basil'],
  ['kitchen', '#e6d27c', 'waves', 'a dresser, a cool box, a mug, a salt shaker, a bowl of nuts, a tin of tea, a pan, a kettle'],
  ['den', '#f6c983', 'stripes', 'a record player, an armchair, a gold star, a family photo, a pack of cards, a toy train, two board games, a snow globe'],
  ['pantry', '#f3b8a8', 'planks', 'a barrel of water, a crate of apples, a tin of soup, a bag of flour, a jar of peaches, a tin of beans, a jar of jam, a bottle of oil'],
  ['power room', '#d9b4d6', 'waves', 'a bicycle, a solar panel, a pack of batteries, a spare bulb, a battery lantern, a radio, a torch, a head torch'],
  ['bunk room', '#8fc3dd', 'stripes', 'a trunk, a wardrobe, a night light, a pair of socks, a pile of books, a teddy bear, an alarm clock, a folded blanket'],
  ['first aid room', '#e6d27c', 'dots', 'a bench, a washstand, a hot water bottle, a stack of towels, a first aid box, a bottle of soap, a roll of bandage, a box of plasters'],
  ['workshop', '#f6c983', 'planks', 'a bucket, a toolbox, a hammer, a tin of paint, a roll of tape, a spanner, a ball of string, a box of screws'],
  ['mushroom garden', '#9ed0c4', 'waves', 'a watering can, a lemon tree, a pot of chives, a trowel, a pot of mint, a pot of basil, a cactus, a packet of seeds'],
  ['kitchen', '#e9a792', 'stripes', 'a table, a dresser, a bowl of nuts, a tin of tea, a pan, a kettle, a mug, a salt shaker'],
  ['den', '#f7ead2', 'dots', 'a guitar, a record player, a pack of cards, a toy train, two board games, a snow globe, a gold star, a family photo'],
]

describe('what is in a room', () => {
  it('is all different, and stays in the room', () => {
    for (const room of range(0, 48)) {
      expect(new Set(range(0, THINGS_PER_ROOM).map((place) => thingAt(room, place).name)).size).toBe(THINGS_PER_ROOM)
      expect(new Set(range(0, THINGS_PER_ROOM).map((place) => JSON.stringify(placeOf(room, place)))).size).toBe(THINGS_PER_ROOM)
    }
    expect(placeOf(0, 2)).toEqual({ x: 54, y: SHELF })
    expect([needsShelf(2), needsShelf(3)]).toEqual([false, true])
  })
  it('looks different when a kind comes back', () => {
    const look = (room: number) => {
      const { kind, wall, wallpaper } = roomLook(room)
      return { name: kind.name, wall, wallpaper, first: range(0, 4).map((place) => thingAt(room, place).name).join() }
    }
    for (const room of range(0, 40)) {
      const [now, later] = [look(room), look(room + ROOM_KINDS.length)]
      expect(later.name).toBe(now.name)
      expect(later.wall).not.toBe(now.wall)
      expect(later.wallpaper).not.toBe(now.wallpaper)
      expect(later.first).not.toBe(now.first)
      // Nor like the ones around it.
      for (const near of [1, 2, 3]) expect(look(room + near).wall).not.toBe(now.wall)
    }
    expect(new Set(WALL_COLORS).size).toBe(WALL_COLORS.length)
  })
  it('has a name that fits into a sentence', () => {
    for (const { big, small } of ROOM_KINDS) {
      expect([big.length, small.length]).toEqual([3, 6])
      for (const { name, shapes } of [...big, ...small]) {
        expect(name).toMatch(/^(an? |two )/)
        expect(shapes.map((shape) => shape.d).join()).not.toMatch(/NaN|undefined/)
      }
    }
  })
  /**
   * Rooms are not saved. When this fails, the rooms that learners have were refurnished: undo the change
   * to the lists, do not change this table. Not even adding to a list is safe.
   */
  it('never changes', () => {
    expect(OLD_ROOMS.map((_, room) => {
      const { kind, wall, wallpaper } = roomLook(room)
      return [kind.name, wall, wallpaper, listThings(room, THINGS_PER_ROOM)]
    })).toEqual(OLD_ROOMS)
    // One more colour would only show in later rooms.
    expect([24, 39, 40, 79].map((room) => roomLook(room).wall)).toEqual(['#e6d27c', '#e6d27c', '#bcd08a', '#aebfe0'])
    expect([0, 8].map((room) => range(0, THINGS_PER_ROOM).map((place) => placeOf(room, place).x))).toEqual([[29, 80, 54, 22, 86, 38, 70, 55], [80, 29, 54, 22, 86, 38, 70, 55]])
  })
  it('has another wallpaper than the room next to it', () => {
    for (const room of range(0, 40)) expect(roomLook(room + 1).wallpaper).not.toBe(roomLook(room).wallpaper)
  })
})

describe('in words', () => {
  const rooms = digBurrow([unit('a', [1, 2], 3), unit('b', [4])]).rooms
  it('counts rooms and things', () => {
    expect(describeBurrow(rooms, false)).toBe('Your burrow under the hill: 2 rooms, 1 finished, with 3 things.')
    expect(describeBurrow(rooms, true)).toContain('The lamps are low.')
    expect(describeBurrow([], false)).toContain('Nothing is dug yet')
  })
})
