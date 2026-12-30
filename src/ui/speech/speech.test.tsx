// @vitest-environment happy-dom
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AllPhrases, PhraseContext, SpeechLog, type SpeechEvent } from './context.ts'
import { FakeAudio, FakeRecogniser, FakeRecorder, installFakes, mic, revoked, room, settle } from './test-fakes.ts'
import { checkProblem, micProblem, PROBLEM_TEXT } from './problems.ts'
import { getQuiet, setQuiet } from './quiet.ts'
import { FINISH_MS, GIVE_UP_MS, readGuesses, recognise } from './recognise.ts'
import { MAX_SECONDS, startRecording } from './recorder.ts'
import { voiceCredits } from './SpeakingLink.tsx'
import { playSound, stopSound } from './sound.ts'
import { CONSENT_KEY, setConsent } from './consent.ts'
import { noteService } from './service.ts'
import type { PlayablePhrase, Step } from '../../content/index.ts'
import { gradeStep, type Answer } from '../../engine/index.ts'
import { configureFeel } from '../lib/feel.ts'
import { WorldContext } from '../lib/world.ts'
import { StepView } from '../steps/index.tsx'
import { all, button, click, render, tap } from '../test-tools.tsx'

const phrase: PlayablePhrase = {
  id: 'hi', lang: 'es-ES', text: 'Hola Ana', say: 'Hola, Ana', meaning: 'Hello, Ana', audio: 'hi.ogg', audioUrl: '/hi.ogg', slowUrl: null, otherVoices: [], use: 'say',
  parts: [{ say: 'Hola', accept: ['hola'] }, { say: 'Ana', accept: ['ana'] }],
}
const { parts: _parts, ...whole } = phrase
const bye: PlayablePhrase = { ...whole, id: 'bye', text: 'さようなら', say: 'Sayōnara', meaning: 'Goodbye', audioUrl: '/bye.ogg' }
const say: Step = { id: 's', type: 'say', phrase: 'hi', mode: 'repeat', listenFor: 'The **silent** h' }
const build: Step = {
  id: 'b', type: 'build', phrase: 'hi', prompt: 'What did you hear?', explanation: 'E', answers: [['hello', 'Ana'], ['Ana', 'hello']], distractors: ['bye'],
}
const blank: Step = { id: 'g', type: 'blank', prompt: 'Greet Ana', template: '{{1}}, Ana', answers: ['Hola'], distractors: ['Adiós'], code: false, explanation: 'E', phrase: 'hi' }

let events: SpeechEvent[] = []
let leave: (() => void)[] = []
function show(step: Step, given: PlayablePhrase | null = phrase) {
  const answers: Answer[] = []
  const onContinue = vi.fn()
  const onSpoken = vi.fn()
  const view = (answer: Answer | null) => (
    <SpeechLog value={(event) => events.push(event)}>
      <PhraseContext value={(id) => (id === 'hi' && given ? given : id === 'bye' ? bye : undefined)}>
        <AllPhrases value={() => [phrase, bye]}>
        <StepView
          step={step}
          seed={1}
          result={answer && step.type !== 'say' && step.type !== 'concept' && step.type !== 'explore' ? { answer, grade: gradeStep(step, answer) } : null}
          onAnswer={(answer) => void answers.push(answer)}
          onContinue={onContinue}
          onSpoken={onSpoken}
        />
        </AllPhrases>
      </PhraseContext>
    </SpeechLog>
  )
  const screen = render(view(null))
  leave.push(screen.unmount)
  return { answers, onContinue, onSpoken, unmount: screen.unmount, showResult: () => screen.rerender(view(answers.at(-1) ?? null)) }
}
const text = () => document.body.textContent ?? ''
const endSound = async () => {
  act(() => FakeAudio.last.onended?.())
  await settle()
}
async function recordFor(milliseconds: number) {
  tap(/^(Record me|Record again|Try again)$/)
  // The screen changes when a wait ends, and only then does the double tap time start.
  await settle()
  await settle(milliseconds)
  tap('Stop')
  await settle()
  await settle(300)
}

