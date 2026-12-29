import { useEffect, useRef, useState } from 'react'
import type { StepOf } from '../../content/index.ts'
import { runSimulation, type SimulationResult } from '../../engine/index.ts'
import { announce } from '../components/Announcer.tsx'
import { Icon } from '../components/Icon.tsx'
import { cue } from '../lib/feel.ts'
import { prefersReducedMotion } from '../lib/motion.ts'
import { VisualView } from '../visuals/index.tsx'
import { StepAction } from './StepAction.tsx'
import type { StepProps } from './types.ts'

type Settings = Readonly<Record<string, string>>
interface Run {
  settings: Settings
  result: SimulationResult
}

const RUN_MS = 550

export function SimulateStep({ step, result, onAnswer }: StepProps<StepOf<'simulate'>>) {
  const [settings, setSettings] = useState<Settings>(() =>
    result?.answer.type === 'simulate' ? result.answer.settings : Object.fromEntries(step.controls.map((control) => [control.id, control.options[0]?.id ?? ''])),
  )
  const [runs, setRuns] = useState<readonly Run[]>(() =>
    result ? [{ settings, result: runSimulation(step, settings) }] : [],
  )
  const [isRunning, setIsRunning] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const screen = useRef<HTMLDivElement>(null)
  const last = runs.at(-1)
  const isStale = last !== undefined && step.controls.some(({ id }) => last.settings[id] !== settings[id])
  const isSolved = last?.result.success === true && !isStale

  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    if (runs.length === 0) return
    // A diagram first measures its width, which can change its height. Scroll once that has settled.
    const frame = requestAnimationFrame(() => {
      screen.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest' })
    })
    return () => cancelAnimationFrame(frame)
  }, [runs.length])

  const optionLabel = (controlId: string, optionId: string | undefined) =>
    step.controls.find((control) => control.id === controlId)?.options.find((option) => option.id === optionId)?.label ?? ''

  const run = () => {
    if (isRunning) return
    setIsRunning(true)
    cue('tap')
    timer.current = window.setTimeout(() => {
      const outcome = runSimulation(step, settings)
      setIsRunning(false)
      setRuns([...runs, { settings, result: outcome }])
      cue(outcome.success ? 'lamp' : 'tap')
      announce(`${outcome.success ? 'You found it.' : 'Not there yet.'} ${outcome.output}`)
    }, prefersReducedMotion() ? 50 : RUN_MS)
  }

  return (
    <div className="lab">
      <div className="lab-controls">
        {step.controls.map((control) => (
          <fieldset key={control.id} disabled={result !== null || isRunning}>
            <legend>{control.label}</legend>
            <div className="lab-options">
              {control.options.map((option) => (
                <label key={option.id} className={`lab-option ${settings[control.id] === option.id ? 'is-picked' : ''}`}>
                  <input
                    type="radio"
                    name={control.id}
                    checked={settings[control.id] === option.id}
                    onChange={() => {
                      cue('tap')
                      setSettings({ ...settings, [control.id]: option.id })
                    }}
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>

      <div ref={screen} className={`lab-machine ${isRunning ? 'is-running' : ''} ${isSolved ? 'is-solved' : ''} ${isStale ? 'is-stale' : ''}`}>
        <div className="lab-top" aria-hidden="true">
          <span className="lab-bulb" />
          <span>
            {isRunning ? 'Running' : isStale ? 'Changed. Run it again' : !last ? 'Ready' : isSolved ? 'That did it' : 'Not there yet'}
          </span>
          <span className="lab-count">{runs.length > 0 && `Run ${runs.length}`}</span>
        </div>
        <div className="screen lab-screen">
          {last ? (
            <p key={runs.length}>{last.result.output}</p>
          ) : (
            <p className="lab-idle">Pick your settings, then run it. Nothing here can break for real.</p>
          )}
        </div>
        {last?.result.visual && !isRunning && <VisualView key={runs.length} visual={last.result.visual} />}
      </div>

      {runs.length > 1 && (
        <details className="lab-log">
          <summary>What you tried ({runs.length})</summary>
          <ol>
            {runs.map((entry, index) => (
              <li key={index} className={entry.result.success ? 'is-right' : ''}>
                <Icon name={entry.result.success ? 'check' : 'cross'} size={14} />
                <span className="sr-only">{entry.result.success ? 'Worked: ' : 'Did not work: '}</span>
                {step.controls.map((control) => optionLabel(control.id, entry.settings[control.id])).join(' + ')}
              </li>
            ))}
          </ol>
        </details>
      )}
      {!result && (
        <StepAction>
          {isSolved ? (
            <button type="button" className="button is-primary" onClick={() => onAnswer({ type: 'simulate', settings })}>
              Why did that work?
            </button>
          ) : (
            <button type="button" className="button is-primary" disabled={isRunning} onClick={run}>
              <Icon name="play" size={20} />
              {isRunning ? 'Running' : runs.length > 0 ? 'Run again' : 'Run it'}
            </button>
          )}
        </StepAction>
      )}
    </div>
  )
}
