import { catalog } from '../../content/index.ts'
import {
  dueSteps,
  EMPTY_DAY,
  isGoalReached,
  isQuestDone,
  isSideQuest,
  lastFinishedAt,
  levelInfo,
  localDay,
  mainModules,
  pickQuickReview,
  questProgress,
  questsForDay,
  unlockedMissions,
  viewStreak,
  waitingBookmarks,
} from '../../engine/index.ts'
import { Flame, Icon } from '../components/Icon.tsx'
import { Lamp, Mascot, Moon } from '../components/Mascot.tsx'
import { Meter } from '../components/Meter.tsx'
import { PathList } from '../components/PathList.tsx'
import { useClock } from '../lib/clock.ts'
import { findUnfinished, findUpNext } from '../lib/continue.ts'
import { useIsNew } from '../lib/known.ts'
import { usePrefs } from '../lib/prefs.ts'
import { navigate, toHash } from '../lib/router.ts'
import { readLessonRuns, readRun, REVIEW } from '../lib/runs.ts'
import { shortTitle } from '../lib/titles.ts'
import { useProgress } from '../lib/store.ts'
import { InstallHint } from './InstallHint.tsx'

export function HomeScreen() {
  const progress = useProgress()
  const { lastModuleId } = usePrefs()
  const isNew = useIsNew()
  const clock = useClock()
  const today = localDay(clock)
  const day = progress.days[today] ?? EMPTY_DAY
  const streak = viewStreak(progress.streak, clock)
  const level = levelInfo(progress.xp)
  const unfinished = findUnfinished(catalog.modules, progress, readLessonRuns(Date.now(), progress.countedRuns).map((run) => run.place))
  const next = unfinished ?? findUpNext(catalog.modules, progress, lastModuleId)
  const hasOpenReview = readRun(REVIEW, Date.now(), progress.countedRuns) !== null
  const summary = next && catalog.getSummary(next.module.id, next.node.lessonId)
  const goal = progress.settings.dailyGoal
  const goalDone = isGoalReached(day, goal)
  const due = pickQuickReview(dueSteps(progress.review, today, catalog.hasStep)).length

  const missions = unlockedMissions(catalog.modules, (...ids) => catalog.getSummary(...ids)?.mission, progress)
  const sideQuests = catalog.modules.filter(isSideQuest)
  const newSideQuests = sideQuests.filter((module) => isNew(module) && lastFinishedAt(module, progress.lessons) === 0).length
  const waiting = waitingBookmarks(progress, catalog.modules).length
  const openMissions = missions.filter((mission) => !mission.isDone).length

  return (
    <main className="page home">
      <header className="home-top">
        <h1 className="wordmark">Sidequest</h1>
        <a className="chip" href={toHash({ screen: 'profile' })} aria-label={`${streak.current} day streak${streak.activeToday ? '' : ', not lit yet today'}`}>
          <Flame lit={streak.activeToday} size={22} />{streak.current}
        </a>
        <a className="chip" href={toHash({ screen: 'profile' })} aria-label={`Lv ${level.level}, ${level.rank}`}>
          Lv {level.level}
        </a>
      </header>

      {next && summary ? (
        <section className={`hero mod-${next.module.color}`} aria-label={unfinished ? 'Unfinished' : 'Up next'}>
          <div className="hero-scene" aria-hidden="true">
            <span className="hero-lamp"><Lamp lit={false} size={74} /></span>
            <span className="hero-bobbin"><Mascot mood={next.node.kind === 'boss' ? 'brave' : 'idle'} size={122} /></span>
          </div>
          <p className="kicker">{next.module.title}{next.node.kind === 'boss' && ', boss'}{unfinished && ', half done'}</p>
          <h2>{shortTitle(summary.title)}</h2>
          <button
            type="button"
            className="button is-primary"
            onClick={() => navigate({ screen: 'lesson', moduleId: next.module.id, lessonId: next.node.lessonId, resume: unfinished !== null })}
          >
            <Icon name="play" size={20} />
            {unfinished ? 'Carry on' : next.node.kind === 'boss' ? 'Face the boss' : `Play, ${summary.minutes} min`}
          </button>
        </section>
      ) : (
        <section className="hero" aria-label="Up next">
          <div className="hero-scene" aria-hidden="true">
            <span className="hero-lamp"><Lamp lit size={74} /></span>
            <span className="hero-bobbin"><Mascot mood="cheer" size={122} /></span>
          </div>
          <h2>Every lamp is lit</h2>
          <p>Go back for missing stars, or keep them bright with a review.</p>
          <button type="button" className="button is-primary" onClick={() => navigate({ screen: 'review' })}>Quick review</button>
        </section>
      )}

      {hasOpenReview ? (
        <a className="due" href={toHash({ screen: 'review', resume: true })}>
          <span className="due-count"><Icon name="play" size={20} /></span>
          <span><strong>Carry on your review</strong><small>You left it partway through</small></span>
          <Icon name="forward" />
        </a>
      ) : due > 0 && (
        <a className="due" href={toHash({ screen: 'review' })}>
          <span className="due-count">{due}</span>
          <span><strong>Quick review</strong><small>{due === 1 ? 'A lamp is flickering' : 'Lamps are flickering'}</small></span>
          <Icon name="forward" />
        </a>
      )}

      <section className="today" aria-labelledby="today-title">
        <div className="today-moon">
          <Moon share={day.xp / goal} />
          <div>
            <h2 id="today-title">{goalDone ? 'Full moon' : 'Today'}</h2>
            <p>{goalDone ? `${day.xp} XP today, goal reached` : `${day.xp} of ${goal} XP`}</p>
          </div>
        </div>
        <ul className="quests" aria-label="Quests">
          {questsForDay(today).map((quest) => {
            const isDone = isQuestDone(quest, day)
            return (
              <li key={quest.id} className={isDone ? 'is-done' : ''}>
                <span className="quest-icon" aria-hidden="true">{isDone ? <Icon name="check" size={20} /> : quest.icon}</span>
                <div>
                  <span>{quest.title}{isDone && <span className="sr-only"> (done)</span>}</span>
                  <Meter value={questProgress(quest, day)} max={quest.target} label={quest.title} />
                </div>
                <span className="quest-count" aria-hidden="true">{questProgress(quest, day)}/{quest.target}</span>
              </li>
            )
          })}
        </ul>
        <div className="home-links">
          {missions.length > 0 && (
            <a className="row-link" href={toHash({ screen: 'missions' })}>
              <Icon name="flag" /><span><strong>Missions</strong><small>{openMissions > 0 ? `${openMissions} to do` : 'All done'}</small></span>
            </a>
          )}
          {sideQuests.length + waiting > 0 && (
            <a className="row-link" href={toHash({ screen: 'side-quests' })}>
              <Icon name="branch" /><span><strong>Side quests</strong><small>{[newSideQuests > 0 && `${newSideQuests} new`, sideQuests.length > newSideQuests && `${sideQuests.length - newSideQuests} ready`, waiting > 0 && `${waiting} waiting`].filter(Boolean).join(', ')}</small></span>
            </a>
          )}
        </div>
      </section>

      <InstallHint hasFinishedLesson={Object.keys(progress.lessons).length > 0} />

      <PathList modules={mainModules(catalog.modules)} />
    </main>
  )
}
