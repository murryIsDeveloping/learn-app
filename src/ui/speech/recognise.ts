/**
 * Lets a speech service write down what the learner says. The voice then leaves this app:
 * Chrome hands it to the phone's speech service, on Android normally Google's.
 */
interface SpeechResult extends ArrayLike<{ transcript: string }> {
  isFinal: boolean
}
interface Recogniser {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  continuous: boolean
  onaudiostart: (() => void) | null
  onresult: ((event: { results: ArrayLike<SpeechResult> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type RecogniserClass = new () => Recogniser

const findRecogniser = (): RecogniserClass | undefined => {
  const scope = globalThis as { SpeechRecognition?: RecogniserClass; webkitSpeechRecognition?: RecogniserClass }
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition
}

export const canRecognise = (): boolean => findRecogniser() !== undefined

/** `code` is one of the Web Speech API. */
export class RecognitionError extends Error {
  readonly code: string
  constructor(code: string) {
    super(`Speech recognition: ${code}`)
    this.code = code
  }
}

/** Services sometimes never answer. */
export const GIVE_UP_MS = 15_000
/** The same, once the learner said that they are done. */
export const FINISH_MS = 5_000

/** Everything the service thinks it heard, best guess first. */
export function readGuesses(results: ArrayLike<SpeechResult>): string[] {
  const pieces = Array.from(results, (result) => Array.from(result, ({ transcript }) => transcript))
  const best = pieces.map(([first]) => first ?? '').join(' ')
  const others = pieces.length === 1 ? (pieces[0] ?? []).slice(1) : []
  return [best, ...others].filter((guess) => guess.trim() !== '')
}

export interface Listening {
  /** What was heard, best guess first. Rejects with a RecognitionError. */
  answer: Promise<string[]>
  /** The learner is done speaking. */
  finish: () => void
}

/** Listens once. `onReady` is the moment to start speaking. */
export function recognise(lang: string, signal: AbortSignal, onReady: () => void): Listening {
  const Recogniser = findRecogniser()
  if (!Recogniser) return { answer: Promise.reject(new RecognitionError('service-not-allowed')), finish: () => {} }
  const recogniser = new Recogniser()
  let giveUpIn: (milliseconds: number) => void = () => {}
  const answer = new Promise<string[]>((resolve, reject) => {
    let guesses: string[] = []
    let isReady = false
    let limit: ReturnType<typeof setTimeout>
    recogniser.lang = lang
    // Some phones never mark a result as final, so the latest one counts when it ends.
    recogniser.interimResults = true
    recogniser.maxAlternatives = 5
    recogniser.continuous = false

    const settle = (error: string | null) => {
      clearTimeout(limit)
      signal.removeEventListener('abort', cancel)
      document.removeEventListener('visibilitychange', onHidden)
      if (guesses.length > 0) resolve(guesses)
      else reject(new RecognitionError(error ?? 'no-speech'))
    }
    const cancel = () => {
      recogniser.abort()
      guesses = []
      settle('aborted')
    }
    // Nobody should be listened to by an app they left. Before it listens, a question of the phone can hide the page.
    const onHidden = () => document.hidden && isReady && cancel()
    giveUpIn = (milliseconds) => {
      clearTimeout(limit)
      limit = setTimeout(() => {
        recogniser.abort()
        // A service that never even listened is broken. That is not the learner being silent.
        settle(isReady ? 'no-speech' : 'no-answer')
      }, milliseconds)
    }
    giveUpIn(GIVE_UP_MS)
    signal.addEventListener('abort', cancel)
    document.addEventListener('visibilitychange', onHidden)

    recogniser.onaudiostart = () => {
      isReady = true
      onReady()
    }
    recogniser.onresult = ({ results }) => {
      guesses = readGuesses(results)
      if (results[results.length - 1]?.isFinal && guesses.length > 0) {
        recogniser.stop()
        settle(null)
      }
    }
    recogniser.onerror = ({ error }) => settle(error)
    recogniser.onend = () => settle(null)
    try {
      recogniser.start()
    } catch {
      settle('start')
    }
  })
  return {
    answer,
    finish: () => {
      recogniser.stop()
      giveUpIn(FINISH_MS)
    },
  }
}
