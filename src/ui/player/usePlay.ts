import { useRef, useState } from 'react'
import {
  applyMove,
  continueSession,
  currentStep,
  isResumable,
  replayRun,
  runFingerprint,
  startRun,
  type Answer,
  type Move,
  type Run,
  type RunItem,
  type Session,
  type SessionKind,
} from '../../engine/index.ts'
import { cue } from '../lib/feel.ts'
import { dropRun, newRunId, saveRun, type SavedRun } from '../lib/runs.ts'
import { useStore } from '../lib/store.ts'

export interface PlayItem extends RunItem {
  /** Where a review question comes from. */
  source?: string
}

/** Which run to play: a new one, or one that is picked up again. */
export interface RunStart {
  id: string
  /** Where it is saved: a lesson key, or a reviewPlace(). */
  place: string
  /** Decides every shuffle in this run. */
  seed: number
  moves: readonly Move[]
}

export const newRun = (place: string): RunStart => ({
  id: newRunId(),
  place,
  seed: Math.floor(Math.random() * 2 ** 31),
  moves: [],
})

/** The run as it was left, or null, in which case the useless save is removed. */
export function restoreRun(kind: SessionKind, items: readonly RunItem[], saved: SavedRun | null): Run | null {
  if (!saved) return null
  const fits = isResumable(saved.savedAt, Date.now()) && saved.fingerprint === runFingerprint(kind, items)
  const run = fits ? replayRun(kind, items, saved.moves) : null
  if (!run) dropRun(saved.place)
  return run
}

/** The boss is lost with the last shield, so before the learner sees the explanation and moves on. */
export const isLost = (session: Session): boolean => session.shields === 0

/** Connects the engine's run to the screen and saves it after every move. All rules live in the engine. */
export function usePlay(options: {
  kind: SessionKind
  items: readonly PlayItem[]
  start: RunStart
  /** The last shield broke. Gets the lost session while the explanation is still on screen. */
  onLoss: (session: Session) => void
  onEnd: (session: Session) => void
  /** For these steps the sound does not rise with a combo. */
  isQuiet?: (key: string) => boolean
}) {
  const { kind, items, start } = options
  const store = useStore()
  const [state, setState] = useState(() => ({
    run: replayRun(kind, items, start.moves) ?? startRun(kind, items),
    isSaved: start.moves.length > 0,
  }))
  const [fingerprint] = useState(() => runFingerprint(kind, items))
  // Read and written by the handlers, so two taps in one frame cannot count twice.
  const latest = useRef({ run: state.run, moves: start.moves })

  /** Returns the new run, or null when the move did not count. */
  const make = (move: Move): Run | null => {
    const { run, moves } = latest.current
    const next = applyMove(run, items, move)
    if (next === run) return null
    latest.current = { run: next, moves: [...moves, move] }
    const hasEnded = currentStep(next.session) === null
    const isSaved = !hasEnded && saveRun(
      {
        id: start.id,
        place: start.place,
        seed: start.seed,
        keys: items.map((item) => item.key),
        fingerprint,
        moves: latest.current.moves,
        savedAt: Date.now(),
        isLost: isLost(next.session),
      },
      store.getState().progress.countedRuns,
    )
    setState({ run: next, isSaved })
    if (hasEnded) options.onEnd(next.session)
    else if (isLost(next.session)) options.onLoss(continueSession(next.session))
    return next
  }

  const { session, turn, result } = state.run
  const key = currentStep(session)?.key
  return {
    session,
    turn,
    result,
    isSaved: state.isSaved,
    item: items.find((candidate) => candidate.key === key) ?? null,
    answer: (given: Answer) => {
      const isCalm = key !== undefined && options.isQuiet?.(key)
      const next = make(given)
      if (next?.result) cue(next.result.grade.correct ? 'correct' : 'wrong', isCalm ? 0 : Math.min(next.session.combo, 10))
    },
    /** The phrase on screen was understood. Saying it again changes nothing. */
    noteSpoken: () => {
      make({ type: 'spoken' })
    },
    advance: () => {
      make({ type: 'continue' })
    },
  }
}
