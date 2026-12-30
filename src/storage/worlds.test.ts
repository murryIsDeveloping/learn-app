/** Moving progress into worlds must never lose anything. This checks it with a save from the last version without them. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { EMPTY_PROGRESS, putWorld, worldView, type Progress } from '../engine/index.ts'
import { decode, encode, readSavedAt } from './envelope.ts'
import { BACKUP_KEY, BEFORE_WORLDS_KEY, CORRUPT_PREFIX, createProgressRepository, isFromBeforeWorlds, OLD_COPY_RETIRED_KEY, PROGRESS_KEY, REPLACED_KEY, type KeyValueStore } from './repository.ts'
import { salvageProgress } from './salvage.ts'

// Written by version 4 itself after weeks of simulated play with the real lessons. Never change this file.
const OLD_TEXT = readFileSync(join(import.meta.dirname, '../../tests/fixtures/saves/version-4.json'), 'utf8')
// The look is new, and nothing was chosen yet.
const OLD = { ...JSON.parse(OLD_TEXT).progress, look: {} }
const view = (progress: Progress) => worldView(progress, 'security')
const MIGRATED = (() => {
  const decoded = decode(OLD_TEXT)
  if (decoded.status !== 'ok') throw new Error(decoded.status)
  return decoded.progress
})()
/** The learner finishes something after the update. */
const played = (progress: Progress, gained = 10) => putWorld(progress, 'security', { ...view(progress), xp: view(progress).xp + gained })

const damage = (from: string, to: string, text = OLD_TEXT) => {
  expect(text.split(from).length, from).toBeGreaterThan(1)
  return text.replace(from, to)
}

let data: Map<string, string>
let writes: number
/** The app is closed, or storage is full, from this write on. */
let failFrom: number
let fullKeys: string[]
const store: KeyValueStore = {
  getItem: (key) => data.get(key) ?? null,
  setItem(key, value) {
    if (++writes >= failFrom || fullKeys.includes(key)) throw new Error('QuotaExceededError')
    data.set(key, value)
  },
}
const open = () => createProgressRepository(store, () => 5000)
beforeEach(() => {
  data = new Map([[PROGRESS_KEY, OLD_TEXT]])
  writes = 0
  failFrom = Infinity
  fullKeys = []
})

it('keeps only a text from before there were worlds as the old copy', () => {
  expect([null, 1, 4, 5, 6].filter(isFromBeforeWorlds)).toEqual([1, 4])
})

it('keeps what comes after an entry that is no use', () => {
  const lesson = { stars: 2, completions: 1, losses: 0, firstCompletedAt: 1 }
  const rescued = salvageProgress({ lessons: { 'a/one': lesson, 'NOT A KEY': lesson, 'a/two': { stars: 'x' }, 'a/three': lesson } })
  expect(rescued.lessons).toEqual({ 'a/one': lesson, 'a/three': lesson })
})

