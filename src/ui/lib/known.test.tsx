// @vitest-environment happy-dom
import { act } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { render } from '../test-tools.tsx'

let data: Map<string, string>
let isBlocked = false
beforeEach(() => {
  data = new Map()
  isBlocked = false
  document.body.innerHTML = ''
  const check = () => { if (isBlocked) throw new Error('blocked') }
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => { check(); return data.get(key) ?? null },
    setItem: (key: string, value: string) => { check(); data.set(key, value) },
  })
})
afterEach(() => vi.unstubAllGlobals())

/** The app as it starts with these modules. */
async function start(...ids: string[]) {
  vi.resetModules()
  const { startKnown, markOpened, useIsNew } = await import('./known.ts')
  const New = () => {
    const isNew = useIsNew()
    return <p>{ids.filter((id) => isNew({ id })).join(' ')}</p>
  }
  startKnown(ids)
  document.body.innerHTML = ''
  render(<New />)
  return { shown: () => document.querySelector('p')!.textContent, open: (id: string) => act(() => markOpened(id)) }
}

it('marks nothing on the first visit, and later only what arrived since', async () => {
  expect((await start('a', 'b')).shown()).toBe('')
  const app = await start('a', 'c', 'd')
  expect(app.shown()).toBe('c d')
  app.open('c')
  expect(app.shown()).toBe('d')
  expect((await start('a', 'b', 'c', 'd')).shown()).toBe('d')
})

it('keeps what another tab opened', async () => {
  await start('a')
  const app = await start('a', 'b', 'c')
  data.set('learn-app:known', '["a","b"]')
  app.open('c')
  expect((await start('a', 'b', 'c')).shown()).toBe('')
})

it.each(['{', '{}', '[1]', '["a",1]', 'null', '"a"'])('starts over when the list is damaged: %s', async (text) => {
  data.set('learn-app:known', text)
  expect((await start('a', 'b')).shown()).toBe('')
  expect((await start('a', 'b', 'c')).shown()).toBe('c')
})

it('works without storage', async () => {
  isBlocked = true
  const app = await start('a')
  app.open('b')
  expect(app.shown()).toBe('')
})
