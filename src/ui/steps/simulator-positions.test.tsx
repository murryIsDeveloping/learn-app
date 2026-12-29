/** Plays every fixture simulator like someone who never reads and always taps the same place. */
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { lessonSchema, type StepOf } from '../../content/schema.ts'
import { positionWins } from '../../content/step-checks.ts'
import { runSimulation } from '../../engine/index.ts'
import { SimulateStep } from './SimulateStep.tsx'

const simulators = Object.values(import.meta.glob('../../../tests/fixtures/content/*/lessons/*.json', { eager: true, import: 'default' }))
  .flatMap((lesson) => lessonSchema.parse(lesson).steps)
  .filter((step) => step.type === 'simulate')

const ATTEMPTS = 14

/** The settings after tapping the first, or the last, option shown of every control. */
function tapEnds(step: StepOf<'simulate'>, seed: number) {
  // Only the first look matters, so plain HTML will do. A real page would take many times longer.
  const html = renderToStaticMarkup(<SimulateStep step={step} seed={seed} result={null} onAnswer={() => {}} onContinue={() => {}} />)
  const controls = html.split('<fieldset').slice(1).map((part) => [...part.matchAll(/<input[^>]*\/><span>(.*?)<\/span>/g)].map((match) => match[1]))
  expect(controls.map((labels) => labels.length)).toEqual(step.controls.map((control) => control.options.length))
  const pick = (index: number) =>
    Object.fromEntries(step.controls.map((control, at) => [control.id, control.options.find((option) => option.label === controls[at]?.at(index))!.id]))
  return { first: pick(0), last: pick(-1), isAnyChosen: html.includes('checked') }
}

it('the fixtures are ones that a fixed position would solve', () => {
  expect(simulators.length).toBeGreaterThan(2)
  // Without the app's help the last option always wins here, so the next test means something.
  for (const step of simulators) expect(positionWins(step)).toEqual({ first: false, last: true, chance: 0.25 })
})

it('always taking the first or the last option shown is no better than chance, and nothing is chosen before', () => {
  const wins = { first: 0, last: 0 }
  let chance = 0
  for (const [at, step] of simulators.entries()) {
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const { isAnyChosen, ...picks } = tapEnds(step, at * 7919 + attempt * 104729)
      expect(isAnyChosen).toBe(false)
      if (runSimulation(step, picks.first).success) wins.first++
      if (runSimulation(step, picks.last).success) wins.last++
      chance += positionWins(step).chance
    }
  }
  for (const count of Object.values(wins)) {
    expect(count / chance).toBeLessThan(1.4)
    expect(count / chance).toBeGreaterThan(0.6)
  }
})
