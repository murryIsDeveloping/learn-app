import { lunchParts } from './journey.ts'

const PARTS = [
  <g key="rice"><path className="lunch-rice" d="M15 24q0-5 5-5h27v36H20q-5 0-5-5z" /><circle className="lunch-plum" cx="31" cy="37" r="6.5" /><path className="lunch-grains" d="M20 26l3 2M40 25l-3 2M20 47l3-2M41 48l-3-2" /></g>,
  <g key="fish"><path className="lunch-lettuce" d="M53 19h27q5 0 5 5v13H53z" /><path className="lunch-fish" d="M57 34c0-7 4-11 9-11s9 4 9 11z" /><path className="lunch-fish-lines" d="M62 33c0-4 2-6 4-6M69 33c0-3-1-5-3-6" /></g>,
  <g key="egg"><path className="lunch-egg" d="M57 44h8q2 0 2 2v6q0 2-2 2h-8q-2 0-2-2v-6q0-2 2-2ZM72 44h8q2 0 2 2v6q0 2-2 2h-8q-2 0-2-2v-6q0-2 2-2Z" /><path className="lunch-egg-lines" d="M58 49h6M73 49h6" /></g>,
  <g key="cake"><circle className="lunch-cake" cx="25" cy="70" r="7.5" /><circle className="lunch-cake" cx="41" cy="72" r="7.5" /><circle className="lunch-rice" cx="25" cy="70" r="2.6" /><circle className="lunch-rice" cx="41" cy="72" r="2.6" /></g>,
  <g key="greens"><path className="lunch-greens" d="M57 78c-3-3-1-7 3-6-2-5 5-8 7-4 3-4 10-1 7 4 5-1 6 5 2 6z" /><path className="lunch-carrot" d="M82 66c-4 0-6 5-3 12" /></g>,
]

/** Today's XP as a boxed lunch that fills up. The numbers are always next to it. */
export function LunchDial({ share, size = 84 }: { share: number; size?: number }) {
  const parts = lunchParts(share)
  return (
    <svg className={`lunch-dial ${parts === PARTS.length ? 'is-full' : ''}`} viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <rect className="lunch-box" x="6" y="10" width="88" height="80" rx="13" />
      <rect className="lunch-inside" x="13" y="17" width="74" height="66" rx="7" />
      {PARTS.slice(0, parts)}
      <path className="lunch-walls" d="M50 17v66M50 40h37M13 58h37M50 60h37" />
      <rect className="lunch-edge" x="13" y="17" width="74" height="66" rx="7" />
    </svg>
  )
}
