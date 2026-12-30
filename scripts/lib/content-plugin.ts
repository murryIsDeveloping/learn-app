/**
 * Finds all modules and generates `virtual:content-index`: module data and lesson summaries that are
 * needed at startup, plus a lazy import of each module's lessons (`virtual:lessons/<module>`). One file
 * per module: with one per lesson, saving everything for offline use took hundreds of requests.
 *
 * A module with errors is left out with a warning, so a half-written module cannot break the app for
 * everybody else. `npm run check` and the deploy workflow run the validator, which does fail.
 */
import { resolve } from 'node:path'
import type { Plugin } from 'vite'
import { summariseLesson, type ModuleEntry } from '../../src/content/catalog.ts'
import type { World } from '../../src/content/schema.ts'
import { validateContent, type ContentFile, type Finding, type ModuleFiles } from '../../src/content/validate.ts'
import { WORLDS } from '../../src/content/validate-worlds.ts'
import { contentsOf } from '../../src/engine/contents.ts'
import { renderPhraseLoaders, renderPhrases, withoutPhrases } from './phrase-code.ts'
import { contentDirectory, readContent, readWorlds, REPO_ROOT, worldsDirectory } from './read-content.ts'

export const VIRTUAL_ID = 'virtual:content-index'
const RESOLVED_ID = `\0${VIRTUAL_ID}`
const LESSONS_ID = 'virtual:lessons/'

export function buildIndex(input: readonly ModuleFiles[], worldFiles: readonly ContentFile[] = readWorlds()): {
  entries: ModuleEntry[]
  /** Lesson key to file path. */
  files: Map<string, string>
  skipped: string[]
  worlds: World[]
} {
  const report = validateContent(input, worldFiles)
  // Progress is kept per world, so an app that lacks one would look as if progress was gone.
  const badWorld = report.findings.find((finding) => finding.module === WORLDS)
  if (badWorld) throw new Error(`${badWorld.file}: ${badWorld.field ?? ''} ${badWorld.problem}. Run "npm run validate"`)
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
  return { entries, files, worlds: report.worlds, skipped: input.map(({ folder }) => folder).filter((folder) => !included.has(folder)) }
}

type Index = ReturnType<typeof buildIndex>

export function renderIndex(index: Pick<Index, 'entries' | 'files' | 'worlds'>) {
  const loaders = [...index.files.keys()].map((key) => {
    const [folder, id] = key.split('/')
    return `  ${JSON.stringify(key)}: () => import(${JSON.stringify(LESSONS_ID + folder)}).then((lessons) => ({ default: lessons.default[${JSON.stringify(id)}] })),`
  })
  return [
    `export const entries = ${JSON.stringify(index.entries.map(withoutPhrases))}`,
    `export const worlds = ${JSON.stringify(index.worlds)}`,
    `export const loaders = {\n${loaders.join('\n')}\n}`,
    renderPhraseLoaders(index.entries, LESSONS_ID),
  ].join('\n')
}

/** All lessons of one module by id, for `virtual:lessons/<module>`. */
export function renderLessons(files: Index['files'], folder: string, root: string): string {
  const lessons = [...files].flatMap(([key, path]) => {
    const [owner, id] = key.split('/')
    return owner === folder ? [{ id, file: resolve(root, path).replaceAll('\\', '/') }] : []
  })
  return [
    ...lessons.map(({ file }, n) => `import lesson${n} from ${JSON.stringify(file)}`),
    `export default {\n${lessons.map(({ id }, n) => `  ${JSON.stringify(id)}: lesson${n},`).join('\n')}\n}`,
  ].join('\n')
}

export function contentPlugin(): Plugin {
  const directory = contentDirectory()
  // Reading and checking everything takes seconds, and every module asks for it.
  let current: Index | null = null
  const getIndex = () => (current ??= buildIndex(readContent(directory), readWorlds(directory)))
  return {
    name: 'learn-app:content',
    buildStart() {
      current = null
    },
    resolveId: (id) => (id === VIRTUAL_ID || id.startsWith(LESSONS_ID) ? `\0${id}` : undefined),
    load(id) {
      if (id.startsWith(`\0${LESSONS_ID}`)) {
        const folder = id.slice(LESSONS_ID.length + 1)
        const module = getIndex().entries.find((entry) => entry.module.id === folder)?.module
        const code = [renderLessons(getIndex().files, folder, REPO_ROOT), renderPhrases(module?.phrases, `${directory}/${folder}/audio`)]
        return { code: code.join('\n'), moduleType: 'js' }
      }
      if (id !== RESOLVED_ID) return undefined
      const index = getIndex()
      if (index.skipped.length > 0) {
        this.warn(
          `Left out modules with errors: ${index.skipped.join(', ')}. Run "npm run validate" for details.`,
        )
      }
      return { code: renderIndex(index), moduleType: 'js' }
    },
    /** Shows a page of the previous version what this one adds. */
    generateBundle() {
      const modules = getIndex().entries.map((entry) => entry.module)
      this.emitFile({ type: 'asset', fileName: 'contents.json', source: JSON.stringify(contentsOf(modules)) })
    },
    configureServer(server) {
      const watched = [directory, worldsDirectory(directory)]
      server.watcher.add(watched)
      const prefixes = watched.map((path) => path.replaceAll('\\', '/'))
      const reload = (file: string) => {
        if (!prefixes.some((prefix) => file.replaceAll('\\', '/').startsWith(prefix))) return
        current = null
        for (const [id, module] of server.moduleGraph.idToModuleMap) {
          if (id === RESOLVED_ID || id.startsWith(`\0${LESSONS_ID}`)) server.moduleGraph.invalidateModule(module)
        }
        server.ws.send({ type: 'full-reload' })
      }
      server.watcher.on('add', reload).on('change', reload).on('unlink', reload)
    },
  }
}
