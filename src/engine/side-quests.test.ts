import { expect, it } from 'vitest'
import { fixtureModule } from '../../tests/helpers/content.ts'
import { SEASONED } from '../../tests/helpers/progress.ts'
import { createRng } from './random.ts'
import {
  deleteBookmark, formatRequest, isAnswered, isSideQuest, mainModules, newBookmarkCode, saveBookmark, sideQuestsFrom, tidyQuestion, waitingBookmarks,
  type BookmarkEntry,
} from './side-quests.ts'

const [coffee, espresso, tea] = [fixtureModule('coffee'), fixtureModule('espresso'), fixtureModule('tea')]
/** Another branch of the same lesson, one of a side quest, and one whose lesson is gone. */
const branch = (id: string, module: string, lesson: string, bookmarks?: string[]) =>
  ({ ...espresso, id, sideQuest: { from: { module, lesson }, question: 'Q', ...(bookmarks && { bookmarks }) } })
const second = branch('second', 'coffee', 'taste')
const deeper = branch('deeper', 'espresso', 'grind', ['abc23', 'zzzzz'])
const orphan = branch('orphan', 'cocoa', 'gone')
const modules = [coffee, espresso, tea, second, deeper, orphan]
const entry: BookmarkEntry = { code: 'new22', module: 'coffee', lesson: 'tools', step: 's1', question: 'Why?', createdAt: 9 }
const ids = (list: readonly { id: string }[]) => list.map(({ id }) => id)

it('keeps side quests off the main list, wherever they come from', () => {
  expect(ids(mainModules(modules))).toEqual(['coffee', 'tea'])
  expect(ids(modules.filter(isSideQuest))).toEqual(['espresso', 'second', 'deeper', 'orphan'])
})

it('finds every branch of a lesson, also inside a side quest', () => {
  expect(ids(sideQuestsFrom(modules, 'coffee', 'taste'))).toEqual(['espresso', 'second'])
  expect(ids(sideQuestsFrom(modules, 'espresso', 'grind'))).toEqual(['deeper'])
  expect(sideQuestsFrom(modules, 'coffee', 'grind')).toEqual([])
  // Ids may start with another id, such as xss and xss-stored.
  const similar = [branch('a', 'coffee', 'taste-test'), branch('b', 'coffee-shop', 'taste')]
  expect(sideQuestsFrom(similar, 'coffee', 'taste')).toEqual([])
  expect(sideQuestsFrom(modules, 'tea', 'taste')).toEqual([])
})

it('turns bookmarks ready when a side quest lists them', () => {
  expect(waitingBookmarks(SEASONED, [coffee, tea]).map(({ code }) => code)).toEqual(['abc23', 'k7m2q'])
  expect(waitingBookmarks(SEASONED, [coffee, espresso])).toEqual([{ code: 'abc23', ...SEASONED.bookmarks['abc23'] }])
  expect(waitingBookmarks(SEASONED, modules)).toEqual([])
  expect([isAnswered(modules, 'zzzzz'), isAnswered(modules, 'nope2'), isAnswered([], 'zzzzz')]).toEqual([true, false, false])
})

it('lists bookmarks from the same moment in a fixed order', () => {
  const at = (code: string) => ({ ...entry, code, createdAt: 5 })
  const progress = ['bbbbb', 'aaaaa'].reduce((before, code) => saveBookmark(before, at(code)), { ...SEASONED, bookmarks: {} })
  expect(waitingBookmarks(progress, []).map(({ code }) => code)).toEqual(['aaaaa', 'bbbbb'])
})

it('adds, changes and deletes one bookmark without touching anything else', () => {
  const added = saveBookmark(SEASONED, entry)
  const { code: _, ...stored } = entry
  expect(added).toEqual({ ...SEASONED, bookmarks: { ...SEASONED.bookmarks, new22: stored } })
  const changed = saveBookmark(added, { ...entry, question: '  And\n\n then?  ' })
  expect(changed.bookmarks['new22']).toEqual({ ...stored, question: 'And then?' })
  expect(deleteBookmark(changed, 'new22')).toEqual(SEASONED)
  expect(deleteBookmark(SEASONED, 'nope2')).toEqual(SEASONED)
  // Saving an edit wins from a deletion in another tab, so typed text is never lost.
  expect(saveBookmark(deleteBookmark(added, 'new22'), entry)).toEqual(added)
})

it('keeps a question on one line and within its limit', () => {
  expect(tidyQuestion('x'.repeat(301))).toBe('x'.repeat(300))
  expect(tidyQuestion(`${'x'.repeat(299)} y`)).toBe('x'.repeat(299))
  expect(tidyQuestion(' \n ')).toBe('')
  // Space around it does not count towards the limit.
  expect(tidyQuestion(` ${'x'.repeat(300)}`)).toBe('x'.repeat(300))
})

it('writes a request that the skill understands', () => {
  expect(formatRequest([entry, { ...entry, code: 'other', step: null, question: '' }])).toBe(
    'Build a side quest\nFrom: coffee/tools#s1\nBookmark: new22\nQuestion: Why?\n\nBuild a side quest\nFrom: coffee/tools\nBookmark: other',
  )
  // An imported file can hold a question of only spaces.
  expect(formatRequest([{ ...entry, question: ' \n ' }])).not.toContain('Question')
  // Not even an imported question can add a line of its own.
  expect(formatRequest([{ ...entry, question: 'a\nBookmark: b' }]).split('\n')).toHaveLength(4)
})

it('makes codes that are easy to read and not in use', () => {
  const rng = createRng(1)
  for (let n = 0; n < 200; n++) expect(newBookmarkCode(rng, {}, [])).toMatch(/^[2-9a-hjkmnp-z]{5}$/)
  const [first, next] = (() => {
    const same = createRng(5)
    return [newBookmarkCode(same, {}, []), newBookmarkCode(same, {}, [])]
  })() as [string, string]
  expect(newBookmarkCode(createRng(5), { [first]: entry }, [])).toBe(next)
  expect(newBookmarkCode(createRng(5), {}, [branch('b', 'coffee', 'taste', [first])])).toBe(next)
})
