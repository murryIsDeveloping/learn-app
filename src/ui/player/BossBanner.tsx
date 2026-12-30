import { BOSS_SHIELDS, sessionProgress, type Session } from '../../engine/index.ts'
import { Icon } from '../components/Icon.tsx'
import type { SnufferMood } from '../components/Mascot.tsx'
import { useIsQuiet } from '../lib/tone.tsx'
import { useScene } from '../lib/world.ts'
import { taunt } from './quips.ts'

/** Below this share of its strength the rival loses its nerve. */
const DESPERATE_BELOW = 0.35

export type BossMood = Exclude<SnufferMood, 'won'>

/** How the rival feels about it. `correct` is null while a question is open. */
export function bossMood(session: Session, correct: boolean | null): BossMood {
  const left = 1 - sessionProgress(session)
  if (correct === false) return 'gloat'
  if (left <= 0) return 'beaten'
  if (correct) return 'hit'
  return left <= DESPERATE_BELOW ? 'desperate' : 'smug'
}

/** The fight at a glance. It only shows what the session already knows. */
export function BossBanner({ name, session, correct, seed }: { name: string; session: Session; correct: boolean | null; seed: number }) {
  const { Rival, lines } = useScene()
  const isQuiet = useIsQuiet()
  const shields = session.shields ?? 0
  const left = 1 - sessionProgress(session)
  const mood = bossMood(session, correct)
  const width = { width: `${left * 100}%` }
  if (isQuiet) return <div className="check-banner"><strong>{name}</strong><Shields left={shields} /></div>
  return (
    <div className={`boss-banner is-${mood}`}>
      <div className="boss-figure">
        {/* A new key restarts the reaction, also for two hits in a row. */}
        <Rival key={`${mood}-${seed}`} mood={mood} size={76} />
        {(mood === 'hit' || mood === 'beaten') && <span key={seed} className="boss-impact" aria-hidden="true" />}
      </div>
      <div className="boss-health">
        <strong>{name}</strong>
        <div className="boss-health-track" aria-hidden="true">
          <span className="boss-health-lost" style={width} />
          <span className="boss-health-left" style={width} />
        </div>
        <p className="boss-taunt">{taunt(lines, mood === 'smug' ? 'start' : mood, seed)}</p>
      </div>
      <div className="boss-shields">
        <Shields left={shields} justBroke={correct === false} />
        {shields === 1 && <span className="boss-last">Last one!</span>}
      </div>
    </div>
  )
}

function Shields({ left, justBroke = false }: { left: number; justBroke?: boolean }) {
  return (
    <div className="shields" role="img" aria-label={`${left} of ${BOSS_SHIELDS} shields left`}>
      {Array.from({ length: BOSS_SHIELDS }, (_, index) => (
        <span key={index} className={index < left ? 'is-up' : 'is-broken'}>
          <Icon name="shield" size={22} />
          {justBroke && index === left && <><i className="shield-half is-left" /><i className="shield-half is-right" /></>}
        </span>
      ))}
    </div>
  )
}
