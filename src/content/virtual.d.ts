declare module 'virtual:content-index' {
  import type { PhraseLoaders } from './phrases.ts'
  import type { LessonLoaders, ModuleEntry } from './catalog.ts'
  import type { World } from './schema.ts'
  export const entries: ModuleEntry[]
  export const loaders: LessonLoaders
  export const worlds: World[]
  /** By module id. Only modules with phrases. */
  export const phraseLoaders: PhraseLoaders
}
