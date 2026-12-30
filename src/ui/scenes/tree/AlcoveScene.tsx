import { useId } from 'react'
import { noise } from '../../lib/noise.ts'
import { leaf, round } from '../../lib/shapes.ts'
import type { Season } from './season.ts'

const FLAKES = 13

/** What drifts past the window: petals, leaves or snow. Nothing in summer. */
function driftPath(season: Season): string {
  if (season === 'summer') return ''
  return Array.from({ length: FLAKES }, (_, index) => {
    const [x, y, angle] = [96 + 188 * noise('drift-x', index), 18 + 150 * noise('drift-y', index), noise('drift-turn', index) * 6]
    if (season === 'winter') {
      const r = round(2 + 2 * noise('flake', index))
      return `M${round(x - r)} ${round(y)}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z`
    }
    return season === 'autumn' ? leaf(x, y, angle, 11, 5) : leaf(x, y, angle, 8, 4.5)
  }).join('')
}

/**
 * Where the tree stands: a wall, a shelf, and a round window with the real season outside. It fills its
 * container and keeps the shelf at the bottom. `isLow` is for wide and low containers such as a card.
 */
export function AlcoveScene({ season, isLow = false }: { season: Season; isLow?: boolean }) {
  const id = useId()
  const drift = driftPath(season)
  return (
    <svg className={`scene-view alcove in-${season}`} viewBox="0 0 380 262" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs><clipPath id={id}><circle cx="190" cy="108" r="97" /></clipPath></defs>
      <rect className="alcove-wall" width="380" height="262" />
      <path className="alcove-side" d="M0 0h42v262H0zM338 0h42v262h-42z" />
      <path className="alcove-post" d="M42 0v262M338 0v262" />
      <g {...(isLow ? { transform: 'translate(41 93) scale(0.78)' } : {})}>
        <circle className="alcove-frame" cx="190" cy="108" r="104" />
        <g clipPath={`url(#${id})`}>
          <rect className="alcove-sky" x="80" width="220" height="220" />
          <circle className="alcove-light" cx="248" cy="52" r="19" />
          <path className="alcove-hill" d="M80 142c24-30 44-34 62-14 20-34 48-38 70-4 20-20 42-22 90 18v90H80z" />
          <path className="alcove-hill is-near" d="M80 170c40-26 78-18 110-6s70 6 112-10v70H80z" />
          {drift && <path className="alcove-drift" d={drift} />}
        </g>
        <circle className="alcove-edge" cx="190" cy="108" r="97" />
      </g>
      <rect className="alcove-shelf" y="226" width="380" height="40" />
      <path className="alcove-edge" d="M0 226h380" />
      <path className="alcove-grain" d="M14 240h96M150 246h120M300 238h64" />
    </svg>
  )
}
