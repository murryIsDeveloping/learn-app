/** Runs every gate at the same time. Prints the full output of each one that fails. */
import { spawn } from 'node:child_process'

const GATES = ['typecheck', 'test', 'validate', 'build'] as const

interface GateResult {
  name: string
  passed: boolean
  seconds: string
  output: string
}

function runGate(name: string): Promise<GateResult> {
  const started = performance.now()
  return new Promise((resolve) => {
    // A shell, because npm is a .cmd file on Windows.
    const child = spawn(`npm run --silent ${name}`, { shell: true })
    let output = ''
    child.stdout.on('data', (chunk) => (output += chunk))
    child.stderr.on('data', (chunk) => (output += chunk))
    const finish = (passed: boolean) =>
      resolve({ name, passed, output, seconds: ((performance.now() - started) / 1000).toFixed(1) })
    child.on('error', (error) => {
      output += error.message
      finish(false)
    })
    child.on('close', (code) => finish(code === 0))
  })
}

const results = await Promise.all(GATES.map(runGate))
for (const result of results) {
  if (!result.passed) console.log(`\n===== ${result.name} =====\n${result.output.trim()}`)
}
console.log('')
for (const { name, passed, seconds } of results) {
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${name.padEnd(10)} ${seconds}s`)
}
process.exitCode = results.every((result) => result.passed) ? 0 : 1
