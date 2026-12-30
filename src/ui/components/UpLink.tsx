import type { MouseEvent, ReactNode } from 'react'
import { navigate, toHash, type Route } from '../lib/router.ts'

/**
 * A link to the screen above. If the learner came from there it goes back, so that the screen is where
 * it was left and the back button does not run in circles.
 */
export function UpLink({ to, className = 'back-link', label, children }: { to: Route; className?: string; label?: string; children: ReactNode }) {
  const goUp = (event: MouseEvent) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    navigate(to, { replace: true })
  }
  return <a className={className} href={toHash(to)} aria-label={label} onClick={goUp}>{children}</a>
}
