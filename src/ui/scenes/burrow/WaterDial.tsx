import { useId } from 'react'
import { mix, round } from '../../lib/shapes.ts'

const BARREL = 'M22 16h56q10 34 0 70H22q-10-36 0-70z'

/** Today's XP as a barrel that fills up. Once it is full it stays full. The numbers are always next to it. */
export function WaterDial({ share, size = 84 }: { share: number; size?: number }) {
  const id = useId()
  const level = round(mix(86, 24, Math.max(0, Math.min(1, share))))
  return (
    <svg className={`water-dial ${share >= 1 ? 'is-full' : ''}`} viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <defs><clipPath id={id}><path d={BARREL} /></clipPath></defs>
      <g clipPath={`url(#${id})`}>
        <rect className="water-inside" width="100" height="100" />
        {share > 0 && <path className="water" d={`M0 ${level}q12-6 25 0t25 0 25 0 25 0v90H0z`} />}
      </g>
      <path className="water-hoops is-outline" d="M17 36h66M17 66h66" /><path className="water-hoops" d="M19 36h62M19 66h62" />
      <path className="water-barrel" d={BARREL} />
    </svg>
  )
}
