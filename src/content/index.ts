import { entries, loaders, phraseLoaders } from 'virtual:content-index'
import { createCatalog } from './catalog.ts'

export const catalog = createCatalog(entries, loaders, phraseLoaders)

export type { Catalog, LessonSummary, ReviewStep } from './catalog.ts'
export type { PlayablePhrase } from './phrases.ts'
export * from './schema.ts'