beforeEach(() => {
  vi.useFakeTimers()
  installFakes()
  localStorage.clear()
  setConsent('no')
  noteService(true)
  setQuiet({ canSpeak: true, canListen: true })
  configureFeel({ sound: false, haptics: false })
  events = []
})
afterEach(() => {
  leave.forEach((unmount) => unmount())
  leave = []
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('listening', () => {
  it('plays one sound at a time', async () => {
    const first = playSound('/a.ogg')
    const audio = FakeAudio.last
    void playSound('/b.ogg')
    expect(audio.isPaused).toBe(true)
    expect(await first).toBe(false)
    stopSound()
  })
  it('hides the words of a phrase to repeat until it was heard', async () => {
    show(say)
    expect(text()).not.toContain('Hola, Ana')
    expect(text()).not.toContain('silent')
    tap('Play')
    await settle()
    expect(FakeAudio.last.src).toBe('/hi.ogg')
    expect(text()).not.toContain('Hola, Ana')
    await endSound()
    expect(text()).toContain('Hola, Ana')
    expect(text()).toContain('silent')
    expect(events).toEqual([{ kind: 'played' }])
  })
  it('lets the guide speak while the model plays', async () => {
    const { unmount } = render(<WorldContext value={{ world: { schemaVersion: 1, id: 'w', title: 'W', order: 1, scene: 'journey' }, modules: [] }}><PhraseContext value={() => phrase}><StepView step={say} seed={1} result={null} onAnswer={() => {}} onContinue={() => {}} /></PhraseContext></WorldContext>)
    leave.push(unmount)
    const isSpeaking = () => all('.pon.is-speak').length === 1
    expect(isSpeaking()).toBe(false)
    tap('Slower')
    await settle()
    expect(isSpeaking()).toBe(true)
    await endSound()
    expect(isSpeaking()).toBe(false)
  })
  it('plays slowly with the slow file, or else the normal one at a lower speed', async () => {
    show(say)
    tap('Slower')
    await settle()
    expect(FakeAudio.last).toMatchObject({ src: '/hi.ogg', playbackRate: 0.7 })
    document.body.innerHTML = ''
    show(say, { ...phrase, slowUrl: '/slow.ogg' })
    tap('Slower')
    await settle()
    expect(FakeAudio.last).toMatchObject({ src: '/slow.ogg', playbackRate: 1 })
  })
  it('plays one sound at a time, and none after leaving', async () => {
    const { unmount } = show(say)
    tap('Play')
    await settle()
    const first = FakeAudio.last
    tap('Slower')
    await settle()
    expect(first.isPaused).toBe(true)
    expect(FakeAudio.last.isPaused).toBe(false)
    unmount()
    expect(FakeAudio.last.isPaused).toBe(true)
  })
  it('starts by itself only when sound is on, and is quiet about a browser that refuses that', async () => {
    show(say)
    await settle(2000)
    expect(FakeAudio.played).toHaveLength(0)
    document.body.innerHTML = ''
    configureFeel({ sound: true, haptics: false })
    FakeAudio.failWith = 'NotAllowedError'
    show(say)
    await settle()
    expect(FakeAudio.played).toHaveLength(1)
    expect(all('.voice-problem')).toHaveLength(0)
    expect(text()).not.toContain('Hola, Ana')
  })
  it('says so when a recording does not play, and shows the words', async () => {
    show(say)
    FakeAudio.failWith = 'NotSupportedError'
    tap('Play')
    await settle()
    expect(text()).toContain(PROBLEM_TEXT['no-sound'].title)
    expect(text()).toContain('Hola, Ana')
    expect(button('Record me').disabled).toBe(false)
  })
  it('has a way for who cannot listen now, which later steps remember', async () => {
    const { unmount } = show(say)
    tap(/^Can.t listen now$/)
    expect(text()).toContain('Hola, Ana')
    unmount()
    const second = show(build)
    expect(text()).toContain('Hola, Ana')
    tap('I can listen again')
    expect(text()).not.toContain('Hola, Ana')
    second.unmount()
    expect(getQuiet().canListen).toBe(true)
  })
})

describe('recalling', () => {
  const recall: Step = { ...say, mode: 'recall' } as Step
  it('shows the meaning, and the words only after trying or asking', async () => {
    show(recall)
    expect(text()).toContain('How do you say this?')
    expect(text()).toContain('Say it, then check')
    expect(text()).toContain('Hello, Ana')
    expect(text()).not.toContain('Hola, Ana')
    tap('Record me')
    await settle()
    await settle(1000)
    expect(text()).not.toContain('Hola, Ana')
    tap('Stop')
    await settle()
    expect(text()).toContain('Hola, Ana')
  })
  it('does not give the words away to someone who cannot listen now', () => {
    setQuiet({ canListen: false })
    show(recall)
    expect(text()).not.toContain('Hola, Ana')
    tap('Show the words')
    expect(text()).toContain('Hola, Ana')
  })
})

describe('recording', () => {
  it('asks for the microphone only when the learner records, and lets it go at once', async () => {
    const { onContinue } = show(say)
    tap('Play')
    await settle()
    await endSound()
    expect(mic.requests).toEqual([])
    tap('Record me')
    await settle()
    await settle(1500)
    expect(mic.requests).toHaveLength(1)
    expect(mic.tracks[0]?.isStopped).toBe(false)
    expect(text()).toContain('Say it now')
    tap('Stop')
    await settle()
    expect(mic.tracks[0]?.isStopped).toBe(true)
    expect(events.at(-1)).toMatchObject({ kind: 'recorded', bytes: 2000, type: 'audio/webm' })
    await settle(300)
    expect((events.at(-1) as { seconds: number }).seconds).toBeCloseTo(1.5, 1)
    tap('Continue')
    expect(onContinue).toHaveBeenCalledTimes(1)
  })
  it('stops the model before it records', async () => {
    show(say)
    tap('Play')
    await settle()
    tap('Record me')
    await settle()
    expect(FakeAudio.last.isPaused).toBe(true)
    expect(button('Play').disabled).toBe(true)
  })
  it('does not count a sound that something else stopped as played', async () => {
    show(say)
    tap('Play')
    await settle()
    act(() => stopSound())
    await settle()
    expect(all('.is-on')).toHaveLength(0)
    expect(events).toEqual([])
  })
  it('makes no recording when it is cancelled', async () => {
    const control = new AbortController()
    const { result } = await startRecording(control.signal, () => {})
    control.abort()
    await expect(result).rejects.toBe(control.signal.reason)
    expect(mic.tracks[0]?.isStopped).toBe(true)
    expect(URL.createObjectURL).not.toHaveBeenCalled()
  })
  it('is not confused by a sound that something else stopped', async () => {
    show(say)
    await recordFor(1000)
    tap('Model, then me')
    await settle()
    act(() => stopSound())
    await settle(1000)
    expect(FakeAudio.played).toHaveLength(1)
    expect(all('.is-on')).toHaveLength(0)
    expect(events.map(({ kind }) => kind)).toEqual(['recorded'])
  })
  it('stops by itself', async () => {
    show(say)
    tap('Record me')
    await settle(MAX_SECONDS * 1000 - 100)
    expect(mic.tracks[0]?.isStopped).toBe(false)
    await settle(200)
    expect(mic.tracks[0]?.isStopped).toBe(true)
    expect(button('Continue').disabled).toBe(false)
  })
  it('ignores the second tap of a double tap', async () => {
    const { onContinue } = show(say)
    tap('Record me')
    await settle()
    tap('Stop')
    await settle(1000)
    expect(mic.tracks[0]?.isStopped).toBe(false)
    tap('Stop')
    await settle()
    tap('Continue')
    expect(onContinue).not.toHaveBeenCalled()
    await settle(300)
    tap('Continue')
    expect(onContinue).toHaveBeenCalledTimes(1)
  })
  it('plays me, and the model and then me', async () => {
    show(say)
    await recordFor(1000)
    tap('Play me')
    await settle()
    expect(FakeAudio.last.src).toBe('blob:1')
    await endSound()
    tap('Model, then me')
    await settle()
    expect(FakeAudio.last.src).toBe('/hi.ogg')
    await endSound()
    expect(FakeAudio.last.src).toBe('/hi.ogg')
    await settle(400)
    expect(FakeAudio.last.src).toBe('blob:1')
    await endSound()
    expect(events.filter(({ kind }) => kind === 'replayed')).toHaveLength(2)
  })
  it('does not play me when the model was stopped', async () => {
    show(say)
    await recordFor(1000)
    tap('Model, then me')
    await settle()
    tap('Model, then me')
    await settle(1000)
    expect(FakeAudio.last.src).toBe('/hi.ogg')
    expect(FakeAudio.played).toHaveLength(1)
  })
  it('forgets the recording when it is replaced or the step is left', async () => {
    const { unmount } = show(say)
    await recordFor(1000)
    await recordFor(1000)
    expect(revoked).toEqual(['blob:1'])
    unmount()
    expect(revoked).toEqual(['blob:1', 'blob:2'])
  })
  it('throws away a cancelled recording and keeps the one before', async () => {
    show(say)
    await recordFor(1000)
    tap('Record again')
    await settle(1000)
    tap('Cancel')
    await settle()
    expect(mic.tracks.every((track) => track.isStopped)).toBe(true)
    tap('Play me')
    await settle()
    expect(FakeAudio.last.src).toBe('blob:1')
    expect(events.filter(({ kind }) => kind === 'recorded')).toHaveLength(1)
  })
  it('lets the microphone go when the learner leaves, also while the phone still asks', async () => {
    const first = show(say)
    tap('Record me')
    await settle(500)
    first.unmount()
    await settle()
    expect(mic.tracks[0]?.isStopped).toBe(true)

    let allow = () => {}
    mic.answer = () => new Promise((resolve) => { allow = () => resolve(mic.open()) })
    const second = show(say)
    tap('Record me')
    await settle()
    expect(text()).toContain('Choose Allow')
    second.unmount()
    allow()
    await settle()
    expect(mic.tracks).toHaveLength(2)
    expect(mic.tracks[1]?.isStopped).toBe(true)
    expect(events).toEqual([])
  })
  it('ends when the app goes to the background', async () => {
    show(say)
    tap('Record me')
    await settle()
    await settle(1000)
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    await settle()
    expect(mic.tracks[0]?.isStopped).toBe(true)
  })
  it.each([
    ['NotAllowedError', 'Permission denied', 'refused'], ['NotAllowedError', 'Permission dismissed', 'dismissed'],
    ['NotFoundError', '', 'missing'], ['NotReadableError', '', 'busy'],
  ] as const)('explains %s (%s) and goes on without it', async (name, message, problem) => {
    mic.answer = async () => { throw new DOMException(message, name) }
    const { onContinue } = show(say)
    tap('Record me')
    await settle()
    expect(text()).toContain(PROBLEM_TEXT[problem].title)
    expect(events).toEqual([{ kind: 'problem', problem, detail: name, say: 'Hola, Ana' }])
    mic.answer = async () => mic.open()
    await recordFor(1000)
    expect(all('.voice-problem')).toHaveLength(0)
    tap('Continue')
    expect(onContinue).toHaveBeenCalled()
  })
  it('goes on from a problem in browsers whose scrollIntoView returns a promise', async () => {
    mic.answer = async () => { throw new DOMException('Permission denied', 'NotAllowedError') }
    vi.spyOn(Element.prototype, 'scrollIntoView').mockReturnValue(Promise.resolve() as never)
    const { unmount } = show(say)
    tap('Record me')
    await settle()
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
    expect(unmount).not.toThrow()
  })
  it('explains a browser without a microphone', async () => {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined })
    const { onContinue } = show(say)
    tap('Record me')
    await settle()
    expect(text()).toContain(PROBLEM_TEXT.unsupported.title)
    tap('Go on without speaking')
    expect(onContinue).toHaveBeenCalled()
  })
  it('notices silence, a slip of the finger and an empty file', async () => {
    show(say)
    room.loudness = 0
    await recordFor(1000)
    expect(text()).toContain(PROBLEM_TEXT.silent.title)
    room.loudness = 0.02
    await recordFor(1000)
    expect(all('.voice-problem')).toHaveLength(0)
    await recordFor(350)
    expect(text()).toContain(PROBLEM_TEXT.short.title)
    FakeRecorder.size = 0
    await recordFor(1000)
    expect(text()).toContain(PROBLEM_TEXT.failed.title)
    expect(mic.tracks.every((track) => track.isStopped)).toBe(true)
  })
  it('does not call a recording silent when the loudness could not be measured', async () => {
    show(say)
    room.state = 'suspended'
    room.loudness = 0
    await recordFor(1000)
    expect(all('.voice-problem')).toHaveLength(0)
    expect(text()).toContain('Play me')
  })
  it('lets the microphone go when recording breaks off', async () => {
    show(say)
    tap('Record me')
    await settle(500)
    act(() => FakeRecorder.last.onerror?.())
    await settle()
    expect(mic.tracks[0]?.isStopped).toBe(true)
    expect(text()).toContain(PROBLEM_TEXT.failed.title)
  })
  it('lets who cannot speak now go on, in this step and the next', () => {
    const { onContinue, unmount } = show(say)
    tap(/^I can.t speak now$/)
    expect(onContinue).toHaveBeenCalledTimes(1)
    unmount()
    const next = show(say)
    tap('Continue')
    expect(next.onContinue).toHaveBeenCalledTimes(1)
    tap('I can speak again')
    expect(button('Record me').disabled).toBe(false)
    expect(mic.requests).toEqual([])
  })
})

