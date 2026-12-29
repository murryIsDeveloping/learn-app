import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { REPO_ROOT } from '../scripts/lib/read-content.ts'

const SRC = join(REPO_ROOT, 'src')
const ALLOWED = 'content/zod.ts'

it("imports zod's code only through src/content/zod.ts, which keeps the security policy quiet", () => {
  const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
  expect(files).toContain(ALLOWED)
  const direct = files.filter((file) =>
    // `import type` is fine: it disappears from the build.
    /(?:^\s*(?:import|export)\s+(?!type\b)[^'"]*|\bimport\s*\(\s*)['"]zod(?:\/[^'"]*)?['"]/m.test(readFileSync(join(SRC, file), 'utf8')),
  )
  expect(direct).toEqual([ALLOWED])
})
