/**
 * Finds all modules and generates `virtual:content-index`: module data and lesson summaries that are
 * needed at startup, plus one lazy import per lesson so each lesson becomes its own small file.
 *
 * A module with errors is left out with a warning, so a half-written module cannot break the app for
 * everybody else. `npm run check` and the deploy workflow run the validator, which does fail.
 */
import { resolve } from 'node:path'
import type { Plugin } from 'vite'
import { summariseLesson, type ModuleEntry } from '../../src/content/catalog.ts'
import { validateContent, type Finding, type ModuleFiles } from '../../src/content/validate.ts'
import { contentDirectory, readContent, REPO_ROOT } from './read-content.ts'

export const VIRTUAL_ID = 'virtual:content-index'
const RESOLVED_ID = `\0${VIRTUAL_ID}`

export function buildIndex(input: readonly ModuleFiles[]): {
  entries: ModuleEntry[]
  /** Lesson key to file path. */
  files: Map<string, string>
  skipped: string[]
} {
  const report = validateContent(input)
  /** A module can be played without the modules it refers to. */
  const isAboutOthers = ({ field }: Finding) => /^(?:prerequisites|sideQuest)\b/.test(field ?? '')
  const broken = new Set(
    report.findings
      .filter((finding) => finding.severity === 'error' && !isAboutOthers(finding))
      .map((finding) => finding.module),
  )
  const entries: ModuleEntry[] = []
  const files = new Map<string, string>()
  for (const [folder, { module, lessons }] of report.modules) {
    if (broken.has(folder)) continue
    entries.push({
      module,
      lessons: Object.fromEntries(
        [...lessons].map(([id, lesson]) => [id, summariseLesson(lesson)]),
      ),
    })
    const path = input.find((candidate) => candidate.folder === folder)?.path
    for (const id of lessons.keys()) files.set(`${folder}/${id}`, `${path}/lessons/${id}.json`)
  }
  const included = new Set(entries.map((entry) => entry.module.id))
  return { entries, files, skipped: input.map(({ folder }) => folder).filter((folder) => !included.has(folder)) }
}

export function renderIndex(index: Pick<ReturnType<typeof buildIndex>, 'entries' | 'files'>, root: string) {
  const loaders = [...index.files].map(([key, path]) => {
    const file = resolve(root, path).replaceAll('\\', '/')
    return `  ${JSON.stringify(key)}: () => import(${JSON.stringify(file)}),`
  })
  return [
    `export const entries = ${JSON.stringify(index.entries)}`,
    `export const loaders = {\n${loaders.join('\n')}\n}`,
  ].join('\n')
}

export function contentPlugin(): Plugin {
  const directory = contentDirectory()
  return {
    name: 'learn-app:content',
    resolveId: (id) => (id === VIRTUAL_ID ? RESOLVED_ID : undefined),
    load(id) {
      if (id !== RESOLVED_ID) return undefined
      const index = buildIndex(readContent(directory))
      if (index.skipped.length > 0) {
        this.warn(
          `Left out modules with errors: ${index.skipped.join(', ')}. Run "npm run validate" for details.`,
        )
      }
      return { code: renderIndex(index, REPO_ROOT), moduleType: 'js' }
    },
    configureServer(server) {
      server.watcher.add(directory)
      const prefix = directory.replaceAll('\\', '/')
      const reload = (file: string) => {
        if (!file.replaceAll('\\', '/').startsWith(prefix)) return
        const module = server.moduleGraph.getModuleById(RESOLVED_ID)
        if (module) server.moduleGraph.invalidateModule(module)
        server.ws.send({ type: 'full-reload' })
      }
      server.watcher.on('add', reload).on('change', reload).on('unlink', reload)
    },
  }
}
