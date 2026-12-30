import { useState, type ReactNode } from 'react'
import type { StepOf } from '../../content/index.ts'
import { createRng, shuffle } from '../../engine/index.ts'
import { Icon } from '../components/Icon.tsx'
import { RichText } from '../components/RichText.tsx'
import { cue } from '../lib/feel.ts'
import { fitStyle, splitIndent } from '../lib/fit.ts'
import { StepAction } from './StepAction.tsx'
import type { StepProps } from './types.ts'

/** A line with its gaps filled by the longest word. A gap also has an edge around the word. */
export const widestWith = (words: readonly string[]) => (line: string): string =>
  line.replaceAll(/\{\{\d+\}\}/g, 'x'.repeat(Math.max(...words.map((word) => word.length)) + 3))

export function BlankStep({ step, seed, result, onAnswer }: StepProps<StepOf<'blank'>>) {
  const [bank] = useState(() => shuffle([...step.answers, ...step.distractors], createRng(seed)))
  /** For each gap, a position in the bank. */
  const [filled, setFilled] = useState<readonly (number | null)[]>(() => {
    const words = result?.answer.type === 'blank' ? result.answer.words : []
    return step.answers.map((_, gap) => {
      const index = bank.indexOf(words[gap] ?? '')
      return index === -1 ? null : index
    })
  })
  const lines = step.template.split('\n')
  const nextGap = filled.indexOf(null)

  const place = (bankIndex: number) => {
    if (nextGap === -1) return
    cue('tap')
    setFilled(filled.map((value, gap) => (gap === nextGap ? bankIndex : value)))
  }
  const clear = (gap: number) => {
    cue('tap')
    setFilled(filled.map((value, other) => (other === gap ? null : value)))
  }

  const renderGap = (marker: number): ReactNode => {
    const gap = marker - 1
    const bankIndex = filled[gap] ?? null
    const word = bankIndex === null ? null : bank[bankIndex]
    if (result) {
      const isWrong = result.grade.wrong.includes(String(marker))
      return (
        <span className={`gap is-filled ${isWrong ? 'is-wrong' : 'is-right'}`}>
          {isWrong && <><s><span className="sr-only">You put </span>{word}</s><span className="sr-only">, the answer is </span></>}
          {isWrong ? <ins>{step.answers[gap]}</ins> : <>{word}<Icon name="check" size={14} /></>}
        </span>
      )
    }
    return (
      <button
        type="button"
        className={`gap ${word ? 'is-filled' : ''} ${gap === nextGap ? 'is-next' : ''}`}
        aria-label={word ? `Gap ${marker}: ${word}. Remove` : `Gap ${marker}, empty`}
        disabled={!word}
        onClick={() => clear(gap)}
      >
        {word ?? marker}
      </button>
    )
  }
  const renderText = (text: string): ReactNode =>
    text.split(/(\{\{\d+\}\})/).map((part, index) => {
      const marker = /^\{\{(\d+)\}\}$/.exec(part)
      return marker ? <span key={index}>{renderGap(Number(marker[1]))}</span> : part
    })

  return (
    <div className="blank">
      {step.code ? (
        <div className="screen blank-code" role="group" aria-label="Code with gaps">
          <code style={fitStyle(lines.map(widestWith(bank)))}>
            {lines.map((line, index) => {
              const { text, style } = splitIndent(line)
              return <span key={index} className="blank-line" style={style}>{text ? renderText(text) : '\u200b'}</span>
            })}
          </code>
        </div>
      ) : (
        <p className="blank-text"><RichText text={step.template} renderText={renderText} /></p>
      )}
      {!result && (
        <>
          <div className="word-bank" role="group" aria-label="Words">
            {bank.map((word, index) => (
              <button
                key={index}
                type="button"
                className={`word ${step.code ? 'is-code' : ''}`}
                disabled={filled.includes(index) || nextGap === -1}
                data-used={filled.includes(index) || undefined}
                onClick={() => place(index)}
              >
                {word}
              </button>
            ))}
          </div>
          <StepAction>
            <button
              type="button"
              className="button is-primary"
              disabled={nextGap !== -1}
              onClick={() => onAnswer({ type: 'blank', words: filled.map((index) => (index === null ? '' : (bank[index] ?? ''))) })}
            >
              Check
            </button>
          </StepAction>
        </>
      )}
    </div>
  )
}
