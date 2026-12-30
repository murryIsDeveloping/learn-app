import type { PlayedUnit } from '../../engine/index.ts'

const MOST_LAMPS = 6

/** The unit played last as a short string of lamps. The last lamp is only lit when everything is finished. */
export function lampString(units: readonly PlayedUnit[]): boolean[] {
  const playedAt = (unit: PlayedUnit) => Math.max(-1, ...unit.lessons.map((lesson) => lesson.finishedAt))
  const [unit] = units.toSorted((a, b) => playedAt(b) - playedAt(a))
  if (!unit) return []
  const shown = Math.min(unit.total, MOST_LAMPS)
  const share = Math.floor((unit.lessons.length / unit.total) * shown)
  const lit = unit.lessons.length === 0 ? 0 : Math.max(1, share)
  return Array.from({ length: shown }, (_, index) => index < lit)
}
