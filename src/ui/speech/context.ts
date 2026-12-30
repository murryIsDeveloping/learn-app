import { createContext } from 'react'
import type { PlayablePhrase } from '../../content/index.ts'
import type { VoiceProblem } from './problems.ts'

/** Finds the phrases of the module on screen. */
export const PhraseContext = createContext<(phraseId: string) => PlayablePhrase | undefined>(() => undefined)

/** What happened, for the result box of the "Try speaking" screen. Lessons do not listen. */
export type SpeechEvent =
  | { kind: 'played' }
  | { kind: 'recorded'; seconds: number; bytes: number; type: string }
  | { kind: 'replayed' }
  /** `detail` is the browser's own name for it. */
  | { kind: 'problem'; problem: VoiceProblem; detail: string }
  | { kind: 'checked'; say: string; heard: number; of: number; missed: string[] }

export const SpeechLog = createContext<(event: SpeechEvent) => void>(() => {})
