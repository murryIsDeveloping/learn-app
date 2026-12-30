// @vitest-environment happy-dom
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlayablePhrase, StepOf } from '../../content/index.ts'
import { gradeStep, type Answer } from '../../engine/index.ts'
import { configureFeel } from '../lib/feel.ts'
import { PhraseContext } from '../speech/context.ts'
import { getQuiet, setQuiet } from '../speech/quiet.ts'
import { FakeAudio, installFakes, settle } from '../speech/test-fakes.ts'
import { all, click, render, tap } from '../test-tools.tsx'
import { explanationOf } from './explanation.ts'
import { StepView } from './index.tsx'

const phrase = (id: string, changes: Partial<PlayablePhrase>): PlayablePhrase => ({
  id, lang: 'es-ES', text: id, say: `Say ${id}`, meaning: `Means ${id}`, use: 'say', audio: `${id}.ogg`, audioUrl: `/${id}.ogg`, slowUrl: null, otherVoices: [], ...changes,
})
const phrases = [
  phrase('hi', { voice: 'm1', otherVoices: [{ voice: 'f1', audioUrl: '/hi-f1.ogg', slowUrl: '/hi-f1-slow.ogg' }] }),
  phrase('bye', { voice: 'm1', use: 'hear', sayInstead: 'goodbye' }),
  phrase('goodbye', {}),
]
const option = (id: string, correct: boolean) => ({ id, text: `Pick ${id}`, correct, ...(!correct && { feedback: `Not ${id}.` }) })
const step: StepOf<'scene'> = {
  id: 'sc', type: 'scene', setting: 'A corner', allowSlow: true,
  people: [{ id: 'a', name: 'Ana', icon: '👩' }, { id: 'b', name: 'Bo', icon: '👨' }],
  lines: [{ who: 'a', phrase: 'hi', voice: 'f1' }, { who: 'b', phrase: 'bye', voice: 'm1' }],
  questions: [{ id: 'q1', prompt: 'Who speaks first?', evidence: 1, explanation: 'E', options: [option('ana', true), option('bo', false)] },
    { id: 'q2', prompt: 'Who leaves?', evidence: 2, explanation: 'Because', options: [option('him', true), option('her', false)] }],
}

let leave = () => {}
function show(given: StepOf<'scene'> = step) {
  const answers: Answer[] = []
  const view = (answer: Answer | null) => (
    <PhraseContext value={(id) => phrases.find((phrase) => phrase.id === id)}>
      <StepView step={given} seed={1} result={answer && { answer, grade: gradeStep(given, answer) }} onAnswer={(answer) => void answers.push(answer)} onContinue={() => {}} />
    </PhraseContext>
  )
  const screen = render(view(null))
  leave = screen.unmount
  return { answers, showResult: () => screen.rerender(view(answers.at(-1) ?? null)) }
}
const text = () => document.body.textContent ?? ''
const names = () => all('button').map((button) => button.textContent)
const played = () => FakeAudio.played.map(({ src }) => src)
const endLine = async () => {
  act(() => FakeAudio.last.onended?.())
  await settle(300)
}
const listen = async () => {
  tap('Listen')
  await settle(300)
  await endLine()
  await endLine()
}
const pick = (words: string) => click(all('.option').find((option) => option.textContent?.includes(words))?.querySelector('input') as HTMLElement)

