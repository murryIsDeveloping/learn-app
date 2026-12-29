import { useState } from 'react'
import { catalog, type Mission } from '../../content/index.ts'
import {
  completeMission,
  isMissionDone,
  reopenMission,
  XP,
  type LessonKey,
  type MissionRewards,
} from '../../engine/index.ts'
import { readClock } from '../lib/clock.ts'
import { cue } from '../lib/feel.ts'
import { useProgress, useStore } from '../lib/store.ts'
import { announce } from './Announcer.tsx'
import { Icon } from './Icon.tsx'
import { RichText } from './RichText.tsx'

/** What ticking it off gave, in one line. */
function describeRewards({ xp, levelBefore, levelAfter, goalReached, quests, badges }: MissionRewards): string {
  return [
    `+${xp} XP.`,
    levelAfter > levelBefore && `Level ${levelAfter}.`,
    goalReached && 'Daily goal reached.',
    ...quests.map((quest) => `Quest done: ${quest.title}.`),
    ...badges.map((badge) => `New badge: ${badge.title}.`),
  ].filter(Boolean).join(' ')
}

/** One real-world task. Everything but its name is folded away, so a list of them stays short. */
export function MissionCard({
  missionKey,
  mission,
  label,
}: {
  missionKey: LessonKey
  mission: Mission
  /** Small text above the title, such as where it comes from. */
  label: string
}) {
  const store = useStore()
  const progress = useProgress()
  const [news, setNews] = useState('')
  const isDone = isMissionDone(progress, missionKey)
  const isRewarded = progress.missions[missionKey] !== undefined

  const toggle = () => {
    if (isDone) {
      store.update((before) => ({ progress: reopenMission(before, missionKey) }))
      cue('tap')
      announce('Back on your list.')
      return
    }
    const clock = readClock()
    const { rewards } = store.update((before) => completeMission(before, missionKey, catalog.modules, clock))
    const text = rewards ? describeRewards(rewards) : ''
    cue(rewards ? 'lamp' : 'tap')
    setNews(text)
    announce(`Mission done. ${text}`)
  }

  return (
    <details className={`mission ${isDone ? 'is-done' : ''}`}>
      <summary>
        <span className="mission-icon" aria-hidden="true"><Icon name={isDone ? 'check' : 'flag'} size={22} /></span>
        <span className="mission-head">
          <small>{label}</small>
          <strong>{mission.title}</strong>
          <small>{isDone ? 'Done' : `About ${mission.minutes} min`}</small>
        </span>
        <Icon name="forward" />
      </summary>
      <div className="mission-body">
        <p><RichText text={mission.brief} /></p>
        {mission.caution && <p className="mission-caution"><strong>Careful: </strong><RichText text={mission.caution} /></p>}
        <ol>
          {mission.steps.map((step, index) => <li key={index}><span><RichText text={step} /></span></li>)}
        </ol>
        <p><strong>Finished when: </strong><RichText text={mission.done} /></p>
        {isDone && news && <p className="mission-news">{news}</p>}
        <button type="button" className={`button ${isDone ? 'is-quiet' : ''}`} onClick={toggle}>
          {isDone ? 'Not done after all' : `I did it${isRewarded ? '' : `, +${XP.mission} XP`}`}
        </button>
      </div>
    </details>
  )
}
