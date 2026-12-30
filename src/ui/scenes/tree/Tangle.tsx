import type { SnufferMood } from '../../components/Mascot.tsx'
import { leaf, sprigPath } from '../../lib/shapes.ts'

type Lobe = readonly [x: number, y: number, radius: number]
const WILD: readonly Lobe[] = [[50, 82, 24], [74, 54, 25], [108, 42, 27], [142, 62, 25], [154, 92, 21], [66, 104, 22], [100, 96, 30], [134, 106, 20]]
/** After the first cuts. */
const HALF_CUT: readonly Lobe[] = [[56, 86, 23], [78, 60, 25], [108, 52, 26], [138, 70, 24], [146, 94, 20], [68, 104, 21], [100, 96, 30], [132, 106, 20]]
const TIDY: readonly Lobe[] = [[62, 84, 24], [100, 62, 30], [138, 84, 24], [82, 92, 22], [118, 92, 22]]

const crown = (lobes: readonly Lobe[]) => ({
  leaves: lobes.map(([x, y, r], index) => sprigPath(r, 3, index % 6, x, y)).join(''),
  shine: lobes.flatMap(([x, y, r]) => [-2.3, -1.6, -0.8].map((angle) => leaf(x + Math.cos(angle) * r * 0.45, y + Math.sin(angle) * r * 0.45, angle, r * 0.4, r * 0.12))).join(''),
})
const CROWNS = { wild: crown(WILD), cut: crown(HALF_CUT), tidy: crown(TIDY) }

const SHOOTS = 'M60 44C52 26 40 18 28 18M108 22c0-12 6-18 16-20M150 44c10-14 22-18 34-14M168 96c12 0 20 8 22 18M38 98c-14 2-22 12-22 24M84 34C80 20 70 10 60 8'
const SHOOT_LEAVES = [[28, 18, 3.4], [40, 22, -2], [124, 2, -0.3], [112, 10, -2.6], [184, 30, 0.2], [168, 30, -1.8], [190, 114, 1.4], [184, 104, -0.3], [16, 122, 1.8], [22, 108, 3.4], [60, 8, 3.5], [72, 14, -1]]
  .map(([x = 0, y = 0, angle = 0]) => leaf(x, y, angle, 16, 6.5)).join('')
/** Bits that a cut sends flying. */
const CUTTINGS = [[24, 40, 2.6], [40, 18, -2.2], [170, 34, -0.6], [182, 62, 0.5], [112, 12, -1.4], [18, 78, 3]]
  .map(([x = 0, y = 0, angle = 0]) => leaf(x, y, angle, 18, 7.5)).join('')

const MOUTHS: Record<Exclude<SnufferMood, 'beaten'>, string> = {
  smug: 'M82 107q20 13 38-4',
  won: 'M80 104q22 22 42 0z',
  gloat: 'M76 102q25 32 50 0z',
  hit: 'M90 113q11-10 22 0',
  desperate: 'M80 110l8-7 8 7 8-7 8 7 8-7',
}

/** The Tangle: a tree that nobody looked after, and it likes it that way. Every boss. Winning heals it. */
export function Tangle({ mood = 'smug', size = 130 }: { mood?: SnufferMood; size?: number }) {
  const isWell = mood === 'beaten'
  const isScared = mood === 'desperate' || mood === 'hit'
  const { leaves, shine } = CROWNS[isWell ? 'tidy' : isScared ? 'cut' : 'wild']
  return (
    <svg className={`rival tangle is-${mood}`} viewBox="0 -4 200 180" width={size} height={size * 0.9} aria-hidden="true">
      <g className="rival-body">
        <path className="tangle-trunk" d="M92 136c4-10 2-20-4-28h28c-8 8-10 18-4 30z" />
        <path className="tangle-pot" d="M58 138h84l-9 32H67z" />
        <rect className="tangle-pot is-rim" x="51" y="132" width="98" height="11" rx="4" />
        {!isWell && <path className="tangle-crack" d="M112 144l-6 8 7 5-5 12" />}
        {!isWell && !isScared && <><path className="tangle-shoots is-outline" d={SHOOTS} /><path className="tangle-shoots" d={SHOOTS} /><path className="tangle-shoot-leaves" d={SHOOT_LEAVES} /></>}
        <path className="tangle-leaves" d={leaves} />
        <path className="tangle-shine" d={shine} />
        {mood === 'beaten' ? (
          <>
            <path className="rival-smile" d="M77 82q9-12 18 0M105 82q9-12 18 0M90 96q10 11 20 0" />
            <circle className="guide-cheek" cx="70" cy="95" r="5.5" />
            <circle className="guide-cheek" cx="130" cy="95" r="5.5" />
          </>
        ) : (
          <>
            {isScared
              ? <path className="rival-eye" d="M72 82a13 14 0 1 0 26 0a13 14 0 1 0-26 0ZM104 82a13 14 0 1 0 26 0a13 14 0 1 0-26 0Z" />
              : <path className="rival-eye" d="M68 70l28 9c0 11-7 16-14 16s-14-8-14-25ZM134 70l-28 9c0 11 7 16 14 16s14-8 14-25Z" />}
            <circle className="rival-pupil" cx="85" cy="85" r={isScared ? 3 : 4} />
            <circle className="rival-pupil" cx="117" cy="85" r={isScared ? 3 : 4} />
            <path className={`rival-mouth ${mood === 'gloat' || mood === 'won' ? 'is-open' : ''}`} d={MOUTHS[mood]} />
          </>
        )}
        {mood === 'desperate' && <path className="rival-sweat" d="M60 58c-6 9-7 15-1 17s9-7 1-17ZM146 52c5 8 6 13 1 15s-8-6-1-15Z" />}
      </g>
      {mood === 'hit' && <path className="tangle-cuttings" d={CUTTINGS} />}
    </svg>
  )
}
