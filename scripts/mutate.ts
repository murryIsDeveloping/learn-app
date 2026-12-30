/**
 * npm run mutate -- <mutations.json> [--out results.json] [--concurrency n]
 *
 * The input is [{ id, file, find, replace, rationale }]. Each change is made in a copy of the repo,
 * the tests that import the changed file are run, and the result is one of:
 *
 *   killed    a test failed, so the change was noticed
 *   timeout   the tests never finished, not even alone and with a long limit: probably an endless
 *             loop, which counts as noticed
 *   survived  all tests passed: add a test, or show that the change makes no difference
 *   invalid   "find" is missing or not unique, or the changed code does not compile
 *   error     the tests could not be run
 *
 * Tests that only ran out of time prove nothing on a busy PC. Those mutations are tried again at the
 * end, one at a time and with a longer limit, and only then judged.
 *
 * Copies live in .mutants/ (ignored by git), where Node still finds the repo's node_modules. The
 * working tree is never written to, so an interrupted run cannot leave a mutation behind. Results
 * are saved after every mutation, and leftovers of dead runs are removed at the next start.
 *
 * Exits with 1 when anything survived, was invalid or could not run.
 */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { z } from 'zod'
import {
  applyMutation,
  isTimeoutMessage,
  judge,
  mutableFile,
  mutationFileSchema,
  summarise,
  type Mutation,
  type MutationResult,
  type TestRun,
} from './lib/mutation.ts'
import { REPO_ROOT } from './lib/read-content.ts'

const MUTANTS = join(REPO_ROOT, '.mutants')
const RUN = join(MUTANTS, `run-${process.pid}`)
const COPIED = ['src', 'scripts', 'tests', 'content', '.claude/skills', 'package.json', 'vite.config.ts', 'tsconfig.base.json', 'tsconfig.json', 'tsconfig.node.json', 'tsconfig.sw.json']
const VITEST = join(REPO_ROOT, 'node_modules', 'vitest', 'vitest.mjs')
const TSC = join(REPO_ROOT, 'node_modules', 'typescript', 'bin', 'tsc')
const MIN_TIMEOUT_MS = 20_000
/** For the baseline and for retries. */
const PATIENT_RUN_MS = 60_000
const PATIENT_TEST_MS = 30_000
const MAX_WORKERS = 6

const running = new Set<ChildProcess>()

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM'
  }
}

const remove = (path: string) =>
  rmSync(path, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })

function removeDeadRuns(): void {
  if (!existsSync(MUTANTS)) return
  for (const name of readdirSync(MUTANTS)) {
    const pid = Number(/^run-(\d+)$/.exec(name)?.[1])
    if (pid && !isAlive(pid)) remove(join(MUTANTS, name))
  }
}

function killTree(child: ChildProcess): void {
  if (child.pid === undefined) return
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'])
  } else {
    try {
      process.kill(-child.pid, 'SIGKILL')
    } catch {
      // It already ended.
    }
  }
}

function run(
  args: string[],
  cwd: string,
  timeoutMs: number,
): Promise<{ exitCode: number | null; timedOut: boolean; output: string }> {
  return new Promise((done) => {
    // Its own process group on POSIX, so killTree reaches Vitest's workers too.
    const child = spawn(process.execPath, args, { cwd, detached: process.platform !== 'win32' })
    running.add(child)
    let output = ''
    let timedOut = false
    child.stdout.on('data', (chunk) => (output += chunk))
    child.stderr.on('data', (chunk) => (output += chunk))
    const timer = setTimeout(() => {
      timedOut = true
      killTree(child)
    }, timeoutMs)
    const finish = (exitCode: number | null) => {
      clearTimeout(timer)
      running.delete(child)
      done({ exitCode, timedOut, output })
    }
    child.on('error', (error) => {
      output += error.message
      finish(null)
    })
    child.on('close', finish)
  })
}

const reportSchema = z.object({
  numTotalTests: z.number(),
  testResults: z.array(
    z.object({
      status: z.string(),
      assertionResults: z.array(z.object({ status: z.string(), fullName: z.string(), failureMessages: z.array(z.string()).nullish() })),
    }),
  ),
})

function readReport(path: string): TestRun['report'] {
  if (!existsSync(path)) return null
  const parsed = reportSchema.safeParse(JSON.parse(readFileSync(path, 'utf8')))
  if (!parsed.success) return null
  const tests = parsed.data.testResults.flatMap((file) => file.assertionResults)
  return {
    total: parsed.data.numTotalTests,
    failed: tests
      .filter((test) => test.status === 'failed')
      .map((test) => ({
        name: test.fullName,
        timedOut: (test.failureMessages ?? []).some(isTimeoutMessage),
      })),
    failedFiles: parsed.data.testResults.filter((file) => file.status === 'failed').length,
  }
}

/** `testMs` is the limit for one test. Leave it out for Vitest's own. */
async function runTests(copy: string, files: string[], timeoutMs: number, testMs?: number): Promise<TestRun> {
  const reportPath = join(copy, 'mutation-report.json')
  rmSync(reportPath, { force: true })
  const args = [VITEST, 'related', ...files, '--run', '--bail=1', '--maxWorkers=2', '--passWithNoTests', '--reporter=json', `--outputFile=${reportPath}`]
  if (testMs !== undefined) args.push(`--testTimeout=${testMs}`)
  const result = await run(args, copy, timeoutMs)
  return { ...result, report: result.timedOut ? null : readReport(reportPath) }
}

