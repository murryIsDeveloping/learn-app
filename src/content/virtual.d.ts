declare module 'virtual:content-index' {
  import type { PhraseLoaders } from './phrases.ts'
  import type { LessonLoaders, ModuleEntry } from './catalog.ts'
  export const entries: ModuleEntry[]
  export const loaders: LessonLoaders
  /** By module id. Only modules with phrases. */
  export const phraseLoaders: PhraseLoaders
}
