/** What Bobbin says. Topic-neutral, because the next module could be about cheese. */
import type { Mood } from '../components/Mascot.tsx'

const RIGHT = ['Lit!', 'Nailed it.', 'Bright, that.', 'Yes. That one.', 'Spot on.', 'Oh, lovely.']
const RIGHT_AGAIN = ['Got it this time.', 'Second look, clean hit.', 'That one stays lit now.']
const ON_FIRE = ['You are glowing.', 'I need sunglasses.', 'Someone stop this person.', 'Too bright. Keep going.']
const WRONG = ['Not quite.', 'Close, but no.', 'I flew into that one too.', 'Bonk. Happens to moths daily.', 'Nope, but good to know.']

const TAUNTS = {
  start: ['Such a lot of light. For now.', 'I can put that out.', 'One pinch and it is dark.'],
  gloat: ['Ha! Darker already.', 'Pinch. Gone.', 'I do love a mistake.'],
  hit: ['Ow! My rim!', 'Hey! That was hot!', 'Lucky spark.'],
  desperate: ['No, no, too bright!', 'We can share the dark!', 'I never liked this room.'],
  beaten: ['It is so... bright...'],
}

/** What the Snuffer says. */
export const taunt = (mood: keyof typeof TAUNTS, seed: number): string =>
  TAUNTS[mood][seed % TAUNTS[mood].length] ?? ''

export interface Reaction {
  title: string
  mood: Mood
}

export function reactTo(input: { correct: boolean; combo: number; isRetry: boolean; seed: number }): Reaction {
  // Neighbouring seeds give neighbouring lines, so Bobbin never says the same thing twice in a row.
  const pick = (lines: readonly string[]) => lines[input.seed % lines.length] ?? ''
  if (!input.correct) return { title: pick(WRONG), mood: 'oops' }
  if (input.isRetry) return { title: pick(RIGHT_AGAIN), mood: 'happy' }
  if (input.combo >= 4) return { title: pick(ON_FIRE), mood: 'cheer' }
  return { title: pick(RIGHT), mood: 'happy' }
}
