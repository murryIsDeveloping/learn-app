import { GuideFace, Zzz, type GuideMood } from '../GuideFace.tsx'

const SLEEVE = 'M67 124c-14 6-20 18-20 32l13 2c0-8 4-14 11-18z'
const SLEEVE_UP = 'M68 128C48 122 34 106 30 92l13-5c5 10 16 18 29 22z'
const EAR = 'M56 62C44 50 42 32 50 28c10-3 22 8 26 20z'

/** One arm with its white glove. Drawn for the left, mirrored for the right. */
function Arm({ isUp = false, isRight = false }: { isUp?: boolean; isRight?: boolean }) {
  return (
    <g {...(isRight ? { transform: 'matrix(-1 0 0 1 200 0)' } : {})}>
      <path className="pon-coat" d={isUp ? SLEEVE_UP : SLEEVE} />
      {isUp ? <circle className="pon-glove" cx="35" cy="84" r="10" /> : <circle className="pon-glove" cx="53" cy="161" r="9" />}
    </g>
  )
}

/** Pon, a tanuki who became a train conductor because he liked the hat. Decorative, like Bobbin. */
export function Pon({ mood = 'idle', size = 120 }: { mood?: GuideMood; size?: number }) {
  const isCheering = mood === 'cheer'
  const isThinking = mood === 'think'
  return (
    <svg className={`guide pon is-${mood}`} viewBox="0 0 200 180" width={size} height={size * 0.9} aria-hidden="true">
      <g className="guide-float">
        <g className="pon-tail">
          <path className="pon-fur is-dark" d="M136 150c22 8 44 0 48-20 3-16-8-26-20-22-14 4-14 20-32 22z" />
          <path className="pon-mask" d="M160 109c12-5 27 5 24 21-1 5-3 9-6 12-6-8-15-14-26-17 5-6 4-13 8-16Z" />
        </g>
        <path className="pon-coat" d="M64 118c-8 22-6 54 36 54s44-32 36-54z" />
        <path className="pon-shirt" d="M84 118l16 20 16-20z" />
        <path className="pon-tie" d="M100 127l-7 6 7 20 7-20z" />
        <g className="pon-gold"><circle cx="82" cy="150" r="3" /><circle cx="118" cy="150" r="3" /><circle cx="84" cy="161" r="3" /><circle cx="116" cy="161" r="3" /></g>
        <Arm isUp={isCheering} />
        {!isThinking && <Arm isUp={isCheering} isRight />}
        <g className="pon-ears">
          <path className="pon-fur is-dark" d={EAR} /><path className="pon-fur is-dark" d={EAR} transform="matrix(-1 0 0 1 200 0)" />
          <path className="pon-mask" d="M57 52c-6-8-7-15-4-17 4 0 10 6 13 12zM143 52c6-8 7-15 4-17-4 0-10 6-13 12z" />
        </g>
        <path className="pon-fur" d="M100 36c30 0 50 17 50 42 0 9 5 14 7 21-9 1-13 5-18 11-9 10-23 15-39 15s-30-5-39-15c-5-6-9-10-18-11 2-7 7-12 7-21 0-25 20-42 50-42Z" />
        <path className="pon-muzzle" d="M100 116c-15 0-25-8-25-19 0-9 11-15 25-15s25 6 25 15c0 11-10 19-25 19Z" />
        <path className="pon-mask" d="M94 72C80 58 60 62 55 78c-3 11 4 19 13 19 12 0 22-10 26-25ZM106 72c14-14 34-10 39 6 3 11-4 19-13 19-12 0-22-10-26-25Z" />
        {/* Light rings, or his dark eyes would be lost in the mask. */}
        {!['happy', 'cheer', 'sleep'].includes(mood) && <g className="pon-muzzle"><circle cx="86" cy="78" r="13.8" /><circle cx="114" cy="78" r="13.8" /></g>}
        <GuideFace mood={mood} />
        <path className="pon-nose" d="M100 91c-5 0-7-3-6-5 1-3 11-3 12 0 1 2-1 5-6 5Z" />
        <g className="pon-hat">
          <path className="pon-coat" d="M60 44c0-20 16-32 40-32s40 12 40 32c-12-5-26-7-40-7s-28 2-40 7Z" />
          <path className="pon-band" d="M59 45c12-6 26-8 41-8s29 2 41 8l1 9c-13-5-27-7-42-7s-29 2-42 7z" />
          <path className="pon-peak" d="M64 53c11-4 23-6 36-6s25 2 36 6c-8 8-22 10-36 10s-28-2-36-10Z" />
          <path className="pon-peak-shine" d="M76 56c14-4 34-4 48 0" />
          <circle className="pon-badge" cx="100" cy="28" r="7.5" />
          <path className="pon-badge-mark" d="M96.5 28h7M100 24.5v7" />
        </g>
        {isThinking && <><path className="pon-coat" d="M137 128c12 8 12 26-2 32-10 4-18-4-20-14l-3-15 11-3 5 14c6-2 6-8 1-12z" /><circle className="pon-glove" cx="117" cy="123" r="9" /></>}
        {mood === 'brave' && (
          <g className="pon-flag">
            <path className="pon-pole is-outline" d="M147 164V104" /><path className="pon-pole" d="M147 164V104" />
            <path className="pon-cloth" d="M150 104h34l-8 11 8 11h-34z" />
            <circle className="pon-glove" cx="147" cy="158" r="9" />
          </g>
        )}
      </g>
      {mood === 'sleep' && <Zzz />}
      {mood === 'speak' && <path className="pon-voice" d="M166 66q9 12 0 24M178 58q15 20 0 40" />}
    </svg>
  )
}
