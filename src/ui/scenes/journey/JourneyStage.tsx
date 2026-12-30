import type { GuideMood } from '../GuideFace.tsx'
import { JourneyScene } from './JourneyScene.tsx'
import { carsFor } from './journey.ts'
import { PeraPera } from './PeraPera.tsx'
import { Pon } from './Pon.tsx'

export type StageUse = 'home' | 'card' | 'finish'
const GUIDE_SIZES: Record<StageUse, number> = { home: 112, card: 88, finish: 128 }

/** The train and Pon, for the home screen, the chooser and the end of a lesson. */
export function JourneyStage({ use, level, mood, isResting = false, isStation = false }: {
  use: StageUse
  /** The train grows with it. */
  level: number
  /** Of Pon. By default he sleeps after a long break. */
  mood?: GuideMood | undefined
  isResting?: boolean
  /** The end of a unit: the train pulls in, and a beaten Pera-Pera waits on the platform. */
  isStation?: boolean
}) {
  return (
    <div className={`stage journey-stage is-${use} ${isStation ? 'is-station' : ''}`}>
      <JourneyScene cars={carsFor(level)} isLow={use === 'card'} />
      {isStation && <PeraPera mood="beaten" size={118} />}
      <Pon mood={mood ?? (isResting ? 'sleep' : use === 'finish' ? 'cheer' : 'idle')} size={GUIDE_SIZES[use]} />
    </div>
  )
}
