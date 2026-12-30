/** What a world has to show for itself: numbers for the pictures of its scene. */
import type { Module, Unit } from '../content/schema.ts'
import { daysBetween, type Day } from './dates.ts'
import { lessonKey } from './keys.ts'
import type { LessonRecords, WorldProgress } from './progress.ts'
import { isCompleted } from './progress.ts'

export interface PlayedLesson {
  stars: number
  /** When it was finished for the first time, in epoch milliseconds. */
  finishedAt: number
}

/** One unit, played or not. Module and unit id together never change, so they can decide how it looks. */
export interface PlayedUnit {
  moduleId: string
  unitId: string
  title: string
  icon: string
  place?: Unit['place']
  /** The finished ones in the order of the path, the boss included. */
  lessons: readonly PlayedLesson[]
  /** How many there are to finish. */
  total: number
  /** When the boss was first beaten. */
  doneAt: number | null
}

export interface StageData {
  /** In the order of the modules, also units that were not started. */
  units: readonly PlayedUnit[]
  /** Questions in the next quick review. */
  due: number
  /** Days since the last play in this world, 0 before the first. */
  daysAway: number
  day: Day
  timeZone: string
  level: number
  look: WorldProgress['look']
}

export function playedUnits(modules: readonly Pick<Module, 'id' | 'units'>[], records: LessonRecords): PlayedUnit[] {
  return modules.flatMap((module) =>
    module.units.map((unit) => {
      const finished = (lessonId: string): PlayedLesson[] => {
        const record = records[lessonKey(module.id, lessonId)]
        return record && isCompleted(record) ? [{ stars: record.stars, finishedAt: record.firstCompletedAt ?? 0 }] : []
      }
      return {
        moduleId: module.id,
        unitId: unit.id,
        title: unit.title,
        icon: unit.icon,
        ...(unit.place && { place: unit.place }),
        lessons: [...unit.lessons, unit.boss].flatMap(finished),
        total: unit.lessons.length + 1,
        doneAt: finished(unit.boss)[0]?.finishedAt ?? null,
      }
    }),
  )
}

/** A clock that went back gives 0, never less. */
export function daysAway(days: WorldProgress['days'], today: Day): number {
  const last = Object.keys(days).toSorted().at(-1)
  return last === undefined ? 0 : Math.max(0, daysBetween(last, today))
}
