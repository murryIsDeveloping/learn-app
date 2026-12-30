// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { catalog, type PlayablePhrase } from '../../content/index.ts'
import type { Session } from '../../engine/index.ts'
import { FakeAudio, FakeRecogniser, installFakes, settle } from '../speech/test-fakes.ts'
import { setConsent } from '../speech/consent.ts'
import { setQuiet } from '../speech/quiet.ts'
import { act } from 'react'
import { renderWithStore, tap } from '../test-tools.tsx'
import { Player } from './Player.tsx'
import { newRun } from './usePlay.ts'

beforeEach(() => {
  vi.useFakeTimers()
  installFakes()
  localStorage.clear()
  setQuiet({ canSpeak: true, canListen: true })
  setConsent('yes')
  vi.spyOn(catalog, 'getPhrase').mockImplementation((moduleId, phraseId) => ({ say: `${phraseId} of ${moduleId}`, meaning: 'M', audioUrl: `/${moduleId}/${phraseId}.ogg`, slowUrl: null, otherVoices: [], use: 'say', lang: 'ja-JP', text: phraseId }) as unknown as PlayablePhrase)
})
afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const build = { id: 'b', type: 'build' as const, phrase: 'hi', prompt: 'P', explanation: 'E', answers: [['a', 'b']], distractors: ['c'] }

it('a review finds each phrase in the module that the question is from', async () => {
  renderWithStore(<Player kind="review" start={newRun('review')} items={[{ key: 'one/l/b', step: build }, { key: 'two/l/b', step: build }]} onEnd={() => true} onQuit={() => {}} />)
  tap('Play')
  await settle()
  expect(FakeAudio.last.src).toBe('/one/hi.ogg')
  for (const name of ['a', 'b', 'Check']) tap(name)
  expect(document.body.textContent).toContain('hi of one')
  await settle(300)
  tap('Continue')
  tap('Play')
  await settle()
  expect(FakeAudio.last.src).toBe('/two/hi.ogg')
})

it('not speaking costs nothing: a run without it is still perfect', async () => {
  const ended: Session[] = []
  const say = { id: 's', type: 'say' as const, phrase: 'hi', mode: 'repeat' as const }
  renderWithStore(<Player kind="lesson" start={newRun('m/l')} items={[{ key: 'm/l/s', step: say }, { key: 'm/l/b', step: build }]} onEnd={(session) => ended.push(session) > 0} onQuit={() => {}} />)
  tap(/^I can.t speak now$/)
  for (const name of ['a', 'b', 'Check']) tap(name)
  await settle(300)
  tap('Continue')
  expect(ended).toMatchObject([{ phase: 'won', mistakes: 0, gradedTotal: 1, firstTry: { 'm/l/b': true } }])
})

it('an understood phrase is part of the run, once', async () => {
  const ended: Session[] = []
  const say = (id: string) => ({ key: `m/l/${id}`, step: { id, type: 'say' as const, phrase: 'hi', mode: 'repeat' as const } })
  renderWithStore(<Player kind="lesson" start={newRun('m/l')} items={[say('s1'), say('s2')]} onEnd={(session) => ended.push(session) > 0} onQuit={() => {}} />)
  for (const label of ['Speak', 'Say it again', 'Speak']) {
    await settle(300)
    if (ended.length === 0 && label === 'Speak' && FakeRecogniser.made > 0) {
      tap('Continue')
      await settle(300)
    }
    tap(label)
    await settle()
    act(() => FakeRecogniser.last.hear(['hi']))
    await settle()
  }
  await settle(300)
  tap('Continue')
  expect(FakeRecogniser.made).toBe(3)
  expect(ended).toMatchObject([{ phase: 'won', spoken: ['hi'] }])
})
