/** The parts of the mutation runner that do not touch the disk. */
import { stripVTControlCharacters } from 'node:util'
import { z } from 'zod'

export const mutationSchema = z.strictObject({
  id: z.string().min(1),
  /** Path from the repo root. */
  file: z.string().min(1),
  find: z.string().min(1),
  replace: z.string(),
  rationale: z.string().optional(),
})

export type Mutation = z.infer<typeof mutationSchema>

export const mutationFileSchema = z
  .array(mutationSchema)
  .min(1)
  .superRefine((mutations, context) => {
    const seen = new Set<string>()
    mutations.forEach(({ id }, index) => {
      if (seen.has(id)) {
        context.addIssue({ code: 'custom', path: [index, 'id'], message: `the id "${id}" is repeated` })
      }
      seen.add(id)
    })
  })

export type MutationStatus = 'killed' | 'timeout' | 'survived' | 'invalid' | 'unclear'

export interface MutationResult {
  id: string
  file: string
  status: MutationStatus
  detail: string
  rationale?: string
}

/** Only source code may be mutated, and only inside the repo. Returns a clean path or null. */
export function mutableFile(file: string): string | null {
  const parts = file.replaceAll('\\', '/').replace(/^\.\//, '').split('/')
  if (parts.some((part) => part === '..' || part === '.' || part === '')) return null
  if (parts[0] !== 'src' && parts[0] !== 'scripts') return null
  const name = parts.at(-1) ?? ''
  if (!/\.tsx?$/.test(name) || /\.(?:test|d)\.tsx?$/.test(name)) return null
  return parts.join('/')
}

export type Applied = { ok: true; code: string } | { ok: false; reason: string }

export function applyMutation(source: string, find: string, replace: string): Applied {
  const first = source.indexOf(find)
  if (first === -1) return { ok: false, reason: 'the "find" text is not in the file' }
  if (source.indexOf(find, first + 1) !== -1) {
    return {
      ok: false,
      reason: 'the "find" text appears more than once, include more of the surrounding code',
    }
  }
  if (find === replace) return { ok: false, reason: '"find" and "replace" are the same' }
  return { ok: true, code: source.slice(0, first) + replace + source.slice(first + find.length) }
}

export interface TestRun {
  exitCode: number | null
  timedOut: boolean
  /** From Vitest's JSON report. Null when there was no readable report. */
  report: {
    total: number
    failed: { name: string; message: string }[]
    /** Files that failed without a failed test in them, mostly because they did not load. */
    notLoaded: { message: string }[]
  } | null
  output: string
}

/** Vitest reports a slow test as a failure, with this text. */
export function isTimeoutMessage(message: string): boolean {
  return /\b(?:Test|Hook) timed out in \d+ms/.test(message)
}

/** The PC had no memory or time left for the tests, so this is not about the code. An assertion that only quotes such words is a normal failure. */
export function isStarved(message: string): boolean {
  return !/^AssertionError\b/.test(message) && /out of memory|memory limit|allocation failed|\bENOMEM\b|worker (?:exited|terminated|crashed)|failed to start .*worker|waiting for worker/i.test(message)
}

const reportSchema = z.object({
  numTotalTests: z.number(),
  testResults: z.array(
    z.object({
      status: z.string(),
      message: z.string().nullish(),
      assertionResults: z.array(z.object({ status: z.string(), fullName: z.string(), failureMessages: z.array(z.string()).nullish() })),
    }),
  ),
})

/** Reads Vitest's JSON report. Null when it is cut off or something else. */
export function parseReport(text: string): TestRun['report'] {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return null
  }
  const parsed = reportSchema.safeParse(json)
  if (!parsed.success) return null
  const files = parsed.data.testResults.map((file) => ({ ...file, failed: file.assertionResults.filter((test) => test.status === 'failed') }))
  return {
    total: parsed.data.numTotalTests,
    failed: files.flatMap((file) => file.failed.map((test) => ({ name: test.fullName, message: (test.failureMessages ?? []).join('\n') }))),
    notLoaded: files.filter((file) => file.status === 'failed' && file.failed.length === 0).map((file) => ({ message: file.message ?? '' })),
  }
}

