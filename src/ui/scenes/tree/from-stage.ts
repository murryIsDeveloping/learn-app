/** Everything the tree shows, from the numbers of a world. */
import type { StageData } from '../../../engine/index.ts'
import { isResting } from '../rest.ts'
import type { TreeUnit } from './grow.ts'
import { displayFrom, seasonOf } from './look.ts'
import { thirstFor, treeProgress, type SprigSpot } from './progress.ts'
import type { Season } from './season.ts'
import type { Display } from './shelf.ts'

export function treeFrom(data: StageData): {
  units: TreeUnit[]
  newest: SprigSpot | null
  season: Season
  thirst: number
  isResting: boolean
  display: Display
} {
  return {
    ...treeProgress(data.units.map(({ lessons, doneAt }) => ({ lessons, isDone: doneAt !== null }))),
    season: seasonOf(data),
    thirst: thirstFor(data.due),
    isResting: isResting(data.daysAway),
    display: displayFrom(data.look, data.level),
  }
}
