/** The world a screen belongs to, with the progress and the look of that world only. */
import { createContext, useContext, useMemo } from 'react'
import { catalog, type WorldContent } from '../../content/index.ts'
import {
  changeWorld,
  daysAway,
  dueSteps,
  levelInfo,
  localDay,
  parseStepKey,
  pickQuickReview,
  playedUnits,
  waitingBookmarks,
  worldView,
  type BookmarkEntry,
  type Clock,
  type LevelInfo,
  type Progress,
  type StageData,
  type StepKey,
  type WorldView,
} from '../../engine/index.ts'
import { quietSceneOf, sceneOf, type Scene } from '../scenes/index.ts'
import { useClock } from './clock.ts'
import type { Route, WorldRoute } from './router.ts'
import { useProgress, useStore } from './store.ts'
import { useIsQuiet } from './tone.tsx'

/** Null outside a world, where the default world stands in. */
export const WorldContext = createContext<WorldContent | null>(null)

/** Worlds with something to play. */
export const openWorlds = (): WorldContent[] => catalog.worlds.filter(({ modules }) => modules.length > 0)

/** With one world there is nothing to choose, and nothing on screen or in an address speaks of worlds. */
export const hasChoice = (): boolean => openWorlds().length > 1

/** Null when the address names a world that is not there. */
export function worldOfRoute(route: Route): WorldContent | null {
  if ('moduleId' in route) return catalog.worldOf(route.moduleId)
  if (route.worldId === undefined) return catalog.worldOf('')
  return openWorlds().find(({ world }) => world.id === route.worldId) ?? null
}

/** The first screen, where the learner picks a world. */
export const isChooser = (route: Route): boolean => route.screen === 'home' && route.worldId === undefined && hasChoice()

export interface CurrentWorld extends WorldContent {
  scene: Scene
  /** Progress in this world. Read-only: change it with useChangeWorld(). */
  progress: WorldView
  level: LevelInfo
  /** Pass this to dueSteps(): the steps that exist in this world. */
  hasStep: (key: StepKey) => boolean
}

export const hasStepIn = (content: WorldContent) => (key: StepKey): boolean =>
  catalog.hasStep(key) && content.modules.some(({ id }) => id === parseStepKey(key)?.moduleId)

/** Questions for a side quest from this world. Those whose module is gone show up in the default world. */
export const waitingIn = ({ world }: WorldContent, progress: Pick<Progress, 'bookmarks'>): BookmarkEntry[] =>
  waitingBookmarks(progress, catalog.modules).filter((bookmark) => catalog.worldOf(bookmark.module).world.id === world.id)

export function describeWorld(content: WorldContent, progress: Progress): CurrentWorld {
  const view = worldView(progress, content.world.id)
  return {
    ...content,
    scene: sceneOf(content.world),
    progress: view,
    level: levelInfo(view.xp, content.world.ranks),
    hasStep: hasStepIn(content),
  }
}

/** What the pictures of a scene show. */
export function stageOf({ modules, progress, level, hasStep }: CurrentWorld, clock: Clock): StageData {
  const day = localDay(clock)
  return {
    units: playedUnits(modules, progress.lessons),
    due: pickQuickReview(dueSteps(progress.review, day, hasStep)).length,
    daysAway: daysAway(progress.days, day),
    day,
    timeZone: clock.timeZone,
    level: level.level,
    look: progress.look,
  }
}

const useContent = (): WorldContent => useContext(WorldContext) ?? catalog.worldOf('')

export function useWorld(): CurrentWorld {
  const content = useContent()
  const progress = useProgress()
  const scene = useScene()
  return useMemo(() => ({ ...describeWorld(content, progress), scene }), [content, progress, scene])
}

/** The quiet version of it around a serious lesson. */
export function useScene(): Scene {
  const scene = sceneOf(useContent().world)
  return useIsQuiet() ? quietSceneOf(scene) : scene
}

/** Saves what the learner picked for the look of this world. */
export function useChangeLook() {
  const change = useChangeWorld()
  return (changes: Record<string, string>): void => {
    change((progress) => ({ progress: { ...progress, look: { ...progress.look, ...changes } } }))
  }
}

export function useStage(): StageData {
  const world = useWorld()
  const clock = useClock()
  return useMemo(() => stageOf(world, clock), [world, clock])
}

/** Turns "review" into "review of this world". Every link to a screen of a world goes through it. */
export function useHere(): <T extends WorldRoute>(route: T) => T {
  const { id } = useContent().world
  return (route) => (hasChoice() ? { ...route, worldId: id } : route)
}

/** Changes and saves the progress of this world. Returns what `change` returned. */
export function useChangeWorld() {
  const store = useStore()
  const worldId = useContent().world.id
  return <T extends { progress: WorldView }>(change: (progress: WorldView) => T) =>
    store.update((progress) => changeWorld(progress, worldId, change))
}
