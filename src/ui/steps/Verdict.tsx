import { Icon } from '../components/Icon.tsx'

export type Mark = 'right' | 'wrong' | 'missed' | null

const WORDS = { right: 'Correct', wrong: 'Your answer, not right', missed: 'This was right' } as const

export function markFor(id: string, isPicked: boolean, grade: { wrong: string[]; missed: string[] } | undefined): Mark {
  if (!grade) return null
  if (grade.wrong.includes(id)) return 'wrong'
  if (grade.missed.includes(id)) return 'missed'
  return isPicked ? 'right' : null
}

/** A sign plus words, so colour is never the only signal. */
export function Verdict({ mark, words = WORDS }: { mark: Mark; words?: Record<Exclude<Mark, null>, string> }) {
  if (!mark) return null
  return (
    <span className={`verdict is-${mark}`}>
      <Icon name={mark === 'wrong' ? 'cross' : 'check'} size={18} />
      <span className="sr-only">{words[mark]}</span>
    </span>
  )
}
