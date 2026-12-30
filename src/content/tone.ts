/** Serious lessons are shown without jokes. Set for a whole module, or for one unit. */
import type { Module } from './schema.ts'

type Toned = Pick<Module, 'tone'> & { units: readonly Pick<Module['units'][number], 'tone' | 'lessons' | 'boss'>[] }

export const isQuietUnit = (module: Pick<Module, 'tone'>, unit: Pick<Module['units'][number], 'tone'>): boolean =>
  (unit.tone ?? module.tone) === 'quiet'

/** False for a lesson that is not in the module. */
export function isQuietLesson(module: Toned, lessonId: string): boolean {
  const unit = module.units.find(({ lessons, boss }) => boss === lessonId || lessons.includes(lessonId))
  return unit !== undefined && isQuietUnit(module, unit)
}
