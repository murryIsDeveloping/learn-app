/** A phrase made of other phrases: new to the learner as a whole, but without a word that is new. */
import { partsOf, plainSpeech } from '../engine/judge.ts'
import type { Phrase } from './schema.ts'
import { findCycle } from './step-checks.ts'

/** The pieces of a text that none of the forms cover, when as much as possible is covered. */
export function uncovered(text: string, forms: readonly string[]): string[] {
  /** For the text from each place on: how much is left over, and how far the form that is used there goes. */
  const best: { left: number; next: number; isCovered: boolean }[] = []
  best[text.length] = { left: 0, next: text.length, isCovered: true }
  for (let place = text.length - 1; place >= 0; place--) {
    let choice = { left: (best[place + 1]?.left ?? 0) + 1, next: place + 1, isCovered: false }
    for (const form of forms) {
      const left = best[place + form.length]?.left
      if (left !== undefined && left < choice.left && text.startsWith(form, place)) choice = { left, next: place + form.length, isCovered: true }
    }
    best[place] = choice
  }
  const pieces: string[] = []
  let piece = ''
  for (let place = 0; place < text.length; place = best[place]?.next ?? text.length) {
    if (best[place]?.isCovered) {
      if (piece) pieces.push(piece)
      piece = ''
    } else piece += text.charAt(place)
  }
  return piece ? [...pieces, piece] : pieces
}

/** One letter is a small word such as "y" or を. A single Han character can be any word, so it is not. */
const isSmallWord = (piece: string): boolean => /^\p{L}$/u.test(piece) && !/\p{Script=Han}/u.test(piece)

export function checkMadeOf(phrases: readonly Phrase[]): { field: string; problem: string; fix: string }[] {
  const byId = new Map(phrases.map((phrase) => [phrase.id, phrase]))
  const findings = phrases.flatMap((phrase, index) => {
    if (!phrase.madeOf) return []
    const field = `phrases[${index}].madeOf`
    const unknown = phrase.madeOf.filter((id) => !byId.has(id))
    if (unknown.length > 0) {
      return [{ field, problem: `there is no phrase ${unknown.map((id) => `"${id}"`).join(', ')}`, fix: 'use ids of phrases in this module. A phrase of an earlier module needs a copy here' }]
    }
    const pieces = phrase.madeOf.flatMap((id) => {
      const piece = byId.get(id)
      return piece ? [piece.text, ...partsOf(piece).flatMap(({ accept }) => accept)].map((text) => plainSpeech(text, piece.lang)) : []
    })
    const left = uncovered(plainSpeech(phrase.text, phrase.lang), pieces).filter((piece) => !isSmallWord(piece))
    return left.length === 0
      ? []
      : [{ field, problem: `does not cover ${left.map((piece) => `"${piece}"`).join(', ')} in "text", so a word may be new`, fix: 'add the phrase that teaches it, or list this spelling in "accept" of the part that does' }]
  })
  const circle = findCycle(new Map(phrases.map(({ id, madeOf }) => [id, madeOf ?? []])))
  if (circle) findings.push({ field: `phrases[${phrases.findIndex(({ id }) => id === circle[0])}].madeOf`, problem: `phrases are made of each other in a circle: ${circle.join(' -> ')}`, fix: 'let one of them be made of smaller phrases only' })
  return findings
}
