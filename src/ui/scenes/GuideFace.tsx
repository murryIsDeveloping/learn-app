/** Bobbin's face, for the guides of other scenes. It is the family likeness. */
import type { Mood } from '../components/Mascot.tsx'

export type GuideMood = Mood | 'speak'

/** For guides without a face for speaking. */
export const silent = (mood: GuideMood): Mood => (mood === 'speak' ? 'idle' : mood)

const BROWS: Partial<Record<GuideMood, string>> = {
  oops: 'M76 62l13-5M124 62l-13-5',
  sad: 'M76 60l13-6M124 60l-13-6',
  brave: 'M75 58l15 7M125 58l-15 7',
  think: 'M76 60l13-2M111 54l14 0',
}

const MOUTHS: Record<GuideMood, string> = {
  idle: 'M93 93q7 6 14 0',
  happy: 'M90 91q10 12 20 0',
  cheer: 'M89 90q11 20 22 0z',
  oops: 'M95 96q5-6 10 0q-5 5-10 0z',
  think: 'M95 95h11',
  sleep: 'M96 94q4 4 8 0',
  brave: 'M92 94q9 3 16-3',
  sad: 'M91 98q9-9 18 0',
  speak: 'M92 90q8-4 16 0q1 13-8 13t-8-13z',
}

const LOOKS: Partial<Record<GuideMood, [number, number]>> = { oops: [0, 3], think: [4, -5], sad: [0, 4] }
const LOW_LID = 'M77 78q9 8 18 0M105 78q9 8 18 0'
const SMILING = 'M77 80q9-12 18 0M105 80q9-12 18 0'

/** The middle is at x = 100, the eyes are at y = 78. `y` moves it down. */
export function GuideFace({ mood, y = 0 }: { mood: GuideMood; y?: number }) {
  const lids = mood === 'happy' || mood === 'cheer' ? SMILING : mood === 'sleep' ? LOW_LID : null
  const isOpen = mood === 'cheer' || mood === 'oops' || mood === 'speak'
  return (
    <g className="guide-face" transform={`translate(0 ${y})`}>
      <circle className="guide-cheek" cx="70" cy="91" r="5.5" />
      <circle className="guide-cheek" cx="130" cy="91" r="5.5" />
      {lids ? <path className="guide-line is-lid" d={lids} /> : (
        <>
          <circle className="guide-eye" cx="86" cy="78" r="11.5" />
          <circle className="guide-eye" cx="114" cy="78" r="11.5" />
          <g fill="#fff" transform={`translate(${(LOOKS[mood] ?? [0, 0]).join(' ')})`}>
            <circle cx="89.5" cy="74" r="4" />
            <circle cx="117.5" cy="74" r="4" />
            <circle cx="83" cy="82" r="1.8" />
            <circle cx="111" cy="82" r="1.8" />
          </g>
        </>
      )}
      {BROWS[mood] && <path className="guide-line" d={BROWS[mood]} />}
      <path className={isOpen ? 'guide-mouth' : 'guide-line'} d={MOUTHS[mood]} />
      {(mood === 'cheer' || mood === 'speak') && <path className="guide-tongue" d="M95 101q5-4 10 0" />}
    </g>
  )
}

export function Zzz() {
  return (
    <g className="guide-zzz">
      <path d="M158 40h11l-11 13h11" />
      <path d="M176 16h15l-15 17h15" />
    </g>
  )
}
