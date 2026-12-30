import type { ScreenProps } from '../types.ts'
import { dayAndMonth } from '../../lib/day-and-month.ts'
import { describeTree } from './describe.ts'
import { displayFrom, lookChange } from './look.ts'
import { SHELF, isUnlocked } from './shelf.ts'
import { treeFrom } from './from-stage.ts'
import { TreeFacts, TreeShelf } from './TreeShelf.tsx'
import { TreeStage } from './TreeStage.tsx'

/** The tree up close, and what stands with it. */
export function YourTree({ data, onLook }: ScreenProps) {
  const { newest: _, ...tree } = treeFrom(data)
  const display = displayFrom(data.look, data.level)
  const first = Math.min(...data.units.flatMap((unit) => unit.lessons.map((lesson) => lesson.finishedAt)).filter((time) => time > 0))
  return (
    <>
      <TreeStage use="tree" {...tree} label={describeTree(tree)} />
      <TreeFacts
        sprigs={tree.units.reduce((sum, unit) => sum + unit.sprigs.length, 0)}
        shaped={tree.units.filter((unit) => unit.isDone).length}
        since={Number.isFinite(first) ? dayAndMonth(first, data.timeZone) : 'Soon'}
      />
      <h2 className="section-title">On the shelf <small>{SHELF.filter((item) => isUnlocked(item, data.level)).length} of {SHELF.length}</small></h2>
      <TreeShelf level={data.level} display={display} onChange={(next) => onLook(lookChange(display, next))} />
    </>
  )
}
