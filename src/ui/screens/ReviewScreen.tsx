import { useEffect, useRef, useState } from 'react'
import { catalog } from '../../content/index.ts'
import { countOnce, dueSteps, finishReview, localDay, pickQuickReview, stepForReview, type Rewards, type Session } from '../../engine/index.ts'
import { Icon } from '../components/Icon.tsx'
import { readClock, useClock } from '../lib/clock.ts'
import { navigate } from '../lib/router.ts'
import { readRun, reviewPlace } from '../lib/runs.ts'
import { shortTitle } from '../lib/titles.ts'
import { useChangeWorld, useHere, useWorld } from '../lib/world.ts'
import { Complete } from '../player/Complete.tsx'
import { Player } from '../player/Player.tsx'
import { newRun, restoreRun, type PlayItem, type RunStart } from '../player/usePlay.ts'
import { LoadError, Loading } from './Status.tsx'

type Stage =
  | { name: 'overview'; note?: string }
  | { name: 'loading' }
  | { name: 'failed'; onRetry: () => void }
  | { name: 'playing'; items: PlayItem[]; start: RunStart }
  | { name: 'done'; rewards: Rewards }

export function ReviewScreen({
  resume = false,
  onImmersive,
}: {
  resume?: boolean
  onImmersive: (isImmersive: boolean) => void
}) {
  const { world, modules, progress, hasStep, scene: { Guide, words } } = useWorld()
  const change = useChangeWorld()
  const here = useHere()
  const place = reviewPlace(world)
  const today = localDay(useClock())
  const [stage, setStage] = useState<Stage>({ name: 'overview' })
  const due = dueSteps(progress.review, today, hasStep)
  const count = pickQuickReview(due).length
  const isImmersive = stage.name === 'playing' || stage.name === 'done'

  useEffect(() => {
    onImmersive(isImmersive)
    return () => onImmersive(false)
  }, [isImmersive, onImmersive])

  const start = async () => {
    const fresh = newRun(place)
    setStage({ name: 'loading' })
    try {
      const items = await loadItems(pickQuickReview(due), fresh.seed)
      setStage(items.length === 0 ? { name: 'overview' } : { name: 'playing', items, start: fresh })
    } catch {
      setStage({ name: 'failed', onRetry: start })
    }
  }
  const carryOn = async () => {
    const saved = readRun(place, Date.now(), progress.countedRuns)
    if (!saved) return setStage({ name: 'overview' })
    setStage({ name: 'loading' })
    try {
      const items = await loadItems(saved.keys, saved.seed)
      setStage(
        restoreRun('review', items, saved)
          ? { name: 'playing', items, start: saved }
          : { name: 'overview', note: 'Some of those questions were updated, so that review was put away.' },
      )
    } catch {
      setStage({ name: 'failed', onRetry: carryOn })
    }
  }
  const isArriving = useRef(resume)
  useEffect(() => {
    if (isArriving.current) void carryOn()
    isArriving.current = false
  })
  const end = (runId: string, session: Session): boolean => {
    const clock = readClock()
    const { counted } = change((before) =>
      countOnce(before, runId, (progress) => finishReview(progress, session, modules, clock)),
    )
    if (counted) setStage({ name: 'done', rewards: counted.rewards })
    return counted !== null
  }

  switch (stage.name) {
    case 'loading':
      return <Loading />
    case 'failed':
      return <LoadError onRetry={stage.onRetry} />
    case 'playing':
      return <Player key={stage.start.id} kind="review" items={stage.items} start={stage.start} onEnd={(session) => end(stage.start.id, session)} onQuit={() => setStage({ name: 'overview' })} />
    case 'done':
      return (
        <Complete
          kind="review"
          title={words.reviewDone}
          rewards={stage.rewards}
          takeaway={null}
          actions={
            <>
              {count > 0 && <button type="button" className="button is-primary" onClick={start}>Review {count} more</button>}
              <button type="button" className={`button ${count > 0 ? 'is-quiet' : 'is-primary'}`} onClick={() => navigate(here({ screen: 'home' }), { replace: true })}>Home</button>
            </>
          }
        />
      )
    case 'overview': {
      const isUnfinished = readRun(place, Date.now(), progress.countedRuns) !== null
      return (
        <main className="page review-page">
          <h1 className="page-title">Quick review</h1>
          <div className="review-hero">
            <Guide mood={isUnfinished ? 'happy' : count > 0 ? 'think' : 'sleep'} size={170} />
            {stage.note && <p role="status">{stage.note}</p>}
            {isUnfinished ? (
              <>
                <h2>Pick up where you left off?</h2>
                <p>You left a review partway through.</p>
                <button type="button" className="button is-primary" onClick={carryOn}>Carry on</button>
                {count > 0 && <button type="button" className="button is-quiet" onClick={start}>Start a new one</button>}
              </>
            ) : count > 0 ? (
              <>
                <h2>{words.dueCount(due.length)}</h2>
                <p>{words.dueText}</p>
                <button type="button" className="button is-primary" onClick={start}>
                  <Icon name="play" size={20} />Review {count} {count === 1 ? 'question' : 'questions'}
                </button>
              </>
            ) : (
              <>
                <h2>{words.nothingDue}</h2>
                <p>
                  {Object.keys(progress.review).length === 0
                    ? 'Questions you answer in lessons come back here just before you would forget them.'
                    : 'You are up to date. New ones turn up when it is time, usually tomorrow.'}
                </p>
                <button type="button" className="button is-primary" onClick={() => navigate(here({ screen: 'home' }))}>Find a lesson</button>
              </>
            )}
          </div>
        </main>
      )
    }
  }
}

/** The seed of the run decides what is asked, so a run that is picked up again asks the same. */
async function loadItems(keys: readonly string[], seed: number): Promise<PlayItem[]> {
  const steps = await catalog.loadReviewSteps(keys)
  return steps.map(({ key, step, module, lesson }) => ({ key, step: stepForReview(step, seed), source: `${module.icon} ${shortTitle(lesson.title)}` }))
}
