// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { lessonSchema, type StepOf, type StepType } from '../../content/schema.ts'
import { EMPTY_PROGRESS, type Answer, type Session } from '../../engine/index.ts'
import type { ProgressRepository } from '../../storage/index.ts'
import { readRun } from '../lib/runs.ts'
import { createProgressStore, StoreContext } from '../lib/store.ts'
import { all, button, click, render as renderBare, renderWithStore as render, tap, wait } from '../test-tools.tsx'
import { Player } from './Player.tsx'
import { scrollToShow } from './reveal.ts'
import { newRun, restoreRun } from './usePlay.ts'

beforeEach(() => {
  vi.useFakeTimers()
  Element.prototype.scrollIntoView = () => {}
  localStorage.clear()
})
afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
})

const question = (id: string): StepOf<'choice'> => ({
  id, type: 'choice', prompt: `Prompt ${id}`, explanation: `Why ${id}`,
  options: [{ id: 'y', text: 'Yes', correct: true }, { id: 'n', text: 'No', correct: false, feedback: 'No is wrong here' }],
})
const answer = (text: 'Yes' | 'No') => {
  click(all('.option').find((option) => option.textContent?.startsWith(text))!.querySelector('input')!)
  tap('Check')
}
const go = () => {
  wait(300)
  tap('Continue')
}
function start(kind: 'lesson' | 'boss', ids: string[]) {
  const ended: Session[] = []
  const lost: Session[] = []
  const onQuit = vi.fn()
  render(<Player kind={kind} title="The Mimic" start={{ ...newRun('m/l'), seed: 1 }} items={ids.map((id) => ({ key: id, step: question(id) }))} onEnd={(session) => ended.push(session) > 0} onLoss={(session) => lost.push(session)} onQuit={onQuit} />)
  return { ended, lost, onQuit }
}

it('explains a mistake, brings the question back and then ends once', () => {
  const { ended } = start('lesson', ['a', 'b'])
  answer('No')
  for (const text of ['Not right', 'No is wrong here', 'Why a', 'It comes back at the end']) expect(document.body.textContent).toContain(text)
  go()
  answer('Yes')
  go()
  expect(document.querySelector('h1')?.textContent).toBe('Prompt a')
  expect(document.body.textContent).toContain('One more go at this one')
  answer('Yes')
  expect(ended).toEqual([])
  wait(300)
  const last = button('Continue')
  click(last)
  last.click()
  expect(ended).toHaveLength(1)
  expect(ended[0]).toMatchObject({ phase: 'won', firstTry: { a: false, b: true } })
})

it('does not let a double tap on Check skip the explanation', () => {
  start('lesson', ['a', 'b'])
  answer('Yes')
  tap('Continue')
  expect(document.body.textContent).toContain('Why a')
  go()
  expect(document.body.textContent).toContain('Prompt b')
})

it('ends a boss after three mistakes', () => {
  const { ended, lost, onQuit } = start('boss', ['a', 'b', 'c', 'd'])
  expect(document.querySelector('.shields')?.getAttribute('aria-label')).toBe('3 of 3 shields left')
  for (let n = 2; n >= 0; n--) {
    expect(lost).toEqual([])
    answer('No')
    expect(document.querySelector('.shields')?.getAttribute('aria-label')).toBe(`${n} of 3 shields left`)
    // Counted at once, while the explanation is still there.
    if (n === 0) {
      expect(lost).toMatchObject([{ phase: 'lost', firstTry: { a: false, b: false, c: false } }])
      expect(ended).toEqual([])
      expect(document.body.textContent).toContain('Why c')
      // There is nothing left to lose, so nothing to ask.
      tap('Quit')
      expect(onQuit).toHaveBeenCalledTimes(1)
    }
    go()
  }
  expect(lost).toHaveLength(1)
  expect(ended).toEqual(lost)
})

