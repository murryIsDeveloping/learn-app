/**
 * npm run validate                     checks every module
 * npm run validate -- <module-id> ...  reports on these modules only
 *
 * Exits with 1 when there are errors. Warnings do not fail the run.
 */
import { validateContent, type Finding } from '../src/content/validate.ts'
import { contentDirectory, readContent } from './lib/read-content.ts'

export function formatFinding(finding: Finding): string {
  const place = [finding.step, finding.field].filter(Boolean).join(' > ')
  return [
    `  ${finding.severity.toUpperCase()} ${place ? `${place}: ` : ''}${finding.problem}`,
    `        Fix: ${finding.fix}`,
  ].join('\n')
}

/** Groups findings by file, errors first. */
export function formatFindings(findings: readonly Finding[]): string {
  const byFile = Map.groupBy(findings, (finding) => finding.file)
  return [...byFile]
    .map(([file, inFile]) => {
      const sorted = inFile.toSorted((a, b) => a.severity.localeCompare(b.severity))
      return `${file}\n${sorted.map(formatFinding).join('\n')}`
    })
    .join('\n\n')
}

function main(only: readonly string[]): number {
  const input = readContent()
  if (input.length === 0) {
    console.error(`No modules found in ${contentDirectory()}`)
    return 1
  }
  const folders = input.map((files) => files.folder)
  const unknown = only.filter((id) => !folders.includes(id))
  if (unknown.length > 0) {
    console.error(`FAILED: no such module: ${unknown.join(', ')}. Found: ${folders.join(', ')}`)
    return 1
  }
  const selected = new Set(only.length > 0 ? only : folders)
  // Everything is validated even for a selection, because prerequisites span modules.
  const findings = validateContent(input).findings.filter(({ module }) => selected.has(module))
  const checked = input.filter((files) => selected.has(files.folder))
  const errors = findings.filter((finding) => finding.severity === 'error').length
  if (findings.length > 0) console.log(`${formatFindings(findings)}\n`)
  const lessons = checked.reduce((count, files) => count + files.lessons.length, 0)
  console.log(
    `${errors > 0 ? 'FAILED' : 'PASSED'}: ${checked.length} module(s) (${[...selected].join(', ')}), ${lessons} lesson file(s), ${errors} error(s), ${findings.length - errors} warning(s)`,
  )
  return errors > 0 ? 1 : 0
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2))
