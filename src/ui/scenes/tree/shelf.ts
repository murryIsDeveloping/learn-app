/** What stands with the tree. Levels put things on the shelf, and the learner chooses what is out. */
export type PotName = 'clay' | 'tray' | 'cobalt' | 'celadon'
export type StandName = 'slab' | 'table'

/** What the learner has out. */
export interface Display {
  pot: PotName
  stand: StandName | null
  moss: boolean
  stone: boolean
}

export type ShelfItem = { name: string; level: number } & (
  | { kind: 'pot'; id: PotName }
  | { kind: 'stand'; id: StandName }
  | { kind: 'moss' | 'stone'; id: 'moss' | 'stone' }
)

export const SHELF: readonly ShelfItem[] = [
  { kind: 'pot', id: 'clay', name: 'Clay pot', level: 1 },
  { kind: 'pot', id: 'tray', name: 'Brown tray', level: 2 },
  { kind: 'moss', id: 'moss', name: 'Moss', level: 3 },
  { kind: 'pot', id: 'cobalt', name: 'Cobalt pot', level: 4 },
  { kind: 'stand', id: 'slab', name: 'Wood slab', level: 5 },
  { kind: 'stone', id: 'stone', name: 'Stone', level: 6 },
  { kind: 'pot', id: 'celadon', name: 'Celadon pot', level: 7 },
  { kind: 'stand', id: 'table', name: 'Low table', level: 9 },
]

export const isUnlocked = (item: ShelfItem, level: number): boolean => level >= item.level

export function isOut(item: ShelfItem, display: Display): boolean {
  switch (item.kind) {
    case 'pot':
      return display.pot === item.id
    case 'stand':
      return display.stand === item.id
    default:
      return display[item.kind]
  }
}

/** Puts an item out or away. A tree always has a pot, so choosing the one that is out changes nothing. */
export function choose(item: ShelfItem, display: Display): Display {
  switch (item.kind) {
    case 'pot':
      return { ...display, pot: item.id }
    case 'stand':
      return { ...display, stand: display.stand === item.id ? null : item.id }
    default:
      return { ...display, [item.kind]: !display[item.kind] }
  }
}

/** For a learner who never chose: the best of everything unlocked. */
export function defaultDisplay(level: number): Display {
  return SHELF.filter((item) => isUnlocked(item, level)).reduce<Display>(
    (display, item) => choose(item, display),
    { pot: 'clay', stand: null, moss: false, stone: false },
  )
}

/** What reaching a level puts on the shelf. */
export const newOnShelf = (levelBefore: number, levelAfter: number): ShelfItem[] =>
  SHELF.filter((item) => !isUnlocked(item, levelBefore) && isUnlocked(item, levelAfter))
