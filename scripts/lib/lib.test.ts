import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { fixtureFiles } from '../../tests/helpers/content.ts'
import { runScript, SPAWN_TIMEOUT_MS } from '../../tests/helpers/run-script.ts'
import { formatFindings } from '../validate-content.ts'
import { normaliseBase } from './base-path.ts'
import { buildPolicy, inlineScriptHashes } from './csp-plugin.ts'
import { buildIndex, renderIndex, renderLessons } from './content-plugin.ts'
import { applyMutation, isStarved, isTimeoutMessage, judge, judgeCompile, judgeLoadFailure, mutableFile, mutationFileSchema, parseReport, summarise, type TestRun } from './mutation.ts'
import { readContent, readWorlds } from './read-content.ts'

it('normalises the base path', () => {
  expect([undefined, '', '/', 'repo', '/repo', '/repo/', 'a/b'].map(normaliseBase)).toEqual(['/', '/', '/', '/repo/', '/repo/', '/repo/', '/a/b/'])
})

describe('the Content-Security-Policy', () => {
  it('allows exactly the inline scripts that are in the page', () => {
    // The hash of alert(1) from an independent tool: printf 'alert(1)' | openssl dgst -sha256 -binary | base64
    const hash = "'sha256-bhHHL3z2vDgxUt0W3dWQOrprscmda2Y5pLsLg4GF+pI='"
    expect(inlineScriptHashes('<script>alert(1)</script>')).toEqual([hash])
    expect(inlineScriptHashes('<script type="module" src="/a.js"></script><SCRIPT id="x">alert(1)</SCRIPT >')).toEqual([hash])
    expect(inlineScriptHashes('<script>a\r\nb</script>')).toEqual(inlineScriptHashes('<script>a\nb</script>'))
    expect(buildPolicy('<script>alert(1)</script>')).toContain(`script-src 'self' ${hash};`)
  })
  it('has no unsafe or outside sources', () => {
    const policy = buildPolicy('<script src="/a.js"></script>')
    expect(policy).toMatch(/^default-src 'none'; script-src 'self'; style-src 'self'; /)
    expect(policy).toContain("; media-src 'self' blob:; ")
    // A blob is only allowed as sound: it is what the learner just recorded.
    expect(policy.replace("media-src 'self' blob:", '')).not.toMatch(/unsafe|https?:|data:|blob:|\*/)
  })
})

describe('readContent', () => {
  it('finds modules and lessons', () => {
    const files = fixtureFiles()
    expect(files.map((module) => module.folder)).toEqual(['coffee', 'espresso', 'tea'])
    expect(files[2]).toMatchObject({ path: 'tests/fixtures/content/tea', module: { name: 'module' }, unexpected: [] })
    expect(files[2]?.lessons.map((file) => file.name)).toEqual(['leaves-boss', 'steeping'])
  })
  it('is empty for a folder that does not exist', () => {
    expect(readContent(join(import.meta.dirname, 'nope'))).toEqual([])
  })
})

it('npm run validate checks all, some or several modules and fails on unknown ids', { timeout: SPAWN_TIMEOUT_MS }, async () => {
  const validate = (...ids: string[]) =>
    runScript('scripts/validate-content.ts', ids, { LEARN_CONTENT_DIR: 'tests/fixtures/content' })
  const [all, one, both, unknown] = await Promise.all([
    validate(), validate('tea'), validate('tea', 'coffee'), validate('tea', 'cocoa'),
  ])
  expect(all).toEqual({ status: 0, output: 'PASSED: 3 module(s) (coffee [security, by default], espresso [security, by default], tea [security, by default]), 9 lesson file(s), 0 error(s), 0 warning(s)\n' })
  expect(one.output).toContain('1 module(s) (tea [security, by default]), 2 lesson file(s)')
  expect(both.output).toContain('2 module(s) (tea [security, by default], coffee [security, by default]), 7 lesson file(s)')
  expect(unknown).toEqual({ status: 1, output: 'FAILED: no such module: cocoa. Found: coffee, espresso, tea\n' })
})

