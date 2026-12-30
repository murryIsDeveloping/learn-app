// @vitest-environment happy-dom
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { StepOf } from '../../content/index.ts'
import { gradeStep } from '../../engine/index.ts'
import { Announcer } from '../components/Announcer.tsx'
import { all, button, click, playStep, render, tap, wait } from '../test-tools.tsx'
import { widestWith } from './BlankStep.tsx'
import { StepView } from './index.tsx'
import { throwSide } from './SwipeStep.tsx'

beforeEach(() => {
  vi.useFakeTimers()
  Element.prototype.scrollIntoView = () => {}
})
afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
})

const base = { id: 's', prompt: 'Prompt', explanation: 'Because' }

describe('explore', () => {
  it('makes room for a long word', () => {
    const show = (label: string) => {
      document.body.innerHTML = ''
      playStep({ id: 's', type: 'explore', title: 'Look', body: 'Around', hotspots: ['a', 'b', 'c'].map((id) => ({ id, label: id === 'a' ? label : id, icon: '🔦', detail: 'Detail' })) })
      return Number.parseInt(document.querySelector<HTMLElement>('.explore-scene')!.style.getPropertyValue('--cell'))
    }
    expect(show('Login page')).toBe(94)
    // Two columns of this still fit a 360px phone.
    expect(show('Authentications!')).toBeGreaterThan(140)
    expect(show('Authentications!')).toBeLessThanOrEqual(148)
  })
  it('continues only after every hotspot was opened', () => {
    const { onContinue } = playStep({
      id: 's', type: 'explore', title: 'Look', body: 'Around',
      hotspots: ['a', 'b', 'c'].map((id) => ({ id, label: `Spot ${id}`, icon: '🔦', detail: `Detail ${id}` })),
    })
    tap('Spot a')
    expect(document.body.textContent).toContain('Detail a')
    tap('Spot b')
    tap(/^Spot a/)
    expect(button('2 of 3 found').disabled).toBe(true)
    tap('Spot c')
    tap('Continue')
    expect(onContinue).toHaveBeenCalledTimes(1)
  })
})

describe('swipe', () => {
  const step: StepOf<'swipe'> = {
    ...base, type: 'swipe', leftLabel: 'No', rightLabel: 'Yes',
    cards: [1, 2, 3, 4].map((n) => ({ id: `c${n}`, text: `Card text ${n}`, side: n % 2 ? 'left' : 'right' })),
  }
  const topCard = () => step.cards.find((card) => all('.is-top')[0]?.textContent?.includes(card.text))

  it('sorts with buttons and answers once after the last card', () => {
    const { answers } = playStep(step)
    for (let n = 0; n < 4; n++) {
      expect(answers).toEqual([])
      tap(topCard()?.side === 'left' ? 'No' : 'Yes')
      wait(300)
    }
    expect(answers).toEqual([{ type: 'swipe', sides: { c1: 'left', c2: 'right', c3: 'left', c4: 'right' } }])
  })
  it('sorts with the arrow keys and ignores a second press while a card is leaving', () => {
    playStep(step)
    const press = (key: string) => act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key })))
    press('ArrowLeft')
    press('ArrowLeft')
    wait(300)
    expect(document.body.textContent).toContain('Card 2 of 4')
    press('ArrowRight')
    wait(300)
    expect(document.body.textContent).toContain('Card 3 of 4')
  })
  it.each([
    [-90, 900, 'left'], [90, 900, 'right'], [83, 900, null],
    [40, 60, 'right'], [-40, 60, 'left'], [20, 10, null], [0, 0, null],
  ])('a drag of %i px in %i ms goes %s', (distance, time, side) => {
    expect(throwSide(distance, time)).toBe(side)
  })
})

