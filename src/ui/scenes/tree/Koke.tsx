import { GuideFace, Zzz, silent, type GuideMood } from '../GuideFace.tsx'
import { disc, leaf } from '../../lib/shapes.ts'

const MOSS = [[62, 40, 11], [78, 31, 12], [97, 27, 13], [117, 30, 12], [135, 39, 11]].map(([x = 0, y = 0, r = 0]) => disc(x, y, r)).join('')

const ARM_DOWN = 'M32 120c-14 2-24 12-22 22 2 9 13 10 20 4 6-5 12-10 17-16z'
const ARM_UP = 'M36 112C20 104 8 88 12 76c3-8 14-8 19 0 6 9 12 20 20 28z'

/**
 * Koke, a very old tortoise with a moss garden on her back. Never in a hurry. Decorative, like Bobbin:
 * whatever she reacts to is always said in text as well.
 */
export function Koke({ mood: asked = 'idle', size = 120 }: { mood?: GuideMood; size?: number }) {
  const mood = silent(asked)
  const arm = mood === 'cheer' ? ARM_UP : ARM_DOWN
  return (
    <svg className={`guide koke is-${mood}`} viewBox="0 -4 200 180" width={size} height={size * 0.9} aria-hidden="true">
      <g className="guide-float">
        <path className="koke-skin" d="M46 150c-14 0-20 8-18 16 1 4 6 6 12 6h22c5 0 8-4 7-9zM154 150c14 0 20 8 18 16-1 4-6 6-12 6h-22c-5 0-8-4-7-9z" />
        <path className="koke-skin" d={arm} />
        {mood === 'think'
          ? null
          : <path className="koke-skin" d={arm} transform="matrix(-1 0 0 1 200 0)" />}
        <path className="koke-shell" d="M22 138C16 72 54 32 100 32s84 40 78 106c-1 12-14 18-26 18H48c-12 0-25-6-26-18Z" />
        <path className="koke-rim" d="M22 138c1 12 14 18 26 18h104c12 0 25-6 26-18 0-5 0-9-1-13-7 11-17 16-29 16H52c-12 0-22-5-29-16-1 4-1 8-1 13Z" />
        <path className="koke-plates" d="M70 48 52 82l12 34M130 48l18 34-12 34M52 82l-24 12M148 82l24 12" />
        <g className="koke-sprout">
          <path className="koke-stem" d="M118 22c0-7-1-11-4-15" />
          <path className="koke-leaves" d={leaf(114, 8, -2.7, 15, 6) + leaf(115, 9, -0.5, 15, 6)} />
        </g>
        <path className="moss" d={MOSS} />
        <path className="moss-blades" d="M58 35l3-5M70 28l3-5M84 23l2-6M99 19l1-5M124 25l3-5M138 34l4-4M92 31l2-4M110 31l2-4M76 38l2-4M128 39l2-4" />
        {/* Shy or asleep, she pulls her head in a little. */}
        <g className="koke-head">
          <path className="koke-skin is-light" d="M100 74c28 0 45 15 45 39 0 27-18 47-45 47s-45-20-45-47c0-24 17-39 45-39Z" />
          <path className="koke-shine" d="M73 86c5-3 10-5 16-6" />
          <GuideFace mood={mood} y={36} />
        </g>
        {mood === 'think' && <path className="koke-skin" d="M176 122c2 14-8 30-26 34-9 2-18 0-20-6-2-7 4-11 11-12 8-1 13-5 17-12z" />}
        {mood === 'brave' && (
          <g className="koke-shears" transform="translate(-7 -2)">
            <path className="koke-blade" d="M176 134l-9-46c-1-7 7-8 9-2l7 46z" />
            <path className="koke-blade is-light" d="M184 134l14-43c2-6-5-9-8-3l-14 44z" />
            <circle className="koke-ring-outline" cx="172" cy="145" r="9" /><circle className="koke-ring" cx="172" cy="145" r="9" />
            <circle className="koke-ring-outline" cx="191" cy="144" r="9" /><circle className="koke-ring" cx="191" cy="144" r="9" />
          </g>
        )}
      </g>
      {mood === 'sleep' && <Zzz />}
    </svg>
  )
}
