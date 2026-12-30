import type { PathPoint } from '../types.ts'
import { branchCurve } from '../tree/trail.ts'

/** How far each lesson leans from the middle. */
export const TUNNEL_LEANS: readonly number[] = [-50, 52, 60, -14, -66, -40, 46]

/** The path of a unit as a tunnel: dug where the learner has been, and marked out ahead. */
export function TunnelLine({ points }: { points: readonly PathPoint[] }) {
  const parts = { dug: '', ahead: '' }
  points.slice(1).forEach((to, index) => {
    const from = points[index]
    if (from) parts[from.isDone ? 'dug' : 'ahead'] += branchCurve(from, to)
  })
  return (
    <>
      {parts.ahead && <path className="tunnel-ahead" d={parts.ahead} />}
      {parts.dug && <><path className="tunnel-edge" d={parts.dug} /><path className="tunnel" d={parts.dug} /><path className="tunnel-rungs" d={parts.dug} /></>}
    </>
  )
}