it('a phrase that is gone never blocks the way', () => {
  const { onContinue } = show(say, null)
  tap('Continue')
  expect(onContinue).toHaveBeenCalled()
})

describe('speaking with a verdict', () => {
  const speak = async (label = /^(Speak|Try again|Say it again|Try the check again)$/) => {
    await settle(300)
    tap(label)
    await settle()
    act(() => FakeRecogniser.last.onaudiostart?.())
    await settle(300)
  }
  const hear = async (...guesses: string[]) => {
    act(() => FakeRecogniser.last.hear(guesses))
    await settle()
    await settle(300)
  }
  const failWith = async (error: string) => {
    act(() => FakeRecogniser.last.onerror?.({ error }))
    await settle()
    await settle(300)
  }
  const parts = () => all('.heard-parts li').map((item) => item.textContent)
  const mainButton = () => document.querySelector('.say-actions .is-primary')?.textContent
  beforeEach(() => setConsent('yes'))

  it('sends nothing before a yes, and asks once', async () => {
    setConsent(null)
    const { unmount, onSpoken } = show(say)
    expect(FakeRecogniser.made).toBe(0)
    await settle(300)
    tap('Speak')
    await settle()
    expect(text()).toContain('probably Google')
    expect(FakeRecogniser.made).toBe(0)
    expect(mic.requests).toEqual([])
    tap('Yes, check me')
    await settle()
    expect(FakeRecogniser.made).toBe(0)
    expect(localStorage.getItem(CONSENT_KEY)).toBe('yes')
    await speak()
    expect(FakeRecogniser.made).toBe(1)
    expect(FakeRecogniser.last.lang).toBe('es-ES')
    expect(all('dialog')).toHaveLength(0)
    await hear('hola ana')
    expect(onSpoken).toHaveBeenCalledTimes(1)
    unmount()
    show(say)
    await speak()
    expect(FakeRecogniser.made).toBe(2)
  })
  it('takes a no: compares by ear, sends nothing, and can be changed', async () => {
    setConsent(null)
    const { unmount } = show(say)
    await settle(300)
    tap('Speak')
    tap(/^No, I.ll compare by ear$/)
    await settle()
    expect(localStorage.getItem(CONSENT_KEY)).toBe('no')
    expect(text()).toContain('The app does not judge this')
    await recordFor(1000)
    expect(text()).toContain('Play me')
    unmount()
    show(say)
    expect(button('Record me').disabled).toBe(false)
    expect(FakeRecogniser.made).toBe(0)
    tap('Let the app check me')
    expect(text()).toContain('probably Google')
    tap('Yes, check me')
    expect(button('Speak').disabled).toBe(false)
  })
  it('does not take closing the question for an answer', async () => {
    setConsent(null)
    show(say)
    await settle(300)
    tap('Speak')
    act(() => document.querySelector('dialog')?.dispatchEvent(new Event('close')))
    expect(localStorage.getItem(CONSENT_KEY)).toBeNull()
    expect(button('Speak').disabled).toBe(false)
  })
  it('says understood, adds to the score, and moves on', async () => {
    const { onSpoken, onContinue } = show(say)
    expect(mainButton()).toBe('Speak')
    await settle(300)
    tap('Speak')
    await settle()
    expect(text()).toContain('Wait a moment')
    act(() => FakeRecogniser.last.onaudiostart?.())
    expect(text()).toContain('Say it now')
    act(() => FakeRecogniser.last.hear(['hola'], false))
    await settle(300)
    expect(text()).toContain('Say it now')
    await hear('hola ana')
    expect(FakeRecogniser.last.isStopped).toBe(true)
    expect(text()).toContain('Understood')
    expect(text()).toContain('It does not judge accent or pitch.')
    expect(parts()).toEqual(['Heard: Hola', 'Heard: Ana'])
    expect(onSpoken).toHaveBeenCalledTimes(1)
    expect(mainButton()).toBe('Continue')
    expect(all('.say-meter')).toHaveLength(0)
    tap('Continue')
    expect(onContinue).toHaveBeenCalledTimes(1)
  })
  it('names what was missed, plays it slowly with that part marked, and asks for another try', async () => {
    const { onSpoken } = show(say)
    await speak()
    await hear('hola eva', 'ola')
    expect(text()).toContain('Partly understood')
    expect(parts()).toEqual(['Heard: Hola', 'Not heard: Ana'])
    expect(text()).not.toContain('eva')
    expect(all('.is-now')).toHaveLength(0)
    tap('Hear it slowly')
    await settle()
    expect(FakeAudio.last).toMatchObject({ src: '/hi.ogg', playbackRate: 0.7 })
    expect(all('.is-now').map((item) => item.textContent)).toEqual(['Not heard: Ana'])
    await endSound()
    expect(all('.is-now')).toHaveLength(0)
    expect(mainButton()).toBe('Try again')
    expect(button('Continue').disabled).toBe(false)
    expect(onSpoken).not.toHaveBeenCalled()
    expect(events.find(({ kind }) => kind === 'checked')).toEqual({ kind: 'checked', say: 'Hola, Ana', verdict: 'partly', missed: ['Ana'], guess: 1, guesses: ['hola eva', 'ola'], seconds: 0.3 })
  })
  it('names a word that the author or another phrase gave, and never the script of the service', async () => {
    show(say, { ...phrase, mixUps: [{ say: 'Eva', accept: ['eva'] }] })
    await speak()
    await hear('hola eva')
    expect(text()).toContain('It also heard: Eva')
    await speak()
    await hear('さようなら')
    expect(text()).toContain('It heard something else')
    expect(text()).toContain('It heard: Sayōnara')
    await speak()
    await hear('犬')
    expect(text()).toContain('I didn’t catch that')
    expect(text()).not.toContain('Not heard')
    expect(all('button').map((button) => button.textContent)).toContain('Try again')
    expect(text()).not.toContain('It heard:')
    expect(text()).not.toMatch(/[\u3040-\u30ff\u4e00-\u9fff]/)
  })
  it('makes going on the main thing after two misses, silence included', async () => {
    show(say)
    await speak()
    await hear('adiós')
    expect(mainButton()).toBe('Try again')
    await speak()
    await failWith('no-speech')
    expect(text()).toContain('I heard nothing')
    expect(mainButton()).toBe('Continue')
    await speak()
    await hear('hola ana')
    expect(text()).toContain('Understood')
  })
  it('is honest when the service fails, and helps with comparing by ear', async () => {
    const { onContinue } = show(say)
    await speak()
    await failWith('network')
    expect(text()).toMatch(/I can.t judge this right now/)
    expect(text()).toContain(PROBLEM_TEXT['check-offline'].help)
    expect(all('.heard')).toHaveLength(0)
    expect(mainButton()).toBe('Compare by ear')
    expect(button('Try the check again').disabled).toBe(false)
    tap('Compare by ear')
    await settle()
    await recordFor(1000)
    expect(text()).toContain('Model, then me')
    tap('Continue')
    expect(onContinue).toHaveBeenCalledTimes(1)
  })
  it('stops trying after two failures in a row, until the learner asks', async () => {
    const first = show(say)
    await speak()
    await failWith('network')
    await speak()
    await failWith('service-not-allowed')
    expect(text()).toContain('keeps failing')
    first.unmount()
    show(say)
    expect(button('Record me').disabled).toBe(false)
    tap('Try the check again')
    expect(button('Speak').disabled).toBe(false)
  })
  it('tries again after a fresh yes, whatever failed before', () => {
    noteService(false)
    noteService(false)
    setConsent('no')
    show(say)
    tap('Let the app check me')
    tap('Yes, check me')
    expect(button('Speak').disabled).toBe(false)
  })
  it('counts failures only in a row, and silence not at all', async () => {
    show(say)
    await speak()
    await failWith('network')
    await speak()
    await failWith('no-speech')
    await speak()
    await hear('hola ana')
    await speak()
    await failWith('network')
    expect(mainButton()).toBe('Compare by ear')
  })
  it('does not even try without a connection, and does when it is back', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const forgotten = vi.spyOn(window, 'removeEventListener')
    const { unmount } = show(say)
    expect(text()).toContain('because you are offline')
    expect(button('Record me').disabled).toBe(false)
    expect(all('.say-switch')).toHaveLength(0)
    online.mockReturnValue(true)
    act(() => void window.dispatchEvent(new Event('online')))
    expect(button('Speak').disabled).toBe(false)
    unmount()
    expect(forgotten.mock.calls.map(([name]) => name)).toEqual(expect.arrayContaining(['online', 'offline']))
  })
  it('says so in a browser without a speech service, and does not ask', () => {
    vi.stubGlobal('webkitSpeechRecognition', undefined)
    setConsent(null)
    show(say)
    expect(text()).toContain('no speech service')
    expect(button('Record me').disabled).toBe(false)
  })
  it('can be finished by hand, also when the service then says nothing', async () => {
    show(say)
    await speak()
    act(() => FakeRecogniser.last.hear(['hola'], false))
    tap('Done')
    await settle()
    expect(FakeRecogniser.last.isStopped).toBe(true)
    expect(text()).toContain('Checking')
    await settle(FINISH_MS)
    expect(FakeRecogniser.last.isAborted).toBe(true)
    expect(text()).toContain('Partly understood')
  })
  it('gives up on a service that never answers, and does not blame the learner', async () => {
    show(say)
    await settle(300)
    tap('Speak')
    await settle(GIVE_UP_MS - 1)
    expect(FakeRecogniser.last.isAborted).toBe(false)
    await settle(1)
    expect(FakeRecogniser.last.isAborted).toBe(true)
    expect(text()).toContain(PROBLEM_TEXT['check-failed'].help)
    await settle(300)
    await speak()
    await settle(GIVE_UP_MS)
    expect(text()).toContain('I heard nothing')
  })
  it('counts what was heard last when the service never marks it as final', async () => {
    show(say)
    await speak()
    act(() => FakeRecogniser.last.hear(['hola ana'], false))
    act(() => FakeRecogniser.last.onend?.())
    await settle()
    expect(text()).toContain('Understood')
  })
  it('stops listening when it is cancelled, left, or the app goes to the background', async () => {
    const { unmount, onSpoken } = show(say)
    await speak()
    tap('Cancel')
    await settle()
    expect(FakeRecogniser.last.isAborted).toBe(true)
    expect(all('.voice-problem')).toHaveLength(0)
    await speak()
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    await settle()
    expect(FakeRecogniser.last.isAborted).toBe(true)
    hidden.mockReturnValue(false)
    await settle(300)
    tap('Try the check again')
    await settle()
    unmount()
    expect(FakeRecogniser.last.isAborted).toBe(true)
    expect(onSpoken).not.toHaveBeenCalled()
  })
  it('stays when the phone hides the page to ask for the microphone', async () => {
    show(say)
    await settle(300)
    tap('Speak')
    await settle()
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    expect(FakeRecogniser.last.isAborted).toBe(false)
  })
  it('ignores the second tap of a double tap', async () => {
    const { onContinue } = show(say)
    await speak()
    act(() => FakeRecogniser.last.hear(['hola ana']))
    await settle()
    tap('Continue')
    expect(onContinue).not.toHaveBeenCalled()
    await settle(300)
    tap('Continue')
    expect(onContinue).toHaveBeenCalledTimes(1)
  })
  it('keeps the words of a recall hidden until the verdict', async () => {
    show({ ...say, mode: 'recall' } as Step)
    await speak()
    expect(text()).not.toContain('Hola, Ana')
    await hear('hola')
    expect(text()).toContain('Hola, Ana')
  })
  it('lets the learner hear themselves afterwards, and come back', async () => {
    show(say)
    await speak()
    await hear('hola ana')
    tap('Record and hear myself')
    await settle()
    await recordFor(1000)
    tap('Play me')
    await settle()
    expect(FakeAudio.last.src).toBe('blob:1')
    tap('Let the app check me')
    expect(button('Speak').disabled).toBe(false)
  })
  it('plays the other person first in an exchange', async () => {
    show({ ...say, mode: 'recall', replyTo: 'bye', situation: 'Ana is **leaving**.' } as Step)
    expect(text()).toContain('What do you answer?')
    expect(text()).toContain('Ana is leaving.')
    expect(text()).not.toContain('Sayōnara')
    tap('Hear them')
    await settle()
    expect(FakeAudio.last.src).toBe('/bye.ogg')
    await endSound()
    expect(text()).toContain('Sayōnara')
    expect(text()).not.toContain('Hola, Ana')
    await speak()
    expect(button('Hear them').disabled).toBe(true)
  })
  it('gives no answer when it is cancelled, whatever it heard so far', async () => {
    const control = new AbortController()
    const { answer } = recognise('es-ES', control.signal, () => {})
    FakeRecogniser.last.hear(['hola'], false)
    control.abort()
    await expect(answer).rejects.toMatchObject({ code: 'aborted' })
  })
  it('asks again after the old yes, which was for something else', async () => {
    for (const [saved, expected] of [[null, null], ['no', 'no'], ['yes', 'yes'], ['maybe', null]] as const) {
      localStorage.clear()
      localStorage.setItem('learn-app:understood', 'yes')
      if (saved) localStorage.setItem(CONSENT_KEY, saved)
      vi.resetModules()
      const { getConsent } = await import('./consent.ts')
      expect(getConsent()).toBe(expected)
      expect(localStorage.getItem('learn-app:understood')).toBeNull()
    }
  })
  it('reads results in one piece or several', () => {
    const piece = (...texts: string[]) => Object.assign(texts.map((transcript) => ({ transcript })), { isFinal: true })
    expect(readGuesses([piece('a b', 'c', ' ')])).toEqual(['a b', 'c'])
    expect(readGuesses([piece('a', 'x'), piece('b', 'y')])).toEqual(['a b'])
    expect(readGuesses([])).toEqual([])
    expect(readGuesses([piece('')])).toEqual([])
  })
})

