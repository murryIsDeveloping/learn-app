/** Hash routes, because GitHub Pages cannot serve deep paths. */
import { useSyncExternalStore } from 'react'

/**
 * Screens that every world has. Without `worldId` they belong to the default world, except that home is
 * then the place to choose one. Addresses only name a world when there is a choice.
 */
export type WorldRoute =
  | { screen: 'home'; worldId?: string }
  | { screen: 'review'; worldId?: string; resume?: boolean }
  | { screen: 'showcase' | 'missions' | 'side-quests' | 'profile' | 'glossary' | 'settings' | 'speaking'; worldId?: string }

/** The other two show one module, and that its world. */
export type Route =
  | WorldRoute
  | { screen: 'module'; moduleId: string }
  /** `resume` picks up a saved run without asking first. */
  | { screen: 'lesson'; moduleId: string; lessonId: string; resume?: boolean }

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#?\/?/, '').split('/')
  const world = parts[0] === 'world' && parts[1] ? { worldId: parts[1] } : {}
  const [first, second, third, fourth] = parts[0] === 'world' ? parts.slice(2) : parts
  switch (first) {
    case 'module':
      return second ? { screen: 'module', moduleId: second } : { screen: 'home', ...world }
    case 'play':
      return second && third
        ? { screen: 'lesson', moduleId: second, lessonId: third, ...(fourth === 'continue' && { resume: true }) }
        : { screen: 'home', ...world }
    case 'review':
      return { screen: 'review', ...world, ...(second === 'continue' && { resume: true }) }
    case 'showcase':
    case 'missions':
    case 'side-quests':
    case 'profile':
    case 'glossary':
    case 'settings':
    case 'speaking':
      return { screen: first, ...world }
    default:
      return { screen: 'home', ...world }
  }
}

export function toHash(route: Route): string {
  const world = 'worldId' in route ? `world/${route.worldId}/` : ''
  switch (route.screen) {
    case 'home':
      return `#/${world.slice(0, -1)}`
    case 'module':
      return `#/module/${route.moduleId}`
    case 'lesson':
      return `#/play/${route.moduleId}/${route.lessonId}${route.resume ? '/continue' : ''}`
    case 'review':
      return `#/${world}review${route.resume ? '/continue' : ''}`
    default:
      return `#/${world}${route.screen}`
  }
}

/** Asked before leaving a screen with work in progress. Returns true to stay. */
type LeaveGuard = () => boolean

/** What the browser keeps with every screen in its history, also when the page reloads. */
export interface HistoryEntry {
  /** The screens before this one, oldest first. */
  trail: string[]
  /** See keepWithEntry(). */
  kept?: unknown
}

const HOME = '#/'
/** Browsers keep 50 entries. Staying below that means that every step back really exists. */
export const MAX_TRAIL = 20

/** Null for an entry we did not write yet, which is a screen that was just opened. */
export function readEntry(state: unknown): HistoryEntry | null {
  if (typeof state !== 'object' || state === null) return null
  const { trail, kept } = state as Partial<Record<string, unknown>>
  return Array.isArray(trail) && trail.every((hash) => typeof hash === 'string') ? { trail, kept } : null
}

/** The entry of a screen that opens from `hash`. */
export const entryAfter = (before: HistoryEntry, hash: string): HistoryEntry => ({
  trail: [...before.trail, hash || HOME].slice(-MAX_TRAIL),
})

/** How far back the latest visit to `hash` is, 0 when it is not in the history. */
export function stepsBack({ trail }: HistoryEntry, hash: string): number {
  const index = trail.lastIndexOf(hash)
  return index === -1 ? 0 : trail.length - index
}

let guard: LeaveGuard | null = null
let shownHash = typeof location === 'undefined' ? '' : location.hash
let entry: HistoryEntry = { trail: [] }
if (typeof history !== 'undefined') {
  entry = readEntry(history.state) ?? entry
  history.replaceState(entry, '')
}
/** Where `navigate` is going back to. The browser takes a moment. */
let goingTo: string | null = null
/** The screen that a link or `navigate` is opening. Anything else is a move through the history. */
let opening: string | null = null
const listeners = new Set<() => void>()

export function setLeaveGuard(next: LeaveGuard | null): void {
  guard = next
}

/** Keeps plain data with the screen that is shown now, until another one takes its place. */
export function keepWithEntry(kept: unknown): void {
  entry = { ...entry, kept }
  history.replaceState(entry, '')
}

export const readKept = (): unknown => entry.kept

function onHashChange(): void {
  if (location.hash === shownHash) return
  const isOpened = opening === location.hash
  opening = null
  if (guard?.()) {
    // The back button already moved. Put the lesson back so it can ask first. Only a lesson or review
    // has a guard, so there is always a hash to put back.
    entry = entryAfter(readEntry(history.state) ?? { trail: [] }, location.hash)
    history.pushState(entry, '', shownHash)
    return
  }
  goingTo = null
  // Without a trail we did not write it: the first release did, or the learner typed the address. What
  // is behind it is not known then, and going back too far would leave the app.
  entry = readEntry(history.state) ?? (isOpened ? entryAfter(entry, shownHash) : { trail: [] })
  history.replaceState(entry, '')
  shownHash = location.hash
  window.scrollTo(0, 0)
  listeners.forEach((listener) => listener())
}

function onClick(event: MouseEvent): void {
  const link = event.target instanceof Element ? event.target.closest('a') : null
  if (link?.hash) opening = link.hash
}

export function onRouteChange(listener: () => void): () => void {
  if (listeners.size === 0) {
    window.addEventListener('hashchange', onHashChange)
    window.addEventListener('click', onClick, true)
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size > 0) return
    window.removeEventListener('hashchange', onHashChange)
    window.removeEventListener('click', onClick, true)
  }
}

export const useHash = (): string => useSyncExternalStore(onRouteChange, () => shownHash)

/** How long going back may take before we stop waiting for it. */
const GO_BACK_MS = 500

function replaceWith(hash: string): void {
  history.replaceState({ trail: entry.trail }, '', hash)
  onHashChange()
}

/**
 * `replace` closes the current screen for good: the back button does not return to it. If the learner
 * came from the new screen, this goes back there, because a second copy of it would make the back
 * button seem broken.
 */
export function navigate(route: Route, options: { replace?: boolean } = {}): void {
  if (goingTo !== null) return
  const hash = toHash(route)
  const steps = options.replace ? stepsBack(entry, hash) : 0
  if (steps > 0) {
    goingTo = hash
    history.go(-steps)
    setTimeout(() => {
      if (goingTo !== hash) return
      goingTo = null
      replaceWith(hash)
    }, GO_BACK_MS)
  } else if (options.replace) {
    replaceWith(hash)
  } else {
    opening = hash
    location.hash = hash
  }
}
