import { beforeEach, describe, expect, it, vi } from 'vitest'
import { EMPTY_PROGRESS, finishLesson, finishReview, MAX_COUNT, recordBossLoss, type Progress, type WorldView } from '../engine/index.ts'
import { fromView, playSession, SEASONED, WORLD } from '../../tests/helpers/progress.ts'
import { decode, encode, migrate, STORAGE_VERSION } from './envelope.ts'
import {
  BACKUP_KEY, CORRUPT_PREFIX, createProgressRepository, MAX_IMPORT_LENGTH, PROGRESS_KEY, REPLACED_KEY, type KeyValueStore,
} from './repository.ts'
import { salvageProgress } from './salvage.ts'

const SAMPLE: Progress = SEASONED
/** SAMPLE with other values in one of its worlds. */
const withWorld = (changes: object): Progress => ({ ...SAMPLE, worlds: { ...SAMPLE.worlds, [WORLD]: { ...SAMPLE.worlds[WORLD]!, ...changes } } })
const xpIn = (progress: Progress) => progress.worlds[WORLD]?.xp
const NOW = 5000
const CORRUPT_KEY = `${CORRUPT_PREFIX}${NOW}`

let data: Map<string, string>
let failing: Set<string>
let otherTabListeners: Set<(key: string) => void>
const store: KeyValueStore = {
  onExternalChange(listener) {
    otherTabListeners.add(listener)
    return () => otherTabListeners.delete(listener)
  },
  getItem: (key) => data.get(key) ?? null,
  setItem(key, value) {
    if ([...failing].some((prefix) => key.startsWith(prefix))) throw new Error('QuotaExceededError')
    data.set(key, value)
  },
}
const open = () => createProgressRepository(store, () => NOW)
const envelope = (changes: object) => JSON.stringify({ app: 'learn-app', version: STORAGE_VERSION, savedAt: 1, progress: SAMPLE, ...changes })

beforeEach(() => {
  data = new Map()
  failing = new Set()
  otherTabListeners = new Set()
})

describe('saving and loading', () => {
  it('starts fresh', () => {
    expect(open().load()).toEqual({ progress: EMPTY_PROGRESS, status: 'new', corruptKey: null })
  })
  it('returns what was saved', () => {
    expect(open().save(SAMPLE)).toEqual({ ok: true })
    expect(open().load()).toEqual({ progress: SAMPLE, status: 'ok', corruptKey: null })
    expect(data.get(BACKUP_KEY)).toBe(data.get(PROGRESS_KEY))
  })
  it('reports a save that failed', () => {
    failing.add(PROGRESS_KEY)
    expect(open().save(SAMPLE)).toEqual({ ok: false, reason: 'failed' })
  })
  it('works without storage', () => {
    const broken: KeyValueStore = { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('denied') } }
    const repository = createProgressRepository(broken, () => NOW)
    expect(repository.load()).toEqual({ progress: EMPTY_PROGRESS, status: 'unavailable', corruptKey: null })
    expect(repository.save(SAMPLE)).toEqual({ ok: false, reason: 'blocked' })
    expect(repository.replace(SAMPLE)).toEqual({ ok: false, reason: 'failed' })
  })
})

it('works again when storage comes back', () => {
  let isDenied = true
  const flaky: KeyValueStore = {
    ...store,
    getItem(key) {
      if (isDenied) throw new Error('denied')
      return store.getItem(key)
    },
  }
  data.set(PROGRESS_KEY, envelope({}))
  const repository = createProgressRepository(flaky, () => NOW)
  expect(repository.load().status).toBe('unavailable')
  isDenied = false
  expect(repository.load()).toEqual({ progress: SAMPLE, status: 'ok', corruptKey: null })
  expect(repository.save(SAMPLE)).toEqual({ ok: true })
})

