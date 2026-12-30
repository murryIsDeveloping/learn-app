import { useState } from 'react'
import { pinnedIds } from '../../content/drawing.ts'
import type { StepOf } from '../../content/index.ts'
import { createRng, shuffle, type Grade } from '../../engine/index.ts'
import { RichText } from '../components/RichText.tsx'
import { cue } from '../lib/feel.ts'
import { DrawingVisual, letterFor, pinFor, pinnedDrawing } from '../visuals/DrawingVisual.tsx'
import { StepAction } from './StepAction.tsx'
import type { StepProps } from './types.ts'
import { markFor, Verdict } from './Verdict.tsx'

/** Used for one answer (radio buttons) and for several (checkboxes). */
export function OptionList({
  step,
  options,
  type,
  picked,
  result,
  onPick,
}: {
  /** Without it, no drawing has the options pinned to it. */
  step?: StepOf<'choice' | 'multi'>
  options: readonly { id: string; text: string }[]
  type: 'radio' | 'checkbox'
  picked: readonly string[]
  result: { grade: Grade } | null
  onPick: (id: string) => void
}) {
  const drawing = step && pinnedDrawing(step)
  // In the order of the list, so that the letters read A, B, C from top to bottom.
  const pinned = step && drawing ? pinnedIds(step) : []
  const lettered = options.filter(({ id }) => pinned.includes(id)).map(({ id }) => id)
  const pick = (id: string) => {
    cue('tap')
    onPick(id)
  }
  return (
    <fieldset className="options" disabled={result !== null}>
      <legend className="sr-only">{type === 'radio' ? 'Pick one answer' : 'Pick every answer that fits'}</legend>
      {drawing && (
        <DrawingVisual
          visual={drawing}
          pins={new Map(lettered.map((id, index) => [id, pinFor(index, picked.includes(id), markFor(id, picked.includes(id), result?.grade))]))}
          onTap={result ? undefined : pick}
        />
      )}
      {options.map((option) => {
        const isPicked = picked.includes(option.id)
        const mark = markFor(option.id, isPicked, result?.grade)
        return (
          <label key={option.id} className={`option ${isPicked ? 'is-picked' : ''} ${mark ? `is-${mark}` : ''} ${result && !mark ? 'is-faded' : ''}`}>
            <input
              type={type}
              name="option"
              checked={isPicked}
              onChange={() => pick(option.id)}
            />
            <span className={`option-box is-${type}`} aria-hidden="true" />
            {lettered.includes(option.id) && <span className="option-letter" aria-hidden="true">{letterFor(lettered.indexOf(option.id))}</span>}
            <span className="option-text"><RichText text={option.text} /></span>
            <Verdict mark={mark} />
          </label>
        )
      })}
    </fieldset>
  )
}

export function ChoiceStep({ step, seed, result, onAnswer }: StepProps<StepOf<'choice'>>) {
  const [options] = useState(() => shuffle(step.options, createRng(seed)))
  const [picked, setPicked] = useState(result?.answer.type === 'choice' ? result.answer.optionId : null)
  return (
    <>
      <OptionList step={step} options={options} type="radio" picked={picked ? [picked] : []} result={result} onPick={setPicked} />
      {!result && (
        <StepAction>
          <button
            type="button"
            className="button is-primary"
            disabled={picked === null}
            onClick={() => picked && onAnswer({ type: 'choice', optionId: picked })}
          >
            Check
          </button>
        </StepAction>
      )}
    </>
  )
}

export function MultiStep({ step, seed, result, onAnswer }: StepProps<StepOf<'multi'>>) {
  const [options] = useState(() => shuffle(step.options, createRng(seed)))
  const [picked, setPicked] = useState(result?.answer.type === 'multi' ? result.answer.optionIds : [])
  const toggle = (id: string) =>
    setPicked(picked.includes(id) ? picked.filter((other) => other !== id) : [...picked, id])
  return (
    <>
      {!result && <p className="step-how">Pick every one that fits.</p>}
      <OptionList step={step} options={options} type="checkbox" picked={picked} result={result} onPick={toggle} />
      {!result && (
        <StepAction>
          <button
            type="button"
            className="button is-primary"
            disabled={picked.length === 0}
            onClick={() => onAnswer({ type: 'multi', optionIds: picked })}
          >
            {picked.length > 0 ? `Check ${picked.length} picked` : 'Check'}
          </button>
        </StepAction>
      )}
    </>
  )
}
