import type { SnufferMood } from '../../components/Mascot.tsx'
import { disc } from '../../lib/shapes.ts'

const puffs = (list: readonly (readonly [number, number, number])[]) => list.map(([x, y, radius]) => disc(x, y, radius)).join('')
const STORM = puffs([[42, 96, 27], [66, 62, 29], [106, 48, 31], [146, 66, 28], [162, 102, 25], [58, 124, 26], [100, 128, 31], [138, 126, 26], [102, 92, 40]])
/** The same cloud, only with less air. */
const SMALLER = puffs([[56, 100, 22], [76, 72, 23], [106, 62, 25], [136, 74, 23], [148, 104, 20], [68, 122, 21], [102, 126, 25], [130, 122, 21], [102, 96, 34]])
const CALM = puffs([[62, 112, 26], [96, 94, 34], [134, 108, 28], [100, 122, 30]])

const LAUGH = 'M66 108q12-8 24 0t24 0 22 0q0 30-35 30t-35-30z'
const MOUTHS: Record<Exclude<SnufferMood, 'beaten' | 'desperate'>, string> = {
  smug: 'M74 112q9-7 18 0t18 0 18 0q-2 22-27 22t-27-22z',
  won: LAUGH,
  gloat: LAUGH,
  hit: disc(102, 122, 9),
}

/** What it is made of: alarms, clocks and shouting. */
function Racket({ mood }: { mood: SnufferMood }) {
  if (mood === 'desperate') return <path className="kerfuffle-shout" d="M166 40v10M166 56v.5" />
  return (
    <g className="kerfuffle-racket">
      <path className="kerfuffle-scribble" d="M20 60c-10-14 6-26 14-14M184 84c12-8 18 8 8 14M30 144c-10 8-2 20 8 14" />
      <g transform="rotate(-16 44 26)">
        <path className="kerfuffle-alarm" d="M30 32c0-20 28-20 28 0z" /><rect className="kerfuffle-pale" x="26" y="31" width="36" height="7" rx="3" />
        <path className="kerfuffle-shout is-thin" d="M44 10V4M25 16l-5-4M63 16l5-4" />
      </g>
      <g transform="rotate(14 160 26)"><circle className="kerfuffle-pale" cx="160" cy="28" r="14" /><path className="kerfuffle-hands" d="M160 20v8l6 4M147 14l-5-5M173 14l5-5" /></g>
      <path className="kerfuffle-shout" d={`M182 136v10M182 153v.5${mood === 'hit' ? '' : 'M100 0v9M100 14v.5'}`} />
    </g>
  )
}

/** The Kerfuffle: everybody panicking at once. Every boss. A win turns it into a small white cloud. */
export function Kerfuffle({ mood = 'smug', size = 130 }: { mood?: SnufferMood; size?: number }) {
  const isWell = mood === 'beaten'
  const isScared = mood === 'desperate'
  const cloud = isWell ? CALM : isScared ? SMALLER : STORM
  return (
    <svg className={`rival kerfuffle is-${mood}`} viewBox="0 -4 200 184" width={size} height={size * 0.92} aria-hidden="true">
      {!isWell && <Racket mood={mood} />}
      <g className="rival-body">
        <path className="kerfuffle-outline" d={cloud} />
        <path className="kerfuffle-cloud" d={cloud} />
        <path className="kerfuffle-swirls" d={isWell ? 'M66 96c5-10 14-17 25-19' : isScared ? 'M62 74c6-10 14-14 24-15M138 116c7-3 10-8 10-15' : 'M50 60c8-14 20-20 34-20M150 118c10-4 15-12 14-22M44 112c4 10 12 16 22 17M128 60c10-4 22 2 24 12s-8 16-15 11'} />
        {isWell && (
          <>
            <path className="rival-smile" d="M74 106q9-11 18 0M108 106q9-11 18 0M91 119q9 9 18 0" />
            <circle className="guide-cheek" cx="70" cy="119" r="6" /><circle className="guide-cheek" cx="130" cy="119" r="6" />
          </>
        )}
        {isScared && (
          <>
            <path className="rival-eye" d={disc(84, 92, 12) + disc(120, 92, 12)} />
            <circle className="rival-pupil" cx="84" cy="94" r="3" /><circle className="rival-pupil" cx="120" cy="94" r="3" />
            <path className="rival-mouth" d="M84 120l6-6 6 6 6-6 6 6 6-6 6 6" /><path className="rival-sweat" d="M60 78c-6 9-7 15-1 17s9-7 1-17Z" />
          </>
        )}
        {!isWell && !isScared && (
          <>
            <path className="rival-eye" d="M66 80l28 9c0 11-7 15-14 15s-14-8-14-24ZM138 80l-28 9c0 11 7 15 14 15s14-8 14-24Z" />
            <circle className="rival-pupil" cx="83" cy="94" r="4" /><circle className="rival-pupil" cx="121" cy="94" r="4" />
            <path className="rival-pupil" d={MOUTHS[mood]} />
          </>
        )}
      </g>
    </svg>
  )
}