it('stops saving when storage goes away, so nothing empty replaces real progress', () => {
  let isDenied = false
  const flaky: KeyValueStore = {
    ...store,
    getItem(key) {
      if (isDenied) throw new Error('denied')
      return store.getItem(key)
    },
  }
  data.set(PROGRESS_KEY, envelope({}))
  const repository = createProgressRepository(flaky, () => NOW)
  expect(repository.load().status).toBe('ok')
  isDenied = true
  expect(repository.load()).toEqual({ progress: EMPTY_PROGRESS, status: 'unavailable', corruptKey: null })
  isDenied = false
  expect(repository.save(EMPTY_PROGRESS)).toEqual({ ok: false, reason: 'blocked' })
  expect(data.get(PROGRESS_KEY)).toBe(envelope({}))
})

it('can save again once there is room, without seeing a conflict with itself', () => {
  const repository = open()
  repository.save(SAMPLE)
  failing.add(PROGRESS_KEY)
  expect(repository.save(withWorld({ xp: 130 }))).toEqual({ ok: false, reason: 'failed' })
  failing.clear()
  expect(repository.save(withWorld({ xp: 140 }))).toEqual({ ok: true })
})

describe('two open tabs', () => {
  const NEWER: Progress = withWorld({ xp: 999 })
  /** Opens both tabs, then tab B saves. The browser may or may not tell tab A. */
  function openTwo() {
    data.set(PROGRESS_KEY, envelope({}))
    const a = open()
    const b = open()
    a.load()
    b.load()
    return { a, b }
  }
  const notify = (key = PROGRESS_KEY) => otherTabListeners.forEach((listener) => listener(key))
  const saved = () => decode(data.get(PROGRESS_KEY)!)

  it('refuse to overwrite what the other tab saved', () => {
    const { a, b } = openTwo()
    expect(b.save(NEWER)).toEqual({ ok: true })
    expect(a.save(SAMPLE)).toEqual({ ok: false, reason: 'conflict' })
    expect(a.save(SAMPLE)).toEqual({ ok: false, reason: 'conflict' })
    expect(saved()).toMatchObject({ progress: NEWER })
  })
  it('also notice the very first save', () => {
    const a = open()
    const b = open()
    a.load()
    b.load()
    expect(b.save(NEWER)).toEqual({ ok: true })
    expect(a.save(EMPTY_PROGRESS)).toEqual({ ok: false, reason: 'conflict' })
  })
  it('can save after loading the newer progress', () => {
    const { a, b } = openTwo()
    b.save(NEWER)
    expect(a.load().progress).toEqual(NEWER)
    expect(a.save(withWorld({ xp: 1000 }))).toEqual({ ok: true })
    expect(b.save(NEWER)).toEqual({ ok: false, reason: 'conflict' })
  })
  it('are told about newer progress and may then save', () => {
    const { a, b } = openTwo()
    const listener = vi.fn()
    a.subscribe(listener)
    b.save(NEWER)
    notify()
    expect(listener.mock.calls).toEqual([[NEWER]])
    notify()
    expect(listener).toHaveBeenCalledTimes(1)
    expect(a.save(withWorld({ xp: 1000 }))).toEqual({ ok: true })
  })
  it('hear nothing about own saves, other keys or after stopping', () => {
    const { a, b } = openTwo()
    const listener = vi.fn()
    const stop = a.subscribe(listener)
    a.save(NEWER)
    notify()
    b.load()
    b.save(withWorld({ xp: 1 }))
    notify(BACKUP_KEY)
    stop()
    notify()
    expect(listener).not.toHaveBeenCalled()
    expect(a.save(NEWER)).toEqual({ ok: false, reason: 'conflict' })
  })
  it.each([['damaged', 'garbage'], ['newer', envelope({ version: STORAGE_VERSION + 1 })]])('leave %s data to load()', (_, text) => {
    const { a } = openTwo()
    const listener = vi.fn()
    a.subscribe(listener)
    data.set(PROGRESS_KEY, text)
    notify()
    expect(listener).not.toHaveBeenCalled()
    expect(a.save(SAMPLE)).toEqual({ ok: false, reason: 'conflict' })
    expect(data.get(PROGRESS_KEY)).toBe(text)
  })
  it('save again when the data was deleted', () => {
    const { a } = openTwo()
    const listener = vi.fn()
    a.subscribe(listener)
    data.delete(PROGRESS_KEY)
    notify()
    expect(listener).not.toHaveBeenCalled()
    expect(a.save(NEWER)).toEqual({ ok: true })
    expect(saved()).toMatchObject({ progress: NEWER })
  })
  it('notice when the other tab puts deleted data back', () => {
    const { a } = openTwo()
    const text = data.get(PROGRESS_KEY)!
    data.clear()
    expect(a.load().status).toBe('new')
    data.set(PROGRESS_KEY, text)
    expect(a.save(EMPTY_PROGRESS)).toEqual({ ok: false, reason: 'conflict' })
  })
  it('let a listener save at once', () => {
    const { a, b } = openTwo()
    const results: unknown[] = []
    a.subscribe((progress) => results.push(a.save(withWorld({ xp: xpIn(progress)! + 1 }))))
    b.save(NEWER)
    notify()
    expect(results).toEqual([{ ok: true }])
    expect(saved()).toMatchObject({ progress: withWorld({ xp: 1000 }) })
    expect(a.save(NEWER)).toEqual({ ok: true })
  })
  it('get out of a blocked state when the other tab saved good data', () => {
    data.set(PROGRESS_KEY, 'garbage')
    failing.add(CORRUPT_PREFIX)
    const a = open()
    a.load()
    expect(a.save(SAMPLE)).toEqual({ ok: false, reason: 'blocked' })
    a.subscribe(() => {})
    data.set(PROGRESS_KEY, encode(NEWER, 1))
    notify()
    expect(a.save(NEWER)).toEqual({ ok: true })
  })
  it('replace on purpose, keeping a copy of the other tab\'s save', () => {
    const { a, b } = openTwo()
    b.save(NEWER)
    const theirs = data.get(PROGRESS_KEY)
    expect(a.replace(SAMPLE)).toEqual({ ok: true })
    expect(data.get(REPLACED_KEY)).toBe(theirs)
    expect(a.save(SAMPLE)).toEqual({ ok: true })
    expect(b.save(NEWER)).toEqual({ ok: false, reason: 'conflict' })
  })
  it('keep the conflict when a save fails', () => {
    const { a, b } = openTwo()
    failing.add(PROGRESS_KEY)
    expect(a.save(NEWER)).toEqual({ ok: false, reason: 'failed' })
    failing.clear()
    expect(b.save(NEWER)).toEqual({ ok: true })
    expect(a.save(SAMPLE)).toEqual({ ok: false, reason: 'conflict' })
  })
  it('do not need a store that reports changes', () => {
    const { onExternalChange: _, ...silent } = store
    expect(createProgressRepository(silent, () => NOW).subscribe(() => {})()).toBeUndefined()
  })
})

