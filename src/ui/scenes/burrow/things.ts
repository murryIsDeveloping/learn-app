/**
 * Everything that can stand in a room, as data. The middle of its foot is at 0, 0. Things for the floor are
 * at most 56 wide and 38 high, those for the shelf 19 and 25. Homely things only: this scene is for any topic.
 * And safe ones: nothing burns down here, and medicine is in a closed cupboard.
 */
import { disc, leaf } from '../../lib/shapes.ts'

export interface Shape {
  d: string
  /** Without one it is only a line. */
  fill?: string
  line: string
  width: number
}
export interface Thing {
  /** With its article, as in "a jar of jam". */
  name: string
  shapes: readonly Shape[]
}
export interface RoomKind {
  name: string
  /** For the floor. */
  big: readonly Thing[]
  /** For the shelf. */
  small: readonly Thing[]
}

const INK = '#1b1838'
const [RED, TEAL, GOLD, CREAM, WOOD, OAK, STEEL, BLUE, GREEN, CLAY, SLATE, PLUM] = ['#e4572e', '#2a978b', '#e8b04a', '#fff7e8', '#a86a3f', '#d79a5c', '#c9d0e4', '#5fa6cf', '#5fa04a', '#c9683f', '#4c5c78', '#9b4f7c'] as const

const solid = (d: string, fill: string, width = 2.4): Shape => ({ d, fill, line: INK, width })
const line = (d: string, color = INK, width = 2.4): Shape => ({ d, line: color, width })
const box = (x: number, y: number, width: number, height: number, fill: string) => solid(`M${x} ${y}h${width}v${height}h${-width}z`, fill)
const round = (x: number, y: number, radius: number, fill: string) => solid(disc(x, y, radius), fill)
const thing = (name: string, ...shapes: Shape[]): Thing => ({ name, shapes })

const jar = (name: string, content: string) => thing(name, solid('M-8 0v-15q0-3 3-3h10q3 0 3 3V0z', '#e9f5f2'), line('M-3.500-5v-5M0-5v-5M3.500-5v-5', content, 5), box(-7, -22, 14, 5, RED))
const tin = (name: string, label: string) => thing(name, box(-7.5, -16, 15, 16, '#d5dae3'), line('M-4-8h8', label, 6))
const bottle = (name: string, color: string) => thing(name, solid('M-5 0v-14l3-4v-4h4v4l3 4V0z', color), box(-3, -25, 6, 4, CREAM))
const pot = (name: string, leaves: string) => thing(name, solid(leaf(0, -9, -2.3, 12, 5) + leaf(0, -9, -0.8, 12, 5) + leaf(0, -9, -1.57, 15, 5), leaves, 2), solid('M-7-9H7L5 0H-5z', CLAY))

