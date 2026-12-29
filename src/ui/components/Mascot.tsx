/**
 * Bobbin, a moth who cannot resist a small bright thing. Decorative: whatever Bobbin reacts to is
 * always said in text as well.
 */
export type Mood = 'idle' | 'happy' | 'cheer' | 'oops' | 'think' | 'sleep' | 'brave' | 'sad'

const BROWS: Partial<Record<Mood, string>> = {
  oops: 'M76 62l13-5M124 62l-13-5',
  sad: 'M76 60l13-6M124 60l-13-6',
  brave: 'M75 58l15 7M125 58l-15 7',
  think: 'M76 60l13-2M111 54l14 0',
}

const MOUTHS: Record<Mood, string> = {
  idle: 'M93 93q7 6 14 0',
  happy: 'M90 91q10 12 20 0',
  cheer: 'M89 90q11 20 22 0z',
  oops: 'M95 96q5-6 10 0q-5 5-10 0z',
  think: 'M95 95h11',
  sleep: 'M96 94q4 4 8 0',
  brave: 'M92 94q9 3 16-3',
  sad: 'M91 98q9-9 18 0',
}

function Eyes({ mood }: { mood: Mood }) {
  if (mood === 'happy' || mood === 'cheer') {
    return <path className="bobbin-line" d="M77 80q9-12 18 0M105 80q9-12 18 0" />
  }
  if (mood === 'sleep') return <path className="bobbin-line" d="M77 78q9 8 18 0M105 78q9 8 18 0" />
  const look = { idle: [0, 0], oops: [0, 3], think: [4, -5], brave: [0, 0], sad: [0, 4] }[mood]
  return (
    <g className="bobbin-eyes">
      <circle cx="86" cy="78" r="11.5" className="bobbin-dark" />
      <circle cx="114" cy="78" r="11.5" className="bobbin-dark" />
      <g fill="#fff" transform={`translate(${look.join(' ')})`}>
        <circle cx="89.5" cy="74" r="4" />
        <circle cx="117.5" cy="74" r="4" />
        <circle cx="83" cy="82" r="1.8" />
        <circle cx="111" cy="82" r="1.8" />
      </g>
    </g>
  )
}

function Wing() {
  return (
    <>
      <path className="bobbin-wing-low" d="M88 112C52 108 26 128 36 150c5 11 20 10 27 4 3 9 17 8 22-3 4-9 7-22 7-32Z" />
      <path className="bobbin-wing" d="M92 92C74 44 24 22 11 44c-5 9 0 16 4 20-8 5-8 16 0 22-2 11 8 17 17 17 14 12 40 14 58 9Z" />
      <path className="bobbin-vein" d="M84 96C64 76 44 60 26 52M80 104C60 98 44 94 26 90" />
      <circle className="bobbin-spot-ring" cx="42" cy="75" r="13" />
      <circle className="bobbin-spot" cx="42" cy="75" r="7.5" />
      <circle className="bobbin-spot" cx="58" cy="136" r="5" />
    </>
  )
}

export function Mascot({ mood = 'idle', size = 120 }: { mood?: Mood; size?: number }) {
  return (
    <svg className={`bobbin is-${mood}`} viewBox="0 0 200 180" width={size} height={size * 0.9} aria-hidden="true">
      <g className="bobbin-float">
        <g className="bobbin-flap is-left"><Wing /></g>
        <g transform="matrix(-1 0 0 1 200 0)"><g className="bobbin-flap is-right"><Wing /></g></g>
        <g className="bobbin-antenna is-left">
          <path className="bobbin-line" d="M88 52C84 34 74 22 60 18" />
          <path className="bobbin-line is-thin" d="M86 42l-12 1M82 34l-13 0M76 27l-13-1M88 40l3-9M83 31l3-9M76 24l2-9M67 19l0-8" />
        </g>
        <g transform="matrix(-1 0 0 1 200 0)">
          <g className="bobbin-antenna is-right">
            <path className="bobbin-line" d="M88 52C84 34 74 22 60 18" />
            <path className="bobbin-line is-thin" d="M86 42l-12 1M82 34l-13 0M76 27l-13-1M88 40l3-9M83 31l3-9M76 24l2-9M67 19l0-8" />
          </g>
        </g>
        <path className="bobbin-body" d="M74 118c0 32 12 52 26 52s26-20 26-52Z" />
        <path className="bobbin-stripe" d="M75.5 132h49M79.5 145h41M86 158h28" />
        <path className="bobbin-fur" d="M100 46c20 0 35 14 35 33 0 7-2 12-5 17l6 4-7 4 5 7-9 1 2 8-9-2-1 8-8-4-3 8-6-6-6 6-3-8-8 4-1-8-9 2 2-8-9-1 5-7-7-4 6-4c-3-5-5-10-5-17 0-19 15-33 35-33Z" />
        <circle className="bobbin-cheek" cx="74" cy="92" r="5.5" />
        <circle className="bobbin-cheek" cx="126" cy="92" r="5.5" />
        <Eyes mood={mood} />
        {BROWS[mood] && <path className="bobbin-line" d={BROWS[mood]} />}
        <path className={mood === 'cheer' || mood === 'oops' ? 'bobbin-dark' : 'bobbin-line'} d={MOUTHS[mood]} />
        {mood === 'think' && <path className="bobbin-line" d="M118 116q-4-8-12-11" />}
        {mood === 'brave' && (
          <g>
            <path className="bobbin-pot" d="M66 58c2-22 16-32 34-32s32 10 34 32Z" />
            <path className="bobbin-pot-rim" d="M60 58h80" />
            <circle className="bobbin-pot" cx="100" cy="23" r="5" />
          </g>
        )}
      </g>
      {mood === 'sleep' && (
        <g className="bobbin-zzz">
          <path d="M150 50h11l-11 13h11" />
          <path d="M168 26h15l-15 17h15" />
        </g>
      )}
    </svg>
  )
}