it('can save right after repairing damaged data', () => {
  data.set(PROGRESS_KEY, 'garbage')
  const repository = open()
  repository.load()
  expect(repository.save(SAMPLE)).toEqual({ ok: true })
  expect(open().load()).toMatchObject({ status: 'ok', progress: SAMPLE })
})

describe('damaged data', () => {
  it.each(['{"app":"learn-app","ver', '', 'null', '[]', '{"app":"other","version":1}'])('uses the backup for %j', (text) => {
    data.set(PROGRESS_KEY, text)
    data.set(BACKUP_KEY, envelope({}))
    expect(open().load()).toEqual({ progress: SAMPLE, status: 'recovered', corruptKey: CORRUPT_KEY })
    expect(data.get(CORRUPT_KEY)).toBe(text)
    expect(open().load().status).toBe('ok')
  })
  it('starts again without a backup, keeping a copy', () => {
    data.set(PROGRESS_KEY, 'garbage')
    const repository = open()
    expect(repository.load()).toEqual({ progress: EMPTY_PROGRESS, status: 'lost', corruptKey: CORRUPT_KEY })
    expect(repository.readCorrupt(CORRUPT_KEY)).toBe('garbage')
  })
  it('keeps the valid parts', () => {
    const text = envelope({ progress: { ...withWorld({ xp: -5 }), lessons: { ...SAMPLE.lessons, 'coffee/tools': { stars: 9 } } } })
    data.set(PROGRESS_KEY, text)
    expect(open().load()).toEqual({ progress: withWorld({ xp: 0 }), status: 'recovered', corruptKey: CORRUPT_KEY })
    expect(open().load().progress).toEqual(withWorld({ xp: 0 }))
    expect(data.get(CORRUPT_KEY)).toBe(text)
  })
  it('uses the backup when saved data is gone', () => {
    data.set(BACKUP_KEY, envelope({}))
    expect(open().load()).toEqual({ progress: SAMPLE, status: 'recovered', corruptKey: null })
  })
  it('is never overwritten while there is no copy', () => {
    data.set(PROGRESS_KEY, 'garbage')
    failing.add(CORRUPT_PREFIX)
    const repository = open()
    expect(repository.load()).toMatchObject({ status: 'lost', corruptKey: null })
    expect(repository.save(SAMPLE)).toEqual({ ok: false, reason: 'blocked' })
    expect(data.get(PROGRESS_KEY)).toBe('garbage')
  })
})

