import type { Tone } from '../../content/index.ts'

/** Every tone has a sign as well as a colour. Neutral needs neither. */
export const TONE_SIGN: Record<Tone, string> = { neutral: '', good: '✓', bad: '✕', warn: '!', info: 'i' }
export const TONE_WORD: Record<Tone, string> = {
  neutral: '',
  good: 'good',
  bad: 'bad',
  warn: 'warning',
  info: 'note',
}

export function ToneBadge({ tone }: { tone: Tone }) {
  if (tone === 'neutral') return null
  return (
    <span className={`tone-badge tone-${tone}`}>
      <span aria-hidden="true">{TONE_SIGN[tone]}</span>
      <span className="sr-only"> ({TONE_WORD[tone]})</span>
    </span>
  )
}