describe('a real save from version 4', () => {
  it('has something in every section, or this proves nothing', () => {
    for (const section of ['lessons', 'days', 'badges', 'review', 'missions', 'bookmarks', 'countedRuns']) {
      expect(Object.keys(OLD[section]).length, section).toBeGreaterThan(1)
    }
    expect(OLD.xp).toBeGreaterThan(100)
    expect(Object.keys(OLD.badges).some((id) => id.startsWith('streak-'))).toBe(true)
  })
  it('is the same to the learner in every value', () => {
    expect(view(MIGRATED)).toEqual(OLD)
    expect(Object.keys(MIGRATED.worlds)).toEqual(['security'])
    const shared = Object.keys(OLD.badges).filter((id) => id.startsWith('streak-'))
    expect(Object.keys(MIGRATED.badges)).toEqual(shared)
    expect(Object.keys(MIGRATED.worlds['security']!.badges)).toHaveLength(Object.keys(OLD.badges).length - shared.length)
  })
  it('gives the same when imported, and survives being exported again', () => {
    expect(open().parseImport(OLD_TEXT)).toEqual({ ok: true, progress: MIGRATED })
    expect(open().parseImport(open().exportText(MIGRATED))).toEqual({ ok: true, progress: MIGRATED })
  })
  it('is only overwritten by a save, and kept as it was', () => {
    const repository = open()
    expect(repository.load()).toEqual({ progress: MIGRATED, status: 'migrated', corruptKey: null })
    expect(data.get(PROGRESS_KEY)).toBe(OLD_TEXT)
    repository.save(played(MIGRATED))
    for (let start = 0; start < 3; start++) expect(open().load()).toMatchObject({ status: 'ok', progress: played(MIGRATED) })
    expect(data.get(BACKUP_KEY)).toBe(data.get(PROGRESS_KEY))
    expect(data.get(BEFORE_WORLDS_KEY)).toBe(OLD_TEXT)
  })
  it('loses nothing when the app closes at any moment', () => {
    for (let moment = 1; moment <= 8; moment++) {
      data = new Map([[PROGRESS_KEY, OLD_TEXT]])
      writes = 0
      failFrom = moment
      const repository = open()
      repository.load()
      const isSaved = repository.save(played(MIGRATED)).ok
      failFrom = Infinity
      expect(open().load().progress, `closed at write ${moment}`).toEqual(isSaved ? played(MIGRATED) : MIGRATED)
      open().load()
      if (data.get(PROGRESS_KEY) !== OLD_TEXT) expect(data.get(BEFORE_WORLDS_KEY), `closed at write ${moment}`).toBe(OLD_TEXT)
    }
  })
  it('stays when storage is full', () => {
    failFrom = 1
    const repository = open()
    expect(repository.load()).toMatchObject({ status: 'migrated', progress: MIGRATED })
    expect(repository.save(played(MIGRATED))).toEqual({ ok: false, reason: 'failed' })
    expect([...data]).toEqual([[PROGRESS_KEY, OLD_TEXT]])
  })
  it('is copied at the next start when there was no room at first', () => {
    fullKeys = [BEFORE_WORLDS_KEY]
    const repository = open()
    repository.load()
    expect(repository.save(played(MIGRATED))).toEqual({ ok: true })
    fullKeys = []
    expect(open().load().progress).toEqual(played(MIGRATED))
    expect(data.get(BEFORE_WORLDS_KEY)).toBe(OLD_TEXT)
  })
  it('is copied when only the backup was in the old format', () => {
    data = new Map([[PROGRESS_KEY, 'garbage'], [BACKUP_KEY, OLD_TEXT]])
    expect(open().load()).toMatchObject({ status: 'recovered', progress: MIGRATED })
    open().load()
    expect(data.get(BEFORE_WORLDS_KEY)).toBe(OLD_TEXT)
  })
  it('comes back when everything else is gone', () => {
    data = new Map([[BEFORE_WORLDS_KEY, OLD_TEXT]])
    expect(open().load()).toMatchObject({ status: 'recovered', progress: MIGRATED })
    data = new Map([[BEFORE_WORLDS_KEY, OLD_TEXT], [PROGRESS_KEY, 'garbage'], [BACKUP_KEY, 'garbage']])
    expect(open().load()).toMatchObject({ status: 'recovered', progress: MIGRATED })
  })
  it('is copied before the first save, and is the newest text in the old format', () => {
    // The backup is one start older.
    data.set(BACKUP_KEY, damage(`"xp":${OLD.xp},`, '"xp":3,'))
    open().load()
    expect(data.get(BEFORE_WORLDS_KEY)).toBe(OLD_TEXT)
  })
  it('is only used when the newer backup cannot be', () => {
    data = new Map([[PROGRESS_KEY, 'garbage'], [BACKUP_KEY, encode(played(MIGRATED), 1)], [BEFORE_WORLDS_KEY, OLD_TEXT]])
    expect(open().load().progress).toEqual(played(MIGRATED))
  })
  it('makes no such copy for a learner who starts now', () => {
    data.clear()
    open().load()
    open().save(played(EMPTY_PROGRESS))
    open().load()
    open().load()
    expect(data.has(BEFORE_WORLDS_KEY)).toBe(false)
  })
  it('is picked up again when the old app replaced the progress in between', () => {
    const repository = open()
    repository.load()
    repository.save(played(MIGRATED))
    // What an import does in version 4.
    data.set(REPLACED_KEY, data.get(PROGRESS_KEY)!)
    data.set(PROGRESS_KEY, OLD_TEXT)
    expect(open().load()).toMatchObject({ status: 'migrated', progress: MIGRATED })
  })
})

