/**
 * The part of the generated content that is about phrases. They are in the file with the module's
 * lessons and not in the index, so that opening the app does not get slower with every phrase.
 */
import type { ModuleEntry } from '../../src/content/catalog.ts'
import type { Phrase } from '../../src/content/schema.ts'
import { recordingsOf } from '../../src/content/speech-checks.ts'

export function withoutPhrases(entry: ModuleEntry): ModuleEntry {
  const { phrases: _, ...module } = entry.module
  return { ...entry, module }
}

export function renderPhraseLoaders(entries: readonly ModuleEntry[], lessonsId: string): string {
  const lines = entries.flatMap(({ module }) =>
    module.phrases ? [`  ${JSON.stringify(module.id)}: () => import(${JSON.stringify(lessonsId + module.id)}),`] : [],
  )
  return `export const phraseLoaders = {\n${lines.join('\n')}\n}`
}

/** `?url` makes every recording a file of its own, with a name that changes with its content. */
export function renderPhrases(phrases: readonly Phrase[] | undefined, directory: string): string {
  if (!phrases) return ''
  const names = [...new Set(phrases.flatMap((phrase) => recordingsOf(phrase).map(({ name }) => name)))]
  const folder = directory.replaceAll('\\', '/')
  return [
    ...names.map((name, n) => `import audio${n} from ${JSON.stringify(`${folder}/${name}?url`)}`),
    `export const phrases = ${JSON.stringify(phrases)}`,
    `export const audio = {\n${names.map((name, n) => `  ${JSON.stringify(name)}: audio${n},`).join('\n')}\n}`,
  ].join('\n')
}
