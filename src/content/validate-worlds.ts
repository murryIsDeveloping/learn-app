/** Validates world files, and that modules and worlds fit together. */
import { checkIdMatches, parseFile, type ContentFile, type Finding } from './validate.ts'
import { worldSchema, type Module, type World } from './schema.ts'
import { findDefaultWorld } from './worlds.ts'

/** Stands where a finding names its module, because a world belongs to none. */
export const WORLDS = 'worlds'

export function validateWorlds(files: readonly ContentFile[]): { findings: Finding[]; worlds: World[] } {
  const findings: Finding[] = []
  const worlds: World[] = []
  const report = (file: string, field: string, problem: string, fix: string) =>
    findings.push({ severity: 'error', module: WORLDS, file, field, problem, fix })
  for (const file of files) {
    const parsed = parseFile(file, WORLDS, worldSchema)
    findings.push(...parsed.findings)
    if (!parsed.value) continue
    findings.push(...checkIdMatches(WORLDS, file.path, parsed.value.id, file.name, 'filename'))
    const rival = parsed.value.default && findDefaultWorld(worlds)
    if (rival) report(file.path, 'default', `is true, but world "${rival.id}" is the default already`, 'keep it in one world only. Moving it moves every module without a "world"')
    worlds.push(parsed.value)
  }
  if (!findDefaultWorld(worlds) && findings.length === 0) {
    report(files[0]?.path ?? 'content/worlds', 'default', 'no world is the default', 'set "default": true in one world. Modules without a "world" belong to it')
  }
  return { findings, worlds }
}

/** The world of a module has to exist, and what a module builds on has to be in the same one. */
export function checkModuleWorlds(
  modules: ReadonlyMap<string, { module: Module }>,
  worlds: readonly World[],
  fileOf: (folder: string) => string,
): Finding[] {
  const fallback = findDefaultWorld(worlds)?.id
  const worldOf = (folder: string) => {
    const module = modules.get(folder)?.module
    return module && (module.world ?? fallback)
  }
  return [...modules].flatMap(([folder, { module }]) => {
    const base = { severity: 'error' as const, module: folder, file: fileOf(folder) }
    if (module.world !== undefined && !worlds.some((world) => world.id === module.world)) {
      return [{ ...base, field: 'world', problem: `there is no world "${module.world}"`, fix: `use one of these: ${worlds.map((world) => world.id).join(', ')}` }]
    }
    const own = worldOf(folder)
    const strayed = (other: string, field: string, fix: (world: string) => string): Finding[] => {
      const world = worldOf(other)
      return world === undefined || world === own
        ? []
        : [{ ...base, field, problem: `module "${other}" is in the world "${world}", but this one is in "${own}"`, fix: fix(world) }]
    }
    return [
      ...module.prerequisites.flatMap((id, index) => strayed(id, `prerequisites[${index}]`, () => 'remove it. A world has to work on its own')),
      ...(module.sideQuest ? strayed(module.sideQuest.from.module, 'sideQuest.from.module', (world) => `set "world": "${world}". A side quest belongs where it grew`) : []),
    ]
  })
}
