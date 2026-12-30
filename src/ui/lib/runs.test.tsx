// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as runs from './runs.ts'
import type { SavedRun } from './runs.ts'

type Module = typeof runs
/** The module, with nothing counted unless a test says so. */
type Runs = ReturnType<typeof withDefaults>
const withDefaults = (runs: Module) => ({
  ...runs,
  saveRun: (saved: SavedRun, counted: string[] = []) => runs.saveRun(saved, counted),
  readRun: (place: string, now: number, counted: string[] = []) => runs.readRun(place, now, counted),
  readLessonRuns: (now: number, counted: string[] = []) => runs.readLessonRuns(now, counted),
})

const KEY = 'learn-app:runs'
const DAY = 86_400_000
const run = (id: string, place: string, savedAt = 1000): SavedRun => ({
  id, place, seed: 7, keys: ['m/l/a'], fingerprint: 42, moves: [{ type: 'choice', optionId: 'y' }, { type: 'continue' }], savedAt,
})

/**
 * A separate copy of the module, as in another tab or after a restart. Only the storage is shared.
 * Loading it is slow, so only for tests that need two: what the module itself remembers counts only
 * when storage is blocked.
 */
async function openTab(): Promise<Runs> {
  vi.resetModules()
  return withDefaults(await import('./runs.ts'))
}

/** Storage of which every use throws. */
const blockStorage = () => {
  const fail = () => {
    throw new Error('blocked')
  }
  vi.stubGlobal('localStorage', { getItem: fail, setItem: fail })
}

const tab: Runs = withDefaults(runs)
beforeEach(() => localStorage.clear())
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('unfinished runs', () => {
  it('keeps the latest run of each place', () => {
    tab.saveRun(run('1', 'm/a'))
    tab.saveRun(run('2', 'm/b', 2000))
    tab.saveRun(run('3', tab.reviewPlace({ id: 'a', default: true }), 3000))
    expect(tab.saveRun(run('4', 'm/a', 4000))).toBe(true)
    expect(tab.readRun('m/a', 4000)).toEqual(run('4', 'm/a', 4000))
    expect(tab.readRun(tab.reviewPlace({ id: 'a', default: true }), 4000)?.id).toBe('3')
    tab.dropRun('m/a')
    expect(tab.readRun('m/a', 4000)).toBeNull()
    expect(tab.readRun('m/b', 4000)?.id).toBe('2')
    tab.dropAllRuns()
    expect(tab.readRun('m/b', 4000)).toBeNull()
    expect(tab.readRun(tab.reviewPlace({ id: 'a', default: true }), 4000)).toBeNull()
  })

  it('keeps a review for each world', () => {
    const [main, garden] = [tab.reviewPlace({ id: 'main', default: true }), tab.reviewPlace({ id: 'garden' })]
    // Where it was before there were worlds.
    expect(main).toBe('review')
    tab.saveRun(run('1', main))
    tab.saveRun(run('2', garden))
    expect([main, garden].map((place) => tab.readRun(place, 1000)?.id)).toEqual(['1', '2'])
    expect(tab.readLessonRuns(1000)).toEqual([])
  })

  it('does not mix up lessons whose names start the same', () => {
    tab.saveRun(run('ten', 'm/lesson-10'))
    expect(tab.readRun('m/lesson-1', 1000)).toBeNull()
    tab.saveRun(run('one', 'm/lesson-1'))
    expect(tab.readRun('m/lesson-1', 1000)?.id).toBe('one')
    expect(tab.readRun('m/lesson-10', 1000)?.id).toBe('ten')
  })

  it('offers the lesson played last first, and never a review', () => {
    tab.saveRun(run('oldest', 'm/a', 1000))
    tab.saveRun(run('middle', 'm/c', 2000))
    tab.saveRun(run('newest', 'm/b', 3000))
    tab.saveRun(run('review', tab.reviewPlace({ id: 'a', default: true }), 3000))
    expect(tab.readLessonRuns(3000).map(({ id }) => id)).toEqual(['newest', 'middle', 'oldest'])
  })

  it('forgets runs after a day', () => {
    tab.saveRun(run('old', 'm/a', 1000))
    expect(tab.readRun('m/a', 1000 + DAY)).not.toBeNull()
    expect(tab.readRun('m/a', 1001 + DAY)).toBeNull()
    expect(tab.readLessonRuns(1000 + DAY)).toHaveLength(1)
    expect(tab.readLessonRuns(1001 + DAY)).toEqual([])
    tab.saveRun(run('new', 'm/b', 1001 + DAY))
    expect(localStorage.getItem(KEY)).not.toContain('m/a')
  })

  it('are still there after a restart', async () => {
    tab.saveRun(run('1', 'm/a'))
    expect((await openTab()).readRun('m/a', 1000)).toEqual(run('1', 'm/a'))
  })
})