describe('data from a newer version', () => {
  it('is left alone', () => {
    const text = envelope({ version: STORAGE_VERSION + 1 })
    data.set(PROGRESS_KEY, text)
    const repository = open()
    expect(repository.load()).toMatchObject({ status: 'newer', progress: EMPTY_PROGRESS })
    expect(repository.save(SAMPLE)).toEqual({ ok: false, reason: 'blocked' })
    expect(data.get(PROGRESS_KEY)).toBe(text)
    expect(data.has(BACKUP_KEY)).toBe(false)
  })
  it('shows the backup meanwhile', () => {
    data.set(PROGRESS_KEY, envelope({ version: STORAGE_VERSION + 1 }))
    data.set(BACKUP_KEY, envelope({}))
    expect(open().load()).toEqual({ progress: SAMPLE, status: 'newer', corruptKey: null })
  })
})

describe('export and import', () => {
  it('round trips', () => {
    const repository = open()
    expect(repository.parseImport(repository.exportText(SAMPLE))).toEqual({ ok: true, progress: SAMPLE })
  })
  it.each([
    ['not json', 'not a progress export'],
    ['{"app":"other"}', 'not a progress export'],
    [envelope({ version: STORAGE_VERSION + 1 }), 'newer version'],
    [envelope({ progress: withWorld({ xp: 'lots' }) }), 'damaged'],
    [envelope({ version: 0 }), 'damaged'],
    [envelope({ version: 1.5 }), 'damaged'],
    ['x'.repeat(MAX_IMPORT_LENGTH + 1), 'too big'],
  ])('rejects %.40s', (text, message) => {
    const result = open().parseImport(text)
    expect(result.ok).toBe(false)
    expect(!result.ok && result.error).toContain(message)
  })
  it('accepts a file of exactly the maximum length', () => {
    const text = envelope({}).padEnd(MAX_IMPORT_LENGTH, ' ')
    expect(text).toHaveLength(MAX_IMPORT_LENGTH)
    expect(open().parseImport(text)).toEqual({ ok: true, progress: SAMPLE })
  })
  it('drops unknown fields', () => {
    const text = envelope({ progress: { ...SAMPLE, extra: 1, settings: { ...SAMPLE.settings, evil: '<b>' } } })
    expect(open().parseImport(text)).toEqual({ ok: true, progress: SAMPLE })
  })
  it('keeps what an import replaced', () => {
    const repository = open()
    repository.save(EMPTY_PROGRESS)
    const before = data.get(PROGRESS_KEY)
    expect(repository.replace(SAMPLE)).toEqual({ ok: true })
    expect(data.get(REPLACED_KEY)).toBe(before)
    expect(open().load().progress).toEqual(SAMPLE)
  })
  it('does not replace anything when the copy fails', () => {
    const repository = open()
    repository.save(SAMPLE)
    failing.add(REPLACED_KEY)
    expect(repository.replace(EMPTY_PROGRESS)).toEqual({ ok: false, reason: 'failed' })
    expect(open().load().progress).toEqual(SAMPLE)
  })
  it('stays blocked when a replace fails', () => {
    const text = envelope({ version: STORAGE_VERSION + 1 })
    data.set(PROGRESS_KEY, text)
    const repository = open()
    repository.load()
    failing.add(PROGRESS_KEY)
    expect(repository.replace(SAMPLE)).toEqual({ ok: false, reason: 'failed' })
    failing.clear()
    expect(repository.save(SAMPLE)).toEqual({ ok: false, reason: 'blocked' })
    expect(data.get(PROGRESS_KEY)).toBe(text)
  })
  it('allows saving again after a replace', () => {
    data.set(PROGRESS_KEY, envelope({ version: STORAGE_VERSION + 1 }))
    const repository = open()
    repository.load()
    repository.replace(SAMPLE)
    expect(repository.save(SAMPLE)).toEqual({ ok: true })
  })
})

