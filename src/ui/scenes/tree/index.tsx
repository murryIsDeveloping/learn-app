/** A bonsai that grows a sprig for every lesson. Koke looks after it, the Tangle overgrows it. */
import type { StageData } from '../../../engine/index.ts'
import type { Scene, ScreenProps } from '../types.ts'
import { BranchLine } from './BranchLine.tsx'
import { treeFrom } from './from-stage.ts'
import { Koke } from './Koke.tsx'
import { LeafNode } from './LeafNode.tsx'
import { hemisphereOf, seasonOf } from './look.ts'
import { SunDial } from './SunDial.tsx'
import { Tangle } from './Tangle.tsx'
import { BRANCH_LEANS } from './trail.ts'
import { TreeStage } from './TreeStage.tsx'
import { TREE_LINES, TREE_WORDS } from './words.ts'
import { YourTree } from './YourTree.tsx'

const HOME_MOODS = { lesson: undefined, boss: 'brave', nothing: 'cheer' } as const
const HALVES = [['south', 'Southern'], ['north', 'Northern']] as const

/** The tree without the sprig that would light up. */
function calmTree(data: StageData) {
  const { newest: _, ...tree } = treeFrom(data)
  return tree
}

/** The tree follows the real season, which depends on where the learner is. */
function Seasons({ data, onLook }: ScreenProps) {
  const now = hemisphereOf(data)
  return (
    <fieldset className="goal-picker">
      <legend>Seasons of your tree</legend>
      {HALVES.map(([value, label]) => (
        <label key={value} className={now === value ? 'is-picked' : ''}>
          <input type="radio" name="hemisphere" checked={now === value} onChange={() => onLook({ hemisphere: value })} />
          <strong>{label}</strong>
          <small>{seasonOf({ ...data, look: { hemisphere: value } })} now</small>
        </label>
      ))}
    </fieldset>
  )
}

export const tree: Scene = {
  className: 'scene-tree palette-grove',
  bar: { light: '#dbe6d8', dark: '#0f1f18' },
  Guide: Koke,
  Rival: Tangle,
  LessonMark: ({ data, ...mark }) => <LeafNode {...mark} season={seasonOf(data)} />,
  PathLine: BranchLine,
  leans: BRANCH_LEANS,
  hasStarsInTitle: true,
  DayMeter: SunDial,
  HomePicture: ({ next, data }) => {
    const parts = calmTree(data)
    return <TreeStage use="home" {...parts} mood={parts.isResting ? undefined : HOME_MOODS[next]} />
  },
  CardPicture: ({ data }) => <TreeStage use="card" {...calmTree(data)} />,
  FinishPicture: ({ kind, isFirst, isSmall, isQuiet, data }) => {
    const { newest, ...parts } = treeFrom(data)
    return (
      <TreeStage
        use={isSmall ? 'home' : 'finish'}
        mood={isQuiet ? 'idle' : 'cheer'}
        {...parts}
        {...(kind === 'review' && { isWatered: true, thirst: 0 })}
        fresh={isFirst ? newest : null}
        settled={isFirst && kind === 'boss' ? (newest?.unit ?? null) : null}
      />
    )
  },
  showcase: { title: 'Your tree', Screen: YourTree },
  SceneSettings: Seasons,
  words: TREE_WORDS,
  lines: TREE_LINES,
}