describe('a counted run', () => {
  it('is not offered again, even if it is still in the file', () => {
    tab.saveRun(run('one', 'm/a'))
    tab.saveRun(run('two', 'm/b'))
    expect(tab.readRun('m/a', 1000, ['zero', 'one'])).toBeNull()
    expect(tab.readRun('m/b', 1000, ['zero', 'one'])?.id).toBe('two')
    expect(tab.readLessonRuns(1000, ['zero', 'one']).map(({ id }) => id)).toEqual(['two'])
  })

  it('cannot be brought back by another tab', () => {
    expect(tab.saveRun(run('one', 'm/a'), ['one'])).toBe(false)
    expect(tab.readRun('m/a', 1000)).toBeNull()
  })

  it('leaves the file with the next save', () => {
    tab.saveRun(run('one', 'm/a'))
    tab.saveRun(run('two', 'm/b'), ['one'])
    expect(localStorage.getItem(KEY)).not.toContain('m/a')
  })

  it('stays when it is a lost boss whose end was not seen, but is not offered as unfinished', () => {
    expect(tab.saveRun({ ...run('one', 'm/boss'), isLost: true }, ['one'])).toBe(true)
    tab.saveRun({ ...run('two', 'm/b'), isLost: false }, ['one'])
    expect(tab.readRun('m/boss', 1000, ['one'])).toMatchObject({ id: 'one', isLost: true })
    expect(tab.readRun('m/boss', 1001 + DAY, ['one'])).toBeNull()
    expect(tab.readLessonRuns(1000, ['one']).map(({ id }) => id)).toEqual(['two'])
    expect(tab.readRun('m/b', 1000, ['two'])).toBeNull()
  })
})

describe('damaged data', () => {
  const change = (edit: (text: string) => string) => {
    const file = JSON.parse(localStorage.getItem(KEY)!)
    file.runs[0].text = edit(file.runs[0].text)
    localStorage.setItem(KEY, JSON.stringify(file))
  }
  it.each<[string, (text: string) => string]>([
    ['an answer that changed', (text) => text.replace('"y"', '"n"')],
    ['a cut off run', (text) => text.slice(0, -5)],
    ['added space', (text) => `${text} `],
  ])('throws away %s and keeps the rest', (_, edit) => {
    tab.saveRun(run('5', 'm/a'))
    tab.saveRun(run('6', 'm/b'))
    change(edit)
    expect(tab.readRun('m/a', 1000)).toBeNull()
    expect(tab.readRun('m/b', 1000)?.id).toBe('6')
  })
  it.each(['{', 'null', '[]', '{"runs":5}', '{"runs":[null,{"text":1}],"finished":3}'])('starts empty from %s', (text) => {
    localStorage.setItem(KEY, text)
    expect(tab.readRun('m/b', 1000)).toBeNull()
    expect(tab.saveRun(run('6', 'm/b'))).toBe(true)
    expect(tab.readRun('m/b', 1000)?.id).toBe('6')
  })
  it('does not bring back a run that another tab threw away', async () => {
    tab.saveRun(run('1', 'm/a'))
    ;(await openTab()).dropAllRuns()
    localStorage.setItem(KEY, '{')
    expect(tab.readRun('m/a', 1000)).toBeNull()
  })
})

describe('when the browser blocks storage', () => {
  it('says that nothing is kept, but remembers it until the app closes', async () => {
    blockStorage()
    expect(tab.saveRun(run('one', 'm/a'))).toBe(false)
    expect(tab.readRun('m/a', 1000)?.id).toBe('one')
    expect((await openTab()).readRun('m/a', 1000)).toBeNull()
  })
})
