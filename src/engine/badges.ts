/** Badges are data: a number to look at and a target to reach. */
import type { Module } from '../content/schema.ts'
import { buildPath, moduleProgress } from './path.ts'
import { isCompleted, type LessonRecord } from './progress.ts'
import { levelForXp } from './scoring.ts'
import type { WorldView } from './worlds.ts'

export interface Badge {
  id: string
  title: string
  description: string
  icon: string
  target: number
  /** How far the learner is. May be more than the target. */
  measure: (progress: WorldView, modules: readonly Module[]) => number
}

export function countCompleted(
  progress: Pick<WorldView, 'lessons'>,
  modules: readonly Pick<Module, 'id' | 'units'>[],
  kind: 'any' | 'boss',
): number {
  return modules
    .flatMap((module) => buildPath(module, progress.lessons))
    .flatMap((unit) => unit.nodes)
    .filter((node) => node.status === 'completed' && (kind === 'any' || node.kind === kind)).length
}

/** Of these modules, how many have a finished lesson. */
export function countModulesTried(records: Readonly<Record<string, LessonRecord>>, modules: readonly Pick<Module, 'id'>[]): number {
  const finished = Object.keys(records).filter((key) => isCompleted(records[key]))
  return modules.filter(({ id }) => finished.some((key) => key.startsWith(`${id}/`))).length
}

const completed: Badge['measure'] = (progress, modules) => countCompleted(progress, modules, 'any')
const bosses: Badge['measure'] = (progress, modules) => countCompleted(progress, modules, 'boss')

export const BADGES: readonly Badge[] = [
  { id: 'first-steps', title: 'First Steps', description: 'Finish your first lesson', icon: '👣', target: 1, measure: completed },
  { id: 'on-a-roll', title: 'On a Roll', description: 'Finish 10 lessons', icon: '🎳', target: 10, measure: completed },
  { id: 'half-century', title: 'Half Century', description: 'Finish 50 lessons', icon: '🏏', target: 50, measure: completed },
  { id: 'boss-slayer', title: 'Boss Slayer', description: 'Beat your first boss', icon: '⚔️', target: 1, measure: bosses },
  { id: 'boss-hunter', title: 'Boss Hunter', description: 'Beat 5 bosses', icon: '🐉', target: 5, measure: bosses },
  { id: 'comeback-kid', title: 'Comeback Kid', description: 'Beat a boss that beat you first', icon: '🥊', target: 1, measure: (p) => p.totals.comebacks },
  { id: 'flawless', title: 'Flawless', description: 'Finish a lesson with no mistakes', icon: '💎', target: 1, measure: (p) => p.totals.perfects },
  { id: 'perfectionist', title: 'Perfectionist', description: 'Finish 15 lessons with no mistakes', icon: '👑', target: 15, measure: (p) => p.totals.perfects },
  { id: 'combo-8', title: 'Unstoppable', description: 'Get 8 answers right in a row', icon: '🔥', target: 8, measure: (p) => p.totals.bestCombo },
  { id: 'streak-3', title: 'Warming Up', description: 'Reach a 3 day streak', icon: '🌱', target: 3, measure: (p) => p.streak.best },
  { id: 'streak-7', title: 'Week Warrior', description: 'Reach a 7 day streak', icon: '📅', target: 7, measure: (p) => p.streak.best },
  { id: 'streak-30', title: 'Creature of Habit', description: 'Reach a 30 day streak', icon: '🌋', target: 30, measure: (p) => p.streak.best },
  { id: 'memory-keeper', title: 'Memory Keeper', description: 'Finish 10 reviews', icon: '🧠', target: 10, measure: (p) => p.totals.reviews },
  { id: 'quest-master', title: 'Quest Master', description: 'Finish all daily quests on 5 days', icon: '🗺️', target: 5, measure: (p) => p.totals.questDays },
  { id: 'level-10', title: 'Double Digits', description: 'Reach level 10', icon: '🚀', target: 10, measure: (p) => levelForXp(p.xp) },
  { id: 'curious-mind', title: 'Curious Mind', description: 'Finish a lesson in 3 different modules', icon: '🧭', target: 3, measure: (p, modules) => countModulesTried(p.lessons, modules) },
]

/** Every module gets a badge without any code. */
export function moduleBadge(module: Module): Badge {
  return {
    id: `module/${module.id}`,
    title: module.title,
    description: `Finish everything in ${module.title}`,
    icon: module.icon,
    target: moduleProgress(buildPath(module, {})).total,
    measure: (progress) => moduleProgress(buildPath(module, progress.lessons)).completed,
  }
}

export function allBadges(modules: readonly Module[]): Badge[] {
  return [...BADGES, ...modules.map(moduleBadge)]
}

/** Badges that are deserved but not recorded yet. A badge is never taken away. */
export function newlyEarned(progress: WorldView, modules: readonly Module[]): Badge[] {
  return allBadges(modules).filter(
    (badge) =>
      !Object.hasOwn(progress.badges, badge.id) && badge.measure(progress, modules) >= badge.target,
  )
}
