import { useEffect, useRef, useState } from 'react'
import { catalog, type Lesson, type Module } from '../../content/index.ts'
import {
  BOSS_SHIELDS,
  buildPath,
  continueSession,
  countAnswered,
  countFirstTryCorrect,
  countOnce,
  finishLesson,
  isPlayable,
  lessonKey,
  nextNode,
  recordBossLoss,
  sessionProgress,
  stepKey,
  type LessonRewards,
  type Session,
} from '../../engine/index.ts'
import { requestPersistentStorage } from '../../storage/index.ts'
import { Deeper } from '../components/Deeper.tsx'
import { Icon } from '../components/Icon.tsx'
import { Mascot, Snuffer } from '../components/Mascot.tsx'
import { MissionCard } from '../components/MissionCard.tsx'
import { SaveWarning } from '../components/Notices.tsx'
import { readClock } from '../lib/clock.ts'
import { packFinished, unpackFinished } from '../lib/finished.ts'
import { markOpened } from '../lib/known.ts'
import { setPrefs } from '../lib/prefs.ts'
import { keepWithEntry, navigate, readKept } from '../lib/router.ts'
import { dropRun, readRun, type SavedRun } from '../lib/runs.ts'
import { shortTitle } from '../lib/titles.ts'
import { useProgress, useStore } from '../lib/store.ts'
import { BossLost, Complete } from '../player/Complete.tsx'
import { Player } from '../player/Player.tsx'
import { isLost, newRun, restoreRun, type RunStart } from '../player/usePlay.ts'
import { LoadError, Loading, NotFound } from './Status.tsx'

type Stage =
  | { name: 'unfinished'; saved: SavedRun; session: Session }
  | { name: 'intro' }
  | { name: 'playing'; start: RunStart; note?: string }
  | { name: 'won'; rewards: LessonRewards }
  /** `runId` when the app was closed before this could be shown. */
  | { name: 'lost'; session: Session; runId?: string }

export function LessonScreen({ moduleId, lessonId, resume = false }: { moduleId: string; lessonId: string; resume?: boolean }) {
  const module = catalog.getModule(moduleId)
  const [loaded, setLoaded] = useState<Lesson | 'failed' | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let isCurrent = true
    setLoaded(null)
    catalog.loadLesson(moduleId, lessonId).then(
      (lesson) => isCurrent && setLoaded(lesson),
      () => isCurrent && setLoaded('failed'),
    )
    return () => {
      isCurrent = false
    }
  }, [moduleId, lessonId, attempt])

  if (!module || !catalog.getSummary(moduleId, lessonId)) return <NotFound />
  if (loaded === 'failed') return <LoadError onRetry={() => setAttempt(attempt + 1)} />
  if (!loaded || loaded.id !== lessonId) return <Loading />
  return <LessonRun key={`${moduleId}/${lessonId}`} module={module} lesson={loaded} resume={resume} />
}

