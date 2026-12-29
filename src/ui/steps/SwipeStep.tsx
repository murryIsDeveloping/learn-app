import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { StepOf } from '../../content/index.ts'
import { createRng, gradeSwipe, shuffle } from '../../engine/index.ts'
import { announce } from '../components/Announcer.tsx'
import { Icon } from '../components/Icon.tsx'
import { RichText } from '../components/RichText.tsx'
import { cue } from '../lib/feel.ts'
import { prefersReducedMotion } from '../lib/motion.ts'
import { toPlainText } from '../lib/rich-text.ts'
import { StepAction } from './StepAction.tsx'
import type { StepProps } from './types.ts'

type Side = 'left' | 'right'
type Card = StepOf<'swipe'>['cards'][number]

const THROW_DISTANCE = 84
/** Pixels per millisecond. A quick flick counts even when it is short. */
const THROW_SPEED = 0.45
const FLY_MS = 260

/** Which side a released card goes to, or null to spring back. */
export function throwSide(distance: number, milliseconds: number): Side | null {
  const speed = Math.abs(distance) / Math.max(milliseconds, 1)
  const isThrown = Math.abs(distance) >= THROW_DISTANCE || (Math.abs(distance) > 28 && speed >= THROW_SPEED)
  return isThrown ? (distance < 0 ? 'left' : 'right') : null
}

export function SwipeStep({ step, seed, result, onAnswer }: StepProps<StepOf<'swipe'>>) {
  const [cards] = useState(() => shuffle(step.cards, createRng(seed)))
  const [sides, setSides] = useState<Readonly<Record<string, Side>>>(result?.answer.type === 'swipe' ? result.answer.sides : {})
  const [leaving, setLeaving] = useState<Side | null>(null)
  const [drag, setDrag] = useState<number | null>(null)
  const grip = useRef<{ x: number; time: number } | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const index = Object.keys(sides).length
  const card = cards[index]
  const labels = { left: step.leftLabel, right: step.rightLabel }

  useEffect(() => () => clearTimeout(timer.current), [])

  const isRight = (one: Card, side: Side) => gradeSwipe({ cards: [one] }, { [one.id]: side }).correct

  const send = (side: Side) => {
    if (!card || leaving || result) return
    const good = isRight(card, side)
    setLeaving(side)
    setDrag(null)
    cue(good ? 'lamp' : 'wrong', good ? index : 0)
    announce(`${toPlainText(card.text)}: ${good ? 'right' : 'wrong'}, ${labels[card.side]}.`)
    timer.current = window.setTimeout(() => {
      const next = { ...sides, [card.id]: side }
      setSides(next)
      setLeaving(null)
      if (index + 1 === cards.length) onAnswer({ type: 'swipe', sides: next })
    }, prefersReducedMotion() ? 60 : FLY_MS)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return
      if (event.key === 'ArrowLeft') send('left')
      if (event.key === 'ArrowRight') send('right')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const onPointerDown = (event: PointerEvent) => {
    if (leaving) return
    grip.current = { x: event.clientX, time: event.timeStamp }
    event.currentTarget.setPointerCapture(event.pointerId)
    setDrag(0)
  }
  const onPointerMove = (event: PointerEvent) => {
    if (grip.current) setDrag(event.clientX - grip.current.x)
  }
  const onPointerUp = (event: PointerEvent) => {
    if (!grip.current) return
    const side = throwSide(event.clientX - grip.current.x, event.timeStamp - grip.current.time)
    grip.current = null
    if (side) send(side)
    else setDrag(null)
  }
  const onPointerCancel = () => {
    grip.current = null
    setDrag(null)
  }

  if (result || !card) return <SortedCards cards={cards} sides={sides} labels={labels} isRight={isRight} />

  const lean = leaving ?? (drag !== null && Math.abs(drag) > 24 ? (drag < 0 ? 'left' : 'right') : null)
  const style = {
    '--drag': `${drag ?? 0}px`,
    '--turn': `${(drag ?? 0) / 16}deg`,
  } as CSSProperties
  return (
    <div className="swipe">
      <div className="swipe-deck">
        {cards.slice(index + 1, index + 3).map((next, depth) => (
          <div key={next.id} className={`swipe-card is-under is-under-${depth + 1}`} aria-hidden="true" />
        ))}
        <div
          key={card.id}
          className={`swipe-card is-top ${drag !== null ? 'is-held' : ''} ${leaving ? `is-gone-${leaving} ${isRight(card, leaving) ? 'is-right' : 'is-wrong'}` : ''}`}
          style={style}
          data-testid="swipe-card"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
        >
          <span className="swipe-count">Card {index + 1} of {cards.length}</span>
          <p><RichText text={card.text} /></p>
          <span className={`swipe-stamp ${lean ? `is-${lean} is-on` : ''}`} aria-hidden="true">
            {leaving ? <Icon name={isRight(card, leaving) ? 'check' : 'cross'} size={30} /> : lean && labels[lean]}
          </span>
        </div>
      </div>
      <ol className="swipe-tally" aria-hidden="true">
        {cards.map((one) => {
          const side = sides[one.id]
          return <li key={one.id} className={side ? (isRight(one, side) ? 'is-right' : 'is-wrong') : ''}>{side && (isRight(one, side) ? '✓' : '✕')}</li>
        })}
      </ol>
      <StepAction>
        <div className="swipe-buttons">
          {(['left', 'right'] as const).map((side) => (
            <button key={side} type="button" className={`button is-side ${lean === side ? 'is-leaning' : ''}`} onClick={() => send(side)}>
              {side === 'left' && <Icon name="back" size={20} />}
              <span>{labels[side]}</span>
              {side === 'right' && <Icon name="forward" size={20} />}
            </button>
          ))}
        </div>
      </StepAction>
    </div>
  )
}

function SortedCards({
  cards,
  sides,
  labels,
  isRight,
}: {
  cards: readonly Card[]
  sides: Readonly<Record<string, Side>>
  labels: Record<Side, string>
  isRight: (card: Card, side: Side) => boolean
}) {
  return (
    <div className="sorted">
      {(['left', 'right'] as const).map((side) => (
        <section key={side}>
          <h2>{labels[side]}</h2>
          <ul>
            {cards.filter((card) => card.side === side).map((card) => {
              const good = isRight(card, sides[card.id] ?? side)
              return (
                <li key={card.id} className={good ? 'is-right' : 'is-wrong'}>
                  <Icon name={good ? 'check' : 'cross'} size={16} />
                  <span><RichText text={card.text} />{!good && <span className="sr-only"> (you put this on the other side)</span>}</span>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