it('quits at once before the first answer and asks afterwards', () => {
  const { onQuit } = start('lesson', ['a', 'b'])
  tap('Quit')
  expect(onQuit).toHaveBeenCalledTimes(1)
  answer('Yes')
  tap('Quit')
  expect(onQuit).toHaveBeenCalledTimes(1)
  tap('Keep playing')
  expect(document.querySelector('dialog')).toBeNull()
  tap('Quit')
  tap('Leave')
  expect(onQuit).toHaveBeenCalledTimes(2)
})

const items = ['a', 'b', 'c'].map((id) => ({ key: id, step: question(id) }))
/** Opens the app again in a fresh page, as after the phone closed it. */
function reopen(kind: 'lesson' | 'boss') {
  const saved = readRun('m/l', Date.now(), [])!
  expect(restoreRun(kind, items, saved)).not.toBeNull()
  const ended: Session[] = []
  const onQuit = vi.fn()
  const { unmount } = render(<Player kind={kind} items={items} start={saved} onEnd={(session) => ended.push(session) > 0} onQuit={onQuit} />)
  return { ended, onQuit, unmount }
}

it('ends the same when the app is closed after every single tap', () => {
  const finish = (isInterrupted: boolean) => {
    localStorage.clear()
    const ended: Session[] = []
    let screen = render(<Player kind="boss" items={items} start={{ ...newRun('m/l'), seed: 5 }} onEnd={(session) => ended.push(session) > 0} onQuit={() => {}} />)
    const prompts: string[] = []
    const pause = () => {
      prompts.push(all('.option-text').map((option) => option.textContent).join() + document.querySelector('h1')!.textContent)
      if (!isInterrupted) return
      screen.unmount()
      const again = reopen('boss')
      screen = { ...screen, unmount: again.unmount }
      ended.splice(0, ended.length)
      ended.push = (...sessions) => again.ended.push(...sessions)
      latest = again.ended
    }
    let latest = ended
    for (const text of ['No', 'Yes', 'Yes', 'No', 'Yes'] as const) {
      answer(text)
      pause()
      go()
      if (latest.length === 0 && document.querySelector('h1')) pause()
    }
    screen.unmount()
    return { session: latest[0], prompts }
  }
  const straight = finish(false)
  expect(straight.session).toMatchObject({ phase: 'won', mistakes: 2, shields: 1 })
  expect(finish(true)).toEqual(straight)
})

it('leaves quietly when the run was already counted', () => {
  const onQuit = vi.fn()
  render(<Player kind="lesson" items={items.slice(0, 1)} start={newRun('m/l')} onEnd={() => false} onQuit={onQuit} />)
  answer('Yes')
  go()
  expect(onQuit).toHaveBeenCalledTimes(1)
})

it('puts a run away when its content changed', () => {
  start('lesson', ['a', 'b', 'c'])
  answer('Yes')
  const saved = readRun('m/l', Date.now(), [])
  expect(restoreRun('lesson', items, saved)).toMatchObject({ turn: 0, result: { grade: { correct: true } } })
  expect(restoreRun('lesson', items.slice(1), saved)).toBeNull()
  expect(readRun('m/l', Date.now(), [])).toBeNull()
})

it('says that the place is kept', () => {
  start('lesson', ['a', 'b'])
  answer('Yes')
  tap('Quit')
  expect(document.querySelector('dialog')?.textContent).toContain('Your place is kept for a day')
})

// tests/helpers reads files with Node, which component tests are not typed for.
const fixtures = Object.values(import.meta.glob('../../../tests/fixtures/content/*/lessons/*.json', { eager: true, import: 'default' }))
  .flatMap((lesson) => lessonSchema.parse(lesson).steps)
