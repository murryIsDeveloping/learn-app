/** What is in a version of the app, to tell the learner what the next one adds. */
import type { Module } from '../content/schema.ts'
import { isSideQuest } from './side-quests.ts'

export interface ContentsEntry {
  id: string
  /** Bosses included. */
  lessons: number
  isSideQuest: boolean
}

export function contentsOf(modules: readonly Module[]): ContentsEntry[] {
  return modules.map((module) => ({
    id: module.id,
    lessons: module.units.reduce((sum, unit) => sum + unit.lessons.length + 1, 0),
    isSideQuest: isSideQuest(module),
  }))
}

/** From another version of the app, so it may look different. Null when it does. */
export function parseContents(data: unknown): ContentsEntry[] | null {
  const isEntry = (entry: unknown): entry is ContentsEntry =>
    typeof entry === 'object' && entry !== null &&
    'id' in entry && typeof entry.id === 'string' &&
    'lessons' in entry && typeof entry.lessons === 'number' &&
    'isSideQuest' in entry && typeof entry.isSideQuest === 'boolean'
  return Array.isArray(data) && data.every(isEntry) ? data : null
}

export interface Gains {
  paths: number
  sideQuests: number
  /** In modules that are here already. */
  lessons: number
}

export function findGains(now: readonly ContentsEntry[], next: readonly ContentsEntry[]): Gains {
  const before = new Map(now.map((entry) => [entry.id, entry.lessons]))
  const added = next.filter((entry) => !before.has(entry.id))
  return {
    paths: added.filter((entry) => !entry.isSideQuest).length,
    sideQuests: added.filter((entry) => entry.isSideQuest).length,
    lessons: next.reduce((sum, { id, lessons }) => sum + Math.max(0, lessons - (before.get(id) ?? lessons)), 0),
  }
}