export type SnufferMood = 'smug' | 'gloat' | 'desperate' | 'hit' | 'beaten' | 'won'

const SNUFFER_MOUTHS: Record<Exclude<SnufferMood, 'beaten'>, string> = {
  smug: 'M84 122q18 14 34-4',
  won: 'M84 122q18 14 34-4',
  gloat: 'M78 117q22 28 46 0z',
  hit: 'M90 129q11-9 22 0',
  desperate: 'M80 126l8-7 8 7 8-7 8 7 8-7',
}

/** The Snuffer: a candle snuffer with opinions. Every boss. */
export function Snuffer({ mood = 'smug', size = 130 }: { mood?: SnufferMood; size?: number }) {
  const isScared = mood === 'desperate' || mood === 'hit'
  return (
    <svg className={`snuffer is-${mood}`} viewBox="0 0 200 180" width={size} height={size * 0.9} aria-hidden="true">
      <g className="snuffer-body">
        <path className="snuffer-handle" d="M96 48C96 14 140 6 172 24" />
        <circle className="snuffer-ring" cx="181" cy="30" r="11" />
        <path className="snuffer-bell" d="M100 38c26 0 30 40 36 70 3 15 9 24 18 32 3 3 1 8-3 8H49c-4 0-6-5-3-8 9-8 15-17 18-32 6-30 10-70 36-70Z" />
        <path className="snuffer-shine" d="M82 66c-6 14-8 30-12 46" />
        <path className="snuffer-rim" d="M44 148h112" />
        {mood === 'beaten' ? (
          <path className="snuffer-face" d="M78 88l14 14M92 88 78 102M110 88l14 14M124 88l-14 14M86 128q15-12 30 0" />
        ) : (
          <>
            {isScared ? (
              <path className="snuffer-eye" d="M73 98a12 13 0 1 0 24 0a12 13 0 1 0-24 0ZM105 98a12 13 0 1 0 24 0a12 13 0 1 0-24 0Z" />
            ) : (
              <path className="snuffer-eye" d="M74 90l22 7c0 9-6 13-11 13s-11-6-11-20ZM128 90l-22 7c0 9 6 13 11 13s11-6 11-20Z" />
            )}
            <circle className="snuffer-pupil" cx="87" cy="101" r={isScared ? 2.8 : 3.5} />
            <circle className="snuffer-pupil" cx="115" cy="101" r={isScared ? 2.8 : 3.5} />
            <path className={`snuffer-face ${mood === 'gloat' ? 'is-open' : ''}`} d={SNUFFER_MOUTHS[mood]} />
            {mood === 'desperate' && <path className="snuffer-sweat" d="M58 74c-6 9-7 15-1 17s9-7 1-17ZM146 66c5 8 6 13 1 15s-8-6-1-15Z" />}
          </>
        )}
      </g>
      <g className="snuffer-smoke">
        <path d="M70 166q-8-6 0-12" />
        <path d="M102 172q8-8 0-15" />
        <path d="M132 166q-8-6 0-12" />
      </g>
    </svg>
  )
}

/** A lamp on the path. Lit once its lesson is done. */
export function Lamp({ lit, size = 64 }: { lit: boolean; size?: number }) {
  return (
    <svg className={`lamp ${lit ? 'is-lit' : ''}`} viewBox="0 0 64 72" width={size} height={size * 1.125} aria-hidden="true">
      <path className="lamp-metal-line" d="M24 11a8 8 0 0 1 16 0" />
      <path className="lamp-metal" d="M20 12h24l5 9H15z" />
      <path className="lamp-glass" d="M16 21h32c6 10 6 24-2 37H18c-8-13-8-27-2-37Z" />
      <path className="lamp-metal" d="M15 57h34l3 9H12z" />
      {lit && <path className="lamp-flame" d="M32 27c2 8 10 11 10 19a10 10 0 0 1-20 0c0-5 3-7 5-10 1 2 2 3 3 3 0-4 0-8 2-12Z" />}
    </svg>
  )
}

/** Today's XP as a moon that fills up. */
export function Moon({ share, size = 84 }: { share: number; size?: number }) {
  const lit = Math.max(0, Math.min(1, share))
  // The edge between light and dark is half an ellipse, from a thin crescent to a full disc.
  const bulge = Math.abs(1 - 2 * lit) * 40
  const path = `M50 10A40 40 0 0 1 50 90A${bulge} 40 0 0 ${lit < 0.5 ? 0 : 1} 50 10Z`
  return (
    <svg className={`moon ${lit === 1 ? 'is-full' : ''}`} viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <circle className="moon-dark" cx="50" cy="50" r="40" />
      {lit > 0 && <path className="moon-light" d={path} />}
      <g className="moon-craters">
        <circle cx="62" cy="36" r="7" />
        <circle cx="70" cy="58" r="4.5" />
        <circle cx="52" cy="68" r="6" />
      </g>
    </svg>
  )
}
