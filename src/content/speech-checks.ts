/** Rules for phrases and for the steps that use them. Pure, like step-checks.ts. */
import type { Phrase } from './schema.ts'
import { findDuplicates, normaliseText, type Problem } from './step-checks.ts'

/** How often each text is there. */
function countTexts(texts: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const text of texts) counts.set(text, (counts.get(text) ?? 0) + 1)
  return counts
}

/** Every answer must be another order of the first one, because those are the tiles on screen. */
export function checkBuild(step: {
  answers: readonly (readonly string[])[]
  distractors: readonly string[]
}): Problem[] {
  const problems: Problem[] = []
  const tiles = countTexts(step.answers[0] ?? [])
  step.answers.forEach((answer, index) => {
    const used = countTexts(answer)
    const extra = [...used].filter(([text, count]) => count > (tiles.get(text) ?? 0)).map(([text]) => text)
    const unused = [...tiles].filter(([text, count]) => count > (used.get(text) ?? 0)).map(([text]) => text)
    if (extra.length > 0) {
      problems.push({
        path: ['answers', index],
        problem: `cannot be built: ${extra.map((text) => JSON.stringify(text)).join(', ')} is not on enough tiles, because the first answer decides which tiles there are`,
        fix: 'use the same tiles as in the first answer, spelled the same way, in another order',
      })
    } else if (unused.length > 0) {
      problems.push({
        path: ['answers', index],
        problem: `leaves out ${unused.map((text) => JSON.stringify(text)).join(', ')} from the first answer`,
        fix: 'use every tile of the first answer once, in another order',
      })
    }
  })
  for (const { index } of findDuplicates(step.answers.map((answer) => JSON.stringify(answer)))) {
    problems.push({ path: ['answers', index], problem: 'is the same as an earlier answer', fix: 'remove it' })
  }
  const right = new Set((step.answers[0] ?? []).map(normaliseText))
  const seen = new Set<string>()
  step.distractors.forEach((distractor, index) => {
    const text = normaliseText(distractor)
    if (right.has(text) || seen.has(text)) {
      problems.push({
        path: ['distractors', index],
        problem: `${JSON.stringify(distractor)} is already on another tile`,
        fix: 'replace it with a tile that belongs in no answer',
      })
    }
    seen.add(text)
  })
  return problems
}

/** Another order must use every part once, and differ from the normal one. */
export function checkOrders(phrase: { parts?: readonly unknown[] | undefined; orders?: readonly (readonly number[])[] | undefined }): Problem[] {
  const normal = (phrase.parts ?? []).map((_, index) => index + 1)
  const seen = new Set([normal.join()])
  return (phrase.orders ?? []).flatMap((order, index) => {
    const path = ['orders', index]
    if (order.toSorted((a, b) => a - b).join() !== normal.join()) {
      return [{ path, problem: `does not have each of the ${normal.length} parts once`, fix: 'list the number of every part, counted from 1, for example [2, 1, 3]' }]
    }
    if (seen.has(order.join())) return [{ path, problem: 'is the normal order, or one that is already listed', fix: 'remove it' }]
    seen.add(order.join())
    return []
  })
}

/** Every audio file of a phrase, and the field that names it. */
export function recordingsOf(phrase: Pick<Phrase, 'audio' | 'slow' | 'voices'>): { field: string; name: string }[] {
  return [phrase, ...(phrase.voices ?? [])].flatMap(({ audio, slow }, index) => {
    const path = index === 0 ? '' : `voices[${index - 1}].`
    return [{ field: `${path}audio`, name: audio }, ...(slow === undefined ? [] : [{ field: `${path}slow`, name: slow }])]
  })
}

export interface PhraseUse<S> {
  step: S
  field: 'phrase' | 'replyTo'
  phrase: string
}

/** Every phrase that a step plays or asks for. The line to answer comes before the answer. */
export function phraseUses<S extends { id: string; type: string; phrase?: string | undefined; replyTo?: string | undefined }>(
  steps: readonly S[],
): PhraseUse<S>[] {
  return steps.flatMap((step) =>
    (['replyTo', 'phrase'] as const).flatMap((field) => {
      const phrase = step[field]
      return phrase === undefined ? [] : [{ step, field, phrase }]
    }),
  )
}
