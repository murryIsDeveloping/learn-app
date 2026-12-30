/**
 * The optional check whether a speech service understands the learner. The voice then leaves this app:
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

/** Everything the service thinks it heard, best guess first. */
export function readGuesses(results: ArrayLike<SpeechResult>): string[] {
  const pieces = Array.from(results, (result) => Array.from(result, ({ transcript }) => transcript))
  const best = pieces.map(([first]) => first ?? '').join(' ')
  const others = pieces.length === 1 ? (pieces[0] ?? []).slice(1) : []
  return [best, ...others].filter((guess) => guess.trim() !== '')
}

/** Listens once. `onReady` is the moment to start speaking. Rejects with a RecognitionError. */
export function recognise(lang: string, signal: AbortSignal, onReady: () => void): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const Recogniser = findRecogniser()
    if (!Recogniser) return reject(new RecognitionError('service-not-allowed'))
    const recogniser = new Recogniser()
    let guesses: string[] = []
    recogniser.lang = lang
    // Some phones never mark a result as final, so the latest one counts when it ends.
    recogniser.interimResults = true
    recogniser.maxAlternatives = 5
    recogniser.continuous = false

    const settle = (error: string | null) => {
      clearTimeout(limit)
      signal.removeEventListener('abort', cancel)
      if (guesses.length > 0) resolve(guesses)
      else reject(new RecognitionError(error ?? 'no-speech'))
    }
    const cancel = () => {
      recogniser.abort()
      guesses = []
      settle('aborted')
    }
    const limit = setTimeout(() => {
      recogniser.abort()
      settle('no-speech')
    }, GIVE_UP_MS)
    signal.addEventListener('abort', cancel)

    recogniser.onaudiostart = onReady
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
}
