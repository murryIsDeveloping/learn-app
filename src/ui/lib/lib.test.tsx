// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import type { Module } from '../../content/index.ts'
import { EMPTY_LESSON_RECORD, EMPTY_PROGRESS, type Progress } from '../../engine/index.ts'
import { findUnfinished, findUpNext } from './continue.ts'
import { tokenize } from './highlight.ts'
import { parsePrefs } from './prefs.ts'
import { parseRichText, toPlainText } from './rich-text.ts'
import { parseRoute, toHash, type Route } from './router.ts'
import { shortTitle } from './titles.ts'

describe('rich text', () => {
  it.each([
    ['2 * 3 * 4 and SELECT * FROM t', '2 * 3 * 4 and SELECT * FROM t'],
    ['`a * b` *yes* **no**', 'a * b yes no'],
    ['**bold with `**` inside**', 'bold with ** inside'],
    ['<b>not html</b>', '<b>not html</b>'],
    ['one\ntwo', 'one two'],
    ['*open', '*open'],
  ])('reads %j as %j', (source, plain) => expect(toPlainText(source)).toBe(plain))
  it('nests code in bold', () => {
    expect(parseRichText('a **b `c`**')).toEqual([
      { type: 'text', text: 'a ' },
      { type: 'bold', children: [{ type: 'text', text: 'b ' }, { type: 'code', text: 'c' }] },
    ])
  })
})

describe('routes', () => {
  it.each<Route>([
    { screen: 'home' }, { screen: 'module', moduleId: 'm' }, { screen: 'lesson', moduleId: 'm', lessonId: 'l' },
    { screen: 'lesson', moduleId: 'm', lessonId: 'l', resume: true }, { screen: 'review' }, { screen: 'review', resume: true }, { screen: 'showcase' }, { screen: 'missions' }, { screen: 'side-quests' }, { screen: 'profile' }, { screen: 'glossary' }, { screen: 'settings' },
  ])('round trip %j', (route) => expect(parseRoute(toHash(route))).toEqual(route))
  it.each<[string, Route]>([
    ['#/world/bonsai', { screen: 'home', worldId: 'bonsai' }],
    ['#/world/bonsai/review/continue', { screen: 'review', worldId: 'bonsai', resume: true }],
    ['#/world/bonsai/side-quests', { screen: 'side-quests', worldId: 'bonsai' }],
  ])('%s names a world', (hash, route) => {
    expect(parseRoute(hash)).toEqual(route)
    expect(toHash(route)).toBe(hash)
  })
  it.each(['#/world/bonsai/', '#/world/bonsai/nope', '#/world/bonsai/module'])('%s is the home of that world', (hash) => expect(parseRoute(hash)).toEqual({ screen: 'home', worldId: 'bonsai' }))
  it.each(['#/world', '#/world/', '', '#', '#/nope', '#/module', '#/play/m'])('%j goes home', (hash) => expect(parseRoute(hash)).toEqual({ screen: 'home' }))
})

describe('code colours', () => {
  const kinds = (line: string, language: string) => tokenize(line, language).filter((t) => t.kind !== 'plain').map((t) => `${t.kind}:${t.text}`)
  it('reads SQL quotes the way a database does', () => {
    expect(kinds("name='admin'' AND x='7'", 'sql')).toEqual(["string:'admin'' AND x='", 'number:7'])
    expect(kinds("name='admin' --' AND 1", 'sql')).toEqual(["string:'admin'", "comment:--' AND 1"])
  })
  it('leaves URLs, flags and colours alone', () => {
    expect(kinds('go https://x.example // note', 'js')).toEqual(['comment:// note'])
    expect(kinds('run --fast # note', 'bash')).toEqual(['comment:# note'])
  })
  it('never loses a character', () => {
    for (const line of ["a 'b", '"x" + 1 // y', '`t` /* c', '']) expect(tokenize(line, 'js').map((t) => t.text).join('')).toBe(line)
  })
})