function LessonRun({ module, lesson, resume }: { module: Module; lesson: Lesson; resume: boolean }) {
  const store = useStore()
  const progress = useProgress()
  const place = lessonKey(module.id, lesson.id)
  const items = lesson.steps.map((step) => ({ key: stepKey(module.id, lesson.id, step.id), step }))
  const [stage, setStage] = useState<Stage>(() => {
    const finished = unpackFinished(readKept(), progress.countedRuns, catalog.modules)
    if (finished) return { name: 'won', rewards: finished }
    const saved = readRun(place, Date.now(), progress.countedRuns)
    const run = restoreRun(lesson.kind, items, saved)
    if (saved && run) {
      if (isLost(run.session)) return { name: 'lost', session: continueSession(run.session), runId: saved.id }
      return resume ? { name: 'playing', start: saved } : { name: 'unfinished', saved, session: run.session }
    }
    if (saved) return { name: 'playing', start: newRun(place), note: 'This one was updated, so it starts from the beginning.' }
    return lesson.kind === 'boss' ? { name: 'intro' } : { name: 'playing', start: newRun(place) }
  })
  const path = buildPath(module, progress.lessons)
  // Decided on arrival: a reset in another tab must not throw the learner out of a lesson.
  const [canPlay] = useState(() => isPlayable(path, lesson.id))
  const toPath = () => navigate({ screen: 'module', moduleId: module.id }, { replace: true })

  useEffect(() => {
    setPrefs({ lastModuleId: module.id })
    markOpened(module.id)
  }, [module.id])

  const ids = { moduleId: module.id, lessonId: lesson.id }
  const countLoss = (runId: string, session: Session) => {
    const clock = readClock()
    store.update((before) =>
      countOnce(before, runId, (progress) => ({ progress: recordBossLoss(progress, { ...ids, session }, clock) })),
    )
  }
  useEffect(() => {
    if (stage.name !== 'lost') return
    // Usually counted already, unless the app closed in the very moment the last shield broke.
    if (stage.runId) countLoss(stage.runId, stage.session)
    dropRun(place)
  }, [stage])

  if (!canPlay) {
    return (
      <main className="page status-page">
        <Mascot mood="think" size={140} />
        <h1>Still in the dark</h1>
        <p>Finish the lessons before this one to light the way.</p>
        <button type="button" className="button is-primary" onClick={toPath}>Show me the path</button>
      </main>
    )
  }

  const play = () => setStage({ name: 'playing', start: newRun(place) })

  const end = (runId: string, session: Session): boolean => {
    if (session.phase === 'lost') {
      setStage({ name: 'lost', session })
      return true
    }
    const clock = readClock()
    const { counted } = store.update((before) =>
      countOnce(before, runId, (progress) =>
        finishLesson(progress, { ...ids, kind: lesson.kind, session }, catalog.modules, clock),
      ),
    )
    if (!counted) return false
    keepWithEntry(packFinished(runId, counted.rewards))
    setStage({ name: 'won', rewards: counted.rewards })
    void requestPersistentStorage()
    return true
  }

  switch (stage.name) {
    case 'unfinished':
      return (
        <Unfinished
          title={shortTitle(lesson.title)}
          session={stage.session}
          onResume={() => setStage({ name: 'playing', start: stage.saved })}
          onRestart={() => {
            dropRun(place)
            if (lesson.kind === 'boss') setStage({ name: 'intro' })
            else play()
          }}
          onLeave={toPath}
        />
      )
    case 'intro':
      return (
        <main className="boss-intro">
          <button type="button" className="icon-button" aria-label="Quit" onClick={toPath}><Icon name="close" /></button>
          <div className="boss-intro-scene">
            <Snuffer size={190} />
            <Mascot mood="brave" size={120} />
          </div>
          <SaveWarning />
          <p className="kicker">Boss</p>
          <h1>{shortTitle(lesson.title)}</h1>
          <p>
            The Snuffer is back, and it wants every light in this unit. You have {BOSS_SHIELDS} shields, and each mistake breaks one.
          </p>
          <div className="page-actions">
            <button type="button" className="button is-primary" onClick={play}>Bring it on</button>
          </div>
        </main>
      )
    case 'playing':
      return (
        <Player
          key={stage.start.id}
          kind={lesson.kind}
          title={shortTitle(lesson.title)}
          start={stage.start}
          note={stage.note ?? ''}
          items={items}
          onLoss={(session) => countLoss(stage.start.id, session)}
          onEnd={(session) => end(stage.start.id, session)}
          onQuit={toPath}
        />
      )
    case 'lost':
      return (
        <BossLost
          right={countFirstTryCorrect(stage.session)}
          answered={countAnswered(stage.session)}
          onRetry={play}
          onLeave={toPath}
        />
      )
    case 'won': {
      const next = nextNode(path)
      const summary = next && catalog.getSummary(module.id, next.lessonId)
      return (
        <Complete
          kind={lesson.kind}
          title={shortTitle(lesson.title)}
          rewards={stage.rewards}
          takeaway={lesson.takeaway}
          mission={lesson.mission && <MissionCard missionKey={place} mission={lesson.mission} label="Mission, for real life" />}
          deeper={<Deeper moduleId={module.id} lessonId={lesson.id} />}
          actions={
            <>
              {next && summary && (
                <button
                  type="button"
                  className="button is-primary is-tall"
                  onClick={() => navigate({ screen: 'lesson', moduleId: module.id, lessonId: next.lessonId }, { replace: true })}
                >
                  <Icon name="play" size={20} />
                  <span><small>{next.kind === 'boss' ? 'Next: boss' : `Next, ${summary.minutes} min`}</small>{shortTitle(summary.title)}</span>
                </button>
              )}
              <div className="page-actions-row">
              <button type="button" className={`button ${next ? 'is-quiet' : 'is-primary'}`} onClick={toPath}>
                {next ? 'See the path' : 'Module done. See the path'}
              </button>
              <button type="button" className="button is-quiet" onClick={() => navigate({ screen: 'home' }, { replace: true })}>Home</button>
              </div>
            </>
          }
        />
      )
    }
  }
}

function Unfinished({
  title,
  session,
  onResume,
  onRestart,
  onLeave,
}: {
  title: string
  session: Session
  onResume: () => void
  onRestart: () => void
  onLeave: () => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])
  const done = Math.round(sessionProgress(session) * session.total)
  return (
    <main className="page status-page">
      <Mascot mood="happy" size={140} />
      <p className="kicker">{title}</p>
      <h1 ref={heading} tabIndex={-1}>Pick up where you left off?</h1>
      <p>
        {done} of {session.total} done
        {session.shields !== null && `, ${session.shields} of ${BOSS_SHIELDS} shields left`}.
      </p>
      <button type="button" className="button is-primary" onClick={onResume}>Carry on</button>
      <button type="button" className="button" onClick={onRestart}>Start again</button>
      <button type="button" className="button is-quiet" onClick={onLeave}>See the path</button>
    </main>
  )
}
