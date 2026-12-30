import type { GuideMood } from '../GuideFace.tsx'
import { AlcoveScene } from './AlcoveScene.tsx'
import { BonsaiTree, type BonsaiTreeProps } from './BonsaiTree.tsx'
import { Koke } from './Koke.tsx'

export type StageUse = 'home' | 'card' | 'finish' | 'tree'

const SIZES: Record<StageUse, { tree: number; guide: number }> = {
  home: { tree: 246, guide: 104 },
  card: { tree: 178, guide: 78 },
  finish: { tree: 306, guide: 112 },
  tree: { tree: 336, guide: 0 },
}

/** The tree in its place, for the home screen, the chooser, the end of a lesson and its own screen. */
export function TreeStage({ use, mood, ...tree }: Omit<BonsaiTreeProps, 'size'> & {
  use: StageUse
  /** Of Koke. By default she sleeps while the tree rests. */
  mood?: GuideMood | undefined
}) {
  const sizes = SIZES[use]
  return (
    <div className={`stage tree-stage is-${use}`}>
      <AlcoveScene season={tree.season} isLow={use === 'card'} />
      <BonsaiTree {...tree} size={sizes.tree} />
      {sizes.guide > 0 && <Koke mood={mood ?? (tree.isResting ? 'sleep' : use === 'finish' ? 'cheer' : 'idle')} size={sizes.guide} />}
    </div>
  )
}
