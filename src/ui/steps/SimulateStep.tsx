import { useEffect, useId, useRef, useState } from 'react'
import type { StepOf } from '../../content/index.ts'
import { createRng, maybeReverse, openControls, runSimulation, type SimulationResult } from '../../engine/index.ts'
import { announce } from '../components/Announcer.tsx'
import { Icon } from '../components/Icon.tsx'
import { cue } from '../lib/feel.ts'
import { fitStyle, isTableRow } from '../lib/fit.ts'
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
const WIGGLE = [0, -7, 6, -4, 2, 0].map((x) => ({ transform: `translateX(${x}px)` }))

export function SimulateStep({ step, seed, result, onAnswer }: StepProps<StepOf<'simulate'>>) {
  // Which way round is chance, so that a place on the screen is never a good guess.
  const [controls] = useState(() => {
    const rng = createRng(seed)
    return step.controls.map((control) => ({ ...control, options: maybeReverse(control.options, rng) }))
  })
  // Nothing is chosen for the learner: a start would show which way "the other end" is.
  const [settings, setSettings] = useState<Settings>(() => (result?.answer.type === 'simulate' ? result.answer.settings : {}))
  const [runs, setRuns] = useState<readonly Run[]>(() =>
    result ? [{ settings, result: runSimulation(step, settings) }] : [],
  )
  const [isRunning, setIsRunning] = useState(false)
  /** The control to look at, after "Run it" was pressed too early. */
  const [wantedId, setWantedId] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const screen = useRef<HTMLDivElement>(null)
  const controlList = useRef<HTMLDivElement>(null)
  const statusId = useId()
  const open = openControls(step.controls, settings)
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
    if (open.length > 0) {
      // Show what is missing, also when it is above the visible part of the screen.
      const control = controlList.current?.querySelector<HTMLElement>('.is-open')
      setWantedId(open[0]?.id ?? null)
      control?.querySelector('input')?.focus({ preventScroll: true })
      control?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest' })
      if (!prefersReducedMotion()) control?.animate?.(WIGGLE, 450)
      return
    }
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
      <div ref={controlList} className="lab-controls">
        {controls.map((control) => (
          <fieldset key={control.id} className={open.some(({ id }) => id === control.id) ? `is-open ${wantedId === control.id ? 'is-wanted' : ''}` : ''} disabled={result !== null || isRunning}>
            <legend>
              {control.label}
              {open.some(({ id }) => id === control.id) && <span className="lab-todo" aria-hidden="true">Choose one</span>}
            </legend>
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
            {isRunning ? 'Running' : isStale ? 'Changed. Run it again' : !last ? (open.length > 0 ? `${open.length} to choose` : 'Ready') : isSolved ? 'That did it' : 'Not there yet'}
          </span>
          <span className="lab-count">{runs.length > 0 && `Run ${runs.length}`}</span>
        </div>
        <div className="screen lab-screen">
          {last ? (
            <p key={runs.length} style={fitStyle(last.result.output.split('\n').filter(isTableRow))}>{last.result.output}</p>
          ) : (
            <p id={statusId} className="lab-idle">
              {open.length > 0 ? `Still to choose: ${open.map(({ label }) => label).join(', ')}.` : 'All set. Run it and see what happens.'}
            </p>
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
            // Never `disabled`: then a keyboard or screen reader could not reach the reason, and would lose its place during a run.
            <button
              type="button"
              className="button is-primary"
              aria-disabled={isRunning || open.length > 0}
              aria-describedby={last ? undefined : statusId}
              onClick={run}
            >
              <Icon name="play" size={20} />
              {isRunning ? 'Running' : runs.length > 0 ? 'Run again' : 'Run it'}
            </button>
          )}
        </StepAction>
      )}
    </div>
  )
}
