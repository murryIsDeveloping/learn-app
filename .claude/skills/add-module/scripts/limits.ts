/**
 * node limits.ts
 *
 * Prints every content field with its limits, generated from src/content/schema.ts. Rules that
 * compare fields (one correct answer, no loops, ...) are reported by the validator.
 */
import { z } from 'zod'
import { lessonSchema, moduleSchema, STEP_COUNT, stepSchema, visualSchema, type Lesson } from '../../../../src/content/schema.ts'
import { checkTextLengths } from '../../../../src/content/validate.ts'

interface Node {
  type?: string
  const?: unknown
  enum?: unknown[]
  anyOf?: Node[]
  oneOf?: Node[]
  properties?: Record<string, Node>
  required?: string[]
  items?: Node
  additionalProperties?: Node | boolean
  maxLength?: number
  minItems?: number
  maxItems?: number
}

const toNode = (schema: z.ZodType) => z.toJSONSchema(schema, { reused: 'inline' }) as Node

function range(min: number | undefined, max: number | undefined): string {
  if (max === undefined) return min === undefined ? '' : ` (${min} or more)`
  return ` (${min ?? 0}-${max})`
}

function describe(node: Node, name = ''): string {
  if (name === 'visual') return 'visual'
  if (node.const !== undefined) return JSON.stringify(node.const)
  if (node.enum) return node.enum.map(String).join(' | ')
  if (node.properties) return `{ ${fields(node)} }`
  if (node.items) return `[${describe(node.items)}]${range(node.minItems, node.maxItems)}`
  if (node.type === 'object') return '{ controlId: optionId }'
  return node.maxLength === undefined ? (node.type ?? 'any') : `${node.type} up to ${node.maxLength}`
}

function fields(node: Node, hidden: readonly string[] = []): string {
  return Object.entries(node.properties ?? {})
    .filter(([name]) => !hidden.includes(name))
    .map(([name, child]) => `${name}${node.required?.includes(name) ? '' : '?'}: ${describe(child, name)}`)
    .join(', ')
}

function printVariants(title: string, schema: z.ZodType, key: string): void {
  console.log(`\n${title}`)
  const union = toNode(schema)
  for (const variant of union.oneOf ?? union.anyOf ?? []) {
    console.log(`  ${String(variant.properties?.[key]?.const)}: ${fields(variant, [key])}`)
  }
}

/** Lengths the validator warns about, found by giving it a step of each kind that is far too long. */
function comfortableLengths(): string {
  const text = 'x'.repeat(5000)
  const item = { text, left: text, right: text, detail: text }
  const fields = { prompt: text, options: [item], cards: [item], pairs: [item], items: [item], answers: [text], distractors: [text], hotspots: [item] }
  const steps = stepSchema.options.map((option) => {
    const type = option.shape.type.value
    if (type === 'scene') return { id: 'x', type, questions: [{ prompt: text, options: [{ text }] }] }
    return { ...fields, ...(type === 'build' && { answers: [[text]] }), id: 'x', type }
  })
  const flow = { ...fields, id: 'x', type: 'concept', visual: { kind: 'flow', nodes: [{ label: text }] } }
  const findings = checkTextLengths({ steps: [...steps, flow] } as unknown as Lesson)
  const lengths = new Map(findings.map(({ field, fix, step }) => [`${field?.replaceAll('[0]', '[]')}${step?.includes('build') && field !== 'prompt' ? ' in build' : ''}`, /\d+/.exec(fix)?.[0]]))
  return [...lengths].map(([field, length]) => `${field} ${length}`).join(', ')
}

console.log('"?" means optional. Numbers after text are the maximum length.')
console.log(`\nmodule.json\n  ${fields(toNode(moduleSchema))}`)
console.log(`\nlesson file\n  ${fields(toNode(lessonSchema), ['steps'])}`)
console.log(`  steps: ${STEP_COUNT.lesson.min}-${STEP_COUNT.lesson.max} in a lesson, ${STEP_COUNT.boss.min}-${STEP_COUNT.boss.max} in a boss`)
printVariants('steps, by "type"', stepSchema, 'type')
printVariants('visual, by "kind"', visualSchema, 'kind')
console.log(`\ncomfortable on a phone, longer gives a warning\n  ${comfortableLengths()}`)
