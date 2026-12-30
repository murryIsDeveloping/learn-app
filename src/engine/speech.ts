/** Rules for speaking and listening steps. */
import type { Phrase, StepOf } from '../content/schema.ts'

/** Every tile on screen: those of the answer, plus the ones that do not belong. */
export const buildTiles = (step: Pick<StepOf<'build'>, 'answers' | 'distractors'>): string[] => [
  ...(step.answers[0] ?? []),
  ...step.distractors,
]

/** Places where two orders of tiles differ, counted from 1. A tile that one of them lacks counts too. */
export function differences(tiles: readonly string[], answer: readonly string[]): number[] {
  const length = Math.max(tiles.length, answer.length)
  return Array.from({ length }, (_, index) => index + 1).filter((place) => tiles[place - 1] !== answer[place - 1])
}

/** The correct order that is most like what the learner built. The first one wins a tie. */
export function closestAnswer(
  answers: StepOf<'build'>['answers'],
  tiles: readonly string[],
): readonly string[] {
  return answers.reduce<readonly string[]>(
    (best, answer) => (differences(tiles, answer).length < differences(tiles, best).length ? answer : best),
    answers[0] ?? [],
  )
}

/** Speech services add spaces and punctuation as they like. */
const plain = (text: string): string =>
  text.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '')

export interface HeardPart {
  /** In Latin letters. */
  say: string
  isHeard: boolean
}

/**
 * Which parts of a phrase a speech service understood. It gives several guesses, and the one with the
 * most parts counts. The order of the parts does not matter.
 */
export function heardParts(
  phrase: Pick<Phrase, 'say' | 'text' | 'parts'>,
  guesses: readonly string[],
): HeardPart[] {
  const parts = phrase.parts ?? [{ say: phrase.say, accept: [phrase.text] }]
  const results = ['', ...guesses].map((guess) => {
    const heard = plain(guess)
    return parts.map(({ say, accept }) => ({
      say,
      isHeard: accept.some((form) => plain(form) !== '' && heard.includes(plain(form))),
    }))
  })
  const count = (result: readonly HeardPart[]) => result.filter((part) => part.isHeard).length
  return results.reduce((best, result) => (count(result) > count(best) ? result : best))
}