describe('counters at their limit', () => {
  /** Every count is as high as a valid file can have it. */
  const full: WorldView = {
    xp: MAX_COUNT,
    lessons: { 'coffee/taste': { stars: 1, completions: MAX_COUNT, losses: MAX_COUNT, firstCompletedAt: MAX_COUNT } },
    streak: { current: MAX_COUNT, best: MAX_COUNT, freezes: 2, lastDay: '2026-05-09', lastTimeZone: 'UTC' },
    days: { '2026-05-10': { xp: MAX_COUNT, lessons: MAX_COUNT, reviews: MAX_COUNT, correct: MAX_COUNT, perfects: MAX_COUNT, goodRuns: MAX_COUNT, bestCombo: MAX_COUNT } },
    badges: { flawless: MAX_COUNT },
    review: { 'coffee/taste/s1': { box: 5, dueDay: '2026-05-10', lastDay: '2026-05-01', misses: MAX_COUNT } },
    totals: { correct: MAX_COUNT, perfects: MAX_COUNT, bestCombo: MAX_COUNT, reviews: MAX_COUNT, questDays: MAX_COUNT, comebacks: MAX_COUNT },
    look: {},
    settings: SAMPLE.settings,
    missions: SAMPLE.missions,
    bookmarks: SAMPLE.bookmarks,
    countedRuns: SAMPLE.countedRuns,
  }
  // Quests start open on an empty day, so that the quest and comeback counters go up as well.
  const open: WorldView = { ...full, days: {}, lessons: { 'coffee/taste': { ...full.lessons['coffee/taste']!, completions: 0 } } }
  const clock = { now: Date.parse('2026-05-10T12:00Z'), timeZone: 'UTC' }
  const result = (kind: 'boss' | 'lesson', answers: string) =>
    ({ moduleId: 'coffee', lessonId: 'taste', kind, session: playSession(kind, 'q'.repeat(20), answers) })

  it.each([['full', full], ['open', open]])('stay valid after any play (%s)', (_, progress) => {
    const played = [
      progress,
      finishLesson(progress, result('lesson', 'n'), [], clock).progress,
      finishLesson(progress, result('boss', ''), [], clock).progress,
      finishReview(progress, playSession('review', 'qq', 'n'), [], clock).progress,
      recordBossLoss(progress, result('boss', 'nnn'), clock),
    ]
    for (const after of played) {
      expect(decode(encode(fromView(after), 1))).toEqual({ status: 'ok', progress: fromView(after), migratedFrom: null })
      expect(after.xp).toBe(MAX_COUNT)
    }
  })
  it('are refused above it', () => {
    expect(decode(envelope({ progress: withWorld({ xp: MAX_COUNT + 1 }) })).status).toBe('damaged')
  })
})

