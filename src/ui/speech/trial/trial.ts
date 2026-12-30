/** The exercises of the "Try speaking" screen. They work like those of a module, but belong to none. */
import { parsePhrases } from '../../../content/phrases.ts'
import { stepSchema } from '../../../content/schema.ts'
import { z } from '../../../content/zod.ts'
import content from './trial.json'

const files = import.meta.glob<string>('./audio/*.ogg', { query: '?url', import: 'default', eager: true })
const audio = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.replace('./audio/', ''), url]))

export const TRIAL = {
  audioCredit: content.audioCredit,
  phrases: parsePhrases({ phrases: content.phrases, audio }),
  steps: z.array(stepSchema).parse(content.steps),
}