beforeEach(() => {
  vi.useFakeTimers()
  installFakes()
  setQuiet({ canSpeak: true, canListen: true })
  configureFeel({ sound: true, haptics: false })
})
afterEach(() => {
  leave()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('listening to a scene', () => {
  it('waits for the learner, then plays each line in its voice, and only then asks', async () => {
    show()
    await settle(2000)
    expect(played()).toEqual([])
    tap('Listen')
    await settle(299)
    expect(played()).toEqual([])
    await settle(1)
    expect(all('.is-now').map((face) => face.textContent)).toEqual(['👩Ana'])
    await endLine()
    expect(played()).toEqual(['/hi-f1.ogg', '/bye.ogg'])
    expect(text()).not.toContain('Who speaks first?')
    await endLine()
    expect(text()).toContain('Who speaks first?')
    expect(text()).not.toMatch(/Say |Means /)
  })
  it('can be slower after that, with or without a slow recording', async () => {
    show()
    expect(names()).not.toContain('Slower')
    await listen()
    tap('Slower')
    await settle(300)
    await endLine()
    expect(FakeAudio.played.slice(2).map(({ src, playbackRate }) => [src, playbackRate])).toEqual([['/hi-f1-slow.ogg', 1], ['/bye.ogg', 0.7]])
  })
  it('offers no slower one when the author does not want it', async () => {
    show({ ...step, allowSlow: false })
    await listen()
    expect(names()).not.toContain('Slower')
  })
  it('pauses, and goes on with the same line', async () => {
    show()
    tap('Listen')
    await settle(300)
    await endLine()
    tap('Pause')
    expect(FakeAudio.last.isPaused).toBe(true)
    await settle(5000)
    tap('Go on')
    await settle(300)
    expect(played()).toEqual(['/hi-f1.ogg', '/bye.ogg', '/bye.ogg'])
  })
  it('says when the phone interrupted it, and starts over', async () => {
    show()
    tap('Listen')
    await settle(300)
    await endLine()
    act(() => (FakeAudio.last as unknown as { onpause: () => void }).onpause())
    await settle()
    expect(text()).toContain('The sound was interrupted.')
    tap('From the start')
    await settle(300)
    expect(FakeAudio.last.src).toBe('/hi-f1.ogg')
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    await settle(1000)
    expect(FakeAudio.last.isPaused).toBe(true)
    expect(text()).toContain('The sound was interrupted.')
  })
  it('goes on without a recording that does not play', async () => {
    show()
    FakeAudio.failWith = 'NotSupportedError'
    tap('Listen')
    await settle(300)
    expect(text()).toContain('This sound does not play')
    tap('Read it instead')
    expect(text()).toContain('Say hi')
    expect(text()).toContain('Who speaks first?')
    expect(getQuiet().canListen).toBe(true)
  })
})

describe('without sound', () => {
  it('shows the words without their meaning, asks at once, and can be undone', () => {
    show()
    tap('Can’t listen now')
    expect(getQuiet().canListen).toBe(false)
    expect(text()).toContain('Say byeI can')
    expect(text()).not.toContain('Means')
    expect(text()).toContain('Who speaks first?')
    tap('I can listen again')
    expect(getQuiet().canListen).toBe(true)
    expect(text()).not.toContain('Say hi')
  })
  it('never plays by itself', async () => {
    setQuiet({ canListen: false })
    show()
    pick('Pick bo')
    tap('Check')
    await settle(3000)
    expect(played()).toEqual([])
    expect(names()).not.toContain('Hear that line')
  })
})

describe('the questions of a scene', () => {
  it('say at once what was right, replay the line after a mistake, and keep the first answers', async () => {
    const { answers, showResult } = show()
    await listen()
    pick('Pick bo')
    tap('Check')
    expect(text()).toContain('Not right')
    expect(text()).toContain('Not bo.')
    await settle(700)
    expect(FakeAudio.played.length).toBe(3)
    expect(FakeAudio.last.src).toBe('/hi-f1.ogg')
    expect(text()).not.toContain('Say hi')
    tap('Next question')
    expect(FakeAudio.last.isPaused).toBe(true)
    pick('Pick him')
    tap('Check')
    expect(all('.scene-verdict h3').map((title) => title.textContent)).toEqual(['Right'])
    await settle(3000)
    expect(FakeAudio.played.length).toBe(3)
    tap('See what they said')
    expect(answers).toEqual([{ type: 'scene', picks: { q1: 'bo', q2: 'him' } }])
    showResult()
    expect(text()).toContain('Means hi')
    expect(text()).toContain('You will hear this')
    expect(text()).toContain('You would say: Say goodbye')
    click(all('.scene-lines button')[1] as HTMLElement)
    await settle()
    expect(FakeAudio.last.src).toBe('/bye.ogg')
  })
  it('wait for a tap when the sound is off', async () => {
    configureFeel({ sound: false, haptics: false })
    show()
    await listen()
    pick('Pick bo')
    tap('Check')
    await settle(3000)
    expect(FakeAudio.played.length).toBe(2)
    tap('Hear that line')
    await settle()
    expect(FakeAudio.last.src).toBe('/hi-f1.ogg')
  })
  it('are summed up, or explained when there was only one', () => {
    expect(explanationOf(step, { correct: false, wrong: ['q1'], right: [] } as never)).toContain('1 of 2 answers were right.')
    expect(explanationOf({ ...step, questions: step.questions.slice(1) }, { correct: true, wrong: [] } as never)).toBe('Because')
  })
})
