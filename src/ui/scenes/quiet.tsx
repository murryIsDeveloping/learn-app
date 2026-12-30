/** Any scene for serious lessons: the same place, without a rival, jokes or cheering. */
import type { GuideMood } from './GuideFace.tsx'
import type { Lines, Scene, Words } from './types.ts'

const QUIET_LINES: Lines = {
  right: ['That is right.', 'Yes.', 'Good to know.'],
  rightAgain: ['Yes, now it is right.'],
  onFire: ['That is right.', 'Yes.', 'Good to know.'],
  wrong: ['Not this one.', 'It is something else.'],
  // Nobody says these, because there is no rival.
  taunts: { start: [''], gloat: [''], hit: [''], desperate: [''], beaten: [''] },
}

const QUIET_WORDS: Pick<Words, 'lessonDone' | 'bossDone' | 'bossIntro' | 'bossLost' | 'bossRetry'> = {
  lessonDone: 'Lesson finished',
  bossDone: 'Unit finished',
  bossIntro: (shields) => `Questions about this whole unit. Take your time. You have ${shields} shields, and each mistake uses one.`,
  bossLost: 'Not yet',
  bossRetry: 'Try again',
}

/** Calm, but still thinking or asleep when it was. */
export const calmMood = (mood: GuideMood | undefined): GuideMood => (mood === 'think' || mood === 'sleep' ? mood : 'idle')

function makeQuiet(scene: Scene): Scene {
  const { Guide, QuietGuide, words } = scene
  return {
    ...scene,
    Guide: QuietGuide ?? (({ mood, ...props }) => <Guide mood={calmMood(mood)} {...props} />),
    Rival: () => null,
    words: { ...words, ...QUIET_WORDS },
    lines: QUIET_LINES,
  }
}

/** One each, or React would take the guide for a new one every time. */
const quietScenes = new WeakMap<Scene, Scene>()

export function quietSceneOf(scene: Scene): Scene {
  const known = quietScenes.get(scene) ?? makeQuiet(scene)
  quietScenes.set(scene, known)
  return known
}
