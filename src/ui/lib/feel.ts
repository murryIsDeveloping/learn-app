/** Sound and vibration. Sounds are synthesised, so there are no files to load. */
import type { Settings } from '../../engine/index.ts'

type Cue = 'tap' | 'correct' | 'wrong' | 'win' | 'lose' | 'lamp'
/** Frequency in hertz, start and length in seconds. */
type Note = [frequency: number, start: number, length: number]

const NOTES: Record<Cue, Note[]> = {
  tap: [[520, 0, 0.05]],
  lamp: [[880, 0, 0.09], [1320, 0.05, 0.16]],
  correct: [[660, 0, 0.1], [990, 0.08, 0.2]],
  wrong: [[230, 0, 0.14], [174, 0.11, 0.24]],
  win: [[523, 0, 0.14], [659, 0.11, 0.14], [784, 0.22, 0.14], [1047, 0.33, 0.45]],
  lose: [[330, 0, 0.2], [277, 0.18, 0.2], [220, 0.36, 0.5]],
}
const BUZZ: Partial<Record<Cue, number | number[]>> = {
  tap: 8,
  lamp: 12,
  correct: 18,
  wrong: [30, 50, 30],
  win: [25, 40, 25, 40, 70],
  lose: [70, 60, 90],
}

let settings: Pick<Settings, 'sound' | 'haptics'> = { sound: false, haptics: false }
let context: AudioContext | null = null

export function configureFeel(next: Pick<Settings, 'sound' | 'haptics'>): void {
  settings = next
}

/** Whether the app may make a sound that nobody tapped for. */
export const isSoundOn = (): boolean => settings.sound

/** `lift` raises the pitch in semitones, so a growing combo sounds better and better. */
export function cue(name: Cue, lift = 0): void {
  try {
    const buzz = BUZZ[name]
    if (settings.haptics && buzz !== undefined) navigator.vibrate?.(buzz)
    if (!settings.sound) return
    context ??= new AudioContext()
    void context.resume()
    const now = context.currentTime
    for (const [frequency, start, length] of NOTES[name]) {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = name === 'wrong' || name === 'lose' ? 'triangle' : 'sine'
      oscillator.frequency.value = frequency * 2 ** (lift / 12)
      gain.gain.setValueAtTime(0.0001, now + start)
      gain.gain.exponentialRampToValueAtTime(0.16, now + start + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + length)
      oscillator.connect(gain).connect(context.destination)
      oscillator.start(now + start)
      oscillator.stop(now + start + length + 0.02)
    }
  } catch {
    // Feedback is a bonus. Never let it break a lesson.
  }
}
