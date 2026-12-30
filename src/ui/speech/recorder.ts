/** Records the learner. The recording stays in memory: it is never saved and never sent. */

export interface Recording {
  /** A blob address. Whoever holds the recording revokes it. */
  url: string
  seconds: number
  bytes: number
  type: string
  /** Nothing but silence, as when the phone's switch for the microphone is off. */
  isSilent: boolean
}

export interface ActiveRecording {
  finish: () => void
  /** Rejects when it was cancelled or failed. */
  result: Promise<Recording>
}

export const MAX_SECONDS = 10
/** The loudest sample of a quiet room is a little above this, and that of a switched off microphone is 0. */
export const SILENCE = 0.003

/** Follows the loudness, to show that the microphone hears something. */
function watchLevel(stream: MediaStream, onLevel: (level: number) => void) {
  let peak = 0
  let hasListened = false
  let context: AudioContext | null = null
  let frame = 0
  try {
    context = new AudioContext()
    void context.resume()
    const analyser = context.createAnalyser()
    analyser.fftSize = 2048
    context.createMediaStreamSource(stream).connect(analyser)
    const samples = new Float32Array(analyser.fftSize)
    const look = () => {
      analyser.getFloatTimeDomainData(samples)
      const loudest = samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0)
      peak = Math.max(peak, loudest)
      hasListened ||= context?.state === 'running'
      onLevel(Math.min(1, loudest * 3))
      frame = requestAnimationFrame(look)
    }
    look()
  } catch {
    // Only a picture of the sound. Recording works without it.
  }
  return {
    isSilent: () => hasListened && peak < SILENCE,
    stop: () => {
      cancelAnimationFrame(frame)
      void context?.close().catch(() => {})
      onLevel(0)
    },
  }
}

/**
 * Asks for the microphone and starts. Aborting the signal cancels at any moment, also while the phone
 * is still asking. In every case the microphone is let go as soon as the recording ends.
 */
export async function startRecording(signal: AbortSignal, onLevel: (level: number) => void): Promise<ActiveRecording> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    throw new DOMException('This browser cannot record', 'NotSupportedError')
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    // Nothing plays while recording. With echo cancellation, phones treat it like a call and play the rest quietly.
    audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true },
  })
  const release = () => stream.getTracks().forEach((track) => track.stop())
  try {
    signal.throwIfAborted()
    const recorder = new MediaRecorder(stream)
    const chunks: Blob[] = []
    recorder.ondataavailable = (event) => chunks.push(event.data)
    const started = new Promise<number>((resolve) => {
      recorder.onstart = () => resolve(performance.now())
    })
    const finish = () => {
      if (recorder.state !== 'inactive') recorder.stop()
    }
    const level = watchLevel(stream, onLevel)
    const limit = setTimeout(finish, MAX_SECONDS * 1000)
    // Android takes the microphone away from an app that is not in front.
    const onHidden = () => document.hidden && finish()
    document.addEventListener('visibilitychange', onHidden)
    signal.addEventListener('abort', finish)
    const cleanUp = () => {
      release()
      clearTimeout(limit)
      level.stop()
      document.removeEventListener('visibilitychange', onHidden)
      signal.removeEventListener('abort', finish)
    }
    const result = new Promise<Recording>((resolve, reject) => {
      recorder.onerror = () => {
        cleanUp()
        reject(new DOMException('The recording broke off', 'UnknownError'))
      }
      recorder.onstop = async () => {
        const isSilent = level.isSilent()
        cleanUp()
        if (signal.aborted) return reject(signal.reason)
        const blob = new Blob(chunks, { type: recorder.mimeType })
        if (blob.size === 0) return reject(new DOMException('The recording is empty', 'UnknownError'))
        const seconds = (performance.now() - (await started)) / 1000
        resolve({ url: URL.createObjectURL(blob), seconds, bytes: blob.size, type: blob.type, isSilent })
      }
    })
    recorder.start()
    // Only now is the first sound kept.
    await Promise.race([started, result.catch(() => {})])
    return { finish, result }
  } catch (error) {
    release()
    throw error
  }
}
