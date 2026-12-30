import { railway, type Stop } from './line.ts'

/** The path of a unit as a railway line: solid where the train has been, and hollow ahead. */
export function RailLine({ points }: { points: readonly Stop[] }) {
  const { travelled, ahead } = railway(points)
  return (
    <>
      {ahead && <><path className="rail-ahead" d={ahead} /><path className="rail-ahead-gap" d={ahead} /><path className="rail-ahead-dash" d={ahead} /></>}
      {travelled && <><path className="rail-outline" d={travelled} /><path className="rail" d={travelled} /></>}
    </>
  )
}
