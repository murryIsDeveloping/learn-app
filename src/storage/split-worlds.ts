import { isObject } from './is-object.ts'

/** The world that all play before version 5 belonged to. It must stay in the content for good. */
const FIRST_WORLD = 'security'

/**
 * Version 4 to 5: XP, days, totals and badges move into a world. Released, so it must never change,
 * which is why it does not use anything from the engine. It moves values without looking at them:
 * what is damaged is for validation and salvage to deal with.
 */
export function splitWorlds(old: unknown): unknown {
  const { xp, days, totals, badges, ...rest } = old as Record<string, unknown>
  const pick = (isWanted: (id: string) => boolean): unknown =>
    isObject(badges) ? Object.fromEntries(Object.entries(badges).filter(([id]) => isWanted(id))) : badges
  const isStreakBadge = (id: string) => id.startsWith('streak-')
  return {
    ...rest,
    badges: pick(isStreakBadge),
    worlds: { [FIRST_WORLD]: { xp, days, totals, badges: pick((id) => !isStreakBadge(id)), look: {} } },
  }
}
