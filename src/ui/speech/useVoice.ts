import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { PlayablePhrase } from '../../content/index.ts'
import { heardParts, type HeardPart } from '../../engine/index.ts'
import { SpeechLog } from './context.ts'
import { checkProblem, micProblem, type VoiceProblem } from './problems.ts'
import { recognise, RecognitionError } from './recognise.ts'
import { startRecording, type Recording } from './recorder.ts'
import { playSound, SLOW_RATE, stopSound } from './sound.ts'

/** One thing at a time, so sound can never end up in a recording. */
export type Doing =
  | 'nothing'
  | 'model'
  | 'slow'
  | 'mine'
  /** Model, then me. */
  | 'compare-model'
  | 'compare-mine'
  | 'asking'
  | 'recording'
  /** The speech service is starting, and then listening. */
  | 'check-starting'
  | 'checking'

export interface VoiceState {
  doing: Doing
  /** The model was played, or it could not be. Then the words may show. */
  hasHeard: boolean
  recording: Recording | null
  heard: HeardPart[] | null
  problem: VoiceProblem | null
}

/** Shorter is a slip of the finger. */
const MIN_SECONDS = 0.4
const PAUSE_MS = 350
const START: VoiceState = { doing: 'nothing', hasHeard: false, recording: null, heard: null, problem: null }

const nameOf = (error: unknown) => (error instanceof RecognitionError ? error.code : error instanceof Error || error instanceof DOMException ? error.name : 'unknown')

/** Everything a step can do with one phrase. Leaving the step stops it all and forgets the recording. */
export function useVoice(phrase: PlayablePhrase) {
  const log = useContext(SpeechLog)
  const [state, setState] = useState(START)
  const change = (changes: Partial<VoiceState>) => setState((before) => ({ ...before, ...changes }))
  const current = useRef(new AbortController())
  const finish = useRef<(() => void) | null>(null)
  const recorded = useRef<Recording | null>(null)
  /** Gets the loudness as `--level`, without drawing the step again for each change. */
  const meter = useRef<HTMLDivElement>(null)

  /** Stops what is going on. The signal tells its code that it no longer counts. */
  const interrupt = useCallback(() => {
    current.current.abort()
    stopSound()
    finish.current = null
  }, [])
  const begin = (doing: Doing): AbortSignal => {
    interrupt()
    current.current = new AbortController()
    setState((before) => ({
      ...before,
      doing,
      problem: null,
      hasHeard: before.hasHeard || before.doing === 'model' || before.doing === 'slow',
    }))
    return current.current.signal
  }
  const fail = (problem: VoiceProblem, error: unknown, changes: Partial<VoiceState> = {}) => {
    log({ kind: 'problem', problem, detail: nameOf(error) })
    change({ doing: 'nothing', problem, ...changes })
  }

  useEffect(
    () => () => {
      interrupt()
      if (recorded.current) URL.revokeObjectURL(recorded.current.url)
      recorded.current = null
    },
    [interrupt],
  )

  const playModel = (isSlow: boolean) =>
    isSlow && phrase.slowUrl === null ? playSound(phrase.audioUrl, SLOW_RATE) : playSound(isSlow ? (phrase.slowUrl ?? '') : phrase.audioUrl)

  /** `isAsked` is false when the app starts by itself, which browsers may refuse. */
  const play = async (kind: 'model' | 'slow', isAsked = true) => {
    const signal = begin(kind)
    try {
      const hasEnded = await playModel(kind === 'slow')
      if (signal.aborted) return
      if (hasEnded) log({ kind: 'played' })
      change({ doing: 'nothing', hasHeard: true })
    } catch (error) {
      if (signal.aborted) return
      if (!isAsked && nameOf(error) === 'NotAllowedError') change({ doing: 'nothing' })
      else fail('no-sound', error, { hasHeard: true })
    }
  }

  const playMine = async (withModel: boolean) => {
    const mine = recorded.current
    if (!mine) return
    const signal = begin(withModel ? 'compare-model' : 'mine')
    try {
      if (withModel) {
        // Something else on the screen may have stopped it.
        if (!(await playModel(false))) return signal.aborted ? undefined : change({ doing: 'nothing' })
        await new Promise((resolve) => setTimeout(resolve, PAUSE_MS))
        if (signal.aborted) return
        change({ doing: 'compare-mine', hasHeard: true })
      }
      const hasEnded = await playSound(mine.url)
      if (signal.aborted) return
      if (hasEnded) log({ kind: 'replayed' })
      change({ doing: 'nothing' })
    } catch (error) {
      if (!signal.aborted) fail('no-sound', error)
    }
  }

  const record = async () => {
    const signal = begin('asking')
    try {
      const active = await startRecording(signal, (level) => meter.current?.style.setProperty('--level', level.toFixed(2)))
      finish.current = active.finish
      change({ doing: 'recording' })
      const recording = await active.result
      if (signal.aborted) return URL.revokeObjectURL(recording.url)
      finish.current = null
      if (recording.seconds < MIN_SECONDS) {
        URL.revokeObjectURL(recording.url)
        return fail('short', null)
      }
      if (recorded.current) URL.revokeObjectURL(recorded.current.url)
      recorded.current = recording
      const { seconds, bytes, type } = recording
      log({ kind: 'recorded', seconds, bytes, type })
      if (recording.isSilent) fail('silent', null, { recording, heard: null })
      else change({ doing: 'nothing', recording, heard: null })
    } catch (error) {
      if (!signal.aborted) fail(micProblem(error), error)
    }
  }

  const check = async () => {
    const signal = begin('check-starting')
    change({ heard: null })
    try {
      const guesses = await recognise(phrase.lang, signal, () => !signal.aborted && change({ doing: 'checking' }))
      if (signal.aborted) return
      const heard = heardParts(phrase, guesses)
      const missed = heard.filter((part) => !part.isHeard).map((part) => part.say)
      log({ kind: 'checked', say: phrase.say, heard: heard.length - missed.length, of: heard.length, missed })
      change({ doing: 'nothing', heard })
    } catch (error) {
      if (!signal.aborted) fail(checkProblem(nameOf(error)), error)
    }
  }

  return {
    ...state,
    meter,
    play,
    playMine,
    record,
    check,
    /** Keeps what was recorded so far. */
    finishRecording: () => finish.current?.(),
    /** Stops playing, or throws away what is being recorded. */
    stop: () => {
      begin('nothing')
    },
  }
}

export type Voice = ReturnType<typeof useVoice>
