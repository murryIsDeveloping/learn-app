/** Pots, moss, stones and stands. Drawn around x = 0, with the soil at y = 0. */
import type { PotName, StandName } from './shelf.ts'
import { disc, round } from '../../lib/shapes.ts'
import { noise } from '../../lib/noise.ts'

/** Depth and foot as a share of the width at the rim. */
const POTS: Record<PotName, { depth: number; foot: number }> = {
  clay: { depth: 0.62, foot: 0.7 },
  tray: { depth: 0.25, foot: 0.86 },
  cobalt: { depth: 0.27, foot: 0.84 },
  celadon: { depth: 0.25, foot: 0.8 },
}

/** A pot for an old tree gets wider, not deeper. */
const MAX_DEPTH = 52

/** How far a pot reaches below the soil, feet included. */
export function potDepth(pot: PotName, width: number): number {
  return Math.min(MAX_DEPTH, Math.max(17, width * POTS[pot].depth)) + (pot === 'clay' ? 0 : 6)
}

export interface PotProps {
  pot: PotName
  width: number
  moss?: boolean
  stone?: boolean
  isDry?: boolean
  isSnowy?: boolean
}

export function Pot({ pot, width, moss = false, stone = false, isDry = false, isSnowy = false }: PotProps) {
  const half = width / 2
  const hasFeet = pot !== 'clay'
  const depth = potDepth(pot, width) - (hasFeet ? 6 : 0)
  const low = half * POTS[pot].foot
  const foot = width * 0.13
  const mounds = Math.max(3, Math.round(width / 24))
  const mossPath = Array.from({ length: mounds }, (_, index) =>
    disc(-half + 13 + (index * (width - 26)) / (mounds - 1), 1, 6 + 4 * noise('moss', index)),
  ).join('')
  const blades = Array.from({ length: Math.round(width / 9) }, (_, index) =>
    `M${round(-half + 12 + (index * 9 * (width - 20)) / width)} ${round(-3 - 3 * noise('fleck', index))}l1.4-2.4`,
  ).join('')
  return (
    <g className={`pot is-${pot}`}>
      {hasFeet && (
        <path
          className="pot-foot"
          d={`M${round(-low + 5)} ${round(depth - 2)}h${round(foot)}l-3 7h${round(6 - foot)}ZM${round(low - 5)} ${round(depth - 2)}h${round(-foot)}l3 7h${round(foot - 6)}Z`}
        />
      )}
      <ellipse className={`soil ${isDry ? 'is-dry' : ''}`} cy="-1" rx={round(half - 5)} ry="4.6" />
      {moss && <><path className="moss" d={mossPath} /><path className="moss-blades" d={blades} /></>}
      {stone && <Stone x={half * 0.42} />}
      <path className="pot-body" d={`M${round(-half + 3)} 3L${round(-low)} ${round(depth)}H${round(low)}L${round(half - 3)} 3Z`} />
      <path className="pot-shade" d={`M${round(half - 5)} 8L${round(low - 2)} ${round(depth - 2)}H${round(low - width * 0.2)}L${round(half - width * 0.19)} 8Z`} />
      <path className="pot-shine" d={`M${round(-half + 12)} 12L${round(-low + 7)} ${round(depth - 6)}`} />
      <rect className="pot-rim" x={round(-half)} width={round(width)} height="7.5" rx="3.2" />
      {isSnowy && (
        <path
          className="snow"
          d={`M${round(-half + 2)} 2q${round(width * 0.12)}-9 ${round(width * 0.26)}-5t${round(width * 0.22)} 0t${round(width * 0.24)}-1q${round(width * 0.14)}-3 ${round(width * 0.24)} 6Z`}
        />
      )}
    </g>
  )
}

export function Stone({ x = 0 }: { x?: number }) {
  return (
    <g transform={`translate(${round(x)} 0)`}>
      <path className="stone" d="M0 2c-3-9 3-19 11-20 7-1 7 5 12 7s6 9 4 13Z" />
      <path className="stone-shine" d="M7-7c1-4 3-7 6-7" />
    </g>
  )
}

/** How far a stand reaches below the pot. */
export const standDepth = (stand: StandName | null): number => (stand === 'table' ? 28 : stand === 'slab' ? 15 : 1)

export function Stand({ stand, width }: { stand: StandName; width: number }) {
  const half = width / 2
  if (stand === 'slab') {
    return (
      <>
        <path
          className="wood"
          d={`M${round(-half)} 6c4-6 ${round(half * 0.6)}-7 ${round(half)}-6s${round(half * 0.8)}-2 ${round(half)} 4-6 9-14 9H${round(-half + 12)}C${round(-half + 2)} 13 ${round(-half - 2)} 10 ${round(-half)} 6Z`}
        />
        <path className="wood-grain" d={`M${round(-half + 14)} 6q${round(half * 0.6)}-3 ${round(width - 40)} 0`} />
      </>
    )
  }
  return (
    <>
      <path className="wood is-dark" d={`M${round(-half + 8)} 8c2 10-1 16-5 20h11c5-5 6-13 6-20ZM${round(half - 8)} 8c-2 10 1 16 5 20h-11c-5-5-6-13-6-20Z`} />
      <rect className="wood is-red" x={round(-half)} width={round(width)} height="9" rx="3" />
      <path className="wood-grain" d={`M${round(-half + 7)} 4H${round(half - 26)}`} />
    </>
  )
}