/** Null when the code compiles. Unused names are fine: removing a use is a fair mutation. */
async function compileError(copy: string): Promise<string | null> {
  const relaxed = ['--noUnusedLocals', 'false', '--noUnusedParameters', 'false', '--allowUnreachableCode', 'true']
  const results = await Promise.all(
    ['tsconfig.json', 'tsconfig.node.json', 'tsconfig.sw.json'].map((project) =>
      run([TSC, '--noEmit', '-p', project, ...relaxed], copy, 120_000),
    ),
  )
  const failed = results.find((result) => result.exitCode !== 0)
  return failed ? (failed.output.trim().split('\n')[0] ?? 'tsc failed') : null
}

async function testMutation(copy: string, mutation: Mutation, timeoutMs: number, testMs?: number): Promise<MutationResult> {
  const base = {
    id: mutation.id,
    file: mutation.file,
    ...(mutation.rationale === undefined ? {} : { rationale: mutation.rationale }),
  }
  const file = mutableFile(mutation.file)
  if (!file) {
    return { ...base, status: 'invalid', detail: 'only non-test .ts and .tsx files in src/ and scripts/ can be mutated' }
  }
  const path = join(copy, file)
  if (!existsSync(path)) return { ...base, status: 'invalid', detail: 'the file does not exist' }
  const original = readFileSync(path, 'utf8')
  const applied = applyMutation(original, mutation.find, mutation.replace)
  if (!applied.ok) return { ...base, status: 'invalid', detail: applied.reason }
  try {
    writeFileSync(path, applied.code)
    const [error, tests] = await Promise.all([compileError(copy), runTests(copy, [file], timeoutMs, testMs)])
    if (error) return { ...base, status: 'invalid', detail: `does not compile: ${error}` }
    return { ...base, ...judge(tests) }
  } finally {
    writeFileSync(path, original)
  }
}

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { out: { type: 'string' }, concurrency: { type: 'string' } },
  })
  const [input] = positionals
  if (!input) {
    console.error('Usage: npm run mutate -- <mutations.json> [--out results.json] [--concurrency n]')
    return 1
  }
  const parsed = mutationFileSchema.safeParse(JSON.parse(readFileSync(input, 'utf8')))
  if (!parsed.success) {
    console.error(`${input} is not a valid mutation list:\n${z.prettifyError(parsed.error)}`)
    return 1
  }
  const mutations = parsed.data
  const wanted = Number(values.concurrency) || Math.floor(availableParallelism() / 3)
  const workers = Math.max(1, Math.min(wanted, MAX_WORKERS, mutations.length))
  const outPath = resolve(values.out ?? join(MUTANTS, 'results.json'))

  removeDeadRuns()
  // One snapshot first, so that all copies are the same even while others edit the repo.
  const snapshot = join(RUN, 'snapshot')
  mkdirSync(snapshot, { recursive: true })
  for (const name of COPIED) {
    if (existsSync(join(REPO_ROOT, name))) {
      cpSync(join(REPO_ROOT, name), join(snapshot, name), { recursive: true })
    }
  }
  const files = [...new Set(mutations.map(({ file }) => mutableFile(file)))].filter(
    (file) => file !== null && existsSync(join(snapshot, file)),
  ) as string[]

  let timeoutMs = MIN_TIMEOUT_MS
  if (files.length > 0) {
    const started = performance.now()
    const [error, baseline] = await Promise.all([compileError(snapshot), runTests(snapshot, files, 300_000, PATIENT_TEST_MS)])
    if (error) {
      console.error(`The code does not compile before any mutation: ${error}`)
      return 1
    }
    const verdict = judge(baseline)
    if (verdict.status !== 'survived') {
      console.error(`The tests must pass before mutating: ${verdict.detail}`)
      return 1
    }
    // Mutants share the PC with others, so allow much more than one undisturbed run took.
    timeoutMs = Math.max(MIN_TIMEOUT_MS, (performance.now() - started) * 8)
  }

  const results: MutationResult[] = []
  const save = () => {
    const order = new Map(mutations.map(({ id }, index) => [id, index]))
    const sorted = results.toSorted((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
    const report = { complete: results.length === mutations.length, summary: summarise(results), results: sorted }
    writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`)
  }
  save()
  const report = (result: MutationResult) => {
    results.push(result)
    save()
    console.log(`${result.status.toUpperCase().padEnd(8)} ${result.id}  ${result.file}\n         ${result.detail}`)
  }
  const queue = [...mutations]
  const outOfTime: Mutation[] = []
  await Promise.all(
    Array.from({ length: workers }, async (_, index) => {
      const copy = join(RUN, `worker-${index}`)
      cpSync(snapshot, copy, { recursive: true })
      for (let mutation = queue.shift(); mutation; mutation = queue.shift()) {
        const result = await testMutation(copy, mutation, timeoutMs)
        if (result.status === 'timeout') outOfTime.push(mutation)
        else report(result)
      }
    }),
  )
  const quietCopy = join(RUN, 'worker-0')
  for (const mutation of outOfTime) {
    const patience = Math.max(PATIENT_RUN_MS, timeoutMs)
    const result = await testMutation(quietCopy, mutation, patience, PATIENT_TEST_MS)
    report({ ...result, detail: `${result.detail} (second try, alone)` })
  }
  const counts = summarise(results)
  console.log(`\n${counts.killed} killed, ${counts.timeout} timed out twice, ${counts.survived} survived, ${counts.invalid} invalid, ${counts.error} error(s). Details: ${outPath}`)
  return counts.killed + counts.timeout === results.length ? 0 : 1
}

function stop(): void {
  for (const child of running) killTree(child)
  try {
    remove(RUN)
  } catch {
    // The next run cleans up.
  }
  process.exit(130)
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)

try {
  process.exitCode = await main()
} finally {
  remove(RUN)
}
