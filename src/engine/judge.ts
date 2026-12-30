/**
 * Decides whether a speech service understood a phrase. The service writes what it heard in the normal
 * script of the language, and may write the same sounds in several ways, so authors list the spellings.
 */
import { foldLetters, isOtherScript } from '../content/languages.ts'
import type { Phrase } from '../content/schema.ts'

/** Starting values. Change them here, after trying them with real speech. */
export const JUDGE = {
  /** Only this many guesses of the service count, best first. A lower one may match by luck. */
  guesses: 3,
  /** How much more than the phrase may be said, compared with its length. More is not the phrase any more. */
  extra: 0.3,
} as const

/** `unclear`: the answer is not even in the script of the language, so it says nothing about what was said. */
export type VerdictKind = 'understood' | 'partly' | 'other' | 'unclear'

export interface HeardPart {
  /** In the learner's letters. */
  say: string
  isHeard: boolean
}

export interface Verdict {
  kind: VerdictKind
  /** In the order of the phrase. */
  parts: HeardPart[]
  /** What else was heard, in the learner's letters. Only words that an author gave. */
  also: string[]
  /** The guess that decided, counted from 1. 0 when nothing in any guess matched. */
  guess: number
}

export type Judged = Pick<Phrase, 'lang' | 'say' | 'text' | 'parts' | 'orders' | 'mixUps'>
interface Known {
  say: string
  accept: readonly string[]
}

/** Two texts that are the same after this sound the same: width, case, spaces, signs, and letters that share a sound in the language. */
export const plainSpeech = (text: string, lang: string): string =>
  foldLetters(text.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, ''), lang)

const formsOf = ({ accept }: Known, lang: string): string[] => accept.map((form) => plainSpeech(form, lang)).filter((form) => form !== '')

interface Match {
  /** Which parts were found. */
  found: number[]
  /** Where, as start and end. */
  spans: [start: number, end: number][]
  length: number
}
const NO_MATCH: Match = { found: [], spans: [], length: 0 }

/** The most parts that are in the text in this order, without overlap. Longer spellings win a tie. */
function matchInOrder(heard: string, forms: readonly (readonly string[])[], order: readonly number[]): Match {
  const memo = new Map<string, Match>()
  const from = (place: number, position: number): Match => {
    const part = order[place]
    if (part === undefined) return NO_MATCH
    const key = `${place}/${position}`
    const known = memo.get(key)
    if (known) return known
    // Between equals the earlier part counts as heard.
    let best = from(place + 1, position)
    for (const form of forms[part] ?? []) {
      // Of one spelling, the first place leaves the most room for the parts after it.
      const start = heard.indexOf(form, position)
      if (start < 0) continue
      const end = start + form.length
      const rest = from(place + 1, end)
      const match: Match = { found: [part, ...rest.found], spans: [[start, end], ...rest.spans], length: form.length + rest.length }
      if (match.found.length > best.found.length || (match.found.length === best.found.length && match.length >= best.length)) best = match
    }
    memo.set(key, best)
    return best
  }
  return from(0, 0)
}

/** The text between the spans. */
function gaps(text: string, spans: Match['spans']): string[] {
  const ends = [0, ...spans.map(([, end]) => end)]
  const starts = [...spans.map(([start]) => start), text.length]
  return starts.map((start, index) => text.slice(ends[index], start)).filter((gap) => gap !== '')
}

/** The known words in these pieces of text, from left to right, the longest first. */
function wordsIn(pieces: readonly string[], known: readonly Known[], lang: string): string[] {
  const forms = known.flatMap((word) => formsOf(word, lang).map((form) => ({ form, say: word.say }))).toSorted((a, b) => b.form.length - a.form.length)
  return pieces.flatMap((piece) => {
    const words: string[] = []
    let position = 0
    while (position < piece.length) {
      const word = forms.find(({ form }) => piece.startsWith(form, position))
      if (word) words.push(word.say)
      position += word ? word.form.length : 1
    }
    return words
  })
}

export const partsOf = (phrase: Pick<Judged, 'say' | 'text' | 'parts'>): readonly Known[] =>
  phrase.parts ?? [{ say: phrase.say, accept: [phrase.text] }]

/**
 * Judges the guesses of the service, best first. `others` are phrases the learner may have mixed it up
 * with: their words are named when the phrase was not understood.
 */
export function judge(phrase: Judged, guesses: readonly string[], others: readonly Judged[] = [], limits: { guesses: number; extra: number } = JUDGE): Verdict {
  const parts = partsOf(phrase)
  const forms = parts.map((part) => formsOf(part, phrase.lang))
  const orders = [parts.map((_, index) => index), ...(phrase.orders ?? []).map((order) => order.map((place) => place - 1))]
  const bestMatch = (heard: string) =>
    orders
      .map((order) => matchInOrder(heard, forms, order))
      .reduce((best, match) => (match.found.length > best.found.length || (match.found.length === best.found.length && match.length > best.length) ? match : best))

  const text = plainSpeech(phrase.text, phrase.lang)
  // What the phrase itself has besides its parts, such as small words that may be left out.
  const allowed = text.length - bestMatch(text).length + limits.extra * text.length

  const verdicts = guesses.slice(0, limits.guesses).map((guess, index) => {
    const heard = plainSpeech(guess, phrase.lang)
    const { found, spans, length } = bestMatch(heard)
    const matched: VerdictKind = found.length === 0 ? 'other' : found.length === parts.length && heard.length - length <= allowed ? 'understood' : 'partly'
    // An understood phrase only names what the author warned about. The rest would be noise.
    const words = [...(phrase.mixUps ?? []), ...(matched === 'understood' ? [] : others.flatMap(partsOf))]
    const also = wordsIn(gaps(heard, [...spans].sort(([a], [b]) => a - b)), words, phrase.lang)
    const kind: VerdictKind = matched === 'other' && also.length === 0 && isOtherScript(heard, phrase.lang) ? 'unclear' : matched
    return {
      kind,
      parts: parts.map(({ say }, part) => ({ say, isHeard: found.includes(part) })),
      also,
      guess: found.length === 0 ? 0 : index + 1,
    }
  })
  const rank = ({ kind, parts: heard }: Verdict) => (kind === 'understood' ? Infinity : kind === 'unclear' ? -1 : heard.filter(({ isHeard }) => isHeard).length)
  return verdicts.reduce<Verdict>(
    (best, verdict) => (rank(verdict) > rank(best) ? verdict : best),
    verdicts[0] ?? { kind: 'other', parts: parts.map(({ say }) => ({ say, isHeard: false })), also: [], guess: 0 },
  )
}
