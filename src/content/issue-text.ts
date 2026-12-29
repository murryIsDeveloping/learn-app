/** Turns Zod issues into messages that say what is wrong, where, and how to fix it. */
import type { z } from 'zod'

type Issue = z.core.$ZodIssue
type Path = readonly PropertyKey[]

/** Follows a path into raw JSON. Returns undefined when any part is missing. */
export function valueAt(root: unknown, path: Path): unknown {
  let value = root
  for (const key of path) {
    if (typeof value !== 'object' || value === null || !Object.hasOwn(value, key)) return undefined
    value = (value as Record<PropertyKey, unknown>)[key]
  }
  return value
}

/** ["options", 1, "text"] becomes "options[1].text". */
export function formatPath(path: Path): string {
  return path.reduce<string>((text, key) => {
    if (typeof key === 'number') return `${text}[${key}]`
    return text === '' ? String(key) : `${text}.${String(key)}`
  }, '')
}

/** Splits a lesson path into the step it belongs to and the rest. */
export function locateStep(
  lesson: unknown,
  path: Path,
): { step: string | undefined; rest: Path } {
  const [first, index, ...rest] = path
  if (first !== 'steps' || typeof index !== 'number') return { step: undefined, rest: path }
  const stepId = valueAt(lesson, ['steps', index, 'id'])
  const type = valueAt(lesson, ['steps', index, 'type'])
  const name = typeof stepId === 'string' ? `"${stepId}"` : `number ${index + 1}`
  return { step: `step ${name}${typeof type === 'string' ? ` (${type})` : ''}`, rest }
}

export function describeType(value: unknown): string {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'an array'
  if (value === undefined) return 'nothing'
  return typeof value === 'object' ? 'an object' : `a ${typeof value}`
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

function describeSize(
  issue: Extract<Issue, { code: 'too_big' | 'too_small' }>,
  value: unknown,
): { problem: string; fix: string } {
  const isMax = issue.code === 'too_big'
  const limit = Number(isMax ? issue.maximum : issue.minimum)
  const bound = isMax ? 'at most' : issue.inclusive === false ? 'more than' : 'at least'
  if (issue.origin === 'string' && typeof value === 'string') {
    const difference = Math.abs(value.length - limit)
    return {
      problem: `is ${plural(value.length, 'character')} long, must be ${bound} ${limit}`,
      fix: isMax ? `cut at least ${plural(difference, 'character')}` : 'write something longer',
    }
  }
  if (issue.origin === 'array' && Array.isArray(value)) {
    const difference = Math.abs(value.length - limit)
    return {
      problem: `has ${plural(value.length, 'entry').replace('entrys', 'entries')}, must have ${bound} ${limit}`,
      fix: isMax ? `remove ${difference}` : `add ${difference} more`,
    }
  }
  return { problem: `is ${String(value)}, must be ${bound} ${limit}`, fix: 'change the number' }
}

/** Explains one issue. `root` is the raw JSON that was parsed. */
export function describeIssue(issue: Issue, root: unknown): { problem: string; fix: string } {
  const value = valueAt(root, issue.path)
  switch (issue.code) {
    case 'unrecognized_keys':
      return {
        problem: `unknown field${issue.keys.length === 1 ? '' : 's'} ${issue.keys.map((key) => `"${key}"`).join(', ')}`,
        fix: 'remove it, or check the spelling against docs/PRODUCT_SPEC.md section 4',
      }
    case 'invalid_type':
      return value === undefined
        ? { problem: 'is missing', fix: `add it, it must be of type ${issue.expected}` }
        : {
            problem: `must be of type ${issue.expected}, found ${describeType(value)}`,
            fix: `change it to type ${issue.expected}`,
          }
    case 'invalid_value':
      return {
        problem: value === undefined ? 'is missing' : `has the value ${JSON.stringify(value)}`,
        fix: `use ${issue.values.map((allowed) => JSON.stringify(allowed)).join(' or ')}`,
      }
    case 'invalid_union':
      return {
        problem:
          value === undefined
            ? 'is missing'
            : `${JSON.stringify(value)} is not a known ${String(issue.path.at(-1))}`,
        fix: `use one of the ${String(issue.path.at(-1))} values listed in docs/PRODUCT_SPEC.md section 4`,
      }
    case 'too_big':
    case 'too_small':
      return describeSize(issue, value)
    case 'custom':
      return {
        problem: issue.message,
        fix: typeof issue.params?.['fix'] === 'string' ? issue.params['fix'] : 'see the message',
      }
    default:
      return {
        problem: issue.message,
        fix: `found ${JSON.stringify(value) ?? 'nothing'}, change it to match`,
      }
  }
}