describe('what to play next', () => {
  const module = (id: string) => ({ id, units: [{ id: 'u', lessons: ['one', 'two'], boss: 'boss' }] }) as unknown as Module
  const modules = [module('a'), module('b'), module('c')]
  const done = (keys: Record<string, number>): Progress => ({
    ...EMPTY_PROGRESS,
    lessons: Object.fromEntries(Object.entries(keys).map(([key, at]) => [key, { ...EMPTY_LESSON_RECORD, completions: 1, firstCompletedAt: at }])),
  })
  const pick = (progress: Progress, last: string | null) => {
    const next = findUpNext(modules, progress, last)
    return next && `${next.module.id}/${next.node.lessonId}`
  }
  it('prefers the module opened last, then the one played last, then the first', () => {
    expect(pick(EMPTY_PROGRESS, null)).toBe('a/one')
    expect(pick(done({ 'a/one': 1, 'b/one': 2 }), null)).toBe('b/two')
    expect(pick(done({ 'b/one': 2 }), 'c')).toBe('c/one')
    expect(pick(EMPTY_PROGRESS, 'gone')).toBe('a/one')
  })
  it('counts the boss and every unit as played', () => {
    const big = (id: string) => ({ id, units: [{ id: 'u', lessons: ['one'], boss: 'boss' }, { id: 'v', lessons: ['two'], boss: 'end' }] }) as unknown as Module
    const latest = (progress: Progress) => findUpNext([big('a'), big('b')], progress, null)?.module.id
    expect(latest(done({ 'a/one': 5, 'b/one': 1, 'b/boss': 9 }))).toBe('b')
    expect(latest(done({ 'a/one': 5, 'b/one': 1, 'b/boss': 2, 'b/two': 9 }))).toBe('b')
    // The latest lesson counts, not the first or the last in the list.
    expect(latest(done({ 'a/one': 5, 'b/one': 9, 'b/boss': 1 }))).toBe('b')
  })
  it('offers the latest unfinished lesson that can still be played', () => {
    const find = (keys: string[]) => findUnfinished(modules, EMPTY_PROGRESS, keys)
    expect(find(['gone/one', 'a/gone', 'a/two', 'b/one', 'c/one'])).toMatchObject({ module: { id: 'b' }, node: { lessonId: 'one' } })
    // The order is by when it was played, not by module.
    expect(find(['b/one', 'a/one'])).toMatchObject({ module: { id: 'b' } })
    expect(find(['a/boss'])).toBeNull()
    expect(find([])).toBeNull()
  })
  it('skips finished modules and ends with nothing', () => {
    const all = (id: string) => ({ [`${id}/one`]: 1, [`${id}/two`]: 1, [`${id}/boss`]: 1 })
    expect(pick(done(all('a')), 'a')).toBe('b/one')
    expect(pick(done({ ...all('a'), ...all('b'), ...all('c') }), 'a')).toBeNull()
  })
})

it('drops a repeated boss label', () => {
  expect(shortTitle('Boss: The Mimic')).toBe('The Mimic')
  expect(shortTitle('Boss: moving day')).toBe('Moving day')
  expect(shortTitle('Bossy boots')).toBe('Bossy boots')
})

it('survives broken preferences', () => {
  const defaults = parsePrefs(null)
  for (const text of ['{', '7', '{"theme":"pink","welcomed":"yes"}']) expect(parsePrefs(text)).toEqual(defaults)
  expect(parsePrefs('{"lastModules":{"a":"m","b":5},"lastModuleId":"m"}')).toEqual({ ...defaults, lastModules: { a: 'm' }, lastModuleId: 'm' })
  for (const lastModules of ['["m"]', '"m"', 'null']) expect(parsePrefs(`{"lastModules":${lastModules},"welcomed":true}`)).toEqual({ ...defaults, welcomed: true })
  for (const theme of ['dark', 'light']) expect(parsePrefs(JSON.stringify({ theme, welcomed: true }))).toMatchObject({ theme, welcomed: true })
})
