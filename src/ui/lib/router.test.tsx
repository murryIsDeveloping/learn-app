/** Plays the router against a small copy of a browser's history. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type * as Router from './router.ts'
import { MAX_TRAIL, readEntry, stepsBack } from './router.ts'

class FakeElement {
  hash: string | null
  constructor(hash: string | null) {
    this.hash = hash
  }
  closest = () => (this.hash === null ? null : { hash: this.hash })
}

/** `older` are screens that another page or the first release left behind, without a trail. */
function fakeBrowser(first: string, ...older: string[]) {
  const entries: { hash: string; state: unknown }[] = [...older, first].map((hash) => ({ hash, state: null }))
  let at = older.length
  /** A browser that forgot its history does nothing on go(). */
  let isStuck = false
  const listeners: Record<string, ((event?: unknown) => void) | undefined> = {}
  const changed = () => setTimeout(() => listeners['hashchange']?.(), 0)
  const put = (hash: string, state: unknown) => {
    entries.splice(at + 1)
    entries.push({ hash, state: structuredClone(state) })
    at++
  }
  const history = {
    get state() { return entries[at]!.state },
    replaceState(state: unknown, _: string, hash = entries[at]!.hash) { entries[at] = { hash, state: structuredClone(state) } },
    pushState: (state: unknown, _: string, hash: string) => put(hash, state),
    go(steps: number) {
      if (isStuck || !entries[at + steps]) return
      at += steps
      changed()
    },
  }
  const location = {
    get hash() { return entries[at]!.hash },
    set hash(hash: string) {
      if (hash === entries[at]!.hash) return
      put(hash, null)
      changed()
    },
  }
  vi.stubGlobal('history', history)
  vi.stubGlobal('location', location)
  vi.stubGlobal('Element', FakeElement)
  vi.stubGlobal('window', {
    addEventListener: (name: string, next: () => void) => (listeners[name] = next),
    removeEventListener: (name: string) => delete listeners[name],
    scrollTo: () => {},
  })
  return {
    history,
    location,
    /** All entries, with the current one in brackets. */
    show: () => entries.map(({ hash }, index) => (index === at ? `[${hash}]` : hash)).join(' '),
    back: () => { history.go(-1); vi.runAllTimers() },
    repeat: () => { changed(); vi.runAllTimers() },
    /** A tap on something inside a link, or outside any. */
    tap(hash: string | null) {
      listeners['click']?.({ target: new FakeElement(hash) })
      if (hash) location.hash = hash
      vi.runAllTimers()
    },
    listening: () => Object.keys(listeners),
    getStuck: () => (isStuck = true),
  }
}

/** The router as it starts with the page. */
async function startRouter(): Promise<typeof Router> {
  vi.resetModules()
  const router = await import('./router.ts')
  router.onRouteChange(() => {})
  return router
}
const open = (router: typeof Router, ...routes: Router.Route[]) => routes.forEach((route) => { router.navigate(route); vi.runAllTimers() })
const close = (router: typeof Router, route: Router.Route) => { router.navigate(route, { replace: true }); vi.runAllTimers() }

const HOME = { screen: 'home' } as const
const PATH = { screen: 'module', moduleId: 'm' } as const
const LESSON = { screen: 'lesson', moduleId: 'm', lessonId: 'one' } as const
const NEXT = { screen: 'lesson', moduleId: 'm', lessonId: 'two' } as const

beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('goes back to the path it came from, so that one more step back is home', async () => {
  const browser = fakeBrowser('')
  const router = await startRouter()
  open(router, PATH, LESSON)
  close(router, NEXT)
  expect(browser.show()).toBe(' #/module/m [#/play/m/two]')
  close(router, PATH)
  expect(browser.show()).toBe(' [#/module/m] #/play/m/two')
  browser.back()
  expect(browser.location.hash).toBe('')
})

it('goes all the way back to home', async () => {
  const browser = fakeBrowser('')
  const router = await startRouter()
  open(router, PATH, LESSON)
  close(router, HOME)
  expect(browser.show()).toBe('[] #/module/m #/play/m/one')
})

it('never goes back further than what it wrote itself', async () => {
  // Another site, then home and a path as the first release left them, then the update.
  const browser = fakeBrowser('#/module/m', 'other site', '#/')
  const router = await startRouter()
  browser.back()
  expect(readEntry(browser.history.state)).toMatchObject({ trail: [] })
  open(router, LESSON)
  close(router, PATH)
  expect(browser.show()).toBe('other site #/ [#/module/m]')
  close(router, HOME)
  expect(browser.show()).toBe('other site [#/] #/module/m')
})

it('knows the way from a link', async () => {
  const browser = fakeBrowser('#/')
  const router = await startRouter()
  browser.tap('#/module/m')
  browser.tap(null)
  browser.tap('#/play/m/one')
  close(router, PATH)
  expect(browser.show()).toBe('#/ [#/module/m] #/play/m/one')
})

it('does not take a tap for the way to a later screen', async () => {
  // The second tap is on nothing. The first is on a link that leads nowhere new.
  for (const hash of ['#/module/m', null]) {
    const browser = fakeBrowser('#/module/m', 'other site', '#/')
    await startRouter()
    browser.tap(hash)
    browser.back()
    expect(browser.show()).toBe('other site [#/] #/module/m')
    expect(readEntry(browser.history.state)).toMatchObject({ trail: [] })
  }
})

it('does not take the way to one screen for the way to an older copy of it', async () => {
  const browser = fakeBrowser('#/settings', 'other site', '#/module/m', '#/')
  const router = await startRouter()
  open(router, PATH)
  for (let n = 0; n < 3; n++) browser.back()
  expect(browser.show()).toBe('other site [#/module/m] #/ #/settings #/module/m')
  expect(readEntry(browser.history.state)).toMatchObject({ trail: [] })
})

