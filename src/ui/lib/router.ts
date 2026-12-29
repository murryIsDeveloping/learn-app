/** Hash routes, because GitHub Pages cannot serve deep paths. */
import { useSyncExternalStore } from 'react'

export type Route =
  | { screen: 'home' }
  | { screen: 'module'; moduleId: string }
  /** `resume` picks up a saved run without asking first. */
  | { screen: 'lesson'; moduleId: string; lessonId: string; resume?: boolean }
  | { screen: 'review'; resume?: boolean }
  | { screen: 'missions' }
  | { screen: 'side-quests' }
  | { screen: 'profile' }
  | { screen: 'glossary' }
  | { screen: 'settings' }

export function parseRoute(hash: string): Route {
  const [first, second, third, fourth] = hash.replace(/^#?\/?/, '').split('/')
  switch (first) {
    case 'module':
      return second ? { screen: 'module', moduleId: second } : { screen: 'home' }
    case 'play':
      return second && third
        ? { screen: 'lesson', moduleId: second, lessonId: third, ...(fourth === 'continue' && { resume: true }) }
        : { screen: 'home' }
    case 'review':
      return { screen: 'review', ...(second === 'continue' && { resume: true }) }
    case 'missions':
    case 'side-quests':
    case 'profile':
    case 'glossary':
    case 'settings':
      return { screen: first }
    default:
      return { screen: 'home' }
  }
}

export function toHash(route: Route): string {
  switch (route.screen) {
    case 'home':
      return '#/'
    case 'module':
      return `#/module/${route.moduleId}`
    case 'lesson':
      return `#/play/${route.moduleId}/${route.lessonId}${route.resume ? '/continue' : ''}`
    case 'review':
      return `#/review${route.resume ? '/continue' : ''}`
    default:
      return `#/${route.screen}`
  }
}

/** Asked before leaving a screen with work in progress. Returns true to stay. */
type LeaveGuard = () => boolean

let guard: LeaveGuard | null = null
let shownHash = typeof location === 'undefined' ? '' : location.hash
const listeners = new Set<() => void>()

export function setLeaveGuard(next: LeaveGuard | null): void {
  guard = next
}

function onHashChange(): void {
  if (location.hash === shownHash) return
  if (guard?.()) {
    // The back button already moved. Put the lesson back so it can ask first.
    history.pushState(null, '', shownHash || '#/')
    return
  }
  shownHash = location.hash
  window.scrollTo(0, 0)
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener('hashchange', onHashChange)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('hashchange', onHashChange)
  }
}

export const useHash = (): string => useSyncExternalStore(subscribe, () => shownHash)

export function navigate(route: Route, options: { replace?: boolean } = {}): void {
  const hash = toHash(route)
  if (options.replace) {
    history.replaceState(null, '', hash)
    onHashChange()
  } else {
    location.hash = hash
  }
}
