/**
 * npm run mutate -- <mutations.json> [--out results.json] [--concurrency n]
 *
 * The input is [{ id, file, find, replace, rationale }]. Each change is made in a copy of the repo,
 * the tests that import the changed file are run, and the result is one of:
 *
 *   killed    a test failed, so the change was noticed. Also when a test file no longer loads, but only
 *             if that happens again alone and the unchanged code does load
 *   timeout   the tests never finished, not even alone and with a long limit: probably an endless
 *             loop, which counts as noticed
 *   survived  all tests passed: add a test, or show that the change makes no difference
 *   invalid   "find" is missing or not unique, or the changed code does not compile
 *   unclear   no test failed, but the run did, twice: a crash, or a PC without memory. Says nothing
 *             about the tests
 *
 * Tests that ran out of time or memory prove nothing on a busy PC. Those mutations are tried again at
 * the end, one at a time, with one worker and a longer limit, and only then judged.
 *
 * Copies live in .mutants/ (ignored by git), where Node still finds the repo's node_modules. The
 * working tree is never written to, so an interrupted run cannot leave a mutation behind. Results
 * are saved after every mutation, and leftovers of dead runs are removed at the next start.
 *
 * Exits with 1 when anything survived, was invalid or stayed unclear.
 */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { z } from 'zod'
import {
  applyMutation,
  judge,
  judgeCompile,
  judgeLoadFailure,
  mutableFile,
  mutationFileSchema,
  parseReport,
  summarise,
  type CompileResult,
  type Judgement,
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

interface Patience {
  runMs: number
  /** The limit for one test. Leave it out for Vitest's own. */
  testMs?: number
  /** One thing after the other, for a PC with little memory left. */
  isAlone?: boolean
}

async function runTests(copy: string, files: string[], { runMs, testMs, isAlone = false }: Patience): Promise<TestRun> {
  const reportPath = join(copy, 'mutation-report.json')
  rmSync(reportPath, { force: true })
  const args = [VITEST, 'related', ...files, '--run', '--bail=1', `--maxWorkers=${isAlone ? 1 : 2}`, '--passWithNoTests', '--reporter=json', `--outputFile=${reportPath}`]
  if (testMs !== undefined) args.push(`--testTimeout=${testMs}`)
  const result = await run(args, copy, runMs)
  return { ...result, report: result.timedOut || !existsSync(reportPath) ? null : parseReport(readFileSync(reportPath, 'utf8')) }
}

/** Unused names are fine: removing a use is a fair mutation. */
async function compile(copy: string, isAlone = false): Promise<CompileResult> {
  const relaxed = ['--noUnusedLocals', 'false', '--noUnusedParameters', 'false', '--allowUnreachableCode', 'true']
  const check = async (project: string) => judgeCompile(await run([TSC, '--noEmit', '-p', project, ...relaxed], copy, 120_000))
  const projects = ['tsconfig.json', 'tsconfig.node.json', 'tsconfig.sw.json']
  const results: CompileResult[] = []
  if (isAlone) for (const project of projects) results.push(await check(project))
  else results.push(...(await Promise.all(projects.map(check))))
  return results.find(({ status }) => status === 'broken') ?? results.find(({ status }) => status === 'unclear') ?? { status: 'ok' }
}

async function testMutation(copy: string, mutation: Mutation, patience: Patience): Promise<MutationResult> {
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
  const test = async () => judge(await runTests(copy, [file], patience))
  let compiled: CompileResult
  let verdict: Judgement
  try {
    writeFileSync(path, applied.code)
    if (patience.isAlone) {
      compiled = await compile(copy, true)
      verdict = await test()
    } else {
      ;[compiled, verdict] = await Promise.all([compile(copy), test()])
    }
  } finally {
    writeFileSync(path, original)
  }
  if (compiled.status === 'broken') return { ...base, status: 'invalid', detail: `does not compile: ${compiled.detail}` }
  if (compiled.status === 'unclear') return { ...base, status: 'unclear', detail: compiled.detail }
  if (patience.isAlone && verdict.isLoadFailure) verdict = judgeLoadFailure(verdict, await test())
  return { ...base, status: verdict.status, detail: verdict.detail }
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
    const [compiled, baseline] = await Promise.all([compile(snapshot), runTests(snapshot, files, { runMs: 300_000, testMs: PATIENT_TEST_MS })])
    if (compiled.status !== 'ok') {
      console.error(`The code does not compile before any mutation: ${compiled.detail}`)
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
  const undecided: Mutation[] = []
  await Promise.all(
    Array.from({ length: workers }, async (_, index) => {
      const copy = join(RUN, `worker-${index}`)
      cpSync(snapshot, copy, { recursive: true })
      for (let mutation = queue.shift(); mutation; mutation = queue.shift()) {
        const result = await testMutation(copy, mutation, { runMs: timeoutMs })
        if (result.status === 'timeout' || result.status === 'unclear') undecided.push(mutation)
        else report(result)
      }
    }),
  )
  const quietCopy = join(RUN, 'worker-0')
  for (const mutation of undecided) {
    const result = await testMutation(quietCopy, mutation, { runMs: Math.max(PATIENT_RUN_MS, timeoutMs), testMs: PATIENT_TEST_MS, isAlone: true })
    report({ ...result, detail: `${result.detail} (second try, alone)` })
  }
  const counts = summarise(results)
  console.log(`\n${counts.killed} killed, ${counts.timeout} timed out twice, ${counts.survived} survived, ${counts.invalid} invalid, ${counts.unclear} unclear. Details: ${outPath}`)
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
