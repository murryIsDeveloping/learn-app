import { useEffect, useId, useRef } from 'react'
import type { GradedStep } from '../../content/index.ts'
import type { Session } from '../../engine/index.ts'
import { announce } from '../components/Announcer.tsx'
import { Icon } from '../components/Icon.tsx'
import { RichText } from '../components/RichText.tsx'
import { explanationOf } from '../steps/explanation.ts'
import type { StepResult } from '../steps/types.ts'
import { useScene } from '../lib/world.ts'
import { reactTo } from './quips.ts'

/** Continue appears where Check was. Ignoring it briefly stops a double tap from skipping the answer. */
const DOUBLE_TAP_MS = 250

/** A choice's own feedback for the wrong option that was picked. */
export function pickedFeedback(step: GradedStep, result: StepResult): string | null {
  const { answer } = result
  if (step.type !== 'choice' || answer.type !== 'choice' || result.grade.correct) return null
  return step.options.find((option) => option.id === answer.optionId)?.feedback ?? null
}

export function FeedbackSheet({
  step,
  result,
  session,
  isRetry,
  seed,
  onContinue,
}: {
  step: GradedStep
  result: StepResult
  session: Session
  isRetry: boolean
  seed: number
  onContinue: () => void
}) {
  const { correct } = result.grade
  const { Guide, lines } = useScene()
  const reaction = reactTo({ correct, combo: session.combo, isRetry, seed }, lines)
  const button = useRef<HTMLButtonElement>(null)
  const shownAt = useRef(0)
  const textId = useId()
  const isBeaten = session.shields === 0
  const comesBack = !correct && !isBeaten
  const own = pickedFeedback(step, result)

  useEffect(() => {
    shownAt.current = performance.now()
    button.current?.focus({ preventScroll: true })
    announce(correct ? 'Correct.' : 'Not right.')
  }, [correct])

  return (
    <section className={`feedback ${correct ? 'is-right' : 'is-wrong'}`} aria-label={correct ? 'Correct' : 'Not right'}>
      <div className="feedback-top">
        <Guide mood={reaction.mood} size={84} />
        <h2>
          <span className="feedback-verdict">
            <Icon name={correct ? 'check' : 'cross'} size={16} />
            {correct ? 'Correct' : 'Not right'}
          </span>
          {reaction.title}
        </h2>
      </div>
      <div className="feedback-text" id={textId} tabIndex={0} role="group" aria-label="Explanation">
        {own && <p><RichText text={own} /></p>}
        <p><RichText text={explanationOf(step, result.grade)} /></p>
        {comesBack && (
          <p className="feedback-note">
            {session.shields === null ? 'It comes back at the end.' : 'That cost a shield. It comes back at the end.'}
          </p>
        )}
      </div>
      <button
        ref={button}
        type="button"
        className="button is-primary"
        aria-describedby={textId}
        onClick={() => {
          if (performance.now() - shownAt.current >= DOUBLE_TAP_MS) onContinue()
        }}
      >
        Continue
      </button>
    </section>
  )
}
