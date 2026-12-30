/** Whether what is on screen is serious, see src/content/tone.ts. */
import { createContext, useContext, useLayoutEffect } from 'react'
import { holdQuiet } from './theme.ts'

export const QuietContext = createContext(false)

/** Inside, useScene() and useWorld() give the quiet version of the scene. */
export const useIsQuiet = (): boolean => useContext(QuietContext)

/** Calm colours for the whole page while the component is there. */
export function useQuietPage(isQuiet: boolean): void {
  useLayoutEffect(() => (isQuiet ? holdQuiet() : undefined), [isQuiet])
}

/** What a boss is called. A serious unit ends with a check, and nobody is beaten. */
export const bossWords = (isQuiet: boolean) =>
  isQuiet
    ? { name: 'Unit check', inText: 'unit check', open: 'Start the check', first: 'Pass the unit check above to open this', start: 'Start', quit: 'The check starts again next time. Everything you finished before is safe.' }
    : { name: 'Boss', inText: 'boss', open: 'Face the boss', first: 'Beat the boss above to open this', start: 'Bring it on', quit: 'The boss gets its breath back. Everything you finished before is safe.' }
