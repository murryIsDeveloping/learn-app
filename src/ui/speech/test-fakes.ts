/** Stand-ins for the browser's sound and microphone. Only for tests. */
import { act } from 'react'
import { vi } from 'vitest'

export class FakeAudio {
  static played: FakeAudio[] = []
  /** Makes the next play() fail with this name. */
  static failWith: string | null = null
  static get last() {
    return FakeAudio.played.at(-1) as FakeAudio
  }
  onended: (() => void) | null = null
  onerror: (() => void) | null = null
  playbackRate = 1
  isPaused = false
  src: string
  constructor(src: string) {
    this.src = src
    FakeAudio.played.push(this)
  }
  pause() {
    this.isPaused = true
  }
  play() {
    const name = FakeAudio.failWith
    return name ? Promise.reject(new DOMException('no', name)) : Promise.resolve()
  }
}

export class FakeTrack {
  isStopped = false
  stop() {
    this.isStopped = true
  }
}

export class FakeRecorder {
  static last: FakeRecorder
  static size = 2000
  state = 'inactive'
  mimeType = 'audio/webm'
  ondataavailable: ((event: { data: Blob }) => void) | null = null
  onstart: (() => void) | null = null
  onstop: (() => void) | null = null
  onerror: (() => void) | null = null
  constructor() {
    FakeRecorder.last = this
  }
  start() {
    this.state = 'recording'
    queueMicrotask(() => this.onstart?.())
  }
  stop() {
    this.state = 'inactive'
    queueMicrotask(() => {
      this.ondataavailable?.({ data: new Blob(['x'.repeat(FakeRecorder.size)]) })
      this.onstop?.()
    })
  }
}

/** Loudness of the fake microphone, 0 to 1, and whether the browser lets us measure it. */
export const room = { loudness: 0.5, state: 'running' }
class FakeAudioContext {
  state = room.state
  resume = async () => {}
  close = async () => {}
  createAnalyser = () => ({ fftSize: 0, getFloatTimeDomainData: (samples: Float32Array) => samples.fill(-room.loudness) })
  createMediaStreamSource = () => ({ connect: () => {} })
}

export class FakeRecogniser {
  static last: FakeRecogniser
  static made = 0
  lang = ''
  isAborted = false
  isStopped = false
  onaudiostart: (() => void) | null = null
  onresult: ((event: unknown) => void) | null = null
  onerror: ((event: { error: string }) => void) | null = null
  onend: (() => void) | null = null
  constructor() {
    FakeRecogniser.last = this
    FakeRecogniser.made++
  }
  start() {}
  stop() {
    this.isStopped = true
  }
  abort() {
    this.isAborted = true
  }
  /** One result with these guesses. */
  hear(guesses: string[], isFinal = true) {
    this.onresult?.({ results: [Object.assign(guesses.map((transcript) => ({ transcript })), { isFinal })] })
  }
}

export const mic = {
  tracks: [] as FakeTrack[],
  requests: [] as MediaStreamConstraints[],
  /** Replaced by tests that refuse or delay. */
  answer: async (): Promise<unknown> => mic.open(),
  open: () => {
    const track = new FakeTrack()
    mic.tracks.push(track)
    return { getTracks: () => [track] }
  },
}

export const revoked: string[] = []

export function installFakes() {
  FakeAudio.played = []
  FakeAudio.failWith = null
  FakeRecorder.size = 2000
  FakeRecogniser.made = 0
  HTMLDialogElement.prototype.showModal ??= function () {}
  room.loudness = 0.5
  room.state = 'running'
  mic.tracks = []
  mic.requests = []
  mic.answer = async () => mic.open()
  revoked.length = 0
  let made = 0
  vi.stubGlobal('Audio', FakeAudio)
  vi.stubGlobal('MediaRecorder', FakeRecorder)
  vi.stubGlobal('AudioContext', FakeAudioContext)
  vi.stubGlobal('webkitSpeechRecognition', FakeRecogniser)
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:${++made}`)
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation((url) => void revoked.push(url))
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      getUserMedia: (constraints: MediaStreamConstraints) => {
        mic.requests.push(constraints)
        return mic.answer()
      },
    },
  })
}

/** Lets everything that is ready happen, and time pass. */
export const settle = (milliseconds = 0) => act(() => vi.advanceTimersByTimeAsync(milliseconds))
