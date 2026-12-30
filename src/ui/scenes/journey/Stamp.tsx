import { useId } from 'react'
import type { StampMotif } from '../../../content/index.ts'
import { stampLetterSize, stampLook, stampRim } from './stamps.ts'

const WAVES = 'M-40 39q8-6 16 0t16 0 16 0 16 0 16 0'
/** In one colour. `is-paper` parts let the page show through. */
const MOTIFS: Record<StampMotif, { ink: string; paper?: string; lines?: string }> = {
  boat: { ink: 'M-2-30v40h4V-30ZM-4-28C-24-22-30-6-30 6h26zM4-20C18-14 24-4 25 6H4zM-34 12h68l-9 15h-50z', lines: 'M-40 34q8-7 16 0t16 0 16 0 16 0 16 0' },
  castle: {
    ink: 'M0-40l3 7c8 1 13 3 19 8l-5 2h-34l-5-2c6-5 11-7 19-8zM-14-21h28v8h-28zM-34-6c9-1 14-4 18-8h32c4 4 9 7 18 8l-5 4h-58zM-22 0h44v9h-44zM-44 17c11-1 17-4 21-9h46c4 5 10 8 21 9l-6 4h-76zM-30 23h60l7 17h-74z',
    paper: 'M-9-19v5M0-19v5M9-19v5M-14 2v6M-5 2v6M5 2v6M14 2v6M-24 31h12M-4 31h14M16 31h10M-30 37h10M-12 37h12M8 37h14',
  },
  peak: { ink: 'M11-24a11 11 0 1 1 22 0a11 11 0 1 1-22 0ZM-44 20C-32 14-24-1-16-12l5 6 5-9 6 7 6-7 5 8 5-5C24-1 32 14 44 20ZM-14-15C-11-21-8-26-5-28H5C8-26 11-21 13-16L6-10 0-17-7-8Z', lines: 'M-42 28q10-6 20 0t20 0 20 0 20 0M-32 37q8-6 16 0t16 0 16 0 14 0' },
  gate: { ink: 'M-42-32c26 7 58 7 84 0l-3 12c-24 5-54 5-78 0zM-33-6h66v8h-66zM-26-18h9l-3 52h-10zM17-18h9l4 52h-10zM-4-18h8v13h-8z', lines: WAVES },
}

export interface StampProps {
  /** Decides the shape, the ink and the tilt. */
  id: string
  /** Latin letters or anything else that fits on an arc. */
  place: string
  /** Counts from 1. */
  number: number
  /** Without a drawing, the emoji is pressed in one colour. */
  motif?: StampMotif | undefined
  icon?: string
  isEmpty?: boolean
  size?: number
}

/** A souvenir of a finished unit. Decorative: the name of the place is always next to it. */
export function Stamp({ id, place, number, motif, icon = '', isEmpty = false, size = 150 }: StampProps) {
  const key = useId()
  const { shape, ink, tilt } = stampLook(id)
  if (isEmpty) {
    return (
      <svg className="stamp is-empty" viewBox="-76 -76 152 152" width={size} height={size} aria-hidden="true">
        <path className="stamp-place" d={stampRim(shape, 66)} />
        <text className="stamp-number" y="8">{number}</text>
      </svg>
    )
  }
  const drawing = motif && MOTIFS[motif]
  return (
    <svg className={`stamp is-${ink}`} viewBox="-76 -76 152 152" width={size} height={size} aria-hidden="true">
      <defs>
        <path id={`${key}top`} d="M-46 0A46 46 0 0 1 46 0" />
        <path id={`${key}low`} d="M-58.5 0A58.5 58.5 0 0 0 58.5 0" />
        {/* Worn ink. */}
        <filter id={`${key}worn`} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="4" result="grain" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -9 6.3" result="mask" />
          <feComposite in="SourceGraphic" in2="mask" operator="in" />
        </filter>
        {/* Dark parts of an emoji become ink, light parts become paper. */}
        <filter id={`${key}flat`}>
          <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -1 -1 -0.6 2.6 0" result="shape" />
          <feFlood className="stamp-flood" />
          <feComposite in2="shape" operator="in" />
        </filter>
      </defs>
      <g transform={`rotate(${tilt})`} filter={`url(#${key}worn)`}>
        <path className="stamp-rim" d={stampRim(shape, 68)} />
        <path className="stamp-rim is-thin" d={stampRim(shape, 61)} />
        <text className="stamp-name" fontSize={stampLetterSize(place)}><textPath href={`#${key}top`} startOffset="50%">{place.toUpperCase()}</textPath></text>
        <g transform={`translate(0 9)${drawing ? ' scale(0.8)' : ''}`}>
          {drawing ? (
            <>
              <path className="stamp-ink" d={drawing.ink} />
              {drawing.paper && <path className="stamp-paper" d={drawing.paper} />}
              {drawing.lines && <path className="stamp-lines" d={drawing.lines} />}
            </>
          ) : <text className="stamp-icon" y="17" filter={`url(#${key}flat)`}>{icon}</text>}
        </g>
        <text className="stamp-stop"><textPath href={`#${key}low`} startOffset="50%">STOP {number}</textPath></text>
      </g>
    </svg>
  )
}
