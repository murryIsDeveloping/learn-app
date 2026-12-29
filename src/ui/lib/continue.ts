import type { Module } from '../../content/index.ts'
import { buildPath, isPlayable, isSideQuest, lessonKey, nextNode, type PathNode, type Progress } from '../../engine/index.ts'

export interface UpNext {
  module: Module
  node: PathNode
}

function lastFinishedAt(module: Module, progress: Progress): number {
  return Math.max(
    0,
    ...module.units
      .flatMap((unit) => [...unit.lessons, unit.boss])
      .map((id) => progress.lessons[lessonKey(module.id, id)]?.firstCompletedAt ?? 0),
  )
}

/**
 * What the one-tap button plays: the module opened last, else the one played last, else the first.
 * A side quest is a detour, so it only comes up once the learner has started it.
 */
export function findUpNext(
  modules: readonly Module[],
  progress: Progress,
  lastModuleId: string | null,
): UpNext | null {
  const rank = (module: Module) =>
    module.id === lastModuleId ? Number.POSITIVE_INFINITY : lastFinishedAt(module, progress)
  const isOffered = (module: Module) => !isSideQuest(module) || rank(module) > 0
  const byRecency = modules.filter(isOffered).toSorted((a, b) => {
    const [rankA, rankB] = [rank(a), rank(b)]
    return rankA === rankB ? 0 : rankB - rankA
  })
  for (const module of byRecency) {
    const node = nextNode(buildPath(module, progress.lessons))
    if (node) return { module, node }
  }
  return null
}

/** The first of these lesson keys that can still be played. */
export function findUnfinished(
  modules: readonly Module[],
  progress: Progress,
  keys: readonly string[],
): UpNext | null {
  for (const key of keys) {
    for (const module of modules) {
      const path = buildPath(module, progress.lessons)
      const node = path.flatMap((unit) => unit.nodes).find((entry) => lessonKey(module.id, entry.lessonId) === key)
      if (node && isPlayable(path, node.lessonId)) return { module, node }
    }
  }
  return null
}