describe('validation', () => {
  it.each<[string, object]>([
    ['an impossible date', withWorld({ days: { '2026-02-30': SAMPLE.worlds[WORLD]!.days['2026-05-10'] } })],
    ['too many freezes', { streak: { ...SAMPLE.streak, freezes: 3 } }],
    ['a fractional number', withWorld({ xp: 1.5 })],
    ['an unknown goal', { settings: { ...SAMPLE.settings, dailyGoal: 1000 } }],
    ['a box out of range', { review: { 'a/b/c': { ...SAMPLE.review['coffee/taste/s2'], box: 6 } } }],
    ['a bad world', { worlds: { 'Not An Id': SAMPLE.worlds[WORLD] } }],
    ['a missing review', { review: undefined }],
    ['a bad key', { review: { 'a/b': SAMPLE.review['coffee/taste/s2'] } }],
    ['a missing section', withWorld({ totals: undefined })],
  ])('rejects %s', (_, changes) => {
    expect(decode(envelope({ progress: { ...SAMPLE, ...changes } })).status).toBe('damaged')
  })
})

describe('migration and versions', () => {
  const migrations = {
    1: (old: unknown) => ({ ...(old as object), countedRuns: [(old as { points: number }).points] }),
    2: (old: unknown) => ({ ...(old as object), countedRuns: (old as { countedRuns: number[] }).countedRuns.map((id) => `run-${id * 2}`) }),
  }
  it('runs every step in order', () => {
    expect(migrate({ points: 5 }, 1, 3, migrations)).toEqual({ points: 5, countedRuns: ['run-10'] })
    expect(migrate({ points: 5 }, 3, 3, migrations)).toEqual({ points: 5 })
    expect(() => migrate({}, 1, 4, migrations)).toThrow('version 3')
  })
  it('upgrades an old save', () => {
    const { countedRuns: _, ...old } = SAMPLE
    const text = envelope({ version: 1, progress: { ...old, points: 60 } })
    expect(decode(text, 3, migrations)).toEqual({ status: 'ok', progress: { ...SAMPLE, countedRuns: ['run-120'] }, migratedFrom: 1 })
  })
  it('hands the migrated shape to salvage when it is still invalid', () => {
    const old = { ...SAMPLE, points: 60, review: 'broken' }
    expect(decode(envelope({ version: 1, progress: old }), 2, migrations)).toEqual({ status: 'damaged', data: { ...old, countedRuns: [60] } })
  })
  it('knows no versions below 1', () => {
    const zero = { 0: (old: unknown) => old }
    expect(decode(envelope({ version: 0 }), 1, zero)).toEqual({ status: 'damaged', data: SAMPLE })
    expect(decode(envelope({ version: '1' })).status).toBe('damaged')
  })
  it('names the version of a newer save', () => {
    expect(decode(envelope({ version: 9 }), 3)).toEqual({ status: 'newer', version: 9 })
  })
  it('does not recognise data without our name on it', () => {
    expect(decode(JSON.stringify({ version: 1, progress: SAMPLE }))).toEqual({ status: 'unreadable' })
    expect(decode(envelope({ app: 'other' }))).toEqual({ status: 'unreadable' })
  })
  it('hands back the original when a step fails', () => {
    expect(decode(envelope({ version: 1 }), 2, { 1: () => { throw new Error('bug') } })).toEqual({ status: 'damaged', data: SAMPLE })
    expect(decode(envelope({ version: 1 }), 2, {})).toEqual({ status: 'damaged', data: SAMPLE })
  })
  it('stamps the current version', () => {
    expect(JSON.parse(encode(SAMPLE, 7))).toEqual({ app: 'learn-app', version: STORAGE_VERSION, savedAt: 7, progress: SAMPLE })
    expect(decode(encode(SAMPLE, 7))).toEqual({ status: 'ok', progress: SAMPLE, migratedFrom: null })
  })
})

