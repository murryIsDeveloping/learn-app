/**
 * node outline.ts               every module, and the side quests that exist
 * node outline.ts <module-id>   its lessons, numbered in path order
 *
 * Reads the JSON as it is, so a half-written module elsewhere does not get in the way.
 */
import { readContent } from '../../../../scripts/lib/read-content.ts'

interface LooseModule {
  title?: string
  units?: { title?: string; lessons?: string[]; boss?: string }[]
  sideQuest?: { from?: { module?: string; lesson?: string }; question?: string; bookmarks?: string[] }
}
interface LooseLesson {
  title?: string
  goal?: string
}

function parse<T>(text: string | undefined): T | null {
  try {
    return text === undefined ? null : (JSON.parse(text) as T)
  } catch {
    return null
  }
}

const modules = readContent().map((files) => ({
  id: files.folder,
  files,
  data: parse<LooseModule>(files.module?.text),
}))

function describeSideQuest(id: string, quest: NonNullable<LooseModule['sideQuest']>): string {
  const code = quest.bookmarks?.length ? ` [bookmarks ${quest.bookmarks.join(', ')}]` : ''
  return `${id}, from ${quest.from?.module}/${quest.from?.lesson}${code}: ${quest.question}`
}

function printAll(): void {
  console.log('Modules')
  for (const { id, files, data } of modules) {
    if (data?.sideQuest) continue
    console.log(`  ${id}: ${data?.title ?? '(module.json missing or not valid)'}, ${files.lessons.length} lessons and bosses`)
  }
  const quests = modules.flatMap(({ id, data }) => (data?.sideQuest ? [describeSideQuest(id, data.sideQuest)] : []))
  console.log(`\nSide quests\n${quests.length > 0 ? quests.map((line) => `  ${line}`).join('\n') : '  none yet'}`)
}

function printModule(id: string): number {
  const found = modules.find((candidate) => candidate.id === id)
  if (!found?.data) {
    console.error(`There is no readable module "${id}". Found: ${modules.map((module) => module.id).join(', ')}`)
    return 1
  }
  const lessons = new Map(found.files.lessons.map((file) => [file.name, parse<LooseLesson>(file.text)]))
  console.log(`${id}: ${found.data.title}`)
  let number = 0
  for (const unit of found.data.units ?? []) {
    console.log(`\n${unit.title}`)
    for (const lessonId of unit.lessons ?? []) {
      number++
      const lesson = lessons.get(lessonId)
      console.log(`  ${number}. ${lessonId}: "${lesson?.title ?? 'not readable'}" ${lesson?.goal ?? ''}`)
    }
    console.log(`  boss. ${unit.boss}: "${lessons.get(unit.boss ?? '')?.title ?? 'not readable'}"`)
  }
  const quests = modules.flatMap((module) =>
    module.data?.sideQuest?.from?.module === id ? [describeSideQuest(module.id, module.data.sideQuest)] : [],
  )
  if (quests.length > 0) console.log(`\nSide quests from here\n${quests.map((line) => `  ${line}`).join('\n')}`)
  return 0
}

const [moduleId] = process.argv.slice(2)
if (moduleId === undefined) printAll()
else process.exitCode = printModule(moduleId)
