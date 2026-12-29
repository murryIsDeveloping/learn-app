import { createContext, useContext, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** The fixed bar at the bottom of the screen, in reach of a thumb. */
export const ActionBarContext = createContext<HTMLElement | null>(null)

/** Shows a step's own buttons in the action bar. */
export function StepAction({ children }: { children: ReactNode }) {
  const bar = useContext(ActionBarContext)
  return bar ? createPortal(children, bar) : <>{children}</>
}
