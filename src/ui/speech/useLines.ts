import { useCallback, useEffect, useRef, useState } from 'react'
import { playSound, SLOW_RATE, stopSound } from './sound.ts'

export interface LineSound {
  /** Null when there is no recording. Then playing it fails. */
  voice: { audioUrl: string; slowUrl: string | null } | null
  pauseMs: number
}

export interface LinesState {
  /** The line that plays, or where it stopped. */
  at: number
  /** `interrupted`: by the phone, not by the learner. */
  doing: 'nothing' | 'playing' | 'paused' | 'interrupted' | 'failed'
  isSlow: boolean
  /** One line only, not the whole conversation. */
  isSingle: boolean
  /** It was played to its end at least once. */
  hasHeardAll: boolean
}

const START: LinesState = { at: 0, doing: 'nothing', isSlow: false, isSingle: false, hasHeardAll: false }

/** Plays the lines of a conversation one after the other. Leaving the step stops it. */
export function useLines(lines: readonly LineSound[]) {
  const [state, setState] = useState(START)
  const change = (changes: Partial<LinesState>) => setState((before) => ({ ...before, ...changes }))
  const current = useRef<AbortController | null>(null)

  /** True when something was playing. */
  const halt = useCallback((): boolean => {
    const wasPlaying = current.current !== null
    current.current?.abort()
    current.current = null
    if (wasPlaying) stopSound()
    return wasPlaying
  }, [])

  useEffect(() => {
    const leave = () => {
      if (document.visibilityState === 'hidden' && halt()) setState((before) => ({ ...before, doing: 'interrupted' }))
    }
    document.addEventListener('visibilitychange', leave)
    return () => {
      document.removeEventListener('visibilitychange', leave)
      halt()
    }
  }, [halt])

  const run = async (from: number, to: number, isSlow: boolean, isSingle: boolean) => {
    halt()
    const control = new AbortController()
    const { signal } = control
    current.current = control
    const end = (changes: Partial<LinesState>) => {
      current.current = null
      change(changes)
    }
    for (let at = from; at < to; at++) {
      change({ at, doing: 'playing', isSlow, isSingle })
      const line = lines[at]
      try {
        if (!isSingle && line) await new Promise((resolve) => setTimeout(resolve, line.pauseMs))
        if (signal.aborted) return
        if (!line?.voice) throw new Error('There is no recording')
        const { audioUrl, slowUrl } = line.voice
        const hasEnded = await (isSlow && slowUrl === null ? playSound(audioUrl, SLOW_RATE) : playSound(isSlow && slowUrl !== null ? slowUrl : audioUrl))
        if (signal.aborted) return
        if (!hasEnded) return end({ doing: 'interrupted' })
      } catch {
        if (!signal.aborted) end({ doing: 'failed' })
        return
      }
    }
    end({ doing: 'nothing', ...(!isSingle && { hasHeardAll: true }) })
  }

  return {
    ...state,
    playAll: (isSlow = false) => void run(0, lines.length, isSlow, false),
    playLine: (index: number) => void run(index, index + 1, false, true),
    /** From the start of the line where it stopped. */
    goOn: () => void run(state.at, state.isSingle ? state.at + 1 : lines.length, state.isSlow, state.isSingle),
    pause: () => {
      if (halt()) change({ doing: 'paused' })
    },
    stop: () => {
      halt()
      change({ doing: 'nothing' })
    },
  }
}

export type Lines = ReturnType<typeof useLines>
