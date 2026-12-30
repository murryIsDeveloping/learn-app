import type { ReactNode } from 'react'
import { GuideFace, Zzz, type GuideMood } from '../GuideFace.tsx'

/** Drawn for the left, and mirrored for the right. */
function Both({ children }: { children: ReactNode }) {
  return <>{children}<g transform="matrix(-1 0 0 1 200 0)">{children}</g></>
}

function Leg({ d, claws }: { d: string; claws: string }) {
  return <><path className="tuck-skin" d={d} /><path className="tuck-claws" d={claws} /></>
}

const ARM = { d: 'M56 104c-16 0-30 10-34 24 1 9 13 11 18 4 5-8 12-12 22-12z', claws: 'M22 131l-7 5M27 136l-3 7M35 137l3 6' }
const ARM_UP = { d: 'M54 106C34 100 20 84 18 66c2-10 16-10 20-1 4 11 12 19 24 24z', claws: 'M18 62l-6-7M25 57l-1-9M33 59l5-7' }
/** Up to the snout. */
const ARM_THINKING = { d: 'M54 112c-8 14 4 26 18 22 8-2 13-8 14-16 0-8-12-10-15-3-2 5-6 5-8-1z', claws: 'M74 112l-1-7M80 110l1-7M85 113l5-5' }

function Saucepan() {
  return (
    <g className="tuck-pan">
      <path className="tuck-handle" d="M144 40h38c6 0 6 9 0 9h-38z" />
      <path className="tuck-pot" d="M52 50C50 22 70 8 100 8s50 14 48 42z" />
      <path className="tuck-shine" d="M66 34c5-9 13-14 23-16" />
      <rect className="tuck-rim" x="46" y="44" width="108" height="12" rx="6" />
    </g>
  )
}

/** Dried into a ball, as real tardigrades do in bad times. They wake up when it rains. */
function Ball() {
  return (
    <>
      <path className="tuck-skin" d="M100 44c40 0 66 27 66 65 0 40-28 63-66 63s-66-23-66-63c0-38 26-65 66-65Z" />
      <path className="tuck-folds" d="M44 78c30 12 82 12 112 0M36 138c34 14 94 14 128 0" />
      <path className="tuck-skin" d="M62 166c-8 0-12-6-10-12 2-7 14-8 20-2 4 5 3 13-4 14zM138 166c8 0 12-6 10-12-2-7-14-8-20-2-4 5-3 13 4 14z" />
      <ellipse className="tuck-snout" cx="100" cy="117" rx="16" ry="11" />
      <GuideFace mood="sleep" y={22} />
      <g transform="translate(0 14) rotate(-7 100 40)"><Saucepan /></g>
    </>
  )
}

/** For serious lessons: no helmet and no bag, but a blanket and a battery lantern. Never a flame. */
function Comforts() {
  return (
    <>
      <path className="tuck-blanket" d="M42 137c12-16 30-20 58-20s46 4 58 20c5 14 4 24 0 36-14 4-26 6-36 5-4-20-12-36-22-48-10 12-18 28-22 48-10 1-22-1-36-5-4-12-5-22 0-36z" />
      <path className="tuck-blanket-folds" d="M56 143c-3 10-3 18 0 27M144 143c3 10 3 18 0 27" />
      <circle className="tuck-glow" cx="170" cy="138" r="26" />
      <path className="tuck-lantern-handle" d="M161 122q9-16 18 0" />
      <rect className="tuck-lantern-light" x="160" y="126" width="20" height="24" />
      <path className="tuck-lantern" d="M157 120h26v7h-26zM156 149h28v9h-28z" />
    </>
  )
}

/** Tuck, a tardigrade with a saucepan for a helmet. Hardly anything can harm one. Decorative, like Bobbin. */
export function Tuck({ mood = 'idle', size = 120, isQuiet = false }: { mood?: GuideMood; size?: number; isQuiet?: boolean }) {
  const isAsleep = mood === 'sleep' && !isQuiet
  const isCheering = mood === 'cheer' && !isQuiet
  const isThinking = mood === 'think' && !isQuiet
  const arm = isCheering ? ARM_UP : ARM
  return (
    <svg className={`guide tuck is-${isQuiet ? 'quiet' : mood}`} viewBox="0 -12 200 190" width={size} height={size * 0.95} aria-hidden="true">
      <g className="guide-float">
        {isAsleep ? <Ball /> : (
          <>
            {!isQuiet && <><path className="tuck-bag" d="M58 84h84v58H58z" /><rect className="tuck-roll" x="50" y="66" width="100" height="18" rx="9" /><path className="tuck-ties" d="M68 66v18M132 66v18" /></>}
            <Both><Leg d="M54 128c-14 2-24 10-26 20 1 9 13 11 18 4 4-6 9-9 18-10z" claws="M29 151l-6 5M34 156l-3 6M42 155l3 6" /></Both>
            <Both><Leg d="M66 150c-8 6-11 13-8 19 4 6 24 6 28 0 2-6 0-14-4-20z" claws="M62 172l-2 5M71 174v5M80 172l2 5" /></Both>
            <path className="tuck-skin" d="M100 92c34 0 52 16 52 42 0 24-20 36-52 36s-52-12-52-36c0-26 18-42 52-42Z" />
            <path className="tuck-folds" d="M52 122c10 8 30 12 48 12s38-4 48-12M54 148c12 7 30 9 46 9s34-2 46-9" />
            {!isQuiet && <path className="tuck-straps" d="M66 100c-5 14-5 32 0 50M134 100c5 14 5 32 0 50" />}
            {isThinking ? <g transform="matrix(-1 0 0 1 200 0)"><Leg {...ARM} /></g> : <Both><Leg {...arm} /></Both>}
            <path className="tuck-skin" d="M100 34c32 0 52 18 52 46 0 29-22 46-52 46s-52-17-52-46c0-28 20-46 52-46Z" />
            <ellipse className="tuck-snout" cx="100" cy="102" rx="17" ry="12.5" />
            <GuideFace mood={isQuiet ? 'idle' : mood} y={7} />
            {isThinking && <Leg {...ARM_THINKING} />}
            {isQuiet ? <Comforts /> : <Saucepan />}
            {mood === 'brave' && !isQuiet && (
              <g className="tuck-torch">
                <path className="tuck-beam" d="M156 88L146 52h40L176 88z" />
                <rect className="tuck-roll" x="158" y="104" width="15" height="26" rx="3" /><path className="tuck-rim" d="M154 92h23l-4 12h-15z" />
              </g>
            )}
          </>
        )}
      </g>
      {isAsleep && <Zzz />}
      {mood === 'speak' && !isQuiet && <path className="tuck-voice" d="M164 84q9 12 0 24M176 76q15 20 0 40" />}
    </svg>
  )
}
