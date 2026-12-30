import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import type { ContentFile, ModuleFiles } from '../../src/content/validate.ts'
import { readAudioFolder } from './read-audio.ts'

export const REPO_ROOT = join(import.meta.dirname, '..', '..')

/** Where modules live. LEARN_CONTENT_DIR points tests and previews at other content. */
export function contentDirectory(env: NodeJS.ProcessEnv = process.env): string {
  return join(REPO_ROOT, env['LEARN_CONTENT_DIR'] ?? join('content', 'modules'))
}

const displayPath = (path: string) => relative(REPO_ROOT, path).replaceAll('\\', '/')
const isIgnored = (name: string) => name.startsWith('.')

function readContentFile(path: string, name: string): ContentFile {
  return { path: displayPath(path), name: name.replace(/\.json$/, ''), text: readFileSync(path, 'utf8') }
}

function readModule(directory: string, folder: string): ModuleFiles {
  const root = join(directory, folder)
  const files: ModuleFiles = {
    folder,
    path: displayPath(root),
    module: null,
    lessons: [],
    unexpected: [],
  }
  for (const name of readdirSync(root).toSorted()) {
    const path = join(root, name)
    if (isIgnored(name)) continue
    if (name === 'module.json') {
      files.module = readContentFile(path, name)
    } else if (name === 'lessons' && statSync(path).isDirectory()) {
      for (const lesson of readdirSync(path).toSorted()) {
        const lessonPath = join(path, lesson)
        if (isIgnored(lesson)) continue
        if (lesson.endsWith('.json') && statSync(lessonPath).isFile()) {
          files.lessons.push(readContentFile(lessonPath, lesson))
        } else {
          files.unexpected.push(displayPath(lessonPath))
        }
      }
    } else if (name === 'audio' && statSync(path).isDirectory()) {
      const audio = readAudioFolder(path, displayPath(path))
      files.audio = audio.folder
      files.unexpected.push(...audio.unexpected)
    } else {
      files.unexpected.push(displayPath(path))
    }
  }
  return files
}

/** Next to the modules. Content without its own worlds, such as test content, uses the real ones. */
export function worldsDirectory(modulesDirectory: string = contentDirectory()): string {
  const own = join(modulesDirectory, '..', 'worlds')
  return existsSync(own) ? own : join(REPO_ROOT, 'content', 'worlds')
}

export function readWorlds(modulesDirectory?: string): ContentFile[] {
  const directory = worldsDirectory(modulesDirectory)
  return readdirSync(directory)
    .filter((name) => name.endsWith('.json') && !isIgnored(name))
    .toSorted()
    .map((name) => readContentFile(join(directory, name), name))
}

/** Reads every module folder, in name order. */
export function readContent(directory: string = contentDirectory()): ModuleFiles[] {
  if (!existsSync(directory)) return []
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !isIgnored(entry.name))
    .map((entry) => readModule(directory, entry.name))
}
