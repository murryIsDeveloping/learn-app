/** Small helpers for component tests, so that no testing library is needed. */
import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { vi } from 'vitest'
import type { Step } from '../content/index.ts'
import { EMPTY_PROGRESS, gradeStep, type Answer } from '../engine/index.ts'
import type { ProgressRepository } from '../storage/index.ts'
import { createProgressStore, StoreContext } from './lib/store.ts'
import { StepView } from './steps/index.tsx'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

export function render(node: ReactNode) {
  const root = createRoot(document.body.appendChild(document.createElement('div')))
  act(() => root.render(node))
  return {
    rerender: (next: ReactNode) => act(() => root.render(next)),
    unmount: () => act(() => root.unmount()),
  }
}

/** For anything that looks at progress. Saving always works. */
export function renderWithStore(node: ReactNode) {
  const repository = {
    load: () => ({ progress: EMPTY_PROGRESS, status: 'ok', corruptKey: null }),
    save: () => ({ ok: true }),
    subscribe: () => () => {},
  } as unknown as ProgressRepository
  return render(<StoreContext value={createProgressStore(repository)}>{node}</StoreContext>)
}

/** Roughly what a screen reader calls it. */
function nameOf(element: Element): string {
  const copy = element.cloneNode(true) as Element
  copy.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => hidden.remove())
  return (element.getAttribute('aria-label') ?? copy.textContent ?? '').replace(/\s+/g, ' ').trim()
}

export function all(selector: string): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(selector)]
}

export function button(name: string | RegExp): HTMLButtonElement {
  const found = all('button').filter((element) =>
    typeof name === 'string' ? nameOf(element) === name : name.test(nameOf(element)),
  )
  if (found.length !== 1) throw new Error(`${found.length} buttons match ${name}: ${all('button').map(nameOf).join(' | ')}`)
  return found[0] as HTMLButtonElement
}

export const click = (element: HTMLElement) => act(() => element.click())
export const tap = (name: string | RegExp) => click(button(name))
export const wait = (milliseconds: number) => act(() => vi.advanceTimersByTime(milliseconds))

/** Shows one step the way the player does, including the result after an answer. */
export function playStep(step: Step) {
  const answers: Answer[] = []
  const onContinue = vi.fn()
  const view = (answer: Answer | null) => (
    <StepView
      step={step}
      seed={1}
      result={answer && step.type !== 'concept' && step.type !== 'explore' ? { answer, grade: gradeStep(step, answer) } : null}
      onAnswer={(given) => {
        answers.push(given)
      }}
      onContinue={onContinue}
    />
  )
  const screen = render(view(null))
  return { answers, onContinue, showResult: () => screen.rerender(view(answers.at(-1) ?? null)) }
}
