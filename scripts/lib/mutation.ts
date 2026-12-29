/** The parts of the mutation runner that do not touch the disk. */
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

export type MutationStatus = 'killed' | 'timeout' | 'survived' | 'invalid' | 'error'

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
    failed: { name: string; timedOut: boolean }[]
    failedFiles: number
  } | null
  output: string
}

/** Vitest reports a slow test as a failure, with this text. */
export function isTimeoutMessage(message: string): boolean {
  return /\b(?:Test|Hook) timed out in \d+ms/.test(message)
}

/** 'timeout' says nothing about the mutation yet: a busy PC looks the same as an endless loop. */
export function judge(run: TestRun): Pick<MutationResult, 'status' | 'detail'> {
  if (run.timedOut) return { status: 'timeout', detail: 'the test run did not finish in time' }
  if (!run.report) {
    return { status: 'error', detail: `the tests could not run: ${run.output.trim().slice(-500)}` }
  }
  const { total, failed, failedFiles } = run.report
  const wrong = failed.find((test) => !test.timedOut)
  if (wrong) return { status: 'killed', detail: wrong.name }
  // Without a failed test in it, a failed file is one that did not load.
  if (failedFiles > failed.length) return { status: 'killed', detail: 'a test file failed to load' }
  if (failed[0]) {
    return { status: 'timeout', detail: `only failed by running out of time: ${failed[0].name}` }
  }
  if (total === 0) return { status: 'survived', detail: 'no test imports this file' }
  if (run.exitCode !== 0) {
    return { status: 'killed', detail: 'the test run failed with an unhandled error' }
  }
  return { status: 'survived', detail: `${total} related tests still pass` }
}

export function summarise(results: readonly MutationResult[]): Record<MutationStatus, number> {
  const counts = { killed: 0, timeout: 0, survived: 0, invalid: 0, error: 0 }
  for (const result of results) counts[result.status]++
  return counts
}
