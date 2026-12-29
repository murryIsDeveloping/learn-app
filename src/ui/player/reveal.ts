import { prefersReducedMotion } from '../lib/motion.ts'

/** Space kept around what is revealed. */
const MARGIN = 8

export interface Span {
  top: number
  bottom: number
}

/**
 * How far to scroll so that all of the spans show, or as many of the first ones as fit.
 * Positions are measured from the top of the visible area.
 */
export function scrollToShow(spans: readonly Span[], height: number): number {
  let shown: Span | null = null
  for (const span of spans) {
    const both: Span = shown
      ? { top: Math.min(shown.top, span.top), bottom: Math.max(shown.bottom, span.bottom) }
      : span
    if (shown && both.bottom - both.top > height - 2 * MARGIN) break
    shown = both
  }
  if (!shown) return 0
  const { top, bottom } = shown
  // Too tall to fit: start at its beginning.
  if (top < MARGIN || bottom - top > height - 2 * MARGIN) return top - MARGIN
  return Math.max(0, bottom - height + MARGIN)
}

/** What the learner needs to read next to the explanation, most important first. */
const NEEDED = ['.story-ending', '.is-missed', '.is-right', '.is-wrong']

/** The answer sheet takes room from the bottom. Keeps the marked answer in view above it. */
export function revealAnswer(pane: HTMLElement): void {
  const { top } = pane.getBoundingClientRect()
  const spans = NEEDED.flatMap((selector) => [...pane.querySelectorAll(selector)]).map((element) => {
    const box = element.getBoundingClientRect()
    return { top: box.top - top, bottom: box.bottom - top }
  })
  const distance = scrollToShow(spans, pane.clientHeight)
  if (distance !== 0) pane.scrollBy({ top: distance, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
}
