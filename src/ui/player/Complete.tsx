import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { rankForLevel, type LessonRewards, type Rewards } from '../../engine/index.ts'
import { announce } from '../components/Announcer.tsx'
import { Flame, Icon, Star } from '../components/Icon.tsx'
import { SaveWarning } from '../components/Notices.tsx'
import { RichText } from '../components/RichText.tsx'
import { Sparks } from '../components/Sparks.tsx'
import { cue } from '../lib/feel.ts'
import { prefersReducedMotion } from '../lib/motion.ts'
import { useIsQuiet } from '../lib/tone.tsx'
import { useScene, useStage, useWorld } from '../lib/world.ts'

interface Unlock {
  id: string
  icon: ReactNode
  kind: string
  title: string
  text: string
}

/** After the stars, so each gets its own moment. */
const UNLOCK_DELAY_MS = 600

const isLesson = (rewards: Rewards): rewards is LessonRewards => 'stars' in rewards

/** Shown after a lesson, a beaten boss or a review. */
export function Complete({
  kind,
  title,
  rewards,
  takeaway,
  mission,
  deeper,
  actions,
}: {
  kind: 'lesson' | 'boss' | 'review'
  title: string
  rewards: Rewards
  takeaway: string | null
  /** A MissionCard, for lessons that have one. */
  mission?: ReactNode
  /** Side quests of this lesson, and bookmarking it. */
  deeper?: ReactNode
  actions: ReactNode
}) {
  const { scene: { FinishNews, FinishPicture, words }, world: { ranks } } = useWorld()
  const stage = useStage()
  const isQuiet = useIsQuiet()
  const heading = useRef<HTMLHeadingElement>(null)
  const missionSpot = useRef<HTMLDivElement>(null)
  const [isMissionSeen, setIsMissionSeen] = useState(true)
  useEffect(() => {
    if (!missionSpot.current || typeof IntersectionObserver !== 'function') return
    // Once is enough. The bottom of the screen is behind the buttons.
    const observer = new IntersectionObserver(([entry]) => {
      setIsMissionSeen(entry?.isIntersecting === true)
      if (entry?.isIntersecting) observer.disconnect()
    }, { rootMargin: '0px 0px -190px 0px' })
    observer.observe(missionSpot.current)
    return () => observer.disconnect()
  }, [])
  const { xp, streak } = rewards
  const stars = isLesson(rewards) ? rewards.stars : null
  const news = [
    rewards.levelAfter > rewards.levelBefore && `Level ${rewards.levelAfter}.`,
    ...rewards.badges.map((badge) => `New badge: ${badge.title}.`),
  ].filter(Boolean).join(' ')

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    if (!isQuiet) cue('win')
    announce([`Finished.`, stars && `${stars} of 3 stars.`, `${xp.total} XP.`, news].filter(Boolean).join(' '))
    if (!news) return
    const timer = setTimeout(() => cue('lamp', 7), UNLOCK_DELAY_MS)
    return () => clearTimeout(timer)
  }, [stars, xp.total, news, isQuiet])

  // The rare things. They get the stage.
  const unlocks: Unlock[] = rewards.badges.map((badge) => ({ id: badge.id, icon: badge.icon, kind: 'New badge', title: badge.title, text: badge.description }))
  if (rewards.levelAfter > rewards.levelBefore) {
    const rank = rankForLevel(rewards.levelAfter, ranks)
    const isNewRank = rank !== rankForLevel(rewards.levelBefore, ranks)
    unlocks.unshift({ id: 'level', icon: rewards.levelAfter, kind: 'Level up', title: `Level ${rewards.levelAfter}`, text: isNewRank ? `You are now: ${rank}` : rank })
  }
  const sceneNews = unlocks.length > 0 && rewards.levelAfter > rewards.levelBefore && words.levelNews?.(rewards.levelBefore, rewards.levelAfter)
  const finish = { kind, isFirst: isLesson(rewards) && rewards.isFirstCompletion, isSmall: unlocks.length > 0, isQuiet, data: stage }
  const tag = finish.isFirst && stars !== null && words.finishTag?.(stars)
  const extras: ReactNode[] = []
  if (sceneNews) extras.push(<Extra key="scene" icon="🎁" title={sceneNews} text={`From level ${rewards.levelAfter}`} />)
  if (rewards.goalReached) extras.push(<Extra key="goal" icon={words.goalIcon} title={words.goalReached} text="Daily goal reached" />)
  for (const quest of rewards.quests) {
    extras.push(<Extra key={quest.id} icon={quest.icon} title="Quest done" text={quest.title} />)
  }
  if (streak.freezesUsed > 0) {
    extras.push(<Extra key="frozen" icon="🧊" title="Streak saved" text={streak.freezesUsed === 1 ? 'A freeze covered the day you missed' : `${streak.freezesUsed} freezes covered the days you missed`} />)
  }
  if (streak.freezeEarned) extras.push(<Extra key="freeze" icon="🧊" title="Streak freeze earned" text="It covers a day you miss" />)

  const medals = unlocks.length > 0 && (
      <ul className={`unlocks ${unlocks.length === 1 ? 'is-single' : ''}`} aria-label="Unlocked">
        {unlocks.map((unlock, index) => (
          <li key={unlock.id} style={{ '--i': index } as CSSProperties}>
            <span className="medal" aria-hidden="true"><span>{unlock.icon}</span></span>
            <span className="unlock-text">
              <small>{unlock.kind}</small>
              <strong>{unlock.title}</strong>
              <span>{unlock.text}</span>
            </span>
          </li>
        ))}
      </ul>
    )
  const results = (
    <>
      {stars !== null && (
        <div className="complete-stars" role="img" aria-label={`${stars} of 3 stars`}>
          {[1, 2, 3].map((n) => (
            <span key={n} style={{ '--i': n } as CSSProperties}><Star lit={n <= stars} size={n === 2 ? 60 : 46} /></span>
          ))}
        </div>
      )}

      <dl className="complete-numbers">
        <div>
          <dt>XP</dt>
          <dd>+{xp.total}</dd>
          <dd className="complete-detail">{xpParts(rewards)}</dd>
        </div>
        <div className={streak.extended ? 'is-new' : ''}>
          <dt>Streak</dt>
          <dd><Flame lit size={26} /> {streak.streak.current}</dd>
          <dd className="complete-detail">
            {streak.lost ? 'A fresh start' : streak.extended ? 'Today counts' : 'Already counted today'}
          </dd>
        </div>
      </dl>
    </>
  )

  return (
    <main className={`complete is-${kind} ${unlocks.length > 0 ? 'has-unlocks' : ''}`}>
      <SaveWarning />
      <div className="complete-scene">
        {!isQuiet && <Sparks count={kind === 'boss' ? 40 : 26} />}
        <FinishPicture {...finish} />
        {tag && <span className="finish-tag">{tag}</span>}
      </div>
      <p className="kicker">{kind === 'boss' ? words.bossDone : kind === 'review' ? 'Review done' : words.lessonDone}</p>
      <h1 ref={heading} tabIndex={-1}>{title}</h1>
      {FinishNews && <FinishNews {...finish} />}

      {/* Three or more take two rows, which would push the XP under the buttons. */}
      {unlocks.length > 2 ? <>{results}{medals}</> : <>{medals}{results}</>}

      {takeaway && (
        <section className="takeaway bitten">
          <h2>Take this with you</h2>
          <p><RichText text={takeaway} /></p>
        </section>
      )}
      {mission && <div ref={missionSpot}>{mission}</div>}
      {extras.length > 0 && <ul className="extras">{extras}</ul>}
      {deeper}
      <div className="page-actions">
        {mission && !isMissionSeen && (
          <button type="button" className="mission-cue" onClick={() => missionSpot.current?.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })}>
            <Icon name="flag" size={18} />There is a mission below<Icon name="down" size={18} />
          </button>
        )}
        {actions}
      </div>
    </main>
  )
}

