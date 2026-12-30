import { branchCurve, branchWidth, type TrailPoint } from './trail.ts'

/** The path of a unit as a branch that gets thinner as it grows. What is still to come is dotted. */
export function BranchLine({ points }: { points: readonly TrailPoint[] }) {
  const pieces = points.slice(1).flatMap((to, index) => {
    const from = points[index]
    return from ? [{ index, path: branchCurve(from, to), isWalked: from.isDone }] : []
  })
  const walked = pieces.filter((piece) => piece.isWalked)
  return (
    <>
      {pieces.filter((piece) => !piece.isWalked).map(({ index, path }) => <path key={index} className="branch-ahead" d={path} />)}
      {/* All outlines first, so that the pieces join into one branch. */}
      {walked.map(({ index, path }) => <path key={index} className="branch-outline" style={{ strokeWidth: branchWidth(index) }} d={path} />)}
      {walked.map(({ index, path }) => <path key={index} className="branch-wood" style={{ strokeWidth: branchWidth(index) - 6 }} d={path} />)}
      {walked.map(({ index, path }) => <path key={index} className="branch-grain" d={path} />)}
    </>
  )
}
