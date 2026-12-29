import type { CSSProperties } from 'react'
import { useReducedMotion } from '../lib/motion.ts'

/** Wing dust and sparks instead of confetti. */
export function Sparks({ count = 26 }: { count?: number }) {
  if (useReducedMotion()) return null
  return (
    <div className="sparks" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => {
        // Golden angle: evenly scattered without randomness.
        const angle = index * 2.4
        const distance = 70 + ((index * 53) % 120)
        const style = {
          '--dx': `${Math.cos(angle) * distance}px`,
          '--dy': `${Math.sin(angle) * distance - 40}px`,
          '--delay': `${(index % 7) * 40}ms`,
          '--size': `${5 + (index % 4) * 3}px`,
        } as CSSProperties
        return <i key={index} className={`spark is-${index % 4}`} style={style} />
      })}
    </div>
  )
}
