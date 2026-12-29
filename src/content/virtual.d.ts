declare module 'virtual:content-index' {
  import type { LessonLoaders, ModuleEntry } from './catalog.ts'
  export const entries: ModuleEntry[]
  export const loaders: LessonLoaders
}
