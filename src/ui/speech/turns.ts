/** Which voice says a phrase. They take turns, so that a learner does not get used to one. In memory only. */
import type { PlayablePhrase, Voice } from '../../content/phrases.ts'

const turns = new Map<string, number>()

/** The main voice the first time. */
export function voiceFor(phrase: PlayablePhrase): Voice {
  const voices = [phrase, ...phrase.otherVoices]
  return voices[(turns.get(phrase.audioUrl) ?? 0) % voices.length] ?? phrase
}

/** The phrase was met, so the next time is for the next voice. */
export function takeTurn(phrase: PlayablePhrase): void {
  turns.set(phrase.audioUrl, (turns.get(phrase.audioUrl) ?? 0) + 1)
}
