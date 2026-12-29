/** Checks every ```json block in the skill's references against the real schema. */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { lessonSchema, missionSchema, moduleSchema, stepSchema, visualSchema, type Lesson } from '../../../../src/content/schema.ts'
import { checkCanFail, checkPositionReferences, checkTextLengths } from '../../../../src/content/validate.ts'

const REFERENCES = join(import.meta.dirname, '..', 'references')

function schemaFor(value: object): z.ZodType {
  if ('type' in value) return stepSchema
  if ('brief' in value) return missionSchema
  if ('kind' in value && !('steps' in value)) return visualSchema
  if ('steps' in value) return lessonSchema
  return moduleSchema
}

function problemsIn(text: string): string[] {
  const value = JSON.parse(text)
  const result = schemaFor(value).safeParse(value)
  if (!result.success) return [z.prettifyError(result.error)]
  if (!('type' in value)) return []
  // The remaining checks take a lesson but only look at its steps.
  const lesson = { steps: [result.data] } as unknown as Lesson
  return [checkTextLengths, checkPositionReferences, checkCanFail]
    .flatMap((check) => check(lesson))
    .map((finding) => `${finding.field}: ${finding.problem}`)
}

let count = 0
let failed = 0
for (const name of readdirSync(REFERENCES)) {
  const text = readFileSync(join(REFERENCES, name), 'utf8').replaceAll('\r\n', '\n')
  for (const match of text.matchAll(/^```json\n(.*?)^```/gms)) {
    count++
    const line = text.slice(0, match.index).split('\n').length
    let problems: string[]
    try {
      problems = problemsIn(match[1] ?? '')
    } catch (error) {
      problems = [String(error)]
    }
    if (problems.length === 0) continue
    failed++
    console.log(`${name}:${line}\n  ${problems.join('\n  ')}`)
  }
}
console.log(`${count - failed} of ${count} examples are valid`)
process.exitCode = failed === 0 && count > 0 ? 0 : 1
