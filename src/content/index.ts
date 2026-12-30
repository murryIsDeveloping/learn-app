import { entries, loaders, phraseLoaders, worlds } from 'virtual:content-index'
import { createCatalog } from './catalog.ts'

export const catalog = createCatalog(entries, loaders, worlds, phraseLoaders)

export type { WorldContent } from './worlds.ts'
export type { Catalog, LessonSummary, ReviewStep } from './catalog.ts'
export type { PlayablePhrase } from './phrases.ts'
export * from './schema.ts'