describe('the content index', () => {
  it('has a lazy import per module', () => {
    const index = buildIndex(fixtureFiles())
    expect(index.skipped).toEqual([])
    expect(index.entries.map((entry) => entry.module.id)).toEqual(['coffee', 'espresso', 'tea'])
    expect(index.files.size).toBe(9)
    expect(index.files.get('coffee/taste')).toBe('tests/fixtures/content/coffee/lessons/taste.json')
    const code = renderIndex(index)
    expect(code).toContain('"coffee/taste": () => import("virtual:lessons/coffee").then((lessons) => ({ default: lessons.default["taste"] })),')
    expect(code).not.toContain('extracts flavour')
    const lessons = renderLessons(index.files, 'tea', '/repo')
    expect(lessons.split('\n').map((line) => line.replace(/"[^"]*\/repo/, '"/repo'))).toEqual([
      'import lesson0 from "/repo/tests/fixtures/content/tea/lessons/leaves-boss.json"',
      'import lesson1 from "/repo/tests/fixtures/content/tea/lessons/steeping.json"',
      'export default {', '  "leaves-boss": lesson0,', '  "steeping": lesson1,', '}',
    ])
    // A name that begins like another one.
    const alike = new Map([['tea/one', 'a.json'], ['tea-time/two', 'b.json']])
    expect(renderLessons(alike, 'tea-time', '/repo')).toMatch(/^import lesson0 from ".*b\.json"\nexport default \{\n {2}"two": lesson0,\n\}$/)
    expect(renderLessons(alike, 'tea', '/repo')).not.toContain('two')
  })
  it('carries the worlds, and does not build without a good one', () => {
    expect(renderIndex(buildIndex(fixtureFiles()))).toMatch(/export const worlds = \[.*"id":"security"/)
    const world = readWorlds().find(({ text }) => text.includes('"default"'))!
    expect(() => buildIndex(fixtureFiles(), [{ ...world, text: world.text.replace('lights', 'disco') }])).toThrow(/content\/worlds\/security\.json: scene .*npm run validate/)
    expect(() => buildIndex(fixtureFiles(), [])).toThrow('no world is the default')
  })
  it('leaves out a broken module and keeps the others', () => {
    const files = fixtureFiles()
    files[0]!.lessons[0]!.text = '{'
    const index = buildIndex(files)
    expect(index.skipped).toEqual(['coffee'])
    expect(index.entries.map((entry) => entry.module.id)).toEqual(['espresso', 'tea'])
    expect([...index.files.keys()]).toEqual(['espresso/grind', 'espresso/pressure-boss', 'tea/leaves-boss', 'tea/steeping'])
  })
  it('keeps side quests that point nowhere or in a circle', () => {
    const files = fixtureFiles()
    const point = (folder: string, module: string) => {
      const file = files.find((entry) => entry.folder === folder)!.module!
      file.text = JSON.stringify({ ...JSON.parse(file.text), sideQuest: { from: { module, lesson: 'gone' }, question: 'Q' } })
    }
    point('tea', 'espresso')
    point('espresso', 'tea')
    point('coffee', 'cocoa')
    expect(buildIndex(files)).toMatchObject({ entries: [{ module: { id: 'coffee' } }, { module: { id: 'espresso' } }, { module: { id: 'tea' } }], skipped: [] })
    files[0]!.module!.text = '{'
    expect(buildIndex(files).skipped).toEqual(['coffee'])
  })
  it('keeps a module whose prerequisite is missing', () => {
    expect(buildIndex(fixtureFiles().slice(1)).entries.map((entry) => entry.module.id)).toEqual(['espresso', 'tea'])
  })
})

it('prints findings by file, errors first', () => {
  const finding = { module: 'm', file: 'a.json', problem: 'is odd', fix: 'fix it' }
  expect(formatFindings([
    { ...finding, severity: 'warning' }, { ...finding, severity: 'error', step: 'step "s1" (choice)', field: 'prompt' },
  ])).toBe('a.json\n  ERROR step "s1" (choice) > prompt: is odd\n        Fix: fix it\n  WARNING is odd\n        Fix: fix it')
})

