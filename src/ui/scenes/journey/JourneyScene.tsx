import { useId } from 'react'
import { noise } from '../../lib/noise.ts'
import { disc, round } from '../../lib/shapes.ts'
import { trainWidth } from './journey.ts'
import { Train } from './Train.tsx'

const STARS = Array.from({ length: 22 }, (_, index) => disc(380 * noise('sx', index), 100 * noise('sy', index), 0.8 + noise('sr', index))).join('')
const SLEEPERS = Array.from({ length: 20 }, (_, index) => `M${index * 20 + 4} 218h9v6h-9z`).join('')
/** The front of the train leaves room for Pon. Longer trains reach out of the picture. */
const FRONT_AT = 278

function House({ x, y, width, isRed = false }: { x: number; y: number; width: number; isRed?: boolean }) {
  const slope = round(width / 2 - 6)
  return (
    <>
      <rect className={`house ${isRed ? 'is-red' : ''}`} x={x} y={y} width={width} height="34" />
      <path className={`house-roof ${isRed ? 'is-red' : ''}`} d={`M${x - 7} ${y + 2}q8-3 ${slope}-19h26q${width / 2 - 14} 16 ${slope} 19z`} />
      <path className="house-window" d={`M${x + 7} ${y + 13}h8v9h-8zM${x + width - 16} ${y + 13}h8v9h-8z`} />
    </>
  )
}

const pole = (x: number) => `M${x} 214v-84M${x - 2} 138h26`

/**
 * The country going by: day in the light theme, night with lit windows in the dark one. It fills its
 * container and keeps the platform at the bottom. `isLow` is for wide and low containers such as a card.
 */
export function JourneyScene({ cars = 2, isLow = false }: { cars?: number; isLow?: boolean }) {
  const id = useId()
  return (
    <svg className="scene-view country" viewBox="0 0 380 262" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop className="sky-top" offset="0" /><stop className="sky-middle" offset="0.75" /><stop className="sky-low" offset="1" />
        </linearGradient>
      </defs>
      <rect width="380" height="262" fill={`url(#${id})`} />
      <path className="country-stars" d={STARS} />
      <circle className="country-light" cx="66" cy={isLow ? 122 : 50} r="19" />
      <path className="country-clouds" transform={`translate(-20 ${isLow ? 84 : 28})`} d="M286 40c4-12 24-12 28 0 12-3 20 12 8 17h-46c-12-4-4-19 10-17ZM104 74c3-9 18-9 21 0 9-2 15 9 6 13H96c-9-3-3-15 8-13Z" />
      <g {...(isLow ? { transform: 'translate(62 62) scale(0.62)' } : {})}>
        <path className="mountain" d="M96 168c50-14 76-104 100-116h28c24 12 52 102 104 116z" />
        <path className="mountain-snow" d="M196 52h28c9 5 18 21 26 38l-13-7-9 13-13-14-12 15-9-13-20 9c8-19 14-36 22-41Z" />
      </g>
      <path className="country-hills" d="M0 168c30-26 60-22 92-4 40-18 70-8 110 4 50-22 110-24 178-2v40H0z" />
      <House x={18} y={172} width={44} />
      <House x={300} y={170} width={50} isRed />
      <path className="country-field" d="M0 196h380v70H0z" />
      <path className="country-edge" d="M0 196h380" />
      <path className="country-poles" d={pole(-6) + pole(152) + pole(310)} />
      <path className="country-wire" d="M-10 138q90 9 170 0t160 0t80 0" />
      <Train cars={cars} x={FRONT_AT - trainWidth(cars)} y={158} />
      <path className="country-rail" d="M0 214h380" />
      <path className="country-sleepers" d={SLEEPERS} />
      <path className="platform" d="M0 230h380v40H0z" />
      <path className="country-edge" d="M0 230h380" />
      <path className="platform-line" d="M0 238h380" />
    </svg>
  )
}