describe('meeting a phrase', () => {
  const concept: Step = { id: 'c', type: 'concept', title: 'Hello', body: 'For anyone.', phrase: 'hi' }
  it('shows how it sounds, what it means, how it is used and its parts', async () => {
    show(concept, { ...phrase, parts: [{ say: 'Hola', meaning: 'hello', accept: ['hola'] }, { say: 'Ana', accept: ['ana'] }] })
    for (const part of ['For anyone.', 'Hola, Ana', 'Hello, Ana', 'You can say this']) expect(text()).toContain(part)
    // The answer area of a card is not shown.
    expect(all('.step-answer .phrase')).toHaveLength(0)
    expect(all('.intro-parts > div').map((part) => part.textContent)).toEqual(['Holahello'])
    tap('Play')
    await settle()
    expect(FakeAudio.last.src).toBe('/hi.ogg')
    expect(button('Got it').disabled).toBe(false)
  })
  it('is a plain card without a phrase, or when no part has a meaning', () => {
    const { phrase: _, ...plain } = concept as Extract<Step, { type: 'concept' }>
    show(plain)
    expect(all('.phrase')).toHaveLength(0)
    show(concept)
    expect(all('.intro-parts')).toHaveLength(0)
  })
  it('warns about what is only for the ear', () => {
    show(concept, { ...phrase, use: 'hear' })
    expect(text()).toContain('You will hear this')
    leave.pop()?.()
    show(concept, { ...phrase, use: 'hear-rude' })
    expect(text()).toContain('never say it')
  })
})

