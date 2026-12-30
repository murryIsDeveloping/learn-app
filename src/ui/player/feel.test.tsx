// @vitest-environment happy-dom
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BADGES, continueSession, createSession, EMPTY_PROGRESS, submitAnswer, type LessonRewards, type Session } from '../../engine/index.ts'
import type { ProgressRepository, SaveResult } from '../../storage/index.ts'
import { Dialog } from '../components/Dialog.tsx'
import { SaveWarning } from '../components/Notices.tsx'
import { createProgressStore, StoreContext } from '../lib/store.ts'
import { WorldContext } from '../lib/world.ts'
import { isSafeToReload } from '../lib/updates.ts'
import { button, render, tap } from '../test-tools.tsx'
import { bossMood } from './BossBanner.tsx'
import { BossLost, Complete } from './Complete.tsx'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
})

/** A store whose phone is full until `free` is called. */
function fullPhone() {
  let result: SaveResult = { ok: false, reason: 'failed' }
  const save = vi.fn(() => result)
  const repository = {
    load: () => ({ progress: EMPTY_PROGRESS, status: 'ok', corruptKey: null }),
    save,
    subscribe: () => () => {},
  } as unknown as ProgressRepository
  return { store: createProgressStore(repository), save, free: () => (result = { ok: true }) }
}

const steps = (count: number) => Array.from({ length: count }, (_, index) => ({ key: `${index}`, graded: true }))
const play = (session: Session, ...answers: boolean[]) =>
  answers.reduce((state, correct) => continueSession(submitAnswer(state, correct)), session)

describe('the Snuffer', () => {
  const start = createSession('boss', steps(4))
  it.each<[string, Session, boolean | null, string]>([
    ['is smug at first', start, null, 'smug'],
    ['takes a hit', submitAnswer(start, true), true, 'hit'],
    ['gloats at a mistake', submitAnswer(start, false), false, 'gloat'],
    ['stays smug halfway', play(start, true, true), null, 'smug'],
    ['panics near the end', play(start, true, true, true), null, 'desperate'],
    ['still gloats near the end', submitAnswer(play(start, true, true, true), false), false, 'gloat'],
    ['goes down with the last answer', submitAnswer(play(start, true, true, true), true), true, 'beaten'],
  ])('%s', (_, session, correct, mood) => expect(bossMood(session, correct)).toBe(mood))
})

const rewards = (changes: Partial<LessonRewards>): LessonRewards => ({
  xp: { base: 10, correct: 3, perfect: 0, total: 13, isReplay: false } as LessonRewards['xp'],
  levelBefore: 1, levelAfter: 1, goalReached: false, quests: [], badges: [], stars: 2, isNewBest: true, isFirstCompletion: true,
  streak: { streak: { ...EMPTY_PROGRESS.streak, current: 1 }, extended: true, lost: false, freezesUsed: 0, freezeEarned: false } as LessonRewards['streak'],
  ...changes,
})
const complete = (changes: Partial<LessonRewards>, store = fullPhone().store) =>
  render(<StoreContext value={store}><Complete kind="lesson" title="Done" rewards={rewards(changes)} takeaway="Remember this" actions={null} /></StoreContext>)

describe('lesson complete', () => {
  it('puts badges and levels above the takeaway', () => {
    complete({ levelAfter: 2, badges: [BADGES[0]!] })
    const text = document.body.textContent!
    expect(document.querySelectorAll('.unlocks li')).toHaveLength(2)
    expect(text.indexOf('Level 2')).toBeLessThan(text.indexOf(BADGES[0]!.title))
    expect(text.indexOf(BADGES[0]!.title)).toBeLessThan(text.indexOf('Remember this'))
  })
  it('tells what a finish and a level brought in this scene, but no new sprig for a replay', () => {
    const inTree = (changes: Partial<LessonRewards>, kind: 'lesson' | 'boss' = 'lesson') => {
      document.body.innerHTML = ''
      render(
        <StoreContext value={fullPhone().store}>
          <WorldContext value={{ world: { schemaVersion: 1, id: 'w', title: 'W', order: 1, scene: 'tree' }, modules: [] }}>
            <Complete kind={kind} title="Done" rewards={rewards(changes)} takeaway={null} actions={null} />
          </WorldContext>
        </StoreContext>,
      )
      return document.body.textContent!
    }
    expect(inTree({ stars: 3 })).toContain('+1 sprig, a full one')
    expect(inTree({ isFirstCompletion: false })).not.toContain('+1 sprig')
    expect(inTree({}, 'boss')).toContain('Boss beaten, branch shaped')
    expect(inTree({ levelBefore: 2, levelAfter: 3 })).toContain('New on your shelf: Moss')
  })
  it('has no empty stage on an ordinary day', () => {
    complete({})
    expect(document.querySelector('.unlocks')).toBeNull()
  })
  it('warns when it was not saved, and saves on another try', () => {
    const phone = fullPhone()
    phone.store.update((progress) => ({ progress: { ...progress, xp: 13 } }))
    complete({}, phone.store)
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('Not saved')
    phone.free()
    tap('Try again')
    expect(phone.save).toHaveBeenLastCalledWith(expect.objectContaining({ xp: 13 }))
    expect(document.querySelector('[role="alert"]')).toBeNull()
  })
})

it('counts only what was answered after a lost boss', () => {
  render(<StoreContext value={fullPhone().store}><BossLost right={1} answered={4} onRetry={() => {}} onLeave={() => {}} /></StoreContext>)
  expect(document.body.textContent).toContain('1 of the 4 you answered')
})

it('shows no warning while saving works', () => {
  render(<StoreContext value={fullPhone().store}><SaveWarning /></StoreContext>)
  expect(document.querySelector('[role="alert"]')).toBeNull()
})

it('gives focus back to what opened a sheet', () => {
  function Screen() {
    const [isOpen, setIsOpen] = useState(false)
    return (
      <>
        <button type="button" onClick={() => setIsOpen(true)}>Open</button>
        {isOpen && <Dialog title="Sheet" onClose={() => setIsOpen(false)}><button type="button" onClick={() => setIsOpen(false)}>Close</button></Dialog>}
      </>
    )
  }
  render(<Screen />)
  button('Open').focus()
  tap('Open')
  button('Close').focus()
  tap('Close')
  expect(document.activeElement).toBe(button('Open'))
})

it('never reloads in the middle of a session', () => {
  expect(isSafeToReload({ isPlaying: true, hasMoved: false })).toBe(false)
  expect(isSafeToReload({ isPlaying: true, hasMoved: true })).toBe(true)
  expect(isSafeToReload({ isPlaying: false, hasMoved: false })).toBe(true)
})

it.each([[2, 'below'], [3, 'above'], [4, 'above']])('with %i unlocks, shows the XP %s them', (count, place) => {
  complete({ badges: BADGES.slice(0, count) })
  const order = document.querySelector('.unlocks')!.compareDocumentPosition(document.querySelector('.complete-numbers')!)
  expect(order).toBe(place === 'below' ? Node.DOCUMENT_POSITION_FOLLOWING : Node.DOCUMENT_POSITION_PRECEDING)
  expect(document.querySelectorAll('.unlocks li')).toHaveLength(count)
})
