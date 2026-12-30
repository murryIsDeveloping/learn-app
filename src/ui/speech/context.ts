import { createContext } from 'react'
import type { PlayablePhrase } from '../../content/index.ts'
import type { Judged, VerdictKind } from '../../engine/index.ts'
import type { VoiceProblem } from './problems.ts'

/** Finds the phrases of the module on screen. */
export const PhraseContext = createContext<(phraseId: string) => PlayablePhrase | undefined>(() => undefined)

/** Every phrase of that module, to name what the learner said instead. */
export const AllPhrases = createContext<() => readonly Judged[]>(() => [])

/** What happened, for the result box of the "Try speaking" screen. Lessons do not listen. */
export type SpeechEvent =
  | { kind: 'played' }
  | { kind: 'recorded'; seconds: number; bytes: number; type: string }
  | { kind: 'replayed' }
  /** `detail` is the browser's own name for it. */
  | { kind: 'problem'; problem: VoiceProblem; detail: string; say: string }
  | {
      kind: 'checked'
      say: string
      verdict: VerdictKind
      missed: string[]
      /** Which guess matched best among all of them, also those that do not count. 0 for none. */
      guess: number
      /** As the service wrote them. */
      guesses: string[]
      /** From the start of listening to the answer. */
      seconds: number
    }

export const SpeechLog = createContext<(event: SpeechEvent) => void>(() => {})