describe('mutations', () => {
  it('are applied once, literally', () => {
    expect(applyMutation('a + b', '+', '-')).toEqual({ ok: true, code: 'a - b' })
    expect(applyMutation('x', 'x', '$& $1')).toEqual({ ok: true, code: '$& $1' })
    expect(applyMutation('a + b', '*', '-')).toMatchObject({ ok: false, reason: expect.stringContaining('not in the file') })
    expect(applyMutation('a + b + c', '+', '-')).toMatchObject({ ok: false, reason: expect.stringContaining('more than once') })
    expect(applyMutation('aaa', 'aa', 'b').ok).toBe(false)
    expect(applyMutation('a', 'a', 'a').ok).toBe(false)
  })
  it('stay inside source folders', () => {
    expect(['src/a.ts', './src/b/c.tsx', 'scripts\\d.ts'].map(mutableFile)).toEqual(['src/a.ts', 'src/b/c.tsx', 'scripts/d.ts'])
    for (const file of ['../x.ts', 'src/../../x.ts', '/etc/x.ts', 'C:/x.ts', 'package.json', 'src/a.test.ts', 'src/a.d.ts', 'src/a.json', 'content/x.ts']) {
      expect(mutableFile(file)).toBeNull()
    }
  })
  it('need unique ids', () => {
    const mutation = { id: 'a', file: 'src/a.ts', find: 'x', replace: '' }
    expect(mutationFileSchema.safeParse([mutation]).success).toBe(true)
    expect(mutationFileSchema.safeParse([mutation, mutation]).success).toBe(false)
    expect(mutationFileSchema.safeParse([{ ...mutation, find: '' }]).success).toBe(false)
    expect(mutationFileSchema.safeParse([]).success).toBe(false)
  })
  describe('are judged from the test run', () => {
    const report = (changes: Partial<NonNullable<TestRun['report']>>) => ({ total: 5, failed: [], notLoaded: [], ...changes })
    const run = (changes: Partial<TestRun>): TestRun => ({ exitCode: 1, timedOut: false, output: '', report: report({}), ...changes })
    const wrong = { name: 'adds', message: 'AssertionError: expected 1 to be 2' }
    const thrown = { name: 'reads', message: 'TypeError: x is not a function' }
    const slow = { name: 'spawns', message: 'Error: Test timed out in 5000ms.' }
    const starved = { name: 'big', message: 'RangeError: Array buffer allocation failed' }
    const noLoad = { message: 'Error: bad table\n    at a.ts:1' }
    it('survived when nothing failed', () => {
      expect(judge(run({ exitCode: 0 })).status).toBe('survived')
      expect(judge(run({ exitCode: 0, report: report({ total: 0 }) }))).toEqual({ status: 'survived', detail: 'no test imports this file' })
    })
    it('killed only by a test that failed', () => {
      expect(judge(run({ report: report({ failed: [wrong] }) }))).toEqual({ status: 'killed', detail: 'adds' })
      expect(judge(run({ report: report({ failed: [thrown] }) }))).toEqual({ status: 'killed', detail: 'reads' })
      expect(judge(run({ report: report({ failed: [slow, starved, wrong], notLoaded: [noLoad] }) }))).toEqual({ status: 'killed', detail: 'adds' })
    })
    it('timeout, never killed, when only the clock ran out', () => {
      expect(judge(run({ report: report({ failed: [slow] }) }))).toEqual({ status: 'timeout', detail: 'only failed by running out of time: spawns' })
      expect(judge(run({ report: report({ notLoaded: [{ message: 'Error: Hook timed out in 10000ms.' }] }) })).status).toBe('timeout')
      expect(judge(run({ exitCode: null, timedOut: true, report: null })).status).toBe('timeout')
    })
    it('unclear when the run failed and no test did', () => {
      expect(judge(run({ report: null, output: 'boom' }))).toEqual({ status: 'unclear', detail: 'the tests could not run: boom' })
      expect(judge(run({ output: 'Worker exited' }))).toEqual({ status: 'unclear', detail: 'no test failed, but the test run did: Worker exited' })
      // A worker that crashed before it found a test. It used to be "no test imports this file".
      expect(judge(run({ report: report({ total: 0 }) })).status).toBe('unclear')
      expect(judge(run({ report: report({ failed: [starved, slow] }) }))).toEqual({ status: 'unclear', detail: 'the PC could not run the tests: RangeError: Array buffer allocation failed' })
    })
    it('unclear when a test file did not load, and then the unchanged code decides', () => {
      const mutated = judge(run({ report: report({ failed: [slow], notLoaded: [noLoad] }) }))
      expect(mutated).toEqual({ status: 'unclear', detail: 'a test file failed to load: Error: bad table', isLoadFailure: true })
      expect(judgeLoadFailure(mutated, judge(run({ exitCode: 0 })))).toEqual({ status: 'killed', detail: 'a test file failed to load: Error: bad table (it loads with the unchanged code)' })
      for (const unchanged of [run({ report: report({ notLoaded: [noLoad] }) }), run({ report: null }), run({ timedOut: true })]) {
        expect(judgeLoadFailure(mutated, judge(unchanged)).status).toBe('unclear')
      }
    })
    it('treats code that the configuration loads the same way', () => {
      const mutated = judge(run({ report: null, output: 'failed to load config\n\u001b[31m⎯⎯⎯ Startup Error ⎯⎯⎯⎯\u001b[39m\nError: bad table\n    at vite.config.ts:1' }))
      expect(mutated).toEqual({ status: 'unclear', detail: 'the tests did not start: Error: bad table', isLoadFailure: true })
      expect(judgeLoadFailure(mutated, judge(run({ exitCode: 0 }))).status).toBe('killed')
      expect(judge(run({ report: null, output: 'Startup Error\nError: spawn ENOMEM' })).isLoadFailure).toBeUndefined()
    })
    it('unclear for good when a file did not load for lack of memory, or its worker died', () => {
      const verdict = judge(run({ report: report({ notLoaded: [{ message: 'Error: spawn ENOMEM' }, noLoad] }) }))
      expect(verdict.status).toBe('unclear')
      expect(verdict.isLoadFailure).toBeUndefined()
      // This is what a worker that died looks like.
      expect(judge(run({ report: report({ notLoaded: [{ message: '' }] }) }))).toEqual({ status: 'unclear', detail: 'a test file stopped without an error, as in a crash' })
    })
  })
  it('read which tests failed and which files did not load', () => {
    const failed = (fullName: string) => ({ status: 'failed', fullName, failureMessages: ['Error: x'] })
    const passed = { status: 'passed', fullName: 'fine', failureMessages: [] }
    const text = JSON.stringify({
      numTotalTests: 4,
      testResults: [
        { status: 'failed', message: '', assertionResults: [failed('a'), failed('b'), passed] },
        { status: 'failed', message: 'Error: bad table', assertionResults: [] },
        { status: 'passed', message: '', assertionResults: [passed] },
      ],
    })
    expect(parseReport(text)).toEqual({ total: 4, failed: [{ name: 'a', message: 'Error: x' }, { name: 'b', message: 'Error: x' }], notLoaded: [{ message: 'Error: bad table' }] })
    // Cut off by a crash.
    expect(parseReport(text.slice(0, 50))).toBeNull()
    expect(parseReport('{}')).toBeNull()
  })
  it('are invalid only when the compiler says so', () => {
    const run = { exitCode: 2, timedOut: false, output: '' }
    expect(judgeCompile({ ...run, exitCode: 0 })).toEqual({ status: 'ok' })
    expect(judgeCompile({ ...run, output: "\nsrc/a.ts(1,2): error TS2322: Type 'x'.\n" })).toEqual({ status: 'broken', detail: "src/a.ts(1,2): error TS2322: Type 'x'." })
    expect(judgeCompile({ ...run, exitCode: 134, output: 'FATAL ERROR: JavaScript heap out of memory' }).status).toBe('unclear')
    expect(judgeCompile({ ...run, exitCode: null, timedOut: true }).status).toBe('unclear')
  })
  it('recognise a PC that cannot run the tests, but not a test about one', () => {
    for (const message of ['FATAL ERROR: JavaScript heap out of memory', 'Error: spawn ENOMEM', 'Error: Worker exited unexpectedly', 'Error: [vitest-pool]: Failed to start forks worker for test files C:/a.test.ts.', 'Worker terminated due to reaching memory limit: JS heap out of memory']) {
      expect(isStarved(message)).toBe(true)
    }
    expect(isStarved("AssertionError: expected 'out of memory' to be 'ok'")).toBe(false)
    expect(isStarved('Error: bad table')).toBe(false)
  })
  it('recognise a Vitest timeout by its message', () => {
    expect(isTimeoutMessage('Error: Test timed out in 5000ms.\nIf this is a long-running test...')).toBe(true)
    expect(isTimeoutMessage('Error: Hook timed out in 10000ms.')).toBe(true)
    expect(isTimeoutMessage("AssertionError: expected 'timed out' to be 'ok'")).toBe(false)
  })
  it('are counted', () => {
    const result = { id: 'a', file: 'f', detail: '' }
    expect(summarise([{ ...result, status: 'killed' }, { ...result, status: 'killed' }, { ...result, status: 'survived' }])).toEqual({ killed: 2, timeout: 0, survived: 1, invalid: 0, unclear: 0 })
  })
})