const fixtureStep = <T extends StepType>(type: T) => fixtures.find((step) => step.type === type) as StepOf<T>
const wrongAnswers: Answer[] = [
  { type: 'choice', optionId: fixtureStep('choice').options.find((option) => !option.correct)!.id },
  { type: 'multi', optionIds: [fixtureStep('multi').options.find((option) => !option.correct)!.id] },
  { type: 'swipe', sides: Object.fromEntries(fixtureStep('swipe').cards.map((card) => [card.id, card.side === 'left' ? 'right' : 'left'])) },
  { type: 'blank', words: fixtureStep('blank').answers.map(() => fixtureStep('blank').distractors[0]!) },
  { type: 'match', attempts: [{ left: fixtureStep('match').pairs[0]!.id, right: fixtureStep('match').pairs[1]!.id }, ...fixtureStep('match').pairs.map(({ id }) => ({ left: id, right: id }))] },
  { type: 'order', itemIds: fixtureStep('order').items.map(({ id }) => id).reverse() },
  { type: 'spot', lines: [fixtureStep('spot').code.findIndex((_, index) => !fixtureStep('spot').targets.includes(index + 1)) + 1] },
  { type: 'scenario', endingId: fixtureStep('scenario').endings.find((ending) => !ending.success)!.id },
]
const SHOWS: Partial<Record<Answer['type'], string>> = {
  choice: '.is-picked.is-wrong', multi: '.is-picked.is-wrong', swipe: '.sorted .is-wrong', blank: '.gap.is-wrong s',
  match: '.tile-slip', order: '.is-placed.is-wrong', spot: '.is-picked.is-wrong', scenario: '.story-ending.is-bad',
}
it.each(wrongAnswers)('shows the given $type answer again after coming back', (given) => {
  const step = fixtureStep(given.type)
  render(<Player kind="lesson" items={[{ key: 'x', step }]} start={{ ...newRun('m/x'), moves: [given] }} onEnd={() => true} onQuit={() => {}} />)
  expect(document.querySelector(SHOWS[given.type]!)).not.toBeNull()
  expect(document.querySelector('.feedback')?.textContent).toContain('Not right')
})
it('shows the working settings of a simulation again', () => {
  const step = fixtureStep('simulate')
  const works = step.outcomes.find((outcome) => outcome.success)!
  const settings = { ...Object.fromEntries(step.controls.map((control) => [control.id, control.options[0]!.id])), ...works.when }
  render(<Player kind="lesson" items={[{ key: 'x', step }]} start={{ ...newRun('m/x'), moves: [{ type: 'simulate', settings }] }} onEnd={() => true} onQuit={() => {}} />)
  expect(document.querySelector('.lab-screen')?.textContent).toContain(works.output)
  expect(document.querySelector('.is-solved')).not.toBeNull()
})

it('scrolls as little as shows the answer', () => {
  expect(scrollToShow([], 300)).toBe(0)
  expect(scrollToShow([{ top: 20, bottom: 80 }], 300)).toBe(0)
  expect(scrollToShow([{ top: 320, bottom: 400 }], 300)).toBe(108)
  expect(scrollToShow([{ top: -50, bottom: 10 }], 300)).toBe(-58)
  // Both fit, so both show.
  expect(scrollToShow([{ top: 320, bottom: 400 }, { top: 200, bottom: 260 }], 300)).toBe(108)
  // They do not both fit, so the first wins.
  expect(scrollToShow([{ top: 320, bottom: 400 }, { top: 0, bottom: 60 }], 300)).toBe(108)
  // Too tall: from its beginning.
  expect(scrollToShow([{ top: 100, bottom: 500 }], 300)).toBe(92)
})

it('does not promise to keep the place of a run that was finished in another tab', () => {
  const repository = {
    load: () => ({ progress: { ...EMPTY_PROGRESS, countedRuns: ['one'] }, status: 'ok', corruptKey: null }),
    subscribe: () => () => {},
  } as unknown as ProgressRepository
  renderBare(
    <StoreContext value={createProgressStore(repository)}>
      <Player kind="lesson" items={items} start={{ ...newRun('m/l'), id: 'one' }} onEnd={() => true} onQuit={() => {}} />
    </StoreContext>,
  )
  answer('Yes')
  tap('Quit')
  expect(document.querySelector('dialog')?.textContent).toContain('This lesson starts again next time')
})
