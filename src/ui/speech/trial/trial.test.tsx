// @vitest-environment happy-dom
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SpeakingScreen } from '../../screens/SpeakingScreen.tsx'
import { all, button, click as tapInput, render, tap } from '../../test-tools.tsx'
import type { SpeechEvent } from '../context.ts'
import { setQuiet } from '../quiet.ts'
import { FakeAudio, installFakes, settle } from '../test-fakes.ts'
import { setUnderstood, UNDERSTOOD_KEY } from '../understood.ts'
import { describeDevice, summariseTrial, type TrialAnswers } from './results.ts'
import { TRIAL } from './trial.ts'

it('has every exercise type, and an address for every recording', () => {
  expect(new Set(TRIAL.steps.map(({ type }) => type))).toEqual(new Set(['say', 'blank', 'build']))
  for (const { audioUrl, slowUrl } of TRIAL.phrases.values()) {
    expect(audioUrl).toMatch(/\.ogg/)
    expect(slowUrl).toMatch(/-slow\.ogg/)
  }
})

describe('the result box', () => {
  const nothing: TrialAnswers = { graded: {}, model: null, mine: null, isCheckOn: false }
  const value = (label: string, events: SpeechEvent[], answers: Partial<TrialAnswers> = {}) =>
    new Map(summariseTrial(events, { ...nothing, ...answers })).get(label)
  const recorded: SpeechEvent = { kind: 'recorded', seconds: 2.14, bytes: 33_600, type: 'audio/webm' }

  it('says when nothing was tried', () => {
    expect(summariseTrial([], nothing)).toEqual([
      ['App voice', 'not played'], ['It sounded', 'not answered'], ['Recording', 'not tried'], ['Heard myself', 'no'], ['I sounded', 'not answered'],
      ['Understood', 'off'], ['Fill the gap', 'not tried'], ['Build it', 'not tried'],
    ])
    expect(value('Understood', [], { isCheckOn: true })).toBe('on, not tried')
  })
  it('counts what worked', () => {
    expect(value('App voice', [{ kind: 'played' }])).toBe('played once')
    expect(value('App voice', [{ kind: 'played' }, { kind: 'played' }])).toBe('played 2 times')
    expect(value('Recording', [{ ...recorded, seconds: 9 }, recorded])).toBe('worked 2 times, last 2.1 s, 34 KB, audio/webm')
    expect(value('Heard myself', [{ kind: 'replayed' }])).toBe('once')
    expect(value('Fill the gap', [], { graded: { blank: false, build: true } })).toBe('wrong')
    expect(value('Build it', [], { graded: { blank: false, build: true } })).toBe('right')
    expect(value('I sounded', [], { mine: 'Clear' })).toBe('Clear')
    expect(value('It sounded', [], { model: 'Robotic' })).toBe('Robotic')
  })
  it('puts each problem in its own row, once, with the name the browser gave it', () => {
    const refused: SpeechEvent = { kind: 'problem', problem: 'refused', detail: 'NotAllowedError' }
    const events: SpeechEvent[] = [
      refused, refused, recorded,
      { kind: 'problem', problem: 'no-sound', detail: 'NotSupportedError' }, { kind: 'problem', problem: 'check-offline', detail: 'network' }, { kind: 'problem', problem: 'silent', detail: 'unknown' },
    ]
    expect(value('Recording', events)).toBe('worked once, last 2.1 s, 34 KB, audio/webm. The microphone is blocked (NotAllowedError). That recording is silent')
    expect(value('App voice', events)).toBe('This recording did not play (NotSupportedError)')
    expect(value('Understood', events)).toBe('The speech service cannot be reached (network)')
  })
  it('names the parts that were missed', () => {
    expect(value('Understood', [
      { kind: 'checked', say: 'Eki wa doko desu ka', heard: 1, of: 3, missed: ['Eki wa', 'doko'] }, { kind: 'checked', say: 'Konnichiwa', heard: 1, of: 1, missed: [] },
    ])).toBe('Eki wa doko desu ka: 1 of 3, missed Eki wa and doko. Konnichiwa: 1 of 1')
  })
  it('describes the phone', () => {
    const android = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36'
    expect(describeDevice({ userAgent: android, isInstalled: true, isOnline: false })).toBe('Chrome 159, Android, installed app, offline')
    expect(describeDevice({ userAgent: 'Firefox/150', isInstalled: false, isOnline: true })).toBe('not Chrome, not Android, browser tab, online')
  })
})

describe('the screen', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    installFakes()
    HTMLDialogElement.prototype.showModal ??= function () {}
    localStorage.clear()
    setUnderstood(false)
    setQuiet({ canSpeak: true, canListen: true })
  })
  afterEach(() => {
    screen.unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })
  let screen: ReturnType<typeof render>
  const box = () => document.querySelector('.speaking-box')?.textContent ?? ''

  it('goes from start to result box and stores nothing', async () => {
    screen = render(<SpeakingScreen />)
    expect(document.body.textContent).toContain('VOICEVOX Nemo')
    tap('Start')
    tap('Play')
    await settle()
    act(() => FakeAudio.last.onended?.())
    await settle()
    tap('Record me')
    await settle()
    await settle(1000)
    tap('Stop')
    await settle()
    await settle(300)
    tap('Continue')
    tap(/^I can.t speak now$/)
    tap('nani')
    tap('Check')
    expect(document.body.textContent).toContain('Not right')
    tap('Continue')
    for (const word of ['tomorrow', 'I\'ll drink', 'coffee', 'with a friend', 'Check', 'Continue', 'Continue', 'Continue']) tap(word)
    expect(box()).toContain('App voiceplayed once')
    expect(box()).toContain('worked once, last 1.0 s')
    expect(box()).toContain('Fill the gapwrong')
    expect(box()).toContain('Build itright')
    expect(localStorage.length).toBe(0)
    tap('Try again')
    expect(document.body.textContent).toContain('Exercise 1 of 6')
  })
  it('turns the check on only after the notice', () => {
    screen = render(<SpeakingScreen />)
    const toggle = () => all('input[role="switch"]')[0] as HTMLInputElement
    const flip = () => tapInput(toggle())
    flip()
    expect(document.body.textContent).toContain('probably Google')
    tap('Keep it off')
    expect(toggle().checked).toBe(false)
    expect(localStorage.getItem(UNDERSTOOD_KEY)).toBeNull()
    flip()
    tap('Turn it on')
    expect(toggle().checked).toBe(true)
    expect(localStorage.getItem(UNDERSTOOD_KEY)).toBe('yes')
    flip()
    expect(toggle().checked).toBe(false)
    expect(all('dialog')).toHaveLength(0)
    expect(button('Start')).toBeDefined()
  })
})
