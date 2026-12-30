import type { SnufferMood } from '../../components/Mascot.tsx'

const MOUTHS: Record<Exclude<SnufferMood, 'beaten'>, string> = {
  smug: 'M68 102c20 6 44 6 64 0 1 20-12 32-32 32s-33-12-32-32Z',
  won: 'M68 102c20 6 44 6 64 0 1 20-12 32-32 32s-33-12-32-32Z',
  gloat: 'M62 98c24 8 52 8 76 0 2 26-15 38-38 38s-40-12-38-38Z',
  hit: 'M91 116a9 10 0 1 0 18 0a9 10 0 1 0-18 0Z',
  desperate: 'M72 114l9-8 9 8 10-8 10 8 9-8 9 8',
}

/** What it says while you try to follow: more and more of it, or less and less. */
function Chatter({ mood }: { mood: SnufferMood }) {
  if (mood === 'desperate') return <g className="pera-chatter"><path className="pera-puff" d="M148 26c0-9 7-15 18-15s18 6 18 15-7 14-16 15l-8 7v-8c-7-2-12-7-12-14Z" /><path className="pera-dots" d="M157 26h.1M166 26h.1M175 26h.1" /></g>
  if (mood === 'hit') return <path className="pera-crack" d="M154 40l12-16M166 52l20-8M146 32l2-18" />
  return (
    <g className="pera-chatter">
      <path className="pera-puff is-warm" d="M20 38c0-10 8-16 19-16s19 6 19 16-8 16-19 16c-3 0-5 0-8-1l-9 6 2-10c-3-3-4-7-4-11Z" />
      <path className="pera-puff" d="M150 26c0-9 7-15 18-15s18 6 18 15-7 14-16 15l-8 7v-8c-7-2-12-7-12-14Z" />
      <path className="pera-lines" d="M31 38h16M160 24h16M162 31h9" />
      {(mood === 'gloat' || mood === 'won') && <><path className="pera-puff is-warm" d="M172 112c0-7 6-12 14-12s13 5 13 12-6 12-13 12l-9 5 1-8c-4-2-6-5-6-9Z" /><path className="pera-lines" d="M180 112h12" /></>}
    </g>
  )
}

/** Pera-Pera: everything said at full speed. Every boss is a conversation with it. Winning slows it down. */
export function PeraPera({ mood = 'smug', size = 130 }: { mood?: SnufferMood; size?: number }) {
  const isWell = mood === 'beaten'
  const isScared = mood === 'desperate' || mood === 'hit'
  return (
    <svg className={`rival perapera is-${mood}`} viewBox="0 0 200 180" width={size} height={size * 0.9} aria-hidden="true">
      {!isWell && <Chatter mood={mood} />}
      <g className="rival-body">
        <path className="pera-bubble" d="M100 36c44 0 74 20 74 54 0 30-24 50-58 54-4 14-16 24-34 28 6-9 8-18 6-28-36-3-62-22-62-54 0-34 30-54 74-54Z" />
        <path className="pera-shine" d="M44 74c6-13 19-21 36-24" />
        {mood === 'beaten' ? (
          <>
            <path className="rival-smile" d="M68 86q10-13 20 0M112 86q10-13 20 0M86 104q14 14 28 0" />
            <circle className="guide-cheek" cx="60" cy="102" r="6.5" />
            <circle className="guide-cheek" cx="140" cy="102" r="6.5" />
          </>
        ) : (
          <>
            {isScared
              ? <path className="rival-eye" d="M66 82a14 15 0 1 0 28 0a14 15 0 1 0-28 0ZM106 82a14 15 0 1 0 28 0a14 15 0 1 0-28 0Z" />
              : <path className="rival-eye" d="M64 70l28 9c0 11-7 15-14 15s-14-8-14-24ZM136 70l-28 9c0 11 7 15 14 15s14-8 14-24Z" />}
            <circle className="rival-pupil" cx="81" cy="84" r={isScared ? 3 : 4} />
            <circle className="rival-pupil" cx="119" cy="84" r={isScared ? 3 : 4} />
            <path className={mood === 'desperate' ? 'rival-mouth' : 'pera-mouth'} d={MOUTHS[mood]} />
            {!isScared && (
              <>
                <path className="pera-teeth" d={mood === 'gloat' ? 'M67 101c20 6 46 6 66 0l-1 8c-20 4-44 4-64 0z' : 'M74 104c17 4 35 4 52 0l-1 7c-17 3-33 3-50 0z'} />
                <path className="pera-tongue" d="M82 126c10-8 26-8 36 0-5 5-11 8-18 8s-13-3-18-8Z" />
              </>
            )}
          </>
        )}
        {mood === 'desperate' && <path className="rival-sweat" d="M48 62c-6 9-7 15-1 17s9-7 1-17ZM152 58c5 8 6 13 1 15s-8-6-1-15Z" />}
      </g>
    </svg>
  )
}
