import { entries, loaders } from 'virtual:content-index'
import { createCatalog } from './catalog.ts'

export const catalog = createCatalog(entries, loaders)

export type { Catalog, LessonSummary, ReviewStep } from './catalog.ts'
export * from './schema.ts'