describe('salvageProgress', () => {
  it.each([undefined, null, 5, 'text', [], {}])('turns %j into empty progress', (raw) => {
    expect(salvageProgress(raw)).toEqual(EMPTY_PROGRESS)
  })
  it('does not take list positions for ids', () => {
    expect(salvageProgress({ badges: [1000, 2000], worlds: [{ xp: 5 }] })).toEqual(EMPTY_PROGRESS)
  })
  it('keeps single fields and entries', () => {
    const result = salvageProgress({
      streak: { ...SAMPLE.streak, freezes: 'two' },
      settings: { dailyGoal: 60, sound: 'yes' },
      badges: { flawless: 1, 'Bad Key': 2, late: 'never' },
      days: [],
    })
    const world = result.worlds[WORLD]
    expect(result.streak).toEqual({ ...SAMPLE.streak, freezes: 0 })
    expect(result.settings).toEqual({ ...EMPTY_PROGRESS.settings, dailyGoal: 60 })
    expect(world?.badges).toEqual({ flawless: 1 })
    expect(world?.days).toEqual({})
  })
})

describe('saves from version 1, before progress knew which runs it contains', () => {
  // As the first version wrote it. Never change this text.
  const OLD = '{"app":"learn-app","version":1,"savedAt":1767000000000,"progress":{"xp":45,"lessons":{"coffee/taste":{"stars":2,"completions":1,"losses":0,"firstCompletedAt":1766990000000}},"streak":{"current":2,"best":3,"freezes":1,"lastDay":"2025-12-29","lastTimeZone":"Europe/London"},"days":{"2025-12-29":{"xp":45,"lessons":1,"reviews":0,"correct":5,"perfects":0,"goodRuns":1,"bestCombo":4}},"badges":{"first-steps":1766990000000},"review":{"coffee/taste/s2":{"box":1,"dueDay":"2025-12-30","lastDay":"2025-12-29","misses":1}},"totals":{"correct":5,"perfects":0,"bestCombo":4,"reviews":0,"questDays":0,"comebacks":0},"settings":{"dailyGoal":20,"sound":true,"haptics":false}}}'
  const upgraded = fromView({ look: {}, ...JSON.parse(OLD).progress, countedRuns: [], missions: {}, bookmarks: {} })

  it('load completely and are saved in the new format', () => {
    data.set(PROGRESS_KEY, OLD)
    const repository = open()
    expect(repository.load()).toEqual({ progress: upgraded, status: 'migrated', corruptKey: null })
    expect(repository.save(upgraded)).toEqual({ ok: true })
    expect(open().load()).toEqual({ progress: upgraded, status: 'ok', corruptKey: null })
  })
  it('can be imported and work as a backup', () => {
    expect(open().parseImport(OLD)).toEqual({ ok: true, progress: upgraded })
    data.set(BACKUP_KEY, OLD)
    expect(open().load()).toMatchObject({ progress: upgraded, status: 'recovered' })
  })
  it('keep their valid parts when damaged', () => {
    data.set(PROGRESS_KEY, OLD.replace('"xp":45,"lessons":{', '"xp":-1,"lessons":{'))
    expect(open().load()).toMatchObject({ progress: fromView({ look: {}, ...JSON.parse(OLD).progress, countedRuns: [], missions: {}, bookmarks: {}, xp: 0 }), status: 'recovered' })
    data.set(PROGRESS_KEY, '{"app":"learn-app","version":1,"progress":null}')
    expect(open().load()).toMatchObject({ progress: EMPTY_PROGRESS, status: 'recovered' })
  })
})

describe('saves from version 2, before there were missions', () => {
  // As version 2 wrote it. Never change this text.
  const OLD = '{"app":"learn-app","version":2,"savedAt":1767000000000,"progress":{"xp":45,"lessons":{"coffee/taste":{"stars":2,"completions":1,"losses":0,"firstCompletedAt":1766990000000}},"streak":{"current":2,"best":3,"freezes":1,"lastDay":"2025-12-29","lastTimeZone":"Europe/London"},"days":{"2025-12-29":{"xp":45,"lessons":1,"reviews":0,"correct":5,"perfects":0,"goodRuns":1,"bestCombo":4}},"badges":{"first-steps":1766990000000},"review":{"coffee/taste/s2":{"box":1,"dueDay":"2025-12-30","lastDay":"2025-12-29","misses":1}},"totals":{"correct":5,"perfects":0,"bestCombo":4,"reviews":0,"questDays":0,"comebacks":0},"settings":{"dailyGoal":20,"sound":true,"haptics":false},"countedRuns":["run-a"]}}'
  const upgraded = fromView({ look: {}, ...JSON.parse(OLD).progress, missions: {}, bookmarks: {} })

  it('load and import completely', () => {
    data.set(PROGRESS_KEY, OLD)
    expect(open().load()).toEqual({ progress: upgraded, status: 'migrated', corruptKey: null })
    expect(open().parseImport(OLD)).toEqual({ ok: true, progress: upgraded })
  })
})

