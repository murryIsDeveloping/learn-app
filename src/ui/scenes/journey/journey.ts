/** From numbers to what the journey shows. */
import type { PlayedUnit } from '../../../engine/index.ts'

/** A second car at level 3, and no more than fit on the platform. */
export const carsFor = (level: number): number => Math.min(4, 1 + Math.floor(Math.max(0, level) / 3))

export const CAR_WIDTH = 118
const COUPLING = 7
export const trainWidth = (cars: number): number => cars * (CAR_WIDTH + COUPLING) - COUPLING
/** Where each car starts, the front one last. */
export const carStarts = (cars: number): number[] => Array.from({ length: cars }, (_, index) => index * (CAR_WIDTH + COUPLING))

export const LUNCH_PARTS = 5
/** How many parts of the lunch are in the box. The last one only at the full goal. */
export const lunchParts = (share: number): number => Math.floor(Math.max(0, Math.min(1, share)) * LUNCH_PARTS)

type Unit = Pick<PlayedUnit, 'moduleId' | 'unitId' | 'title' | 'icon' | 'place' | 'doneAt'>

/** The station of a unit. Its name is the unit title when the unit names no place. */
export const stationOf = ({ moduleId, unitId, title, icon, place }: Omit<Unit, 'doneAt'>) => ({
  id: `${moduleId}/${unitId}`,
  place: place?.name ?? title,
  icon,
  ...(place?.motif && { motif: place.motif }),
})

/** The first station that was not reached, or null at the end of the line. */
export function nextStation(units: readonly Unit[]): string | null {
  const next = units.find((unit) => unit.doneAt === null)
  return next ? stationOf(next).place : null
}

/** Stamps in the order they were collected, so a new unit in the content changes no number. Then the empty places. */
export const stationOrder = <T extends Unit>(units: readonly T[]): T[] =>
  units.toSorted((a, b) => (a.doneAt ?? Infinity) - (b.doneAt ?? Infinity) || 0)