describe('hearing before choosing', () => {
  const choice: Step = { id: 'q', type: 'choice', phrase: 'hi', prompt: 'What does this mean?', explanation: 'E', options: [{ id: 'y', text: 'Hello', correct: true }, { id: 'n', text: 'Bye', correct: false }] }
  it('hides the words and how it is used until the answer', async () => {
    const { answers, showResult } = show(choice)
    tap('Play')
    await settle()
    await endSound()
    expect(text()).not.toContain('Hola, Ana')
    expect(text()).not.toContain('You can say this')
    click(all('.option input')[0]!)
    tap('Check')
    expect(answers).toHaveLength(1)
    showResult()
    expect(text()).toContain('Hola, Ana')
  })
  it('works without a phrase as before', () => {
    const { phrase: _, ...plain } = choice as Extract<Step, { type: 'choice' }>
    show(plain)
    expect(all('.phrase')).toHaveLength(0)
  })
})

it('another voice says the phrase each time it comes back, and stays for the whole step', async () => {
  const voices = { ...phrase, audioUrl: '/one.ogg', otherVoices: [{ audioUrl: '/two.ogg', slowUrl: '/two-slow.ogg' }] }
  const heard: string[] = []
  for (let visit = 0; visit < 3; visit++) {
    const { unmount } = show(say, voices)
    for (const name of ['Play', 'Slower', 'Play']) {
      tap(name)
      await settle()
      heard.push(FakeAudio.last.src)
      await endSound()
    }
    unmount()
  }
  expect(heard).toEqual(['/one.ogg', '/one.ogg', '/one.ogg', '/two.ogg', '/two-slow.ogg', '/two.ogg', '/one.ogg', '/one.ogg', '/one.ogg'])
})