export interface Judgement {
  status: Exclude<MutationStatus, 'invalid'>
  detail: string
  /** A test file or the configuration did not load. Only a run of the unchanged code can tell whether the mutation did that. */
  isLoadFailure?: true
}

const unclear = (detail: string): Judgement => ({ status: 'unclear', detail })
const firstLine = (message: string) => message.trim().split('\n')[0] ?? ''

/**
 * 'timeout' and 'unclear' say nothing about the mutation yet: a busy PC looks the same as an endless
 * loop, and one without memory the same as code that crashes. Only a test that failed is a kill.
 */
export function judge(run: TestRun): Judgement {
  if (run.timedOut) return { status: 'timeout', detail: 'the test run did not finish in time' }
  if (!run.report) {
    // vite.config.ts loads code of ours too. When that throws, there are no tests and no report.
    const startError = /Startup Error\W*\n\s*(\S.*)/.exec(stripVTControlCharacters(run.output))?.[1]
    if (startError && !isStarved(startError)) return { ...unclear(`the tests did not start: ${startError.trim()}`), isLoadFailure: true }
    return unclear(`the tests could not run: ${run.output.trim().slice(-500)}`)
  }
  const { total, failed, notLoaded } = run.report
  const wrong = failed.find(({ message }) => !isTimeoutMessage(message) && !isStarved(message))
  if (wrong) return { status: 'killed', detail: wrong.name }
  const starved = [...failed, ...notLoaded].find(({ message }) => isStarved(message))
  if (starved) return unclear(`the PC could not run the tests: ${firstLine(starved.message)}`)
  // Vitest has nothing to say about a file whose worker died. An error while loading always has a text.
  if (notLoaded.some(({ message }) => message.trim() === '')) return unclear('a test file stopped without an error, as in a crash')
  const broken = notLoaded.find(({ message }) => !isTimeoutMessage(message))
  if (broken) return { ...unclear(`a test file failed to load: ${firstLine(broken.message)}`), isLoadFailure: true }
  if (failed[0]) return { status: 'timeout', detail: `only failed by running out of time: ${failed[0].name}` }
  if (notLoaded[0]) return { status: 'timeout', detail: 'only failed by running out of time while preparing the tests' }
  if (run.exitCode !== 0) return unclear(`no test failed, but the test run did: ${run.output.trim().slice(-500)}`)
  if (total === 0) return { status: 'survived', detail: 'no test imports this file' }
  return { status: 'survived', detail: `${total} related tests still pass` }
}

/** After a run alone in which a test file did not load. `unchanged` is the same run without the mutation. */
export function judgeLoadFailure(mutated: Judgement, unchanged: Judgement): Judgement {
  return unchanged.status === 'survived'
    ? { status: 'killed', detail: `${mutated.detail} (it loads with the unchanged code)` }
    : unclear(`${mutated.detail} (but the unchanged code did not pass either: ${unchanged.detail})`)
}

export type CompileResult = { status: 'ok' } | { status: 'broken' | 'unclear'; detail: string }

/** Only an error from the compiler counts. It can also crash or run out of time. */
export function judgeCompile(run: Omit<TestRun, 'report'>): CompileResult {
  if (run.exitCode === 0 && !run.timedOut) return { status: 'ok' }
  const error = run.output.split('\n').find((line) => /\berror TS\d+:/.test(line))
  if (error && !run.timedOut) return { status: 'broken', detail: error.trim() }
  return { status: 'unclear', detail: `the compiler did not finish: ${run.timedOut ? 'out of time' : run.output.trim().slice(-500)}` }
}

export function summarise(results: readonly MutationResult[]): Record<MutationStatus, number> {
  const counts = { killed: 0, timeout: 0, survived: 0, invalid: 0, unclear: 0 }
  for (const result of results) counts[result.status]++
  return counts
}