describe('blank', () => {
  const step: StepOf<'blank'> = {
    ...base, type: 'blank', template: 'A **{{1}}** and `{{2}}`.', answers: ['one', 'two'], distractors: ['three'], code: false,
  }
  it('fills gaps in order, frees a word again and refills the hole', () => {
    const { answers } = playStep(step)
    tap('three')
    tap('two')
    expect(button('one').disabled).toBe(true)
    tap('Gap 1: three. Remove')
    expect(button('Check').disabled).toBe(true)
    tap('one')
    tap('Check')
    expect(answers).toEqual([{ type: 'blank', words: ['one', 'two'] }])
  })
  it('shows the right word next to a wrong one', () => {
    const { showResult } = playStep(step)
    tap('three')
    tap('two')
    tap('Check')
    showResult()
    expect(all('.gap').map((gap) => gap.textContent)).toEqual(['You put three, the answer is one', 'two'])
    expect(all('.word-bank')).toEqual([])
  })
})

describe('match', () => {
  const step: StepOf<'match'> = {
    ...base, type: 'match', pairs: ['a', 'b', 'c'].map((id) => ({ id, left: `left ${id}`, right: `right ${id}` })),
  }
  it('works from either side, remembers a slip and answers when all are paired', () => {
    const { answers } = playStep(step)
    tap('left a')
    tap('right b')
    // Taps during the shake do nothing.
    tap('left b')
    wait(500)
    tap('right a')
    tap('left a')
    expect(button(/left a$/).disabled).toBe(true)
    tap('left b')
    tap('left c')
    tap('right c')
    expect(answers).toEqual([])
    tap('left b')
    tap('right b')
    expect(answers).toHaveLength(1)
    expect(gradeStep(step, answers[0]!)).toEqual({ correct: false, wrong: ['a'], missed: [] })
  })
})

describe('order', () => {
  const step: StepOf<'order'> = { ...base, type: 'order', items: ['a', 'b', 'c'].map((id) => ({ id, text: `Item ${id}` })) }
  it('never starts in the right order and numbers items as they are tapped', () => {
    const { answers, showResult } = playStep(step)
    expect(all('.order-text').map((e) => e.textContent)).not.toEqual(['Item a', 'Item b', 'Item c'])
    tap('Item b')
    tap('Item a')
    tap('Number 1Item b')
    expect(button('1 of 3 placed').disabled).toBe(true)
    tap('Item c')
    tap('Item b')
    tap('Check')
    expect(answers).toEqual([{ type: 'order', itemIds: ['a', 'c', 'b'] }])
    showResult()
    expect(all('.order-verdict').map((e) => e.textContent)).toEqual(['Right', 'Wrong, goes 3rd', 'Wrong, goes 2nd'])
  })
})

describe('spot', () => {
  const spot = (targets: number[]): StepOf<'spot'> => ({ ...base, type: 'spot', language: 'js', code: ['one', '  two', 'three'], targets })
  it('moves the marker when there is one line to find', () => {
    const { answers } = playStep(spot([2]))
    tap('Line 1: one')
    tap('Line 2: two')
    tap('Check')
    expect(answers).toEqual([{ type: 'spot', lines: [2] }])
  })
  it('collects lines when there are several', () => {
    const { answers } = playStep(spot([1, 3]))
    tap('Line 3: three')
    tap('Line 1: one')
    tap('Check 2 of 2')
    expect(answers).toEqual([{ type: 'spot', lines: [3, 1] }])
  })
})