describe('build', () => {
  it('hears first, builds from tiles and keeps the words for later', async () => {
    const { answers, showResult } = show(build)
    expect(text()).not.toContain('Hola, Ana')
    expect(button('Check').disabled).toBe(true)
    tap('Play')
    await settle()
    await endSound()
    expect(text()).not.toContain('Hola, Ana')
    tap('bye')
    tap('bye. Take out')
    tap('Ana')
    tap('hello')
    tap('Check')
    expect(answers).toEqual([{ type: 'build', tiles: ['Ana', 'hello'] }])
    showResult()
    expect(text()).toContain('Hola, Ana')
    expect(text()).toContain('Hello, Ana')
    expect(all('.build-result .is-right')).toHaveLength(1)
    expect(all('.build-result .is-missed')).toHaveLength(0)
  })
  it('shows the closest right answer after a mistake', () => {
    const { showResult } = show(build)
    tap('Ana')
    tap('bye')
    tap('Check')
    showResult()
    expect(all('.build-result p').map((line) => line.textContent)).toEqual(['You built: Ana bye', 'The answer is: Ana hello'])
  })
  it('can be answered when the sound does not play', async () => {
    show(build)
    FakeAudio.failWith = 'NotSupportedError'
    tap('Play')
    await settle()
    expect(text()).toContain('Hola, Ana')
  })
  it('tells tiles with the same text apart', () => {
    const { answers } = show({ ...build, answers: [['the', 'cat', 'the', 'dog']] } as Step)
    const tiles = () => all('.word-bank .word').filter((tile) => tile.textContent === 'the') as HTMLButtonElement[]
    act(() => tiles()[0]?.click())
    expect(tiles().map((tile) => tile.disabled)).toEqual([true, false])
    act(() => tiles()[1]?.click())
    tap('Check')
    expect(answers).toEqual([{ type: 'build', tiles: ['the', 'the'] }])
  })
})

