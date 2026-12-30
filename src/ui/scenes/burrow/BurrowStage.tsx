import type { StageData } from '../../../engine/index.ts'
import type { GuideMood } from '../GuideFace.tsx'
import { isResting } from '../rest.ts'
import { BurrowScene } from './BurrowScene.tsx'
import { viewOf, type BurrowUse } from './plan.ts'
import { digBurrow } from './rooms.ts'
import { Tuck } from './Tuck.tsx'

const GUIDE_SIZES: Record<BurrowUse, number> = { home: 104, card: 90, finish: 120 }

/** The burrow where it is newest, and Tuck. For the home screen, the chooser and the end of a lesson. */
export function BurrowStage({ use, data, mood, isNew = false, isReview = false, isQuiet = false }: {
  use: BurrowUse
  data: StageData
  /** Of Tuck. By default he sleeps after a long break. */
  mood?: GuideMood | undefined
  /** The newest thing or room came just now. */
  isNew?: boolean
  /** The end of a review. */
  isReview?: boolean
  isQuiet?: boolean
}) {
  const { rooms, newest } = digBurrow(data.units)
  const isAsleep = isResting(data.daysAway)
  return (
    <div className={`stage burrow-stage is-${use}`}>
      <BurrowScene rooms={rooms} view={viewOf(use, newest?.room ?? null)} due={data.due} isChecked={isReview} fresh={isNew ? newest : null} isResting={isAsleep} />
      <Tuck mood={mood ?? (isAsleep ? 'sleep' : 'idle')} size={GUIDE_SIZES[use]} isQuiet={isQuiet} />
    </div>
  )
}
