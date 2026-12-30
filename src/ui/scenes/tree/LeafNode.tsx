import { useId } from 'react'
import type { NodeStatus } from '../../../engine/index.ts'
import type { Season } from './season.ts'
import { leaf, sprigPath, sprigShine } from '../../lib/shapes.ts'

const SPOTS = [[0, 6], [-13, -3], [13, -5], [0, -15]] as const
const RADIUS = 13.5

/** A lesson on the branch: a bud, an opening bud, or a sprig that is as full as its stars. */
export function LeafNode({ status, stars = 0, season = 'summer', size = 58 }: { status: NodeStatus; stars?: number; season?: Season; size?: number }) {
  const id = useId()
  const isOpen = status === 'available'
  const spots = SPOTS.slice(0, 1 + Math.max(1, stars))
  return (
    <svg className={`leaf-node is-${status} in-${season}`} viewBox="-32 -36 64 72" width={size} height={size * 1.125} aria-hidden="true">
      {status === 'completed' ? (
        <>
          <defs><path id={id} d={sprigPath(RADIUS, 2, 1)} /></defs>
          <g className="sprig-outlines">{spots.map(([x, y], index) => <use key={index} href={`#${id}`} x={x} y={y} />)}</g>
          {spots.map(([x, y], index) => ({ x, y, index })).toSorted((a, b) => b.y - a.y).map(({ x, y, index }, order) => (
            <g key={index}>
              <use className={`sprig is-tone-${Math.min(2, order)}`} href={`#${id}`} x={x} y={y} />
              <path className="sprig-shine" d={sprigShine(RADIUS, index, x, y)} />
            </g>
          ))}
        </>
      ) : (
        <>
          <path className="bud-twig is-outline" d="M0 26C-2 14-1 6 0 0" />
          <path className="bud-twig" d="M0 26C-2 14-1 6 0 0" />
          {isOpen && <path className="bud-leaves" d={leaf(0, 8, -2.65, 29, 11) + leaf(0, 8, -0.5, 29, 11)} />}
          <path className="bud" d={`M0 14C-13 6-13-12 0-${isOpen ? 28 : 22}C13-12 13 6 0 14Z`} />
          <path className="bud-line" d={`M-1 8C-6-2-5-12 0-${isOpen ? 20 : 15}`} />
        </>
      )}
    </svg>
  )
}