/** Never change or add to these lists after the release, or old rooms get other things. In this order, again and again. Look and contents change every time, see furnish.ts. */
export const ROOM_KINDS: readonly RoomKind[] = [
  {
    name: 'pantry',
    big: [
      thing('a sack of rice', solid('M-16 0c-5-12-3-22 5-27h22c8 5 10 15 5 27z', '#ecd9b0'), solid('M-9-27q9-9 18 0l-3 3H-6z', '#ecd9b0'), line('M-6-12h12', '#b08f5a', 3)),
      thing('a barrel of water', solid('M-15 0q-5-16 0-33h30q5 17 0 33z', WOOD), line('M-16-9h32M-16-24h32', '#5b6580', 3.4)),
      thing('a crate of apples', round(-11, -18, 6, RED), round(1, -20, 6, '#8cc65a'), round(12, -18, 6, RED), box(-20, -16, 40, 16, OAK), line('M-19-8h38', '#8a5a3b')),
    ],
    small: [jar('a jar of peaches', '#e8843a'), tin('a tin of beans', '#7fb35a'), jar('a jar of jam', PLUM), bottle('a bottle of oil', '#d9c04a'), tin('a tin of soup', RED), thing('a bag of flour', solid('M-8 0v-16l3-4h10l3 4V0z', CREAM), line('M-7-15h14', '#b08f5a'), line('M-3-8h6', BLUE, 4))],
  },
  {
    name: 'power room',
    big: [
      thing('a big battery', box(-21, -24, 42, 24, SLATE), solid('M-14-24v-5h7v5zM7-24v-5h7v5z', RED), line('M-14-13h8M6-13h8M10-17v8', CREAM, 3)),
      thing('a bicycle', line('M-14-9L-5-25H9L14-9M-5-25L3-9H-14M9-25l-3-6h7M-5-25l-2-5h-6', RED, 4), line(disc(-14, -9, 8.5) + disc(14, -9, 8.5), INK, 3)),
      thing('a solar panel', line('M-12 0L-4-14M14 0L6-14', INK, 4), solid('M-24-8L-14-32H24L14-8z', '#2f62a4'), line('M-19-20H19M-6-8L4-32M4-8L14-32', '#9fc6ff', 2)),
    ],
    small: [
      thing('a battery lantern', solid('M-7-3v-12q7-6 14 0v12z', '#ffe58a'), box(-8, -4, 16, 4, TEAL), solid('M-6-17l6-6 6 6z', TEAL)),
      thing('a radio', line('M5-14l4-9'), box(-9, -15, 18, 15, RED), round(-3, -7.5, 4, CREAM), line('M4-10h2M4-5h2', CREAM)),
      thing('a torch', solid('M-3 0v-14h6V0zM-7-23H7l-4 9h-6z', GOLD)),
      thing('a head torch', line('M-7-9q0-9 7-9t7 9', INK, 6), line('M-7-9q0-9 7-9t7 9', TEAL, 2.6), box(-6, -10, 12, 10, SLATE), round(0, -5, 3.4, '#ffe58a')),
      thing('a pack of batteries', solid('M-6-17v-3h4v3zM2-17v-3h4v3z', STEEL), box(-8, -17, 7, 17, GOLD), box(1, -17, 7, 17, GOLD), line('M-7-5h5M2-5h5', INK, 3)),
      thing('a spare bulb', solid('M-3.500-7c0-4-5-5-5-10a8.500 7.500 0 0 1 17 0c0 5-5 6-5 10z', '#fff3a6'), box(-4, -7, 8, 7, STEEL)),
    ],
  },
  {
    name: 'bunk room',
    big: [
      thing('a bed', solid('M-25-17h50v11h-50z', CREAM), solid('M-9-19h29q5 0 5 5v8h-34z', '#3f7fb0'), line('M-26-26V0M26-18V0', '#8a5a3b', 5), solid('M-23-23h13v7h-13z', '#fff')),
      thing('a trunk', box(-16, -17, 32, 17, WOOD), solid('M-17-17q0-9 9-9H8q9 0 9 9z', '#bd7d4d'), box(-3, -19, 6, 7, GOLD)),
      thing('a wardrobe', box(-16, -36, 32, 36, '#bd7d4d'), line('M0-36V0'), line('M-4-19v4M4-19v4', CREAM, 3), line('M-12-30h8M4-30h8', '#8a5a3b')),
    ],
    small: [
      thing('a pile of books', box(-8, -5, 16, 5, RED), box(-6, -10, 14, 5, TEAL), box(-8, -15, 13, 5, GOLD)),
      thing('a teddy bear', round(-5, -21, 2.8, '#bd8a5e'), round(5, -21, 2.8, '#bd8a5e'), round(0, -7, 7, '#bd8a5e'), round(0, -16, 6, '#bd8a5e'), line('M-2-17v.1M2-17v.1')),
      thing('an alarm clock', round(-5, -19, 3, RED), round(5, -19, 3, RED), line('M-5-1l-2 1M5-1l2 1'), round(0, -10, 8.5, CREAM), line('M0-15v5l3 3')),
      thing('a folded blanket', solid('M-8-6h16q2 3 0 6H-8q-2-3 0-6z', '#7fb4d6'), solid('M-8-12h16q2 3 0 6H-8q-2-3 0-6z', '#f4d9a8'), line('M2-12v12', RED, 2.6)),
      thing('a night light', solid('M-7-3q-2-15 7-17 9 2 7 17z', '#ffe58a'), box(-6, -4, 12, 4, PLUM)),
      thing('a pair of socks', solid('M-8-20h6v12l-1 7h-5q-3-3 0-6zM2-20h6v12l-1 7H2q-3-3 0-6z', RED), line('M-7-15h4M3-15h4', CREAM, 3)),
    ],
  },
  {
    name: 'first aid room',
    big: [
      thing('a medicine cupboard', box(-15, -36, 30, 36, '#8fc2dc'), line('M0-36V0M-4-19v4M4-19v4')),
      thing('a bench', solid('M-14-14h28v5h-28zM-11-9h5l-2 9h-5zM6-9h5l2 9H8z', RED)),
      thing('a washstand', line('M0-26v-8h8v4', INK, 5), line('M0-26v-8h8v4', STEEL, 2.4), solid('M-17-26h34q-1 12-12 12H-5q-11 0-12-12z', '#fff'), box(-5, -14, 10, 14, STEEL)),
    ],
    small: [
      thing('a first aid box', line('M-3-15v-4h6v4'), box(-9, -15, 18, 15, '#fff'), solid('M0-3c-7-4-6-9-3-9 2 0 3 2 3 2s1-2 3-2c3 0 4 5-3 9z', RED, 1.6)),
      bottle('a bottle of soap', '#7fc3b4'),
      thing('a roll of bandage', solid('M0-4h9V0H0z', CREAM, 2), round(-1, -8, 8, CREAM), round(-1, -8, 3, '#e9a792')),
      thing('a box of plasters', box(-8, -13, 16, 13, GOLD), line('M-3.500-4.500l7-4', CREAM, 5), line('M-.5-6.300l1-.5', RED)),
      thing('a hot water bottle', box(-2.5, -23, 5, 6, CREAM), solid('M-7-14q0-4 7-4t7 4v10q0 4-7 4t-7-4z', RED), line('M-3-12v7M3-12v7', '#f6a78e')),
      thing('a stack of towels', solid('M-8-5H8v5H-8z', '#8fd3c4'), solid('M-8-10H8v5H-8z', '#fff'), solid('M-8-15H8v5H-8z', '#f3b8a8')),
    ],
  },
  {
    name: 'workshop',
    big: [
      thing('a workbench', line('M8-24l5-10', RED, 4), box(-11, -32, 14, 8, '#5b6580'), solid('M-22-18h6V0h-6zM16-18h6V0h-6zM-25-24h50v6h-50z', '#bd7d4d')),
      thing('a bucket', line('M-11-17q11-15 22 0'), solid('M-12-18h24L9 0H-9z', BLUE), line('M-7-13l1 8', '#bfe0f2', 3)),
      thing('a toolbox', line('M-9-17v-8H9v8', INK, 4), box(-19, -17, 38, 17, RED), line('M-18-10h36'), box(-4, -13, 8, 6, STEEL)),
    ],
    small: [
      thing('a roll of tape', round(0, -9, 9, GOLD), round(0, -9, 3.6, CREAM)),
      thing('a spanner', line('M-5-3L4-15', INK, 7.5), line('M-5-3L4-15', STEEL, 3.4), solid('M0-16q-1-7 6-7l-1 5 4 1q1 7-6 6z', STEEL)),
      thing('a ball of string', round(0, -8.5, 8.5, OAK), line('M-7-11q7-5 13 1M-8-6q8-5 15 2M-4-1q-2-8 4-15', '#8a5a3b', 1.8)),
      thing('a box of screws', box(-8, -11, 16, 11, SLATE), line('M-4-11v-4M0-11v-6M4-11v-4', STEEL, 2.8), line('M-4-5h8', CREAM, 3)),
      thing('a hammer', line('M0 0v-17', INK, 6.4), line('M0-1v-16', OAK, 2.6), solid('M-8-23H5l4 3-4 4H-8z', STEEL)),
      thing('a tin of paint', line('M-7-15q7-11 14 0'), box(-8, -15, 16, 15, STEEL), solid('M-8-15H8v5q-2 4-4 0-2-2-4 3-3 2-4-3-2-1-4 0z', TEAL, 2)),
    ],
  },
  {
    name: 'mushroom garden',
    big: [
      thing('a bed of mushrooms', line('M-14-14v-7M0-14v-10M14-14v-7', CREAM, 5), solid('M-23-20q9-14 18 0zM-10-23q10-16 20 0zM5-20q9-14 18 0z', RED), solid('M-25-14h50L21 0h-42z', WOOD)),
      thing('a watering can', line('M8-6l11-10M17-19l5 6M-9-15q-9 3 0 11', INK, 6), line('M8-6l11-10M17-19l5 6M-9-15q-9 3 0 11', TEAL, 3), box(-9, -19, 17, 19, TEAL)),
      thing('a lemon tree', line('M0-10v-12', '#8a5a3b', 4.4), solid(disc(0, -26, 11), GREEN), solid(disc(-5, -24, 2.6) + disc(5, -28, 2.6) + disc(3, -20, 2.6), '#ffd84a', 1.6), solid('M-10-12h20L7 0H-7z', CLAY)),
    ],
    small: [
      pot('a pot of mint', GREEN), pot('a pot of basil', '#8cc65a'),
      thing('a cactus', line('M-5-15v4h5M5-19v5H0', INK, 7), line('M-5-15v4h5M5-19v5H0', GREEN, 3), solid('M-3.500-8v-12q3.500-5 7 0v12z', GREEN), solid('M-6-8H6L5 0H-5z', CLAY)),
      thing('a packet of seeds', box(-7, -19, 14, 19, CREAM), line('M-6-15H6', RED, 3), solid(leaf(0, -3, -2.2, 8, 3) + leaf(0, -3, -0.9, 8, 3), GREEN, 1.6)),
      pot('a pot of chives', '#a9d84a'),
      thing('a trowel', solid('M-4-10h8v5q-1 4-4 5-3-1-4-5z', STEEL), line('M0-11v-9', INK, 6.4), line('M0-13v-6', RED, 3)),
    ],
  },
  {
    name: 'kitchen',
    big: [
      thing('a cool box', line('M-13-22v-8h26v8', INK, 6), line('M-13-22v-8h26v8', STEEL, 2.6), box(-19, -18, 38, 18, BLUE), box(-21, -23, 42, 6, CREAM), line('M-8-9H8', CREAM, 4)),
      thing('a table', solid('M-18-19h6V0h-6zM12-19h6V0h-6z', WOOD), solid('M-22-24h44v5l-5 6-6-5-5 5-6-5-6 5-6-5-5 5-5-6z', RED)),
      thing('a dresser', box(-17, -36, 34, 36, OAK), line('M-17-24h34M-17-13h34M0-13V0', '#8a5a3b'), round(-8, -29, 4, CREAM), round(3, -29, 4, BLUE), line('M-7-19h14', RED, 5)),
    ],
    small: [
      thing('a pan', line('M4-8h5', INK, 4.4), solid('M-9-12H5L4 0H-8z', '#5b6580'), line('M-6-8v4', '#8f9cc4', 2.6)),
      thing('a kettle', line('M-5-13q5-9 10 0'), line('M6-7l3-5', RED, 4), solid('M-8 0q-2-13 7-14 9 1 7 14z', RED), line('M-4-9q1-2 3-2', '#ffc0a8')),
      thing('a mug', line('M4-10q6 0 5 4-1 3-5 3'), box(-7, -13, 11, 13, CREAM), line('M-7-6H4', TEAL, 3)),
      thing('a salt shaker', solid('M-5 0l1-14h8l1 14z', '#fff'), solid('M-4-14q4-7 8 0z', STEEL), line('M-1-7h2', BLUE, 3)),
      thing('a bowl of nuts', round(-4, -11, 3, WOOD), round(0, -13, 3, OAK), round(4, -11, 3, WOOD), solid('M-9-10H9Q8 0 3 0h-6q-5 0-6-10z', TEAL)),
      thing('a tin of tea', box(-7, -16, 14, 16, '#3f7a63'), box(-5, -20, 10, 4, GOLD), solid(leaf(0, -4, -1.57, 9, 3.4), CREAM, 1.6)),
    ],
  },
  {
    name: 'den',
    big: [
      thing('an armchair', solid('M-18-15q0-15 12-15H6q12 0 12 15V0h-36z', '#c8453b'), box(-11, -14, 22, 9, '#e8705f'), solid('M-21-16h9V0h-9zM12-16h9V0h-9z', '#c8453b')),
      thing('a guitar', line('M2-18l7-18', '#6b4a3a', 4.4), solid('M-2 0c-9 0-11-10-4-14-5-6 2-13 6-9 4-4 11 3 6 9 7 4 5 14-4 14z', '#e0a04a'), solid(disc(0, -9, 2.4), INK, 1)),
      thing('a record player', solid('M-16-26q14-12 30-6L2-19z', GOLD), line('M2-19v5', INK, 4), box(-17, -14, 34, 14, WOOD), solid('M-12-14q12-6 24 0z', INK), line('M-9-7h18', GOLD, 3)),
    ],
    small: [
      thing('two board games', box(-9, -6, 18, 6, TEAL), box(-7, -12, 14, 6, GOLD), line('M-3-9h6', RED, 2.6)),
      thing('a snow globe', round(0, -13, 8.5, '#dff1f5'), solid('M-5-8l5-9 5 9z', GREEN, 1.8), box(-7, -6, 14, 6, WOOD)),
      thing('a gold star', solid('M0-22l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z', '#ffc640')),
      thing('a family photo', box(-8, -20, 16, 20, GOLD), box(-5, -17, 10, 14, '#dff1f5'), solid('M-4-4q0-6 4-6t4 6z', TEAL, 1.6), round(0, -12, 2.6, '#f2b59b')),
      thing('a pack of cards', solid('M-8-14l8-4 4 13-8 4z', CREAM, 2), solid('M-2-17H7V0h-9z', '#fff', 2), solid('M2.500-5l-3-4 3-4 3 4z', RED, 1)),
      thing('a toy train', solid('M-8-14h7v9h-7zM-1-10h8v5h-8zM3-10v-5h3v5z', RED, 2), round(-5, -3, 3, INK), round(4, -3, 3, INK)),
    ],
  },
]
