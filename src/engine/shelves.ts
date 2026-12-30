/**
 * How the list of paths is laid out. It only uses what every module has, so it works for any topic:
 * a shelf is all modules that share a `category`.
 */
import type { Module } from '../content/schema.ts'
import { lessonKey } from './keys.ts'
import { buildPath, moduleProgress } from './path.ts'
import type { LessonRecords } from './progress.ts'

export interface Shelf {
  name: string
  modules: Module[]
}

export interface Shelves {
  /** Partly played, the one played last first. */
  started: Module[]
  /** Not played yet. */
  shelves: Shelf[]
  finished: Module[]
}

/** When the learner last finished something here for the first time, 0 for never. */
export function lastFinishedAt(module: Pick<Module, 'id' | 'units'>, records: LessonRecords): number {
  return Math.max(
    0,
    ...module.units
      .flatMap((unit) => [...unit.lessons, unit.boss])
      .map((id) => records[lessonKey(module.id, id)]?.firstCompletedAt ?? 0),
  )
}

const newFirst = (modules: readonly Module[], isNew: (module: Module) => boolean) =>
  modules.toSorted((a, b) => Number(isNew(b)) - Number(isNew(a)))

/** Keeps the given order. Only what is new goes first, or it would end up out of sight. */
export function arrangeShelves(
  modules: readonly Module[],
  records: LessonRecords,
  isNew: (module: Module) => boolean,
): Shelves {
  const started: Module[] = []
  const finished: Module[] = []
  const shelves = new Map<string, Module[]>()
  for (const module of modules) {
    // Also when it goes elsewhere, so that shelves keep their places while the learner plays.
    const shelf = shelves.get(module.category) ?? []
    shelves.set(module.category, shelf)
    const { completed, total } = moduleProgress(buildPath(module, records))
    if (completed === total) finished.push(module)
    else if (completed > 0) started.push(module)
    else shelf.push(module)
  }
  return {
    started: started.toSorted((a, b) => lastFinishedAt(b, records) - lastFinishedAt(a, records)),
    shelves: [...shelves]
      .filter(([, all]) => all.length > 0)
      .map(([name, all]) => ({ name, modules: newFirst(all, isNew) }))
      .toSorted((a, b) => Number(b.modules.some(isNew)) - Number(a.modules.some(isNew))),
    finished,
  }
}
