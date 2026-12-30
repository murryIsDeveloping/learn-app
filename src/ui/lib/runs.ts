/**
 * Unfinished lessons, bosses and reviews, kept on this device so that a closed app loses nothing.
 * They are separate from progress, which only ever changes when a run ends.
 */
import { z } from '../../content/zod.ts'
import { hashString, isResumable, type Move } from '../../engine/index.ts'

export interface SavedRun {
  /** One id for the whole run, however often it is picked up again. */
  id: string
  /** A lesson key, or a reviewPlace(). Each place keeps its latest run. */
  place: string
  seed: number
  /** Step keys in order. A review needs them to find its questions again. */
  keys: string[]
  fingerprint: number
  moves: readonly Move[]
  savedAt: number
  /** The boss is lost and already counted, but the learner has not seen the end yet. */
  isLost?: boolean | undefined
}

const REVIEW = 'review'
/** Every world has its own unfinished review. The default world has the place from before there were worlds. */
export const reviewPlace = (world: { id: string; default?: true | undefined }): string => (world.default ? REVIEW : `${REVIEW}:${world.id}`)
/** Lesson keys have a slash and no colon. */
const isReview = ({ place }: SavedRun): boolean => place === REVIEW || place.startsWith(`${REVIEW}:`)
const KEY = 'learn-app:runs'

const runSchema = z.object({
  id: z.string(),
  place: z.string(),
  seed: z.number(),
  keys: z.array(z.string()),
  fingerprint: z.number(),
  // Playing them back checks the rest.
  moves: z.array(z.custom<Move>((move) => typeof move === 'object' && move !== null && 'type' in move)),
  savedAt: z.number(),
  isLost: z.boolean().optional(),
})
const fileSchema = z.object({ runs: z.array(z.unknown()) })
/** Each run is stored as text next to its checksum, so any damage shows. */
const entrySchema = z.object({ text: z.string(), check: z.number() })

/** Used when the browser blocks storage. */
let memory: SavedRun[] = []

function readEntry(entry: unknown): SavedRun[] {
  try {
    const { text, check } = entrySchema.parse(entry)
    return hashString(text) === check ? [runSchema.parse(JSON.parse(text))] : []
  } catch {
    return []
  }
}

function read(): SavedRun[] {
  let text: string | null
  try {
    text = localStorage.getItem(KEY)
  } catch {
    return memory
  }
  try {
    return fileSchema.parse(JSON.parse(text ?? '')).runs.flatMap(readEntry)
  } catch {
    // Nothing saved yet, or damaged.
    return []
  }
}

/** False when nothing could be stored. */
function write(runs: SavedRun[]): boolean {
  memory = runs
  try {
    const entries = runs.map((run) => {
      const text = JSON.stringify(run)
      return { text, check: hashString(text) }
    })
    localStorage.setItem(KEY, JSON.stringify({ runs: entries }))
    return true
  } catch {
    return false
  }
}

export const newRunId = (): string => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

/**
 * Whether there is anything left to show. A counted run can still be in the file: it is not removed
 * when it ends, so that it is never lost before the progress it became part of is saved.
 */
const isOpen = (run: SavedRun, now: number, counted: readonly string[]): boolean =>
  isResumable(run.savedAt, now) && (run.isLost === true || !counted.includes(run.id))

/** False when it was not stored. `counted` is `progress.countedRuns`, here and below. */
export function saveRun(run: SavedRun, counted: readonly string[]): boolean {
  // Another tab may have finished this very run.
  if (!isOpen(run, run.savedAt, counted)) return false
  const others = read().filter((other) => other.place !== run.place && isOpen(other, run.savedAt, counted))
  return write([...others, run])
}

export function readRun(place: string, now: number, counted: readonly string[]): SavedRun | null {
  return read().find((run) => run.place === place && isOpen(run, now, counted)) ?? null
}

/** Lessons and bosses that can go on, latest first. */
export function readLessonRuns(now: number, counted: readonly string[]): SavedRun[] {
  return read()
    .filter((run) => !isReview(run) && !run.isLost && isOpen(run, now, counted))
    .toSorted((a, b) => b.savedAt - a.savedAt)
}

export function dropRun(place: string): void {
  write(read().filter((run) => run.place !== place))
}

/** For a reset or an import: old runs do not belong to the new progress. */
export function dropAllRuns(): void {
  write([])
}
