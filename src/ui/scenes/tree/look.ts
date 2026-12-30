/** What the learner chose for this scene, to and from the plain names and values that are saved. */
import type { StageData } from '../../../engine/index.ts'
import { hemisphereFor, seasonFor, type Hemisphere, type Season } from './season.ts'
import { defaultDisplay, isUnlocked, SHELF, type Display } from './shelf.ts'

type Look = StageData['look']

const NOTHING = 'none'

/** Only what was chosen is saved, so new things still come out by themselves. What is unknown or locked counts as not chosen. */
export function displayFrom(look: Look, level: number): Display {
  const normal = defaultDisplay(level)
  const chosen = (kind: 'pot' | 'stand') => SHELF.find((item) => item.kind === kind && item.id === look[kind] && isUnlocked(item, level))?.id
  const isOut = (kind: 'moss' | 'stone') => {
    const isOpen = SHELF.some((item) => item.kind === kind && isUnlocked(item, level))
    return isOpen && look[kind] === 'out' ? true : look[kind] === NOTHING ? false : normal[kind]
  }
  return {
    pot: (chosen('pot') as Display['pot'] | undefined) ?? normal.pot,
    stand: look['stand'] === NOTHING ? null : ((chosen('stand') as Display['stand'] | undefined) ?? normal.stand),
    moss: isOut('moss'),
    stone: isOut('stone'),
  }
}

/** The part of the look that one tap on the shelf changes. */
export function lookChange(before: Display, after: Display): Record<string, string> {
  const written = ({ pot, stand, moss, stone }: Display) => ({ pot, stand: stand ?? NOTHING, moss: moss ? 'out' : NOTHING, stone: stone ? 'out' : NOTHING })
  const old = written(before)
  return Object.fromEntries(Object.entries(written(after)).filter(([name, value]) => value !== old[name as keyof typeof old]))
}

export function hemisphereOf({ look, timeZone }: Pick<StageData, 'look' | 'timeZone'>): Hemisphere {
  const chosen = look['hemisphere']
  return chosen === 'north' || chosen === 'south' ? chosen : hemisphereFor(timeZone)
}

export const seasonOf = (data: Pick<StageData, 'look' | 'timeZone' | 'day'>): Season => seasonFor(data.day, hemisphereOf(data))