describe('saves from version 3, before there were bookmarks', () => {
  // As version 3 wrote it. Never change this text.
  const OLD = '{"app":"learn-app","version":3,"savedAt":1767000000000,"progress":{"xp":45,"lessons":{"coffee/taste":{"stars":2,"completions":1,"losses":0,"firstCompletedAt":1766990000000}},"streak":{"current":2,"best":3,"freezes":1,"lastDay":"2025-12-29","lastTimeZone":"Europe/London"},"days":{"2025-12-29":{"xp":45,"lessons":1,"reviews":0,"correct":5,"perfects":0,"goodRuns":1,"bestCombo":4}},"badges":{"first-steps":1766990000000},"review":{"coffee/taste/s2":{"box":1,"dueDay":"2025-12-30","lastDay":"2025-12-29","misses":1}},"totals":{"correct":5,"perfects":0,"bestCombo":4,"reviews":0,"questDays":0,"comebacks":0},"settings":{"dailyGoal":20,"sound":true,"haptics":false},"missions":{"coffee/taste":{"doneAt":1766990500000}},"countedRuns":["run-a"]}}'
  const upgraded = fromView({ look: {}, ...JSON.parse(OLD).progress, bookmarks: {} })

  it('load and import completely', () => {
    data.set(PROGRESS_KEY, OLD)
    expect(open().load()).toEqual({ progress: upgraded, status: 'migrated', corruptKey: null })
    expect(open().parseImport(OLD)).toEqual({ ok: true, progress: upgraded })
  })
})

it('keeps the valid bookmarks, also of lessons that are gone', () => {
  const good = { module: 'gone', lesson: 'away', step: null, question: 'x'.repeat(300), createdAt: 1 }
  const bookmarks = {
    aaaaa: good, bbbbb: { ...good, step: 's1' }, 'too-long': good, ccccc: { ...good, question: 'x'.repeat(301) },
    ddddd: { ...good, lesson: 'not a key' }, eeeee: { ...good, step: '' }, fffff: { ...good, createdAt: 'now' }, ggggg: null,
  }
  expect(salvageProgress({ ...SAMPLE, bookmarks })).toEqual({ ...SAMPLE, bookmarks: { aaaaa: bookmarks.aaaaa, bbbbb: bookmarks.bbbbb } })
})

it('keeps the valid missions, whether or not they still exist', () => {
  const missions = { 'gone/lesson': { doneAt: 5 }, 'a/b': { doneAt: null }, 'a/c': { doneAt: 'yes' }, 'a/d': {}, a: { doneAt: 1 } }
  expect(salvageProgress({ ...SAMPLE, missions }).missions).toEqual({ 'gone/lesson': { doneAt: 5 }, 'a/b': { doneAt: null } })
  const repository = open()
  expect(repository.parseImport(repository.exportText(SAMPLE))).toEqual({ ok: true, progress: SAMPLE })
})

it('keeps the valid ids of counted runs', () => {
  const ids = ['a', 5, '', null, 'x'.repeat(101), 'y'.repeat(100)]
  expect(salvageProgress({ ...SAMPLE, countedRuns: ids })).toEqual({ ...SAMPLE, countedRuns: ['a', 'y'.repeat(100)] })
  expect(salvageProgress({ ...SAMPLE, countedRuns: 'a' })).toEqual({ ...SAMPLE, countedRuns: [] })
  data.set(PROGRESS_KEY, envelope({ progress: { ...SAMPLE, countedRuns: ids } }))
  expect(open().load().status).toBe('recovered')
})
