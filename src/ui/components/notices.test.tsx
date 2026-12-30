// @vitest-environment happy-dom
import { act } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { RegisterSWOptions } from 'vite-plugin-pwa/types'
import type { Module } from '../../content/schema.ts'
import { EMPTY_PROGRESS } from '../../engine/index.ts'
import type { LoadStatus, ProgressRepository } from '../../storage/index.ts'
import { all, render, tap, wait } from '../test-tools.tsx'

vi.mock('../../content/index.ts', async (original) => ({
  ...(await original<object>()),
  catalog: { modules: [{ id: 'a', units: [{ lessons: ['one'], boss: 'boss' }] } as unknown as Module] },
}))

const entry = (id: string, lessons = 2, isSideQuest = false) => ({ id, lessons, isSideQuest })
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 4, 1, 12))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

/** The app at the moment that a new version is ready, which answers like this. */
async function offer(answer: ((port: MessagePort) => void) | null | 'fails', status: LoadStatus = 'ok') {
  vi.resetModules()
  const { Notices } = await import('./Notices.tsx')
  const { startUpdates } = await import('../lib/updates.ts')
  const { createProgressStore, StoreContext } = await import('../lib/store.ts')
  const asked: unknown[] = []
  const waiting = typeof answer === 'function' && { postMessage: (message: unknown, ports: MessagePort[]) => { asked.push(message); answer(ports[0]!) } }
  // Delivers at once, unlike a real one, which the fake clock would not wait for.
  vi.stubGlobal('MessageChannel', class {
    port1 = { onmessage: null as ((event: object) => void) | null, close() {} }
    port2 = { postMessage: (sent: unknown) => this.port1.onmessage?.({ data: sent }) }
  })
  vi.stubGlobal('navigator', { serviceWorker: { ready: new Promise(() => {}), getRegistration: async () => { if (answer === 'fails') throw new Error('gone'); return { waiting } } } })
  let options: RegisterSWOptions = {}
  const install = vi.fn(async () => {})
  startUpdates((given) => { options = given; return install })
  const repository = { load: () => ({ progress: EMPTY_PROGRESS, status, corruptKey: null }), subscribe: () => () => {} } as unknown as ProgressRepository
  render(<StoreContext value={createProgressStore(repository)}><Notices /></StoreContext>)
  await act(async () => options.onNeedRefresh?.())
  await act(async () => {})
  return { install, asked }
}
const text = () => document.querySelector('.notice p')?.textContent
const says = (contents: unknown) => (port: MessagePort) => port.postMessage(contents)

it('says what the new version adds and that progress stays', async () => {
  const { install, asked } = await offer(says([entry('a', 3), entry('b'), entry('c'), entry('s', 2, true)]))
  expect(asked).toEqual([{ type: 'CONTENTS' }])
  expect(text()).toBe('The next version brings 2 new paths, 1 new side quest and 1 new lesson. Your progress stays.')
  tap('Update now')
  expect(install).toHaveBeenCalledTimes(1)
})

it('keeps a short list short', async () => {
  await offer(says([entry('a'), entry('b')]))
  expect(text()).toBe('The next version brings 1 new path. Your progress stays.')
})

it('names both of two kinds', async () => {
  await offer(says([entry('a', 4), entry('b')]))
  expect(text()).toBe('The next version brings 1 new path and 2 new lessons. Your progress stays.')
})

it.each([['nothing new', says([entry('a')])], ['an unknown answer', says({ version: 2 })], ['nobody to ask', null]])('does not promise anything with %s', async (_, answer) => {
  await offer(answer)
  expect(text()).toBe('A new version is ready. Your progress stays.')
})

it('still offers the update when it cannot ask', async () => {
  await offer('fails')
  expect(text()).toBe('A new version is ready. Your progress stays.')
})

it('does not wait for ever for an answer', async () => {
  await offer(() => {})
  expect(text()).toBeUndefined()
  await act(async () => vi.advanceTimersByTime(1500))
  expect(text()).toBe('A new version is ready. Your progress stays.')
})

it('can wait until the next day or the next start', async () => {
  await offer(says([entry('a'), entry('b')]))
  tap('Later')
  expect(text()).toBeUndefined()
  wait(11 * 3_600_000)
  expect(text()).toBeUndefined()
  wait(24 * 3_600_000)
  expect(text()).toContain('1 new path')
})

it('cannot wait when nothing is saved without it', async () => {
  await offer(says([entry('a')]), 'newer')
  expect(all('.notice')).toHaveLength(2)
  expect(all('button').map((element) => element.textContent)).toEqual(['Update now'])
})

it('tells how old the copy is that filled in', async () => {
  vi.resetModules()
  const { Notices } = await import('./Notices.tsx')
  const { createProgressStore, StoreContext } = await import('../lib/store.ts')
  const show = (oldCopy?: { savedAt: number | null }) => {
    document.body.innerHTML = ''
    const repository = { load: () => ({ progress: EMPTY_PROGRESS, status: 'recovered', corruptKey: null, ...(oldCopy && { oldCopy }) }), subscribe: () => () => {} }
    render(<StoreContext value={createProgressStore(repository as unknown as ProgressRepository)}><Notices /></StoreContext>)
    return all('.notice p')[0]?.textContent
  }
  expect(show()).toContain('Everything readable was kept')
  expect(show({ savedAt: new Date(2026, 1, 3).getTime() })).toContain('an older copy of 3 February 2026, so')
  expect(show({ savedAt: null })).toContain('an older copy, so')
})