describe('scenario', () => {
  const step: StepOf<'scenario'> = {
    ...base, type: 'scenario', start: 'n1',
    nodes: [
      { id: 'n1', text: 'First scene', choices: [
        { text: 'Go on', next: 'n2', quality: 'good', feedback: 'Nice' },
        { text: 'Give up', next: 'bad', quality: 'bad', feedback: 'Oh dear' },
      ] },
      { id: 'n2', text: 'Second scene', choices: [
        { text: 'Win', next: 'good', quality: 'good', feedback: 'Yes' },
        { text: 'Lose', next: 'bad', quality: 'bad', feedback: 'No' },
      ] },
    ],
    endings: [
      { id: 'good', title: 'Hooray', text: 'You did it', success: true },
      { id: 'bad', title: 'Alas', text: 'It broke', success: false },
    ],
  }
  it('keeps the story so far and answers with the ending', () => {
    const { answers } = playStep(step)
    expect(document.body.textContent).not.toContain('Second scene')
    tap('Go on')
    for (const text of ['First scene', 'You chose: Go on', 'Nice', 'Second scene']) expect(document.body.textContent).toContain(text)
    tap('Lose')
    expect(answers).toEqual([])
    tap('Finish the story')
    expect(answers).toEqual([{ type: 'scenario', endingId: 'bad' }])
  })
})

