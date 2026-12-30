// @vitest-environment happy-dom
/** Speaking in a serious lesson: no cheering, but the learner is told that it was right. */
import { act } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { catalog, type Module, type PlayablePhrase } from '../../content/index.ts'
import { EMPTY_PROGRESS, type LessonRewards } from '../../engine/index.ts'
import * as feel from '../lib/feel.ts'
import { QuietContext } from '../lib/tone.tsx'
import { setConsent } from '../speech/consent.ts'
import { setQuiet } from '../speech/quiet.ts'
import { FakeRecogniser, installFakes, settle } from '../speech/test-fakes.ts'
import { all, renderWithStore, tap } from '../test-tools.tsx'
import { Complete } from './Complete.tsx'
import { Player } from './Player.tsx'
import { newRun } from './usePlay.ts'

vi.mock('../lib/feel.ts', async (original) => ({ ...(await original<object>()), cue: vi.fn() }))
const cues = () => vi.mocked(feel.cue).mock.calls.filter(([name]) => name !== 'tap')

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(feel.cue).mockClear()
  installFakes()
  localStorage.clear()
  setQuiet({ canSpeak: true, canListen: true })
  setConsent('yes')
  vi.spyOn(catalog, 'getPhrase').mockReturnValue({ say: 'Tasukete', meaning: 'Help', audioUrl: '/help.ogg', slowUrl: null, otherVoices: [], use: 'say', lang: 'ja-JP', text: 'help' } as unknown as PlayablePhrase)
})
afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const question = (id: string) => ({
  key: `m/l/${id}`,
  step: { id, type: 'choice' as const, prompt: `Prompt ${id}`, explanation: 'Because', options: [{ id: 'y', text: 'Yes', correct: true }, { id: 'n', text: 'No', correct: false }] },
})
async function play(tone: Module['tone']) {
  vi.spyOn(catalog, 'getModule').mockReturnValue({ id: 'm', tone, units: [{ id: 'u', lessons: ['l'], boss: 'b' }] } as unknown as Module)
  const say = { key: 'm/l/s', step: { id: 's', type: 'say' as const, phrase: 'help', mode: 'repeat' as const } }
  renderWithStore(<Player kind="lesson" start={newRun('m/l')} items={[say, question('a'), question('b')]} onEnd={() => true} onQuit={() => {}} />)
  await settle(300)
  tap('Speak')
  await settle()
  act(() => FakeRecogniser.last.hear(['help']))
  await settle()
  const heard = all('.heard h2')[0]?.textContent
  await settle(300)
  tap('Continue')
  const verdicts: (string | null | undefined)[] = []
  for (const _ of ['a', 'b']) {
    act(() => all('.option').find((option) => option.textContent?.includes('Yes'))!.querySelector('input')!.click())
    tap('Check')
    verdicts.push(all('.feedback-verdict')[0]?.textContent)
    await settle(300)
    if (verdicts.length < 2) tap('Continue')
  }
  return { heard, verdicts }
}

it('says and sounds that it was right, always in the same tone', async () => {
  expect(await play('quiet')).toEqual({ heard: 'Understood', verdicts: ['Correct', 'Correct'] })
  expect(cues()).toEqual([['correct'], ['correct', 0], ['correct', 0]])
})
it('gets more excited in every other lesson', async () => {
  expect(await play(undefined)).toEqual({ heard: 'Understood', verdicts: ['Correct', 'Correct'] })
  expect(cues()).toEqual([['correct'], ['correct', 1], ['correct', 2]])
})

it.each([true, false])('counts spoken phrases at the end (quiet: %s), and cheers only when it is not quiet', (isQuiet) => {
  const rewards = {
    xp: { base: 10, correct: 3, spoken: 2, perfect: 0, total: 15, isReplay: false },
    levelBefore: 1, levelAfter: 1, goalReached: false, quests: [], badges: [], stars: 2, isNewBest: true, isFirstCompletion: true,
    streak: { streak: { ...EMPTY_PROGRESS.streak, current: 1 }, extended: true, lost: false, freezesUsed: 0, freezeEarned: false },
  } as LessonRewards
  renderWithStore(<QuietContext value={isQuiet}><Complete kind="lesson" title="Done" rewards={rewards} takeaway={null} actions={null} /></QuietContext>)
  expect(all('.complete-detail')[0]?.textContent).toBe('10 finish, 3 first try, 2 spoken')
  expect(document.body.textContent).toContain('+15')
  expect(cues()).toEqual(isQuiet ? [] : [['win']])
  expect(all('.sparks')).toHaveLength(isQuiet ? 0 : 1)
})
