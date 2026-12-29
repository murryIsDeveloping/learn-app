/**
 * Side quests grow from one lesson, and bookmarks are the learner's requests for them. A bookmark is
 * "ready" when a side quest lists its code. That is worked out each time and never stored.
 */
import type { Module, SideQuest } from '../content/schema.ts'
import type { Progress } from './progress.ts'
import { pickOne, type Rng } from './random.ts'

export interface Bookmark {
  module: string
  lesson: string
  /** Null when it is about the whole lesson. */
  step: string | null
  /** May be empty: "I want to go deeper here". */
  question: string
  /** Epoch milliseconds. */
  createdAt: number
}

export type BookmarkEntry = Bookmark & { code: string }
export type SideQuestModule = Module & { sideQuest: SideQuest }

export const MAX_QUESTION = 300
/** No 0, 1, i, l or o, which are easy to mix up. */
const CODE_LETTERS = [...'23456789abcdefghjkmnpqrstuvwxyz']
const CODE_LENGTH = 5

export const isSideQuest = (module: Module): module is SideQuestModule => module.sideQuest !== undefined

/** Everything for the main list. A side quest never belongs there, even if its lesson is gone. */
export const mainModules = (modules: readonly Module[]): Module[] => modules.filter((module) => !isSideQuest(module))

/** The branches of one lesson. */
export function sideQuestsFrom(modules: readonly Module[], moduleId: string, lessonId: string): SideQuestModule[] {
  return modules
    .filter(isSideQuest)
    .filter(({ sideQuest: { from } }) => from.module === moduleId && from.lesson === lessonId)
}

export function newBookmarkCode(rng: Rng, taken: Progress['bookmarks'], modules: readonly Module[]): string {
  for (;;) {
    const code = Array.from({ length: CODE_LENGTH }, () => pickOne(CODE_LETTERS, rng)).join('')
    // A code that a side quest already lists would be ready at once.
    if (!Object.hasOwn(taken, code) && !findAnswer(modules, code)) return code
  }
}

/** The side quest that answers a bookmark. */
export function findAnswer(modules: readonly Module[], code: string): SideQuestModule | null {
  return modules.filter(isSideQuest).find(({ sideQuest }) => sideQuest.bookmarks?.includes(code)) ?? null
}

/** Adds a bookmark or changes it. An edit also brings back one that was deleted in another tab. */
export function saveBookmark(progress: Progress, { code, ...bookmark }: BookmarkEntry): Progress {
  const question = tidyQuestion(bookmark.question)
  return { ...progress, bookmarks: { ...progress.bookmarks, [code]: { ...bookmark, question } } }
}

export function deleteBookmark(progress: Progress, code: string): Progress {
  const { [code]: _, ...bookmarks } = progress.bookmarks
  return { ...progress, bookmarks }
}

/** One line, because a request has one line per field. */
export function tidyQuestion(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, MAX_QUESTION).trimEnd()
}

/** Bookmarks that no side quest answers yet, the newest first. */
export function waitingBookmarks(progress: Pick<Progress, 'bookmarks'>, modules: readonly Module[]): BookmarkEntry[] {
  return Object.entries(progress.bookmarks)
    .map(([code, bookmark]) => ({ code, ...bookmark }))
    .filter(({ code }) => !findAnswer(modules, code))
    .toSorted((a, b) => b.createdAt - a.createdAt || a.code.localeCompare(b.code))
}

/** The text that the `side-quest` skill understands. Changing it means changing that skill. */
export function formatRequest(bookmarks: readonly BookmarkEntry[]): string {
  return bookmarks
    .map(({ code, module, lesson, step, question }) =>
      [
        'Build a side quest',
        `From: ${module}/${lesson}${step ? `#${step}` : ''}`,
        `Bookmark: ${code}`,
        ...(tidyQuestion(question) ? [`Question: ${tidyQuestion(question)}`] : []),
      ].join('\n'),
    )
    .join('\n\n')
}
