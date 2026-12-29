import { execFile } from 'node:child_process'
import { join } from 'node:path'
import { REPO_ROOT } from '../../scripts/lib/read-content.ts'

/** For tests that start Node. Starting it can take seconds while the PC is busy. */
export const SPAWN_TIMEOUT_MS = 60_000

/** Runs a script of this repo. Does not block, so several can run at the same time. */
export function runScript(
  script: string,
  args: readonly string[] = [],
  env: Record<string, string> = {},
): Promise<{ status: number; output: string }> {
  return new Promise((resolve, reject) => {
    execFile(
      process.execPath,
      [join(REPO_ROOT, script), ...args],
      { env: { ...process.env, ...env } },
      (error, stdout, stderr) => {
        if (error && typeof error.code !== 'number') reject(error)
        else resolve({ status: error ? Number(error.code) : 0, output: stdout + stderr })
      },
    )
  })
}
