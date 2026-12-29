import { useLayoutEffect, useRef, useState } from 'react'
import type { StepOf } from '../../content/index.ts'
import { createRng, shuffleApart } from '../../engine/index.ts'
import { announce } from '../components/Announcer.tsx'
import { Icon } from '../components/Icon.tsx'
import { RichText } from '../components/RichText.tsx'
import { cue } from '../lib/feel.ts'
import { prefersReducedMotion } from '../lib/motion.ts'
import { toPlainText } from '../lib/rich-text.ts'
import { StepAction } from './StepAction.tsx'
import type { StepProps } from './types.ts'

/** Tap items in order. Each one slides up into its place. Tap again to take it out. */
export function OrderStep({ step, seed, result, onAnswer }: StepProps<StepOf<'order'>>) {
  const [items] = useState(() => shuffleApart(step.items, createRng(seed)))
  const [placed, setPlaced] = useState(result?.answer.type === 'order' ? result.answer.itemIds : [])
  const rows = useRef(new Map<string, HTMLElement>())
  const oldTops = useRef(new Map<string, number>())

  const byId = (id: string) => items.filter((item) => item.id === id)
  const shown = [...placed.flatMap(byId), ...items.filter((item) => !placed.includes(item.id))]
  const shownKey = shown.map((item) => item.id).join()

  useLayoutEffect(() => {
    for (const [id, row] of rows.current) {
      const top = row.offsetTop
      const old = oldTops.current.get(id)
      if (old !== undefined && old !== top && !prefersReducedMotion()) {
        row.animate([{ transform: `translateY(${old - top}px)` }, { transform: 'none' }], {
          duration: 260,
          easing: 'cubic-bezier(.2,.9,.3,1.15)',
        })
      }
      oldTops.current.set(id, top)
    }
  }, [shownKey])

  const tap = (id: string, text: string) => {
    const isPlaced = placed.includes(id)
    cue(isPlaced ? 'tap' : 'lamp', placed.length * 2)
    const next = isPlaced ? placed.filter((other) => other !== id) : [...placed, id]
    setPlaced(next)
    announce(isPlaced ? `${toPlainText(text)}: taken out.` : `${toPlainText(text)}: number ${next.length}.`)
  }

  return (
    <div className="order">
      {!result && <p className="step-how">Tap them in order. Tap again to take one out.</p>}
      <ol className="order-list">
        {shown.map((item) => {
          const position = placed.indexOf(item.id)
          const isPlaced = position !== -1
          const isWrong = result?.grade.wrong.includes(item.id)
          const rightPosition = step.items.findIndex((other) => other.id === item.id) + 1
          return (
            <li
              key={item.id}
              ref={(element) => {
                if (element) rows.current.set(item.id, element)
                else rows.current.delete(item.id)
              }}
            >
              <button
                type="button"
                className={`order-item ${isPlaced ? 'is-placed' : ''} ${result ? (isWrong ? 'is-wrong' : 'is-right') : ''}`}
                aria-pressed={isPlaced}
                disabled={result !== null}
                onClick={() => tap(item.id, item.text)}
              >
                <span className="order-number">
                  {isPlaced ? <><span className="sr-only">Number </span>{position + 1}</> : null}
                </span>
                <span className="order-text"><RichText text={item.text} /></span>
                {result && (
                  <span className="order-verdict">
                    <Icon name={isWrong ? 'cross' : 'check'} size={16} />
                    {isWrong ? <><span className="sr-only">Wrong, </span>goes {ordinal(rightPosition)}</> : <span className="sr-only">Right</span>}
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ol>
      {!result && (
        <StepAction>
          <button
            type="button"
            className="button is-primary"
            disabled={placed.length < items.length}
            onClick={() => onAnswer({ type: 'order', itemIds: placed })}
          >
            {placed.length < items.length ? `${placed.length} of ${items.length} placed` : 'Check'}
          </button>
        </StepAction>
      )}
    </div>
  )
}

const ordinal = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n] ?? 'th'}`
