import type { ComponentType } from 'react'
import type { NodeStatus, StageData } from '../../engine/index.ts'
import type { Unit } from '../../content/index.ts'
import type { SnufferMood as RivalMood } from '../components/Mascot.tsx'
import type { GuideMood } from './GuideFace.tsx'

/** What the guide and the rival say. Each list has at least one line. */
export interface Lines {
  right: readonly string[]
  /** Right at the second try. */
  rightAgain: readonly string[]
  /** Four or more in a row. */
  onFire: readonly string[]
  wrong: readonly string[]
  taunts: Record<'start' | 'gloat' | 'hit' | 'desperate' | 'beaten', readonly string[]>
}

/** Everything that is said differently in each world. Buttons and labels are the same everywhere. */
export interface Words {
  /** On the card of the world, after the level, as in "71 lamps lit". */
  progress: (data: StageData) => string
  /** On the same card. `count` is at least 1. */
  dueTag: (count: number) => string
  /** On the home screen, for what the picture shows and no other text says. */
  homeNote?: (data: StageData) => string | null
  /** Next to a number of finished lessons, as in "3 of 8 lit". */
  finished: string
  /** For a module without a finished lesson, as in "8 lamps to light". */
  toDo: string
  allFinished: string
  finishedStat: string
  lessonDone: string
  /** On the picture, after a lesson that was finished for the first time. */
  finishTag?: (stars: number) => string
  bossDone: string
  /** Under the title of a finished unit. */
  unitDone?: string
  /** What a new level brings to the scene. */
  levelNews?: (levelBefore: number, levelAfter: number) => string | null
  goalReached: string
  goalIcon: string
  /** Everything in this world is finished. */
  allDone: { title: string; text: string }
  /** Some questions are due for review. The overview has room for the number. */
  due: (count: number) => string
  dueCount: (count: number) => string
  dueText: string
  nothingDue: string
  reviewDone: string
  /** On a lesson that is not open yet. */
  locked: string
  lockedTitle: string
  lockedText: string
  bossIntro: (shields: number) => string
  bossLost: string
  bossRetry: string
}

/** A lesson on the path of a unit. The piece of the path after it is walked once it is finished. */
export interface PathPoint {
  x: number
  y: number
  isDone: boolean
}

export interface FinishProps {
  kind: 'lesson' | 'boss' | 'review'
  /** A lesson or boss that was finished for the first time just now. It is the newest one in `data`. */
  isFirst: boolean
  /** When other news needs the room. */
  isSmall: boolean
  /** After a serious lesson: no cheering and no rival. */
  isQuiet?: boolean
  data: StageData
}

export interface ScreenProps {
  data: StageData
  /** Saves choices. Names and values are short plain strings, and what is not named stays as it is. */
  onLook: (changes: Record<string, string>) => void
}

/** A unit as its sign shows it. */
export type SignUnit = Pick<Unit, 'title' | 'icon' | 'place'> & { moduleId: string; unitId: string }

/**
 * How a world looks. Pictures are decorative and get everything as props: whatever they show is also
 * said in text. A new scene is an entry in SCENES (content/schema.ts) and in the registry.
 */
export interface Scene {
  /** Goes on <html> inside the world, and on its card in the chooser. Colours and shapes in CSS hang on it. */
  className: string
  /** The phone's status bar, the same as --bg. */
  bar: Record<'light' | 'dark', string>
  Guide: ComponentType<{ mood?: GuideMood; size?: number }>
  /** For serious lessons. Without one it is the guide in a calm mood. */
  QuietGuide?: ComponentType<{ mood?: GuideMood; size?: number }>
  Rival: ComponentType<{ mood?: RivalMood; size?: number }>
  /** One lesson on the path. */
  LessonMark: ComponentType<{ status: NodeStatus; stars: number; size: number; data: StageData }>
  /** The path of a unit, inside an <svg>. */
  PathLine: ComponentType<{ points: readonly PathPoint[] }>
  /** How far each lesson leans from the middle, in turn. At most 84 to either side. */
  leans: readonly number[]
  /** Whether the stars of a lesson are part of its title, or right below its mark. */
  hasStarsInTitle: boolean
  /** Above the title of a unit, instead of its icon. */
  UnitSign?: ComponentType<{ unit: SignUnit; previous?: SignUnit | undefined; next?: SignUnit | undefined; isLocked: boolean }>
  /** Today's XP as a share of the goal, which may be more than 1. */
  DayMeter: ComponentType<{ share: number }>
  /** Beside the next lesson on the home screen. */
  HomePicture: ComponentType<{ next: 'lesson' | 'boss' | 'nothing'; data: StageData }>
  /** The top of the card in the chooser, 380 by 172 at least. */
  CardPicture: ComponentType<{ data: StageData }>
  /** At the top of the result. */
  FinishPicture: ComponentType<FinishProps>
  /** Under the title of the result. */
  FinishNews?: ComponentType<FinishProps>
  /** A screen of its own, opened from the picture on the home screen. */
  showcase?: { title: string; Screen: ComponentType<ScreenProps> }
  /** For the settings screen of this world. */
  SceneSettings?: ComponentType<ScreenProps>
  words: Words
  lines: Lines
}
