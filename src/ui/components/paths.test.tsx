// @vitest-environment happy-dom
import { act } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Module } from '../../content/schema.ts'
import { EMPTY_PROGRESS, type Progress } from '../../engine/index.ts'
import type { ProgressRepository } from '../../storage/index.ts'
import { all, click, render, tap } from '../test-tools.tsx'

const module = (id: string, category = 'Bread') => ({
  id, category, title: `Title ${id}`, tagline: `Tag ${id}`, icon: 'x', color: 'teal', units: [{ id: 'u', lessons: ['one'], boss: 'boss' }],
}) as unknown as Module
const many = (count: number, category?: string, from = 0) => Array.from({ length: count }, (_, n) => module(`m${from + n}`, category))
const done = (at = 1) => ({ stars: 2, completions: 1, losses: 0, firstCompletedAt: at }) as const

beforeEach(() => {
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => data.set(key, value) })
  history.replaceState(null, '', '#/')
})
afterEach(() => vi.unstubAllGlobals())

/** The app as it starts. `known` are the modules of the visit before. */
async function start(known: Module[] | null = null) {
  vi.resetModules()
  const { PathList } = await import('./PathList.tsx')
  const { startKnown, markOpened } = await import('../lib/known.ts')
  const { createProgressStore, StoreContext } = await import('../lib/store.ts')
  if (known) startKnown(known.map(({ id }) => id))
  return {
    markOpened,
    show(modules: Module[], lessons: Progress['lessons'] = {}) {
      document.body.innerHTML = ''
      const repository = { load: () => ({ progress: { ...EMPTY_PROGRESS, lessons }, status: 'ok', corruptKey: null }), subscribe: () => () => {} } as unknown as ProgressRepository
      render(<StoreContext value={createProgressStore(repository)}><PathList modules={modules} /></StoreContext>)
    },
  }
}
const ids = (root = '.paths') => all(`${root} a`).map((link) => link.getAttribute('href')!.split('/').at(-1)).join(' ')
const titles = () => all('h3').map((title) => title.textContent)
const folds = () => all('details').map((fold) => (fold as HTMLDetailsElement).open)

it('shows a small app as one plain list', async () => {
  const app = await start()
  app.show(many(6))
  expect(ids()).toBe('m0 m1 m2 m3 m4 m5')
  expect(titles()).toEqual([])
  expect(all('button')).toEqual([])
  expect(all('.path-row')[0]?.textContent).toBe('xTitle m0Tag m02 lamps to light')
})

it('starts a long list short, and remembers that the learner wanted all of it', async () => {
  const app = await start()
  app.show(many(7))
  expect(ids()).toBe('m0 m1 m2 m3 m4')
  tap('Show 2 more')
  expect(ids()).toBe('m0 m1 m2 m3 m4 m5 m6')
  expect(document.activeElement?.getAttribute('href')).toBe('#/module/m5')
  app.show(many(7))
  expect(ids()).toBe('m0 m1 m2 m3 m4 m5 m6')
})

it('puts what is in progress first and folds away what is finished', async () => {
  const app = await start()
  const lessons = { 'm0/one': done(), 'm0/boss': done(), 'm3/one': done(5), 'm2/one': done(9) }
  app.show(many(5), lessons)
  expect(titles()).toEqual(['On the go', 'Not started yet', 'Finished'])
  expect(ids()).toBe('m2 m3 m1 m4 m0')
  expect(folds()).toEqual([false])
  expect(all('details .path-row')[0]?.textContent).toContain('4 of 6 stars')
  expect(all('summary small')[0]?.textContent).toBe('1 path')
})

it('shows three in progress, and the others on request', async () => {
  const app = await start()
  app.show(many(4), Object.fromEntries(many(4).map(({ id }, n) => [`${id}/one`, done(10 - n)])))
  expect(ids()).toBe('m0 m1 m2')
  tap('Show 1 more')
  expect(ids()).toBe('m0 m1 m2 m3')
})

it('uses a shelf per category and opens the first', async () => {
  const app = await start()
  const modules = [...many(2, 'Bread'), ...many(8, 'Music', 2)]
  app.show(modules)
  expect(titles()).toEqual(['Bread', 'Music'])
  expect(folds()).toEqual([true, false])
  const [bread, music] = all('details') as HTMLDetailsElement[]
  act(() => { bread!.open = false; bread!.dispatchEvent(new Event('toggle')) })
  act(() => { music!.open = true; music!.dispatchEvent(new Event('toggle')) })
  app.show(modules)
  expect(folds()).toEqual([false, true])
})

it('marks what is new until it is opened or played', async () => {
  const app = await start(many(2, 'Bread'))
  const modules = [...many(2, 'Bread'), ...many(3, 'Music', 2)]
  app.show(modules, { 'm4/one': done() })
  const tags = () => all('.new-tag').map((tag) => tag.textContent)
  expect(titles()).toEqual(['On the go', 'Music', 'Bread'])
  expect(tags()).toEqual(['2 new', '2 new', 'New', 'New'])
  act(() => app.markOpened('m2'))
  expect(tags()).toEqual(['1 new', '1 new', 'New'])
  expect(ids('details')).toBe('m3 m2 m0 m1')
  act(() => app.markOpened('m3'))
  expect(tags()).toEqual([])
})

it('comes back to the path that was opened', async () => {
  const seen: Element[] = []
  Element.prototype.scrollIntoView = function () { seen.push(this) }
  const app = await start()
  app.show(many(4))
  expect(seen).toEqual([])
  const link = all('.path-row')[2]!
  link.addEventListener('click', (event) => event.preventDefault())
  click(link.querySelector('strong')!)
  app.show(many(4))
  expect(seen).toEqual([all('.path-row')[2]])
  expect(document.activeElement).toBe(seen[0])
})
