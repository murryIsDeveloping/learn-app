import { useId } from 'react'
import { mix, round } from '../../lib/shapes.ts'

const RAYS = 12

/** Today's XP as the sun over a mossy hill. The numbers are always next to it. */
export function SunDial({ share, size = 84 }: { share: number; size?: number }) {
  const id = useId()
  const risen = Math.max(0, Math.min(1, share))
  const y = mix(84, 40, risen)
  const isFull = risen === 1
  const rays = Array.from({ length: RAYS }, (_, index) => {
    const angle = (index / RAYS) * Math.PI * 2
    const at = (distance: number) => `${round(50 + Math.cos(angle) * distance)} ${round(y + Math.sin(angle) * distance)}`
    return `M${at(23)}L${at(29)}`
  }).join('')
  return (
    <svg className={`sun-dial ${risen > 0.6 ? 'is-high' : ''} ${isFull ? 'is-full' : ''}`} viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <defs><clipPath id={id}><circle cx="50" cy="50" r="40" /></clipPath></defs>
      <g clipPath={`url(#${id})`}>
        <rect className="sun-sky" width="100" height="100" />
        <circle className="sun-disc" cx="50" cy={round(y)} r="17" />
        {isFull && <path className="sun-rays" d={rays} />}
        <path className="sun-hill" d="M4 74c14-16 30-16 46-6s32 6 50-6v40H4z" />
        <path className="sun-hill is-near" d="M4 84c18-10 40-4 56 0s28 0 40-6v26H4z" />
      </g>
      <circle className="sun-rim" cx="50" cy="50" r="40" />
    </svg>
  )
}
