import { useState } from 'react'
import type { StepOf } from '../../content/index.ts'
import { cue } from '../lib/feel.ts'
import { fitStyle, splitIndent } from '../lib/fit.ts'
import { CodeLine } from '../visuals/CodeLine.tsx'
import { StepAction } from './StepAction.tsx'
import type { StepProps } from './types.ts'
import { markFor, Verdict } from './Verdict.tsx'

const VERDICTS = { right: 'Found it', wrong: 'This line is fine', missed: 'You missed this one' }

export function SpotStep({ step, result, onAnswer }: StepProps<StepOf<'spot'>>) {
  const [picked, setPicked] = useState(result?.answer.type === 'spot' ? result.answer.lines : [])
  const wanted = step.targets.length

  const tap = (line: number) => {
    cue('tap')
    if (picked.includes(line)) setPicked(picked.filter((other) => other !== line))
    // One to find: tapping another line moves the marker instead of adding one.
    else if (wanted === 1) setPicked([line])
    else setPicked([...picked, line])
  }

  return (
    <div className="spot">
      {wanted > 1 && !result && <p className="step-how">Tap {wanted} lines.</p>}
      <ol className="screen spot-code" style={fitStyle(step.code)} aria-label={`Code, ${step.language}`}>
        {step.code.map((text, index) => {
          const line = index + 1
          const isPicked = picked.includes(line)
          const { text: code, style } = splitIndent(text)
          const mark = markFor(String(line), isPicked, result?.grade)
          return (
            <li key={line}>
              <button
                type="button"
                className={`spot-line ${text.trim() ? '' : 'is-empty'} ${isPicked ? 'is-picked' : ''} ${mark ? `is-${mark}` : ''}`}
                aria-pressed={isPicked}
                disabled={result !== null}
                onClick={() => tap(line)}
              >
                <span className="code-gutter"><span className="sr-only">Line </span>{line}<span className="sr-only">: {!text.trim() && 'empty'}</span></span>
                <code className="spot-text" style={style}>
                  <CodeLine text={code} language={step.language} />
                </code>
              </button>
              {mark && <span className={`spot-note is-${mark}`}><Verdict mark={mark} words={{ right: '', wrong: '', missed: '' }} />{VERDICTS[mark]}</span>}
            </li>
          )
        })}
      </ol>
      {!result && (
        <StepAction>
          <button
            type="button"
            className="button is-primary"
            disabled={picked.length === 0}
            onClick={() => onAnswer({ type: 'spot', lines: picked })}
          >
            {wanted > 1 && picked.length > 0 ? `Check ${picked.length} of ${wanted}` : 'Check'}
          </button>
        </StepAction>
      )}
    </div>
  )
}
