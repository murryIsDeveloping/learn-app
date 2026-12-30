/**
 * npm run validate                     checks every module
 * npm run validate -- <module-id> ...  reports on these modules only
 *
 * Exits with 1 when there are errors. Warnings do not fail the run.
 */
import { validateContent, type ContentReport, type Finding } from '../src/content/validate.ts'
import { WORLDS } from '../src/content/validate-worlds.ts'
import { findDefaultWorld } from '../src/content/worlds.ts'
import { contentDirectory, readContent, readWorlds } from './lib/read-content.ts'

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

/** "tea [garden]", so that a module that names no world is seen to end up in the default one. */
export function nameWithWorld(id: string, { modules, worlds }: Pick<ContentReport, 'modules' | 'worlds'>): string {
  const module = modules.get(id)?.module
  // A broken file has an error of its own.
  if (!module) return id
  return `${id} [${module.world ?? `${findDefaultWorld(worlds)?.id ?? 'no world'}, by default`}]`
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
  // Worlds too: with a broken one, no module has a place.
  const report = validateContent(input, readWorlds())
  const findings = report.findings.filter(({ module }) => module === WORLDS || selected.has(module))
  const checked = input.filter((files) => selected.has(files.folder))
  const errors = findings.filter((finding) => finding.severity === 'error').length
  if (findings.length > 0) console.log(`${formatFindings(findings)}\n`)
  const lessons = checked.reduce((count, files) => count + files.lessons.length, 0)
  console.log(
    `${errors > 0 ? 'FAILED' : 'PASSED'}: ${checked.length} module(s) (${[...selected].map((id) => nameWithWorld(id, report)).join(', ')}), ${lessons} lesson file(s), ${errors} error(s), ${findings.length - errors} warning(s)`,
  )
  return errors > 0 ? 1 : 0
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2))
