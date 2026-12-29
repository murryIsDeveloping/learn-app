import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { StepOf } from '../../content/index.ts'
import { createRng, gradeMatch, shuffle } from '../../engine/index.ts'
import { announce } from '../components/Announcer.tsx'
import { RichText } from '../components/RichText.tsx'
import { cue } from '../lib/feel.ts'
import { toPlainText } from '../lib/rich-text.ts'
import type { StepProps } from './types.ts'

type Side = 'left' | 'right'
type Pair = StepOf<'match'>['pairs'][number]
interface Thread {
  id: string
  path: string
}

const SIDES = ['left', 'right'] as const
const SHAKE_MS = 420

export function MatchStep({ step, seed, result, onAnswer }: StepProps<StepOf<'match'>>) {
  const [columns] = useState(() => {
    const rng = createRng(seed)
    return { left: shuffle(step.pairs, rng), right: shuffle(step.pairs, rng) }
  })
  const [held, setHeld] = useState<{ side: Side; id: string } | null>(null)
  const [attempts, setAttempts] = useState(result?.answer.type === 'match' ? result.answer.attempts : [])
  const [clash, setClash] = useState<{ left: string; right: string } | null>(null)
  const [threads, setThreads] = useState<readonly Thread[]>([])
  const board = useRef<HTMLDivElement>(null)
  const tiles = useRef(new Map<string, HTMLElement>())
  const timer = useRef<number | undefined>(undefined)

  const isPair = (attempt: { left: string; right: string }) =>
    gradeMatch({ pairs: step.pairs.filter((pair) => pair.id === attempt.left) }, [attempt]).correct
  const done = attempts.filter(isPair).map((attempt) => attempt.left)
  const doneKey = done.join()

  useEffect(() => () => clearTimeout(timer.current), [])

  // Bobbin's yarn: a thread between the two halves of each finished pair.
  useLayoutEffect(() => {
    const measure = () => {
      setThreads(
        (doneKey ? doneKey.split(',') : []).flatMap((id) => {
          const [a, b] = [tiles.current.get(`left/${id}`), tiles.current.get(`right/${id}`)]
          if (!a || !b) return []
          const [x1, y1] = [a.offsetLeft + a.offsetWidth, a.offsetTop + a.offsetHeight / 2]
          const [x2, y2] = [b.offsetLeft, b.offsetTop + b.offsetHeight / 2]
          return [{ id, path: `M${x1} ${y1}C${x1 + 22} ${y1} ${x2 - 22} ${y2} ${x2} ${y2}` }]
        }),
      )
    }
    measure()
    if (!board.current || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(board.current)
    return () => observer.disconnect()
  }, [doneKey])

  const pick = (side: Side, pair: Pair) => {
    if (result || clash) return
    if (!held || held.side === side) {
      cue('tap')
      setHeld(held?.id === pair.id && held.side === side ? null : { side, id: pair.id })
      return
    }
    const attempt = side === 'left' ? { left: pair.id, right: held.id } : { left: held.id, right: pair.id }
    const next = [...attempts, attempt]
    setAttempts(next)
    setHeld(null)
    if (!isPair(attempt)) {
      cue('wrong')
      announce('Those two do not match.')
      setClash(attempt)
      timer.current = window.setTimeout(() => setClash(null), SHAKE_MS)
      return
    }
    cue('lamp', done.length * 2)
    announce(`Matched: ${toPlainText(pair.left)}, ${toPlainText(pair.right)}.`)
    if (done.length + 1 === step.pairs.length) onAnswer({ type: 'match', attempts: next })
  }

  return (
    <div className="match" ref={board}>
      <svg className="match-threads" aria-hidden="true">
        {threads.map((thread) => (
          <path key={thread.id} d={thread.path} className={`thread-${done.indexOf(thread.id)}`} pathLength={1} />
        ))}
      </svg>
      {SIDES.map((side) => (
        <ul key={side} className="match-column" aria-label={side === 'left' ? 'First half' : 'Second half'}>
          {columns[side].map((pair) => {
            const order = done.indexOf(pair.id)
            const isDone = order !== -1
            const isHeld = held?.side === side && held.id === pair.id
            const hadSlip = result?.grade.wrong.includes(pair.id) && side === 'left'
            return (
              <li key={pair.id}>
                <button
                  type="button"
                  ref={(element) => {
                    if (element) tiles.current.set(`${side}/${pair.id}`, element)
                    else tiles.current.delete(`${side}/${pair.id}`)
                  }}
                  className={`tile ${isHeld ? 'is-held' : ''} ${isDone ? `is-done thread-${order}` : ''} ${clash?.[side] === pair.id ? 'is-clash' : ''}`}
                  aria-pressed={isHeld}
                  disabled={isDone}
                  onClick={() => pick(side, pair)}
                >
                  {isDone && <span className="tile-number"><span className="sr-only">Pair </span>{order + 1}</span>}
                  <span><RichText text={pair[side]} /></span>
                  {hadSlip && <span className="tile-slip">slip</span>}
                </button>
              </li>
            )
          })}
        </ul>
      ))}
    </div>
  )
}
