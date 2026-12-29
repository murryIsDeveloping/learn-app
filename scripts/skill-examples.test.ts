import { expect, it } from 'vitest'
import { runScript, SPAWN_TIMEOUT_MS } from '../tests/helpers/run-script.ts'

it('the examples in the add-module skill follow the current schema', { timeout: SPAWN_TIMEOUT_MS }, async () => {
  const { status, output } = await runScript('.claude/skills/add-module/scripts/check-examples.ts')
  // The output names each broken example with its file and line.
  expect(output).toMatch(/^(\d+) of \1 examples are valid\n$/)
  expect(status).toBe(0)
})