function xpParts({ xp }: Rewards): string {
  if (xp.isReplay) return 'Half for a replay'
  const parts = [
    xp.base > 0 ? `${xp.base} finish` : null,
    `${xp.correct} first try`,
    xp.spoken > 0 ? `${xp.spoken} spoken` : null,
    xp.perfect > 0 ? `${xp.perfect} perfect` : null,
  ]
  return parts.filter(Boolean).join(', ')
}

function Extra({ icon, title, text }: { icon: string; title: string; text: string }) {
  return (
    <li>
      <span aria-hidden="true">{icon}</span>
      <div><strong>{title}</strong><small>{text}</small></div>
    </li>
  )
}

export function BossLost({
  right,
  answered,
  onRetry,
  onLeave,
}: {
  right: number
  answered: number
  onRetry: () => void
  onLeave: () => void
}) {
  const { Guide, Rival, words } = useScene()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    cue('lose')
  }, [])
  return (
    <main className="complete is-lost">
      <SaveWarning />
      <div className="complete-scene">
        <Rival mood="won" size={140} />
        <Guide mood="sad" size={120} />
      </div>
      <p className="kicker">Out of shields</p>
      <h1 ref={heading} tabIndex={-1}>{words.bossLost}</h1>
      <p className="lost-text">
        You got {right} of the {answered} you answered right first time. The ones you missed will turn up in review. Going again costs nothing.
      </p>
      <div className="page-actions">
        <button type="button" className="button is-primary" onClick={onRetry}><Icon name="review" size={20} />{words.bossRetry}</button>
        <button type="button" className="button is-quiet" onClick={onLeave}>Back to the path</button>
      </div>
    </main>
  )
}
