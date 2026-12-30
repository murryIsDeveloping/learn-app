// @vitest-environment happy-dom
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PhraseContext, SpeechLog, type SpeechEvent } from './context.ts'
import { FakeAudio, FakeRecogniser, FakeRecorder, installFakes, mic, revoked, room, settle } from './test-fakes.ts'
import { checkProblem, micProblem, PROBLEM_TEXT } from './problems.ts'
import { getQuiet, setQuiet } from './quiet.ts'
import { GIVE_UP_MS, readGuesses, recognise } from './recognise.ts'
import { MAX_SECONDS, startRecording } from './recorder.ts'
import { voiceCredits } from './SpeakingLink.tsx'
import { playSound, stopSound } from './sound.ts'
import { setUnderstood, UNDERSTOOD_KEY } from './understood.ts'
import type { PlayablePhrase, Step } from '../../content/index.ts'
import { gradeStep, type Answer } from '../../engine/index.ts'
import { configureFeel } from '../lib/feel.ts'
import { WorldContext } from '../lib/world.ts'
import { StepView } from '../steps/index.tsx'
import { all, button, render, tap } from '../test-tools.tsx'

const phrase: PlayablePhrase = {
  id: 'hi', lang: 'es-ES', text: 'Hola Ana', say: 'Hola, Ana', meaning: 'Hello, Ana', audio: 'hi.ogg', audioUrl: '/hi.ogg', slowUrl: null,
  parts: [{ say: 'Hola', accept: ['hola'] }, { say: 'Ana', accept: ['ana'] }],
}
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
  const view = (answer: Answer | null) => (
    <SpeechLog value={(event) => events.push(event)}>
      <PhraseContext value={(id) => (id === 'hi' && given ? given : undefined)}>
        <StepView
          step={step}
          seed={1}
          result={answer && step.type !== 'say' && step.type !== 'concept' && step.type !== 'explore' ? { answer, grade: gradeStep(step, answer) } : null}
          onAnswer={(answer) => void answers.push(answer)}
          onContinue={onContinue}
        />
      </PhraseContext>
    </SpeechLog>
  )
  const screen = render(view(null))
  leave.push(screen.unmount)
  return { answers, onContinue, unmount: screen.unmount, showResult: () => screen.rerender(view(answers.at(-1) ?? null)) }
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
  setUnderstood(false)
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
    expect(events).toEqual([{ kind: 'problem', problem, detail: name }])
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

describe('was I understood', () => {
  const start = async () => {
    setUnderstood(true)
    show(say)
    await recordFor(1000)
    tap('Was I understood?')
    await settle()
  }
  it('is not there until it is switched on', async () => {
    show(say)
    await recordFor(1000)
    expect(text()).not.toContain('Was I understood')
    expect(localStorage.getItem(UNDERSTOOD_KEY)).toBeNull()
    act(() => setUnderstood(true))
    expect(text()).toContain('Was I understood')
    expect(localStorage.getItem(UNDERSTOOD_KEY)).toBe('yes')
    act(() => setUnderstood(false))
    expect(localStorage.getItem(UNDERSTOOD_KEY)).toBeNull()
  })
  it('shows the parts in Latin letters and lets the learner go on', async () => {
    await start()
    expect(FakeRecogniser.last.lang).toBe('es-ES')
    expect(text()).toContain('Starting')
    act(() => FakeRecogniser.last.onaudiostart?.())
    expect(text()).toContain('Say it now')
    act(() => FakeRecogniser.last.hear(['hola eva'], false))
    await settle()
    expect(text()).toContain('Say it now')
    act(() => FakeRecogniser.last.hear(['hola eva', 'ola']))
    await settle()
    expect(FakeRecogniser.last.isStopped).toBe(true)
    expect(all('.understood-parts li').map((item) => item.textContent)).toEqual(['Heard: Hola', 'Not heard: Ana'])
    expect(text()).toContain('part of it')
    expect(text()).not.toContain('eva')
    expect(events.at(-1)).toEqual({ kind: 'checked', say: 'Hola, Ana', heard: 1, of: 2, missed: ['Ana'] })
    expect(button('Continue').disabled).toBe(false)
  })
  it('counts what was heard last when the service never finishes', async () => {
    await start()
    act(() => FakeRecogniser.last.hear(['hola ana'], false))
    act(() => FakeRecogniser.last.onend?.())
    await settle()
    expect(text()).toContain('It understood you.')
  })
  it('explains errors, silence and no answer', async () => {
    await start()
    act(() => FakeRecogniser.last.onerror?.({ error: 'network' }))
    await settle()
    expect(text()).toContain(PROBLEM_TEXT['check-offline'].title)
    tap('Was I understood?')
    await settle()
    act(() => FakeRecogniser.last.onend?.())
    await settle()
    expect(text()).toContain(PROBLEM_TEXT['check-nothing'].title)
    tap('Was I understood?')
    await settle(GIVE_UP_MS)
    expect(FakeRecogniser.last.isAborted).toBe(true)
    expect(text()).toContain(PROBLEM_TEXT['check-nothing'].title)
  })
  it('stops listening when the learner stops it or leaves', async () => {
    await start()
    tap(/^Starting$/)
    await settle()
    expect(FakeRecogniser.last.isAborted).toBe(true)
    expect(all('.voice-problem')).toHaveLength(0)
    expect(button('Was I understood?').disabled).toBe(false)
  })
  it('forgets the answer about the recording before', async () => {
    for (const loudness of [0.5, 0]) {
      room.loudness = 0.5
      await start()
      act(() => FakeRecogniser.last.hear(['hola ana']))
      await settle()
      expect(text()).toContain('It understood you.')
      room.loudness = loudness
      await recordFor(1000)
      expect(text()).not.toContain('It understood you.')
      leave.pop()?.()
    }
  })
  it('gives no answer when it is cancelled, whatever it heard so far', async () => {
    const control = new AbortController()
    const answer = recognise('es-ES', control.signal, () => {})
    FakeRecogniser.last.hear(['hola'], false)
    control.abort()
    await expect(answer).rejects.toMatchObject({ code: 'aborted' })
  })
  it('is off on a new phone, and remembers a yes', async () => {
    for (const [saved, isShown] of [[null, false], ['no', false], ['yes', true]] as const) {
      localStorage.clear()
      if (saved) localStorage.setItem(UNDERSTOOD_KEY, saved)
      vi.resetModules()
      const { useUnderstood } = await import('./understood.ts')
      const Show = () => <i>{String(useUnderstood())}</i>
      const screen = render(<Show />)
      expect(text()).toBe(String(isShown))
      screen.unmount()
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
    'check-offline', 'check-refused', 'check-refused', 'check-nothing', 'missing', 'check-language', 'check-failed',
  ])
})

it('names every voice once', () => {
  expect(voiceCredits(['A', undefined, 'B', 'A'])).toBe('A, B')
})
