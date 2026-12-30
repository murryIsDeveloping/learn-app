/** Picks what the guide and the rival say. The lines are in the scene. */
import type { Mood } from '../components/Mascot.tsx'
import type { Lines } from '../scenes/index.ts'

const pick = (lines: readonly string[], seed: number): string => lines[seed % lines.length] ?? ''

export const taunt = (lines: Lines, mood: keyof Lines['taunts'], seed: number): string => pick(lines.taunts[mood], seed)

export interface Reaction {
  title: string
  mood: Mood
}

/** Neighbouring seeds give neighbouring lines, so the guide never says the same thing twice in a row. */
export function reactTo(input: { correct: boolean; combo: number; isRetry: boolean; seed: number }, lines: Lines): Reaction {
  if (!input.correct) return { title: pick(lines.wrong, input.seed), mood: 'oops' }
  if (input.isRetry) return { title: pick(lines.rightAgain, input.seed), mood: 'happy' }
  if (input.combo >= 4) return { title: pick(lines.onFire, input.seed), mood: 'cheer' }
  return { title: pick(lines.right, input.seed), mood: 'happy' }
}
