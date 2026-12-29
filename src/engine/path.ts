/** What is unlocked on a module's path. */
import type { LessonKind, Module } from '../content/schema.ts'
import { lessonKey } from './keys.ts'
import { isCompleted, type LessonRecord, type LessonRecords } from './progress.ts'

export type NodeStatus = 'locked' | 'available' | 'completed'

export interface PathNode {
  lessonId: string
  kind: LessonKind
  status: NodeStatus
  stars: LessonRecord['stars']
}

export interface PathUnit {
  unitId: string
  isUnlocked: boolean
  isBeaten: boolean
  /** Lessons in order, then the boss. */
  nodes: PathNode[]
}

/** Completed lessons stay open even when content is added in front of them. */
export function nodeStatus(isDone: boolean, isUnitUnlocked: boolean, isPreviousDone: boolean): NodeStatus {
  if (isDone) return 'completed'
  return isUnitUnlocked && isPreviousDone ? 'available' : 'locked'
}

export function buildPath(module: Pick<Module, 'id' | 'units'>, records: LessonRecords): PathUnit[] {
  const recordOf = (lessonId: string) => records[lessonKey(module.id, lessonId)]
  let isUnlocked = true
  return module.units.map((unit) => {
    // The boss needs every lesson, which matters when a lesson is added to a unit later.
    const allLessonsDone = unit.lessons.every((lessonId) => isCompleted(recordOf(lessonId)))
    const isBeaten = isCompleted(recordOf(unit.boss))
    const lessons = unit.lessons.map((lessonId, index): PathNode => {
      const previous = unit.lessons[index - 1]
      return {
        lessonId,
        kind: 'lesson',
        status: nodeStatus(
          isCompleted(recordOf(lessonId)),
          isUnlocked,
          previous === undefined || isCompleted(recordOf(previous)),
        ),
        stars: recordOf(lessonId)?.stars ?? 0,
      }
    })
    const boss: PathNode = {
      lessonId: unit.boss,
      kind: 'boss',
      status: nodeStatus(isBeaten, isUnlocked, allLessonsDone),
      stars: recordOf(unit.boss)?.stars ?? 0,
    }
    const pathUnit = { unitId: unit.id, isUnlocked, isBeaten, nodes: [...lessons, boss] }
    isUnlocked = isBeaten
    return pathUnit
  })
}

/** Where to continue: the first node that is open and not finished, or null when all are done. */
export function nextNode(path: readonly PathUnit[]): PathNode | null {
  return path.flatMap((unit) => unit.nodes).find((node) => node.status === 'available') ?? null
}

export function isPlayable(path: readonly PathUnit[], lessonId: string): boolean {
  const node = path.flatMap((unit) => unit.nodes).find((entry) => entry.lessonId === lessonId)
  return node !== undefined && node.status !== 'locked'
}

export interface ModuleProgress {
  completed: number
  total: number
  stars: number
  maxStars: number
}

export function moduleProgress(path: readonly PathUnit[]): ModuleProgress {
  const nodes = path.flatMap((unit) => unit.nodes)
  return {
    completed: nodes.filter((node) => node.status === 'completed').length,
    total: nodes.length,
    stars: nodes.reduce((sum, node) => sum + node.stars, 0),
    maxStars: nodes.length * 3,
  }
}
