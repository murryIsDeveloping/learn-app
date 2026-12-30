/**
 * Worlds: areas of life that each have their own XP, days, totals and badges. Everything that counts
 * play works on a WorldView, one world together with what all worlds share, and never sees the others.
 */
import { EMPTY_WORLD, type Progress, type WorldId, type WorldProgress } from './progress.ts'

/** One world, with what is shared beside it. Its `badges` are those of the world and the shared ones. */
export type WorldView = Omit<Progress, 'worlds'> & WorldProgress

/** The streak is shared, so its badges are too. A new badge that looks at it must start like this. */
export const isSharedBadge = (badgeId: string): boolean => badgeId.startsWith('streak-')

const pickBadges = (badges: Progress['badges'], isWanted: (badgeId: string) => boolean) =>
  Object.fromEntries(Object.entries(badges).filter(([badgeId]) => isWanted(badgeId)))

export function worldView(progress: Progress, worldId: WorldId): WorldView {
  const { worlds, ...shared } = progress
  const world = (Object.hasOwn(worlds, worldId) && worlds[worldId]) || EMPTY_WORLD
  return { ...shared, ...world, badges: { ...shared.badges, ...world.badges } }
}

/** The reverse of worldView(). Other worlds stay as they are in `progress`. */
export function putWorld(progress: Progress, worldId: WorldId, view: WorldView): Progress {
  const { xp, days, totals, badges, look, ...shared } = view
  const world = { xp, days, totals, badges: pickBadges(badges, (id) => !isSharedBadge(id)), look }
  return {
    ...shared,
    badges: pickBadges(badges, isSharedBadge),
    worlds: { ...progress.worlds, [worldId]: world },
  }
}

/** Applies a change to one world. Whatever else `change` returns is passed on. */
export function changeWorld<T extends { progress: WorldView }>(
  progress: Progress,
  worldId: WorldId,
  change: (view: WorldView) => T,
): Omit<T, 'progress'> & { progress: Progress } {
  const { progress: changed, ...rest } = change(worldView(progress, worldId))
  return { ...rest, progress: putWorld(progress, worldId, changed) }
}

/** The XP of all worlds, also of those that are no longer in the content. */
export function totalXp(progress: Pick<Progress, 'worlds'>): number {
  return Object.values(progress.worlds).reduce((sum, world) => sum + world.xp, 0)
}