it('a gap offers its phrase only after the answer', async () => {
  const { showResult } = show(blank)
  expect(all('.phrase')).toHaveLength(0)
  tap('Hola')
  tap('Check')
  showResult()
  expect(all('.phrase')).toHaveLength(1)
  expect(all('.phrase-row button').map((item) => item.textContent)).toEqual(['Slower'])
  await settle(2000)
  expect(FakeAudio.played).toHaveLength(0)
  tap('Play')
  await settle()
  expect(FakeAudio.last.src).toBe('/hi.ogg')
})

it('sorts errors of the browser into problems', () => {
  const problem = (name: string, message = '') => micProblem(new DOMException(message, name))
  expect(['SecurityError', 'OverconstrainedError', 'AbortError', 'NotSupportedError', 'UnknownError'].map((name) => problem(name))).toEqual(['refused', 'missing', 'busy', 'unsupported', 'failed'])
  expect(micProblem('x')).toBe('failed')
  expect(micProblem(new TypeError('x'))).toBe('failed')
  expect(['network', 'not-allowed', 'service-not-allowed', 'no-speech', 'audio-capture', 'language-not-supported', 'aborted'].map(checkProblem)).toEqual([
    'check-offline', 'check-refused', 'check-refused', 'check-nothing', 'check-refused', 'check-language', 'check-failed',
  ])
})

it('names every voice once', () => {
  expect(voiceCredits(['A', undefined, 'B', 'A'])).toBe('A, B')
})
