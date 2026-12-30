// @vitest-environment happy-dom
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { findUntaught } from '../../../content/validate-taught.ts'
import { SpeakingScreen } from '../../screens/SpeakingScreen.tsx'
import { all, click, render, tap } from '../../test-tools.tsx'
import { CONSENT_KEY, setConsent } from '../consent.ts'
import type { SpeechEvent } from '../context.ts'
import { setQuiet } from '../quiet.ts'
import { SpeakingLink } from '../SpeakingLink.tsx'
import { noteService } from '../service.ts'
import { FakeAudio, FakeRecogniser, installFakes, mic, settle } from '../test-fakes.ts'
import { describeDevice, summariseTrial, type TrialAnswers } from './results.ts'
import { TRIAL } from './trial.ts'

it('teaches each phrase before it asks for it, and has an address for every recording', () => {
  expect(findUntaught([{ name: 'trial', steps: TRIAL.steps }])).toEqual([])
  expect(new Set(TRIAL.steps.map(({ type }) => type))).toEqual(new Set(['concept', 'choice', 'build', 'say']))
  for (const { audioUrl, slowUrl } of TRIAL.phrases.values()) {
    expect(audioUrl).toMatch(/\.ogg/)
    expect(slowUrl).toMatch(/-slow\.ogg/)
  }
})

describe('the result box', () => {
  const nothing: TrialAnswers = { graded: {}, model: null, consent: null }
  const value = (label: string, events: SpeechEvent[], answers: Partial<TrialAnswers> = {}) =>
    new Map(summariseTrial(events, { ...nothing, ...answers })).get(label)
  const recorded: SpeechEvent = { kind: 'recorded', seconds: 2.14, bytes: 33_600, type: 'audio/webm' }
  const problem = (problem: Extract<SpeechEvent, { kind: 'problem' }>['problem'], detail: string): SpeechEvent => ({ kind: 'problem', problem, detail, say: 'O-mizu' })
  const checked: SpeechEvent = { kind: 'checked', say: 'O-mizu o kudasai', verdict: 'partly', missed: ['o-mizu'], guess: 2, guesses: ['a', 'b', 'c', 'd'], seconds: 2.345 }

  it('says when nothing was tried', () => {
    expect(summariseTrial([], nothing)).toEqual([
      ['App voice', 'not played'], ['It sounded', 'not answered'], ['Check me', 'not asked'], ['By ear', 'not tried'], ['Questions', 'pick not tried, build not tried'],
    ])
  })
  it('counts what worked', () => {
    expect(value('App voice', [{ kind: 'played' }])).toBe('played once')
    expect(value('App voice', [{ kind: 'played' }, { kind: 'played' }])).toBe('played 2 times')
    expect(value('By ear', [{ ...recorded, seconds: 9 }, recorded, { kind: 'replayed' }])).toBe('recorded 2 times, last 2.1 s, 34 KB, audio/webm, played back once')
    expect(value('Questions', [], { graded: { choice: false, build: true } })).toBe('pick wrong, build right')
    expect(value('It sounded', [], { model: 'Robotic' })).toBe('Robotic')
    expect(value('Check me', [], { consent: 'no' })).toBe('no')
  })
  it('describes each try with what the service heard', () => {
    const rows = summariseTrial([checked, problem('check-offline', 'network'), problem('check-nothing', 'no-speech'), { ...checked, verdict: 'other', guess: 0, guesses: ['x'] }], nothing)
    expect(rows.filter(([label]) => label.startsWith('Try'))).toEqual([
      ['Try 1', 'O-mizu o kudasai: partly, missed o-mizu, guess 2 of 4, 2.3 s: a / b / c'],
      ['Try 2', 'O-mizu: no answer, network'],
      ['Try 3', 'O-mizu: no answer, no-speech'],
      ['Try 4', 'O-mizu o kudasai: other, guess 0 of 1, 2.3 s: x'],
    ])
  })
  it('keeps the last 12 tries, with their numbers', () => {
    const rows = summariseTrial(Array.from({ length: 14 }, (_, n) => ({ ...checked, say: `phrase ${n + 1}` })), nothing).filter(([label]) => label.startsWith('Try'))
    expect([rows.length, rows[0]?.[0], rows.at(-1)?.[0]]).toEqual([12, 'Try 3', 'Try 14'])
    expect([rows[0]?.[1], rows.at(-1)?.[1]]).toEqual([expect.stringMatching(/^phrase 3:/), expect.stringMatching(/^phrase 14:/)])
  })
  it('puts other problems in their own row, once, with the name the browser gave', () => {
    const events = [problem('refused', 'NotAllowedError'), problem('refused', 'NotAllowedError'), recorded, problem('no-sound', 'NotSupportedError'), problem('check-offline', 'network'), problem('silent', 'unknown')]
    expect(value('By ear', events)).toBe('recorded once, last 2.1 s, 34 KB, audio/webm, played back 0 times. The microphone is blocked (NotAllowedError). That recording is silent')
    expect(value('App voice', events)).toBe('This recording did not play (NotSupportedError)')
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
    localStorage.clear()
    setConsent(null)
    noteService(true)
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

  it('goes from the first phrase to the result box, asks once, and saves only the yes', async () => {
    screen = render(<SpeakingScreen />)
    expect(document.body.textContent).toContain('VOICEVOX Nemo')
    tap('Start')
    const next = async (...names: (string | RegExp)[]) => {
      for (const name of names) tap(name)
      await settle(300)
    }
    const speak = async (guess: string) => {
      tap('Speak')
      await settle()
      act(() => FakeRecogniser.last.hear([guess]))
      await settle(300)
      await settle(300)
      tap('Continue')
      await settle(300)
    }
    tap('Play')
    await settle()
    act(() => FakeAudio.last.onended?.())
    await settle()
    await next('Got it')
    await next('Got it')
    click(all('.option input').find((input) => input.closest('label')?.textContent === 'Goodbye')!)
    await next('Check')
    expect(document.body.textContent).toContain('Not right')
    await next('Continue')
    await next('Got it')
    await next('water', 'please', 'Check')
    await next('Continue')
    tap('Speak')
    expect(FakeRecogniser.made).toBe(0)
    await next('Yes, check me')
    for (const guess of ['こんにちは', 'お水', 'ありがとうございます', 'お水ください', 'ありがとう']) await speak(guess)
    expect(box()).toContain('App voiceplayed once')
    expect(box()).toContain('Check meyes')
    expect(box()).toContain('Try 1Konnichiwa: understood, guess 1 of 1')
    expect(box()).toContain('Try 2O-mizu o kudasai: partly, missed kudasai')
    expect(box()).toContain('Try 5')
    expect(box()).toContain('pick wrong, build right')
    expect(mic.requests).toEqual([])
    expect(Object.keys(localStorage)).toEqual([CONSENT_KEY])
    tap('Try again')
    expect(document.body.textContent).toContain('Step 1 of 10')
  })
  it('the switch in the settings asks for a yes, and turns off at once', () => {
    screen = render(<SpeakingLink />)
    const toggle = () => all('input[role="switch"]')[0] as HTMLInputElement
    click(toggle())
    expect(document.body.textContent).toContain('probably Google')
    expect(toggle().checked).toBe(false)
    tap('Yes, check me')
    expect(toggle().checked).toBe(true)
    expect(localStorage.getItem(CONSENT_KEY)).toBe('yes')
    click(toggle())
    expect(toggle().checked).toBe(false)
    expect(localStorage.getItem(CONSENT_KEY)).toBe('no')
    expect(all('dialog')).toHaveLength(0)
    expect(all('a.row-link')).toHaveLength(1)
  })
})
