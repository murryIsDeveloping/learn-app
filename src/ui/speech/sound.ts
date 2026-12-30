/** Plays recordings, one at a time in the whole app. */

/** For phrases without a slow recording of their own. The pitch stays the same. */
export const SLOW_RATE = 0.7

let stopCurrent: (() => void) | null = null

export function stopSound(): void {
  stopCurrent?.()
}

/** True when it played to its end, false when it was stopped, by the app or by the phone. Rejects when it cannot be played. */
export function playSound(url: string, rate = 1): Promise<boolean> {
  stopSound()
  return new Promise((resolve, reject) => {
    const audio = new Audio(url)
    const finish = (settle: () => void) => {
      if (stopCurrent === stop) stopCurrent = null
      audio.onended = audio.onerror = audio.onpause = null
      settle()
    }
    const stop = () => {
      audio.pause()
      finish(() => resolve(false))
    }
    stopCurrent = stop
    audio.playbackRate = rate
    audio.onended = () => finish(() => resolve(true))
    audio.onerror = () => finish(() => reject(new DOMException('The recording cannot be played', 'NotSupportedError')))
    // A call, another app or the lock screen can pause it too. It also pauses at its end.
    audio.onpause = () => {
      if (!audio.ended) finish(() => resolve(false))
    }
    // Stopping also ends up here. By then the promise is settled, and this changes nothing.
    audio.play().catch((error: unknown) => finish(() => reject(error)))
  })
}