describe('simulate', () => {
  const step: StepOf<'simulate'> = {
    ...base, type: 'simulate', intro: 'Try it', defaultOutput: 'No match output',
    controls: [{ id: 'k', label: 'Knob', options: [{ id: 'a', label: 'Low' }, { id: 'b', label: 'High' }, { id: 'c', label: 'Max' }] }],
    outcomes: [{ when: { k: 'b' }, output: '*raw* `text`', success: true }, { when: { k: 'c' }, output: 'Too much', success: false }],
  }
  const shown = () => all('.lab-option').map((e) => e.textContent)
  const choose = (label: string) => click(all('.lab-option').find((e) => e.textContent === label)!.querySelector('input')!)

  const checked = () => all('.lab-option input:checked').map((e) => e.parentElement?.textContent)
  const two: typeof step = {
    ...step,
    controls: [...step.controls, { id: 'm', label: 'Mode', options: [{ id: 'x', label: 'Slow' }, { id: 'y', label: 'Fast' }] }],
  }

  it('points at the open control when Run is pressed too early', () => {
    const moved: string[] = []
    let isCalm = false
    vi.stubGlobal('matchMedia', () => ({ matches: isCalm }))
    Element.prototype.animate = function () { moved.push(this.querySelector('legend')!.firstChild!.textContent!); return {} as Animation }
    playStep(two)
    const wanted = () => all('.is-wanted').map((e) => e.querySelector('legend')!.firstChild!.textContent)
    expect(wanted()).toEqual([])
    tap('Run it')
    expect(wanted()).toEqual(['Knob'])
    tap('Run it')
    expect(moved).toEqual(['Knob', 'Knob'])
    choose('High')
    expect(wanted()).toEqual([])
    isCalm = true
    tap('Run it')
    expect(wanted()).toEqual(['Mode'])
    expect(moved).toHaveLength(2)
    vi.unstubAllGlobals()
    Reflect.deleteProperty(Element.prototype, 'animate')
  })

  it('starts with nothing chosen and says what is missing until everything is', () => {
    playStep(two)
    const reason = () => document.getElementById(button('Run it').getAttribute('aria-describedby')!)?.textContent
    const isBlocked = () => button('Run it').getAttribute('aria-disabled')
    const marked = () => all('.lab-todo').map((e) => e.closest('fieldset')!.querySelector('legend')!.firstChild!.textContent)
    expect(checked()).toEqual([])
    expect(isBlocked()).toBe('true')
    expect(reason()).toBe('Still to choose: Knob, Mode.')
    expect(document.querySelector('.lab-top')?.textContent).toBe('2 to choose')
    expect(marked()).toEqual(['Knob', 'Mode'])
    // The button can be reached, and leads to the first control that needs a choice.
    choose('High')
    expect(marked()).toEqual(['Mode'])
    expect(isBlocked()).toBe('true')
    expect(reason()).toBe('Still to choose: Mode.')
    tap('Run it')
    wait(600)
    expect(document.activeElement).toBe(all('fieldset')[1]!.querySelector('input'))
    expect(checked()).toEqual(['High'])
    expect(document.querySelector('.lab-count')?.textContent).toBe('')
    choose('Fast')
    expect(isBlocked()).toBe('false')
    expect(reason()).toContain('All set')
    expect(document.querySelector('.lab-top')?.textContent).toBe('Ready')
    expect(marked()).toEqual([])
    tap('Run it')
    wait(600)
    expect(document.querySelector('.lab-count')?.textContent).toBe('Run 1')
  })
  it('tells screen readers how each run went', () => {
    render(<Announcer />)
    const heard = () => document.querySelector('.is-announcer')?.textContent?.trim()
    playStep(step)
    choose('Max')
    tap('Run it')
    wait(600)
    expect(heard()).toBe('Not there yet. Too much')
    choose('High')
    tap('Run again')
    wait(600)
    expect(heard()).toBe('You found it. *raw* `text`')
  })
  it('ignores a second press during a run, without taking the button away from the keyboard', () => {
    playStep(two)
    choose('Max')
    choose('Fast')
    tap('Run it')
    expect(button('Running').disabled).toBe(false)
    expect(button('Running').getAttribute('aria-disabled')).toBe('true')
    wait(300)
    tap('Running')
    wait(300)
    expect(document.querySelector('.lab-count')?.textContent).toBe('Run 1')
    // The second press would have ended 550 ms after it, in the middle of the next run.
    tap('Run again')
    wait(300)
    expect(button('Running')).toBeDefined()
    wait(300)
    expect(document.querySelector('.lab-count')?.textContent).toBe('Run 2')
  })
  it('keeps the choices after a run, so one change is enough to try again', () => {
    playStep(two)
    choose('Max')
    choose('Fast')
    tap('Run it')
    wait(600)
    expect(checked().toSorted()).toEqual(['Fast', 'Max'])
    choose('High')
    tap('Run again')
    wait(600)
    expect(document.querySelector('.lab-count')?.textContent).toBe('Run 2')
    expect(document.querySelector('.is-solved')).not.toBeNull()
  })
  it('shows options in either order, with none chosen', () => {
    const orders = new Set<string>()
    for (let seed = 0; seed < 12; seed++) {
      document.body.innerHTML = ''
      const show = () => render(<StepView step={step} seed={seed} result={null} onAnswer={() => {}} onContinue={() => {}} />)
      const { rerender } = show()
      const order = shown().join()
      orders.add(order)
      expect(checked()).toEqual([])
      choose('High')
      rerender(<StepView step={step} seed={seed + 1} result={null} onAnswer={() => {}} onContinue={() => {}} />)
      expect(shown().join()).toBe(order)
      // Leaving and coming back: a saved run keeps its seed.
      document.body.innerHTML = ''
      show()
      expect(shown().join()).toBe(order)
    }
    expect([...orders].toSorted()).toEqual(['Low,High,Max', 'Max,High,Low'])
  })
  it('shows the default output only after a run that matches nothing', () => {
    playStep(step)
    choose('Low')
    expect(document.body.textContent).not.toContain('No match output')
    tap('Run it')
    wait(600)
    expect(document.body.textContent).toContain('No match output')
  })
  it('lets the learner fail freely, shows output as written and answers with the winning settings', () => {
    const { answers } = playStep(step)
    choose('Max')
    tap('Run it')
    wait(600)
    choose('High')
    tap('Run again')
    wait(600)
    expect(document.body.textContent).toContain('*raw* `text`')
    // Changing a control after winning means the shown result is old, so it has to run again.
    choose('Low')
    expect(all('button').map((e) => e.textContent)).toContain('Run again')
    choose('High')
    expect(answers).toEqual([])
    tap('Why did that work?')
    expect(answers).toEqual([{ type: 'simulate', settings: { k: 'b' } }])
  })
})

it('leaves room for the longest word in every gap of a code line', () => {
  expect(widestWith(['id', 'select'])('  a = {{1}}, {{2}}')).toBe(`  a = ${'x'.repeat(9)}, ${'x'.repeat(9)}`)
})