describe('an import or a reset', () => {
  const garble = (key: string) => data.set(key, 'garbage')
  const reset = (next: Progress = EMPTY_PROGRESS) => {
    const repository = open()
    repository.load()
    repository.save(played(MIGRATED))
    open().load()
    const last = open()
    last.load()
    return last.replace(next)
  }
  it('is not undone by damage before the next start', () => {
    reset()
    data.set(PROGRESS_KEY, damage('"xp":', '"xp":"x', encode(played(EMPTY_PROGRESS), 1)).replace(/"xp":"x\d+/, '"xp":"x"'))
    const { progress, status } = open().load()
    expect(status).toBe('recovered')
    expect(view(progress).xp).toBe(0)
    expect(progress.lessons).toEqual({})
    for (const damaged of [[PROGRESS_KEY], [PROGRESS_KEY, BACKUP_KEY]]) {
      reset()
      damaged.forEach(garble)
      expect(open().load().progress, damaged.join()).toEqual(EMPTY_PROGRESS)
    }
  })
  it('keeps every old copy for a rescue by hand', () => {
    reset()
    expect(data.get(BACKUP_KEY)).toBe(data.get(PROGRESS_KEY))
    expect(data.get(BEFORE_WORLDS_KEY)).toBe(OLD_TEXT)
    expect(decode(data.get(REPLACED_KEY)!)).toMatchObject({ status: 'ok', progress: played(MIGRATED) })
  })
  it('leaves no old backup when there is no room for a new one', () => {
    reset()
    data.set(BACKUP_KEY, OLD_TEXT)
    fullKeys = []
    const roomy = store.setItem
    const repository = createProgressRepository({ ...store, setItem: (key, value) => {
      if (key === BACKUP_KEY && value !== '') throw new Error('QuotaExceededError')
      roomy.call(store, key, value)
    } }, () => 5000)
    expect(repository.replace(EMPTY_PROGRESS)).toEqual({ ok: true })
    expect(data.get(BACKUP_KEY)).toBe('')
  })
  it('keeps the old copy in use when it did not happen', () => {
    open().load()
    fullKeys = [PROGRESS_KEY]
    expect(open().replace(EMPTY_PROGRESS)).toEqual({ ok: false, reason: 'failed' })
    fullKeys = []
    ;[PROGRESS_KEY, BACKUP_KEY].forEach(garble)
    expect(open().load().progress).toEqual(MIGRATED)
    data = new Map([[PROGRESS_KEY, OLD_TEXT]])
    fullKeys = [OLD_COPY_RETIRED_KEY]
    expect(open().replace(EMPTY_PROGRESS)).toEqual({ ok: false, reason: 'failed' })
    expect(data.get(PROGRESS_KEY)).toBe(OLD_TEXT)
  })
  it('counts the old copy again when progress in the old format is back', () => {
    reset()
    data.set(PROGRESS_KEY, OLD_TEXT)
    open().load()
    ;[PROGRESS_KEY, BACKUP_KEY].forEach(garble)
    expect(open().load().progress).toEqual(MIGRATED)
  })
})

describe('a damaged backup', () => {
  const newer = encode(played(MIGRATED), 1)
  it('is repaired before the old copy is used, which fills its gaps and is dated', () => {
    const oneBad = newer.replace(/"xp":\d+,"days"/, '"xp":"x","days"').replace(/"countedRuns":\[/, '"countedRuns":["newest",')
    data = new Map([[PROGRESS_KEY, 'garbage'], [BACKUP_KEY, oneBad], [BEFORE_WORLDS_KEY, OLD_TEXT]])
    const { progress, status, oldCopy } = open().load()
    expect(status).toBe('recovered')
    expect(view(progress).xp).toBe(OLD.xp)
    expect(progress.countedRuns).toContain('newest')
    expect(oldCopy).toEqual({ savedAt: JSON.parse(OLD_TEXT).savedAt })
  })
  it('helps without an old copy, and is no help without any content', () => {
    data = new Map([[PROGRESS_KEY, 'garbage'], [BACKUP_KEY, newer.replace(/"current":\d+/, '"current":"x"')]])
    const result = open().load()
    expect(result).toMatchObject({ status: 'recovered', progress: { lessons: MIGRATED.lessons } })
    expect(result.oldCopy).toBeUndefined()
    data = new Map([[PROGRESS_KEY, 'garbage'], [BACKUP_KEY, JSON.stringify({ app: 'learn-app', version: 5, progress: 7 })]])
    expect(open().load()).toMatchObject({ status: 'lost', progress: EMPTY_PROGRESS })
  })
})

it('does not split what has worlds, whatever version it claims', () => {
  for (const version of [1, 4]) {
    const text = encode(played(MIGRATED), 1).replace('"version":5', `"version":${version}`)
    expect(decode(text).status).toBe('damaged')
    data = new Map([[PROGRESS_KEY, text]])
    expect(open().load()).toMatchObject({ status: 'recovered', progress: played(MIGRATED) })
  }
})

it('reads when a text was saved', () => {
  expect(['{"savedAt":5}', '{"savedAt":"5"}', '{"savedAt":1e300}', 'null', '{'].map(readSavedAt)).toEqual([5, null, null, null, null])
})

it('is not confused by a world with the name of something every object has', () => {
  expect(worldView(EMPTY_PROGRESS, 'constructor').xp).toBe(0)
  expect(salvageProgress({ worlds: JSON.parse('{"constructor":{"xp":4}}') }).worlds).toMatchObject({ constructor: { xp: 4, days: {} } })
})

describe('salvage', () => {
  const load = (text: string, backup?: string) => {
    data = new Map([[PROGRESS_KEY, text], ...(backup ? [[BACKUP_KEY, backup] as const] : [])])
    const result = open().load()
    expect(result.corruptKey && data.get(result.corruptKey)).toBe(text)
    expect(result.corruptKey).toContain(CORRUPT_PREFIX)
    expect(decode(encode(result.progress, 1)).status).toBe('ok')
    return result.progress
  }

  it('costs an old save only what is damaged', () => {
    expect(view(load(damage(`"xp":${OLD.xp},`, '"xp":"lots",')))).toEqual({ ...OLD, xp: 0 })
    expect(view(load(damage(`"totals":{"correct":${OLD.totals.correct},`, '"totals":{"correct":-1,'))).totals).toEqual({ ...OLD.totals, correct: 0 })
  })
  it('reads an old save whose version number is what broke', () => {
    expect(view(load(damage('"version":4', '"version":"?"')))).toEqual(OLD)
  })
  it('asks the backup for badges that are damaged before the move', () => {
    const broken = damage('"badges":{', '"badges":null,"was":{')
    expect(decode(broken).status).toBe('damaged')
    expect(load(broken, OLD_TEXT)).toEqual(MIGRATED)
  })
  it('does not take progress with worlds for an old save', () => {
    expect(salvageProgress({ ...MIGRATED, xp: 5 })).toEqual(MIGRATED)
  })
  it('never lets one world cost another', () => {
    const garden = { ...MIGRATED.worlds['security']!, xp: 33 }
    const two = { ...MIGRATED, worlds: { ...MIGRATED.worlds, garden } }
    for (const broken of [null, 5, [], { xp: 'lots' }]) {
      const worlds = load(encode({ ...two, worlds: { ...two.worlds, security: broken as never } }, 1)).worlds
      expect(worlds['garden']).toEqual(garden)
      expect(worlds['security']).toMatchObject({ xp: 0, badges: {} })
    }
    expect(load(encode({ ...two, worlds: { ...two.worlds, 'Not An Id': garden } }, 1))).toEqual(two)
  })
  it('takes damaged values from the backup, and keeps what is good and newer', () => {
    const backup = encode(MIGRATED, 1)
    const newer = encode(played(MIGRATED, 25), 2)
    const xp = view(MIGRATED).xp
    expect(load(damage(`"xp":${xp + 25},`, '"xp":null,', newer), backup)).toEqual(MIGRATED)
    expect(load(damage('"worlds":{"security":{', '"worlds":{"securit?":{', newer), backup)).toEqual(MIGRATED)
    expect(load(damage('"current":', '"was":', newer), backup)).toEqual(played(MIGRATED, 25))
  })
  it('keeps every choice for the look that has the right form, known or not', () => {
    const world = MIGRATED.worlds['security']!
    const withLook = (look: object): Progress => ({ ...MIGRATED, worlds: { security: { ...world, look: look as Record<string, string> } } })
    const good = { pot: 'cobalt', from2030: 'something new' }
    expect(decode(encode(withLook(good), 1))).toMatchObject({ status: 'ok', progress: withLook(good) })
    for (const bad of [{ moss: true }, { 'Bad name': 'x' }, { stand: 'x'.repeat(51) }]) {
      expect(load(encode(withLook({ ...good, ...bad }), 1))).toEqual(withLook(good))
    }
    expect(load(encode(withLook({ ...good, pot: 5 }), 1), encode(withLook({ pot: 'clay' }), 1))).toEqual(withLook({ ...good, pot: 'clay' }))
  })
  it('does not bring back what was deleted, only what is damaged', () => {
    const [first, second] = Object.keys(MIGRATED.bookmarks) as [string, string]
    const raw = { ...MIGRATED, bookmarks: { [second]: { module: 5 } }, lessons: 'gone', countedRuns: null }
    const saved = salvageProgress(raw, MIGRATED)
    expect(saved).toEqual({ ...MIGRATED, bookmarks: { [second]: MIGRATED.bookmarks[second] } })
    expect(saved.bookmarks).not.toHaveProperty(first)
    // An id that also exists on every object must not come from there.
    expect(salvageProgress({ ...MIGRATED, badges: { constructor: 'x' } }, MIGRATED).badges).toEqual({})
  })
  it('knows an old shape by any of its sections', () => {
    expect(salvageProgress({ xp: 7 }).worlds['security']?.xp).toBe(7)
    expect(salvageProgress({ days: OLD.days }).worlds['security']?.days).toEqual(OLD.days)
    expect(salvageProgress({ totals: OLD.totals }).worlds['security']?.totals).toEqual(OLD.totals)
  })
})
