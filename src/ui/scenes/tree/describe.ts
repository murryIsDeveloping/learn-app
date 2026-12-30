/** The tree in words, for those who cannot see it. */
import { count } from '../../lib/count.ts'
import type { TreeUnit } from './grow.ts'
import { isThirsty } from './progress.ts'
import type { Season } from './season.ts'

export function describeTree({ units, season, thirst = 0, isResting = false }: {
  units: readonly TreeUnit[]
  season: Season
  thirst?: number
  isResting?: boolean
}): string {
  const sprigs = units.reduce((sum, unit) => sum + unit.sprigs.length, 0)
  if (sprigs === 0) return 'Your tree: a seedling with its first two leaves.'
  const shaped = units.filter((unit) => unit.isDone).length
  return [
    `Your tree in ${season}: ${count(sprigs, 'sprig', 'sprigs')}, ${count(shaped, 'unit', 'units')} shaped.`,
    season === 'winter' && 'Most sprigs are buds until spring.',
    isResting ? 'It is resting.' : isThirsty(thirst) && 'The soil is dry.',
  ].filter(Boolean).join(' ')
}