it('listens as long as somebody wants to know', async () => {
  const browser = fakeBrowser('#/')
  const router = await startRouter()
  const stop = router.onRouteChange(() => {})
  stop()
  expect(browser.listening()).toEqual(['hashchange', 'click'])
})

it('replaces the lesson when the path was not open before', async () => {
  const browser = fakeBrowser('#/')
  const router = await startRouter()
  open(router, LESSON)
  close(router, PATH)
  expect(browser.show()).toBe('#/ [#/module/m]')
  open(router, LESSON)
  close(router, PATH)
  expect(browser.show()).toBe('#/ [#/module/m] #/play/m/one')
})

it('knows the way after a reload and after going back', async () => {
  const browser = fakeBrowser('#/')
  open(await startRouter(), PATH, LESSON)
  const router = await startRouter()
  browser.back()
  browser.back()
  expect(browser.location.hash).toBe('#/')
  open(router, PATH, LESSON)
  close(await startRouter(), PATH)
  browser.back()
  expect(browser.location.hash).toBe('#/')
})

it('knows the way when the lesson first asked whether to leave', async () => {
  const browser = fakeBrowser('#/')
  const router = await startRouter()
  open(router, PATH, LESSON)
  router.setLeaveGuard(() => true)
  browser.back()
  expect(browser.show()).toBe('#/ #/module/m [#/play/m/one]')
  // Also when the page reloads in between.
  close(await startRouter(), PATH)
  expect(browser.show()).toBe('#/ [#/module/m] #/play/m/one')
})

it('knows the way when the learner tried to leave by two screens at once', async () => {
  const browser = fakeBrowser('#/')
  const router = await startRouter()
  open(router, PATH, LESSON)
  router.setLeaveGuard(() => true)
  browser.history.go(-2)
  vi.runAllTimers()
  expect(browser.show()).toBe('#/ [#/play/m/one]')
  router.setLeaveGuard(null)
  // The path is not in the history any more, so there is nothing to go back to.
  close(router, PATH)
  expect(browser.show()).toBe('#/ [#/module/m]')
})

it('does nothing when the browser reports the same screen twice', async () => {
  const browser = fakeBrowser('#/')
  const router = await startRouter()
  open(router, LESSON)
  const [ask, moved] = [vi.fn(() => true), vi.fn()]
  router.setLeaveGuard(ask)
  router.onRouteChange(moved)
  browser.repeat()
  expect(ask).not.toHaveBeenCalled()
  router.setLeaveGuard(null)
  browser.repeat()
  expect(moved).not.toHaveBeenCalled()
  expect(browser.show()).toBe('#/ [#/play/m/one]')
})

it('does not go back twice for two quick taps', async () => {
  const browser = fakeBrowser('#/')
  const router = await startRouter()
  open(router, PATH, HOME, PATH, LESSON)
  router.navigate(PATH, { replace: true })
  router.navigate(PATH, { replace: true })
  router.navigate(HOME)
  vi.runAllTimers()
  expect(browser.show()).toBe('#/ #/module/m #/ [#/module/m] #/play/m/one')
  open(router, LESSON)
  expect(browser.location.hash).toBe('#/play/m/one')
})

it('still arrives when the browser does not go back', async () => {
  const browser = fakeBrowser('#/')
  const router = await startRouter()
  open(router, PATH, LESSON)
  browser.getStuck()
  close(router, PATH)
  expect(browser.show()).toBe('#/ #/module/m [#/module/m]')
})

it('keeps data with one screen only, also when the page reloads', async () => {
  const browser = fakeBrowser('#/')
  let router = await startRouter()
  open(router, PATH, LESSON)
  router.keepWithEntry({ stars: 3 })
  router = await startRouter()
  expect(router.readKept()).toEqual({ stars: 3 })
  close(router, NEXT)
  expect(router.readKept()).toBeUndefined()
  router.keepWithEntry('two')
  browser.back()
  expect(router.readKept()).toBeUndefined()
  // The way back is still known.
  open(router, LESSON)
  router.keepWithEntry('one')
  close(router, PATH)
  expect(browser.show()).toBe('#/ [#/module/m] #/play/m/one')
})

it('reads only what it wrote itself', () => {
  expect(readEntry(null)).toBeNull()
  expect(readEntry('x')).toBeNull()
  expect(readEntry({})).toBeNull()
  expect(readEntry({ trail: '#/' })).toBeNull()
  expect(readEntry({ trail: ['#/', 1] })).toBeNull()
  expect(readEntry({ trail: ['#/'], other: 1 })).toEqual({ trail: ['#/'] })
  expect(readEntry({ trail: [], kept: 1 })).toEqual({ trail: [], kept: 1 })
})

it('finds the latest visit and remembers a limited number of screens', async () => {
  expect(stepsBack({ trail: ['a', 'b', 'a', 'c'] }, 'a')).toBe(2)
  expect(stepsBack({ trail: ['a', 'b'] }, 'a')).toBe(2)
  expect(stepsBack({ trail: ['a', 'b'] }, 'x')).toBe(0)
  const browser = fakeBrowser('#/')
  const router = await startRouter()
  for (let n = 0; n < MAX_TRAIL; n++) open(router, { screen: 'module', moduleId: `${n}` })
  expect(readEntry(browser.history.state)?.trail).toHaveLength(MAX_TRAIL)
  open(router, LESSON)
  const trail = readEntry(browser.history.state)?.trail
  expect(trail).toHaveLength(MAX_TRAIL)
  expect(trail?.[0]).toBe('#/module/0')
})
