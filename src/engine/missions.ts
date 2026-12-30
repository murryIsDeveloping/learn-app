/** Real-world tasks that finishing a lesson unlocks. Progress for them is kept by lesson key. */
import type { Mission, Module } from '../content/schema.ts'
import type { Clock } from './dates.ts'
import { EMPTY_DAY } from './daily.ts'
import { awardGain, type GainRewards } from './finish.ts'
import { lessonKey, type LessonKey } from './keys.ts'
import { isCompleted } from './progress.ts'
import { XP } from './scoring.ts'
import type { WorldView } from './worlds.ts'

export interface UnlockedMission {
  key: LessonKey
  module: Module
  lessonId: string
  mission: Mission
  isDone: boolean
}

export interface MissionRewards extends GainRewards {
  xp: number
}

export function isMissionDone(progress: Pick<WorldView, 'missions'>, key: LessonKey): boolean {
  return (progress.missions[key]?.doneAt ?? null) !== null
}

/** Done missions, also those that are no longer in the content. */
export function countMissionsDone(progress: Pick<WorldView, 'missions'>): number {
  return Object.keys(progress.missions).filter((key) => isMissionDone(progress, key)).length
}

/**
 * Missions of finished lessons, the latest finished lesson first. This follows from the lessons
 * alone, so a mission that is added to a lesson later is unlocked for those who finished it before.
 */
export function unlockedMissions(
  modules: readonly Module[],
  missionOf: (moduleId: string, lessonId: string) => Mission | undefined,
  progress: Pick<WorldView, 'lessons' | 'missions'>,
): UnlockedMission[] {
  const finishedAt = (key: LessonKey) => progress.lessons[key]?.firstCompletedAt ?? 0
  return modules
    .flatMap((module) =>
      module.units
        .flatMap((unit) => [...unit.lessons, unit.boss])
        .flatMap((lessonId) => {
          const key = lessonKey(module.id, lessonId)
          const mission = missionOf(module.id, lessonId)
          if (!mission || !isCompleted(progress.lessons[key])) return []
          return [{ key, module, lessonId, mission, isDone: isMissionDone(progress, key) }]
        }),
    )
    .toSorted((a, b) => finishedAt(b.key) - finishedAt(a.key))
}

/**
 * Ticks a mission off. `rewards` is null when there is nothing to give: it was done before, even if
 * it was unticked since. The streak is left alone, because only lessons and reviews count for it.
 */
export function completeMission(
  progress: WorldView,
  key: LessonKey,
  modules: readonly Module[],
  clock: Clock,
): { progress: WorldView; rewards: MissionRewards | null } {
  if (!isCompleted(progress.lessons[key]) || isMissionDone(progress, key)) return { progress, rewards: null }
  const wasRewarded = progress.missions[key] !== undefined
  const ticked = { ...progress, missions: { ...progress.missions, [key]: { doneAt: clock.now } } }
  if (wasRewarded) return { progress: ticked, rewards: null }
  const awarded = awardGain(ticked, { gained: { ...EMPTY_DAY, xp: XP.mission }, isComeback: false, modules, clock })
  return { progress: awarded.progress, rewards: { ...awarded.rewards, xp: XP.mission } }
}

/** Keeps the record, which is what stops the XP from being given twice. */
export function reopenMission(progress: WorldView, key: LessonKey): WorldView {
  if (!isMissionDone(progress, key)) return progress
  return { ...progress, missions: { ...progress.missions, [key]: { doneAt: null } } }
}
